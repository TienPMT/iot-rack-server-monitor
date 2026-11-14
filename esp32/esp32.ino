#include <Arduino.h>
#include <WiFi.h>
#include <WiFiClientSecure.h>
#include <PubSubClient.h>
#include <ArduinoJson.h>
#include <DHT.h>

// Khai bao chan cam bien va Relay
#define PIN_DHT 23
#define DHTTYPE DHT22
#define PIN_WATER 34
#define PIN_RELAY 26

// Cau hinh muc kich Relay (Dao HIGH va LOW neu Relay cua ban la loai Active LOW)
#define RELAY_ON HIGH
#define RELAY_OFF LOW

DHT dht(PIN_DHT, DHTTYPE);

// Cau hinh Wi-Fi (2.4GHz)
const char* ssid = "S21 của Phan Minh Tiến";
const char* password = "12345678";

// Cau hinh EMQX Cloud
const char* mqtt_server = "h7ed17af.ala.asia-southeast1.emqxsl.com";
const int mqtt_port = 8883;
const char* mqtt_user = "tien";
const char* mqtt_pass = "123456789";

// Cac Topic MQTT
const char* topic_telemetry = "rack01/telemetry";
const char* topic_status = "rack01/status";
const char* topic_control = "rack01/control";

WiFiClientSecure espClient;
PubSubClient client(espClient);

unsigned long lastMsgTime = 0;
const long interval = 5000;

void setup_wifi() {
  Serial.print("Dang ket noi Wi-Fi...");
  WiFi.begin(ssid, password);
  while (WiFi.status() != WL_CONNECTED) {
    delay(500);
    Serial.print(".");
  }
  Serial.println("\nDa ket noi Wi-Fi!");
  espClient.setInsecure();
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
  StaticJsonDocument<200> doc;
  DeserializationError error = deserializeJson(doc, message);
  if (!error) {
    const char* fan = doc["fan"];
    const char* alarm = doc["alarm"];

    // Bat Relay khi co lenh bat Quat (qua nhiet) hoac bat Coi/Den (ro ri nuoc)
    if ((fan && strcmp(fan, "ON") == 0) || (alarm && strcmp(alarm, "ON") == 0)) {
      digitalWrite(PIN_RELAY, RELAY_ON);
      Serial.println("-> Trang thai Relay: ON (Bat Quat/Den)");
    } else {
      digitalWrite(PIN_RELAY, RELAY_OFF);
      Serial.println("-> Trang thai Relay: OFF (Tat Quat/Den)");
    }
  }
}

void reconnect() {
  while (!client.connected()) {
    Serial.print("Dang ket noi MQTT...");
    if (client.connect("ESP32_Rack01", mqtt_user, mqtt_pass, topic_status, 1, true, "offline")) {
      Serial.println("Thanh cong!");
      client.publish(topic_status, "online", true);
      client.subscribe(topic_control);
    } else {
      Serial.print("That bai, ma loi: ");
      Serial.print(client.state());
      Serial.println(". Thu lai sau 5 giay...");
      delay(5000);
    }
  }
}

void setup() {
  Serial.begin(115200);
  delay(100);

  // Khoi tao chan Relay va tat mac dinh
  pinMode(PIN_RELAY, OUTPUT);
  digitalWrite(PIN_RELAY, RELAY_OFF);

  dht.begin();
  pinMode(PIN_WATER, INPUT);
  delay(2000);

  setup_wifi();
  client.setServer(mqtt_server, mqtt_port);
  client.setCallback(callback);
}

void loop() {
  if (!client.connected()) {
    reconnect();
  }
  client.loop();

  unsigned long now = millis();
  if (now - lastMsgTime >= interval) {
    lastMsgTime = now;

    float hum = dht.readHumidity();
    delay(10);
    float temp = dht.readTemperature();
    int waterState = digitalRead(PIN_WATER);

    if (isnan(hum) || isnan(temp)) {
      Serial.println("LOI: Khong doc duoc DHT22! Kiem tra lai day cam.");
      return;
    }

    temp = round(temp * 10.0) / 10.0;
    hum = round(hum * 10.0) / 10.0;

    StaticJsonDocument<200> doc;
    doc["temperature"] = temp;
    doc["humidity"] = hum;
    doc["water_leak"] = (waterState == LOW) ? true : false;

    char jsonBuffer[256];
    serializeJson(doc, jsonBuffer);

    Serial.print("Gui len Cloud: ");
    Serial.println(jsonBuffer);
    client.publish(topic_telemetry, jsonBuffer);
  }
}