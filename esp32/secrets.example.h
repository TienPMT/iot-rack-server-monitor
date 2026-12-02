// Mau cau hinh bi mat cho firmware (KHONG chua gia tri that).
// Cach dung:
//   1. Chep file nay thanh esp32/secrets.h (cung thu muc voi esp32.ino).
//   2. Dien SSID/mat khau Wi-Fi va thong tin broker EMQX Cloud cua ban.
//   3. secrets.h da nam trong .gitignore: tuyet doi khong commit file do.
// Luu y: ESP32 chi bat duoc Wi-Fi 2,4 GHz (khong ho tro 5 GHz).
#pragma once

#define WIFI_SSID     "YOUR_WIFI_SSID"
#define WIFI_PASSWORD "YOUR_WIFI_PASSWORD"

// Dia chi broker MQTT/TLS (ten mien cua deployment EMQX Cloud), cong 8883
#define MQTT_SERVER   "YOUR_BROKER_HOST"
// Tai khoan thiet bi tao trong EMQX Cloud (Access Control > Authentication)
#define MQTT_USER     "YOUR_MQTT_USERNAME"
#define MQTT_PASS     "YOUR_MQTT_PASSWORD"
