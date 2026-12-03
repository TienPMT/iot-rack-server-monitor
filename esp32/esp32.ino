#include <Arduino.h>
#include <WiFi.h>
#include <WiFiClientSecure.h>
#include <PubSubClient.h>
#include <ArduinoJson.h>
#include <DHT.h>
#include <esp_attr.h>    // RTC_NOINIT_ATTR
#include <esp_system.h>  // esp_reset_reason()
#include "broker_ca.h"   // chung chi goc de kiem chung broker

// Khai bao chan cam bien va Relay
#define PIN_DHT 23
#define DHTTYPE DHT22
#define PIN_WATER 34
#define PIN_RELAY 26

// Cau hinh muc kich Relay (Dao HIGH va LOW neu Relay cua ban la loai Active LOW)
#define RELAY_ON HIGH
#define RELAY_OFF LOW

DHT dht(PIN_DHT, DHTTYPE);

// Bi mat (Wi-Fi, EMQX Cloud) nam trong secrets.h, khong commit len Git.
// Chep secrets.example.h thanh secrets.h roi dien gia tri that.
#include "secrets.h"

// Cau hinh Wi-Fi (2.4GHz)
const char* ssid = WIFI_SSID;
const char* password = WIFI_PASSWORD;

// Cau hinh EMQX Cloud
const char* mqtt_server = MQTT_SERVER;
const int mqtt_port = 8883;
const char* mqtt_user = MQTT_USER;
const char* mqtt_pass = MQTT_PASS;

// Cac Topic MQTT
const char* topic_telemetry = "rack01/telemetry";
const char* topic_status = "rack01/status";
const char* topic_control = "rack01/control";

WiFiClientSecure espClient;
PubSubClient client(espClient);

const char* topic_ack = "rack01/ack";

unsigned long lastMsgTime = 0;
const long interval = 5000;

// Chiu loi mat mang (U9): moi lan thu lai deu khong chan, dua tren millis()
const unsigned long WIFI_RETRY_MS = 10000;
const unsigned long MQTT_RETRY_MS = 5000;
const unsigned long OFFLINE_FALLBACK_MS = 30000;  // mat MQTT lau hon moc nay thi dung luat tai cho
const float FALLBACK_FAN_TEMP_C = 45.0;           // trung voi nguong quat mac dinh cua Backend
const int MQTT_SOCKET_TIMEOUT_S = 5;
const uint16_t MQTT_BUFFER_BYTES = 256;           // lenh co cmd_id + sent_at ~130 byte
const size_t ACK_BUFFER_BYTES = 96;

// Hieu chuan DHT22 (docs/hieu-chuan-cam-bien.md): gia tri gui di = gia tri tho + offset.
// Do song song voi nhiet am ke chuan, lay do lech trung binh (chuan - tho) dien vao day.
const float TEMP_OFFSET_C = 0.0;
const float HUM_OFFSET_PCT = -2.9;          // hu muoi NaCl 02/12/2026: 75,1 - 78,0 (bao cao Phu luc G.10)
const float HUM_MIN_PCT = 0.0;
const float HUM_MAX_PCT = 100.0;

// Chiu loi DHT22 (su co 20/11: DHT treo, thiet bi im lang): van gui ro nuoc, tu khoi tao lai, tu khoi dong lai
const int DHT_REINIT_FAILS = 6;                   // 6 lan loi lien tiep (~30 s voi chu ky 5 s) -> dht.begin() lai
const unsigned long DHT_RESTART_MS = 300000;      // loi lien tuc 5 phut tu lan loi dau -> ESP.restart()
const uint32_t DHT_MAX_AUTO_RESTARTS = 3;         // toi da 3 lan khoi dong lai lien tiep do DHT, sau do chi khoi tao lai
const uint32_t DHT_RESTART_MAGIC = 0x44485452;    // "DHTR": danh dau bo dem RTC da duoc khoi tao
const char* SENSOR_ERROR_DHT = "dht22";           // gia tri sensor_error Backend chap nhan
const size_t SENSOR_ERROR_BUFFER_BYTES = 64;      // {"water_leak":false,"sensor_error":"dht22"} = 43 byte

unsigned long lastWifiAttempt = 0;
unsigned long lastMqttAttempt = 0;
unsigned long lastMqttUpMs = 0;  // lan cuoi MQTT con ket noi (0 = tinh tu luc khoi dong)
bool fallbackLogged = false;
int dhtFailCount = 0;              // so lan doc DHT loi lien tiep (0 = dang doc tot)
unsigned long dhtFirstFailMs = 0;  // millis() cua lan loi dau trong chuoi loi hien tai
bool dhtRestartLimitLogged = false;

// Bo dem nam trong RTC RAM khong bi xoa khi soft reset (ESP.restart()), nen dem duoc so lan khoi dong lai
// lien tiep do DHT. Khi cap dien lai (power-on) RTC RAM chua rac: magic sai hoac reset reason POWERON -> dat lai 0.
RTC_NOINIT_ATTR uint32_t dhtRestartMagic;
RTC_NOINIT_ATTR uint32_t dhtRestartCount;

// Chi loai gia tri khong the co (NaN, do am ngoai 0-100%); nhiet do cao khi test nung nong van giu
bool isValidReading(float temp, float hum) {
  return !isnan(temp) && !isnan(hum) && hum >= HUM_MIN_PCT && hum <= HUM_MAX_PCT;
}

float calibratedTemperature(float rawTemp) {
  return round((rawTemp + TEMP_OFFSET_C) * 10.0) / 10.0;
}

float calibratedHumidity(float rawHum) {
  return round(constrain(rawHum + HUM_OFFSET_PCT, HUM_MIN_PCT, HUM_MAX_PCT) * 10.0) / 10.0;
}

void setRelay(bool on) {
  digitalWrite(PIN_RELAY, on ? RELAY_ON : RELAY_OFF);
}

void sendAck(const char* cmdId) {
  StaticJsonDocument<ACK_BUFFER_BYTES> ack;
  ack["cmd_id"] = cmdId;
  char buf[ACK_BUFFER_BYTES];
  serializeJson(ack, buf);
  client.publish(topic_ack, buf);
}

bool mqttOfflineTooLong(unsigned long now) {
  return !client.connected() && (now - lastMqttUpMs >= OFFLINE_FALLBACK_MS);
}

// Luat tai cho khi mat MQTT lau: nong -> quat, ro nuoc -> coi; cung mot relay.
// temp = NAN (DHT loi) va khong ro nuoc: giu nguyen relay, khong tat quat chi vi thieu so do nhiet
void applyOfflineFallback(float temp, bool leak) {
  if (!fallbackLogged) {
    Serial.println("MAT MQTT lau: dung luat du phong tai cho");
    fallbackLogged = true;
  }
  if (isnan(temp) && !leak) {
    Serial.println("-> Relay du phong: giu nguyen (khong doc duoc nhiet do)");
    return;
  }
  bool needRelay = (temp > FALLBACK_FAN_TEMP_C) || leak;
  setRelay(needRelay);
  Serial.print("-> Relay du phong: ");
  Serial.println(needRelay ? "ON" : "OFF");
}

// Goi chi co ro nuoc + ma loi cam bien (Backend luu nhiet/am = null, luat ro nuoc van chay)
void publishSensorError(bool leak) {
  StaticJsonDocument<SENSOR_ERROR_BUFFER_BYTES> doc;
  doc["water_leak"] = leak;
  doc["sensor_error"] = SENSOR_ERROR_DHT;
  char buf[SENSOR_ERROR_BUFFER_BYTES];
  serializeJson(doc, buf);
  Serial.print("Gui goi loi cam bien: ");
  Serial.println(buf);
  client.publish(topic_telemetry, buf);
}

// Goi trong setup(): cap dien lai (cold boot) thi bo dem ve 0; soft reset thi giu bo dem
void initDhtRestartCounter() {
  if (esp_reset_reason() == ESP_RST_POWERON || dhtRestartMagic != DHT_RESTART_MAGIC) {
    dhtRestartMagic = DHT_RESTART_MAGIC;
    dhtRestartCount = 0;
  }
}

// Doc tot: ket thuc chuoi loi, cho phep tu khoi dong lai tro lai neu DHT loi lan sau
void resetDhtFailures() {
  if (dhtFailCount > 0) Serial.println("DHT22 doc lai binh thuong");
  dhtFailCount = 0;
  dhtRestartCount = 0;
  dhtRestartLimitLogged = false;
}

// Loi lien tuc qua lau: khoi dong lai neu chua vuot DHT_MAX_AUTO_RESTARTS lan lien tiep.
// Het luot thi khong khoi dong lai nua (tranh vong khoi dong lai vo han), chi khoi tao lai va van gui goi loi.
void restartForDhtIfAllowed() {
  if (dhtRestartCount >= DHT_MAX_AUTO_RESTARTS) {
    if (!dhtRestartLimitLogged) {
      Serial.println("LOI: DHT22 van loi sau so lan khoi dong lai toi da, chi khoi tao lai cam bien");
      dhtRestartLimitLogged = true;
    }
    return;
  }
  dhtRestartCount++;
  Serial.print("LOI: DHT22 loi lien tuc qua lau, khoi dong lai ESP32 (lan ");
  Serial.print(dhtRestartCount);
  Serial.println(")...");
  Serial.flush();
  ESP.restart();
}

// Doc loi: moi DHT_REINIT_FAILS lan thi khoi tao lai DHT; loi lien tuc DHT_RESTART_MS thi khoi dong lai
// (co gioi han). Tinh tu lan loi dau nen khong phu thuoc chu ky doc.
// ESP.restart() la soft reset: KHONG cat nguon DHT22 (cam bien lay dien tu ray 3V3, van co dien khi ESP32
// khoi dong lai), nen khong tuong duong rut dien. Muon cat nguon that su cho DHT22 can sua phan cung:
// cap VCC cua DHT22 tu mot chan GPIO de firmware tat/bat duoc (thay doi phan cung trong tuong lai).
void handleDhtFailure(unsigned long now) {
  if (dhtFailCount == 0) dhtFirstFailMs = now;
  dhtFailCount++;
  if (now - dhtFirstFailMs >= DHT_RESTART_MS) {
    restartForDhtIfAllowed();
  }
  if (dhtFailCount % DHT_REINIT_FAILS == 0) {
    Serial.println("LOI: DHT22 loi lien tiep, khoi tao lai cam bien");
    dht.begin();
  }
}

// Khong chan: chi goi begin/reconnect moi WIFI_RETRY_MS
void maintainWifi(unsigned long now) {
  if (WiFi.status() == WL_CONNECTED) return;
  if (now - lastWifiAttempt < WIFI_RETRY_MS) return;
  lastWifiAttempt = now;
  Serial.println("Wi-Fi chua ket noi, thu lai...");
  WiFi.disconnect();
  WiFi.begin(ssid, password);
}

// Khong chan: chi thu ket noi MQTT moi MQTT_RETRY_MS va chi khi da co Wi-Fi
void maintainMqtt(unsigned long now) {
  if (client.connected()) {
    lastMqttUpMs = now;
    return;
  }
  if (WiFi.status() != WL_CONNECTED) return;
  if (now - lastMqttAttempt < MQTT_RETRY_MS) return;
  lastMqttAttempt = now;

  Serial.print("Dang ket noi MQTT...");
  if (client.connect("ESP32_Rack01", mqtt_user, mqtt_pass, topic_status, 1, true, "offline")) {
    Serial.println("Thanh cong!");
    client.publish(topic_status, "online", true);
    client.subscribe(topic_control);  // lenh retained se khoi phuc trang thai relay
    lastMqttUpMs = now;
    fallbackLogged = false;
  } else {
    Serial.print("That bai, ma loi: ");
    Serial.println(client.state());
  }
}

// Nhan lenh tu Rule Engine tren Backend va dong/cat Relay
void callback(char* topic, byte* payload, unsigned int length) {
  String message = "";
  for (unsigned int i = 0; i < length; i++) {
    message += (char)payload[i];
  }
  Serial.print("Nhan lenh tu Backend [");
  Serial.print(topic);
  Serial.print("]: ");
  Serial.println(message);

  // Boc tach JSON tu rack01/control: {"fan":"ON","alarm":"OFF","power":"ON"}
  StaticJsonDocument<384> doc;  // du cho 5 truong + cmd_id (chuoi duoc sao chep)
  DeserializationError error = deserializeJson(doc, message);
  if (!error) {
    const char* fan = doc["fan"];
    const char* alarm = doc["alarm"];

    // Bat Relay khi co lenh bat Quat (qua nhiet) hoac bat Coi/Den (ro ri nuoc)
    bool relayOn = (fan && strcmp(fan, "ON") == 0) || (alarm && strcmp(alarm, "ON") == 0);
    setRelay(relayOn);
    Serial.println(relayOn ? "-> Trang thai Relay: ON (Bat Quat/Den)" : "-> Trang thai Relay: OFF (Tat Quat/Den)");

    // Ack ngay sau khi dat relay (docs/latency.md); lenh cu khong co cmd_id thi khong ack
    const char* cmdId = doc["cmd_id"];
    if (cmdId) sendAck(cmdId);
  }
}

void setup() {
  Serial.begin(115200);
  delay(100);

  // Khoi tao chan Relay va tat mac dinh
  pinMode(PIN_RELAY, OUTPUT);
  digitalWrite(PIN_RELAY, RELAY_OFF);

  initDhtRestartCounter();
  dht.begin();
  pinMode(PIN_WATER, INPUT);
  delay(2000);

  // Khong cho Wi-Fi o day: loop() tu noi lai, cam bien van doc khi mat mang
  espClient.setCACert(BROKER_ROOT_CA);  // kiem chung broker, khong con setInsecure
  WiFi.mode(WIFI_STA);
  WiFi.begin(ssid, password);
  lastWifiAttempt = millis();
  client.setBufferSize(MQTT_BUFFER_BYTES);
  client.setSocketTimeout(MQTT_SOCKET_TIMEOUT_S);
  client.setServer(mqtt_server, mqtt_port);
  client.setCallback(callback);
}

void loop() {
  unsigned long now = millis();
  maintainWifi(now);
  maintainMqtt(now);
  client.loop();

  now = millis();
  if (now - lastMsgTime >= interval) {
    lastMsgTime = now;

    float hum = dht.readHumidity();
    delay(10);
    float temp = dht.readTemperature();
    int waterState = digitalRead(PIN_WATER);
    bool leak = (waterState == LOW);

    if (!isValidReading(temp, hum)) {
      Serial.println("LOI: DHT22 tra ve gia tri khong hop le! Kiem tra lai day cam.");
      // Khong im lang: online thi van gui ro nuoc kem ma loi; mat MQTT lau thi van giu luat ro nuoc
      if (client.connected()) {
        publishSensorError(leak);
      } else if (mqttOfflineTooLong(now)) {
        applyOfflineFallback(NAN, leak);
      }
      handleDhtFailure(now);
      return;
    }
    resetDhtFailures();

    temp = calibratedTemperature(temp);
    hum = calibratedHumidity(hum);

    StaticJsonDocument<200> doc;
    doc["temperature"] = temp;
    doc["humidity"] = hum;
    doc["water_leak"] = leak;

    char jsonBuffer[256];
    serializeJson(doc, jsonBuffer);

    if (client.connected()) {
      Serial.print("Gui len Cloud: ");
      Serial.println(jsonBuffer);
      client.publish(topic_telemetry, jsonBuffer);
    } else {
      Serial.print("OFFLINE, so do: ");
      Serial.println(jsonBuffer);
    }

    if (mqttOfflineTooLong(now)) {
      applyOfflineFallback(temp, leak);
    }
  }
}