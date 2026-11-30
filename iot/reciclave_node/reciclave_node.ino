#include <Arduino.h>
#include <HTTPClient.h>
#include <WiFi.h>
#include <WiFiClientSecure.h>

#if __has_include("secrets.h")
#include "secrets.h"
#endif

#ifndef WIFI_SSID
#define WIFI_SSID ""
#endif

#ifndef WIFI_PASSWORD
#define WIFI_PASSWORD ""
#endif

#ifndef DEVICE_TOKEN
#define DEVICE_TOKEN ""
#endif

#ifndef API_URL
#define API_URL "https://reciclave-production.up.railway.app/api/v1/telemetria"
#endif

static constexpr uint8_t PIN_ULTRASONIC_TRIG = 4;
static constexpr uint8_t PIN_ULTRASONIC_ECHO = 5;
static constexpr uint8_t PIN_HX711_DOUT = 6;
static constexpr uint8_t PIN_HX711_SCK = 7;
static constexpr float CONTAINER_HEIGHT_CM = 105.0f;
static constexpr float ALERT_OCCUPANCY_PCT = 80.0f;
static constexpr float MIN_ULTRASONIC_DISTANCE_CM = 20.0f;
static constexpr size_t SAMPLE_COUNT = 7;
static constexpr char CONTAINER_ID[] = "NOD-SAA-001";

static const char LETS_ENCRYPT_ROOT_CA[] PROGMEM = R"PEM(
-----BEGIN CERTIFICATE-----
MIIFazCCA1OgAwIBAgIRAIIQz7DSQONZRGPgu2OCiwAwDQYJKoZIhvcNAQELBQAw
TzELMAkGA1UEBhMCVVMxKTAnBgNVBAoTIEludGVybmV0IFNlY3VyaXR5IFJlc2Vh
cmNoIEdyb3VwMRUwEwYDVQQDEwxJU1JHIFJvb3QgWDEwHhcNMTUwNjA0MTEwNDM4
WhcNMzUwNjA0MTEwNDM4WjBPMQswCQYDVQQGEwJVUzEpMCcGA1UEChMgSW50ZXJu
ZXQgU2VjdXJpdHkgUmVzZWFyY2ggR3JvdXAxFTATBgNVBAMTDElTUkcgUm9vdCBY
MTCCAiIwDQYJKoZIhvcNAQEBBQADggIPADCCAgoCggIBAK3oJHP0FDfzm54rVygc
h77ct984kIxuPOZXoHj3dcKi/vVqbvYATyjb3miGbESTtrFj/RQSa78f0uoxmyF+
0TM8ukj13Xnfs7j/EvEhmkvBioZxaUpmZmyPfjxwv60pIgbz5MDmgK7iS4+3mX6U
A5/TR5d8mUgjU+g4rk8Kb4Mu0UlXjIB0ttov0DiNewNwIRt18jA8+o+u3dpjq+sW
T8KOEUt+zwvo/7V3LvSye0rgTBIlDHCNAymg4VMk7BPZ7hm/ELNKjD+Jo2FR3qyH
B5T0Y3HsLuJvW5iB4YlcNHlsdu87kGJ55tukmi8mxdAQ4Q7e2RCOFvu396j3x+UC
B5iPNgiV5+I3lg02dZ77DnKxHZu8A/lJBdiB3QW0KtZB6awBdpUKD9jf1b0SHzUv
KBds0pjBqAlkd25HN7rOrFleaJ1/ctaJxQZBKT5ZPt0m9STJEadao0xAH0ahmbWn
OlFuhjuefXKnEgV4We0+UXgVCwOPjdAvBbI+e0ocS3MFEvzG6uBQE3xDk3SzynTn
jh8BCNAw1FtxNrQHusEwMFxIt4I7mKZ9YIqioymCzLq9gwQbooMDQaHWBfEbwrbw
qHyGO0aoSCqI3Haadr8faqU9GY/rOPNk3sgrDQoo//fb4hVC1CLQJ13hef4Y53CI
rU7m2Ys6xt0nUW7/vGT1M0NPAgMBAAGjQjBAMA4GA1UdDwEB/wQEAwIBBjAPBgNV
HRMBAf8EBTADAQH/MB0GA1UdDgQWBBR5tFnme7bl5AFzgAiIyBpY9umbbjANBgkq
hkiG9w0BAQsFAAOCAgEAVR9YqbyyqFDQDLHYGmkgJykIrGF1XIpu+ILlaS/V9lZL
ubhzEFnTIZd+50xx+7LSYK05qAvqFyFWhfFQDlnrzuBZ6brJFe+GnY+EgPbk6ZGQ
3BebYhtF8GaV0nxvwuo77x/Py9auJ/GpsMiu/X1+mvoiBOv/2X/qkSsisRcOj/KK
NFtY2PwByVS5uCbMiogziUwthDyC3+6WVwW6LLv3xLfHTjuCvjHIInNzktHCgKQ5
ORAzI4JMPJ+GslWYHb4phowim57iaztXOoJwTdwJx4nLCgdNbOhdjsnvzqvHu7Ur
TkXWStAmzOVyyghqpZXjFaH3pO3JLF+l+/+sKAIuvtd7u+Nxe5AW0wdeRlN8NwdC
jNPElpzVmbUq4JUagEiuTDkHzsxHpFKVK7q4+63SM1N95R1NbdWhscdCb+ZAJzVc
oyi3B43njTOQ5yOf+1CceWxG1bQVs5ZufpsMljq4Ui0/1lvh+wjChP4kqKOJ2qxq
4RgqsahDYVvTH9w7jXbyLeiNdd8XM2w9U/t7y0Ff/9yi0GE44Za4rF2LN9d11TPA
mRGunUHBcnWEvgJBQl9nJEiU0Zsnvgc/ubhPgXRR4Xq37Z0j4r7g1SgEEzwxA57d
emyPxgcYxn/eR44/KJ4EBs+lVDR3veyJm+kXQ99b21/+jh5Xos1AnX5iItreGCc=
-----END CERTIFICATE-----
)";

bool hasProvisionedSecrets() {
  return strlen(WIFI_SSID) > 0 &&
      strlen(WIFI_PASSWORD) > 0 &&
      strlen(DEVICE_TOKEN) >= 32;
}

bool connectWifi() {
  if (WiFi.status() == WL_CONNECTED) {
    return true;
  }

  WiFi.mode(WIFI_STA);
  WiFi.begin(WIFI_SSID, WIFI_PASSWORD);
  const unsigned long deadline = millis() + 20000;
  while (WiFi.status() != WL_CONNECTED && millis() < deadline) {
    delay(250);
  }
  return WiFi.status() == WL_CONNECTED;
}

float readUltrasonicCm() {
  digitalWrite(PIN_ULTRASONIC_TRIG, LOW);
  delayMicroseconds(4);
  digitalWrite(PIN_ULTRASONIC_TRIG, HIGH);
  delayMicroseconds(10);
  digitalWrite(PIN_ULTRASONIC_TRIG, LOW);

  const unsigned long echoUs = pulseIn(PIN_ULTRASONIC_ECHO, HIGH, 30000);
  if (echoUs == 0) {
    return -1.0f;
  }
  return static_cast<float>(echoUs) * 0.0343f / 2.0f;
}

void sortSamples(float* samples, size_t count) {
  for (size_t index = 1; index < count; ++index) {
    const float value = samples[index];
    size_t position = index;
    while (position > 0 && samples[position - 1] > value) {
      samples[position] = samples[position - 1];
      --position;
    }
    samples[position] = value;
  }
}

bool readMedianDistance(float& distanceCm) {
  float samples[SAMPLE_COUNT];
  size_t validCount = 0;
  for (size_t index = 0; index < SAMPLE_COUNT; ++index) {
    const float sample = readUltrasonicCm();
    if (sample >= MIN_ULTRASONIC_DISTANCE_CM &&
        sample <= CONTAINER_HEIGHT_CM) {
      samples[validCount++] = sample;
    }
    delay(70);
  }

  if (validCount < 5) {
    return false;
  }
  sortSamples(samples, validCount);
  distanceCm = samples[validCount / 2];
  return true;
}

bool readHx711Raw(int32_t& rawValue) {
  const unsigned long deadline = millis() + 1000;
  while (digitalRead(PIN_HX711_DOUT) == HIGH && millis() < deadline) {
    delay(1);
  }
  if (digitalRead(PIN_HX711_DOUT) == HIGH) {
    return false;
  }

  uint32_t raw = 0;
  noInterrupts();
  for (uint8_t bit = 0; bit < 24; ++bit) {
    digitalWrite(PIN_HX711_SCK, HIGH);
    delayMicroseconds(1);
    raw = (raw << 1) | digitalRead(PIN_HX711_DOUT);
    digitalWrite(PIN_HX711_SCK, LOW);
    delayMicroseconds(1);
  }
  digitalWrite(PIN_HX711_SCK, HIGH);
  delayMicroseconds(1);
  digitalWrite(PIN_HX711_SCK, LOW);
  interrupts();

  if (raw & 0x800000UL) {
    raw |= 0xFF000000UL;
  }
  rawValue = static_cast<int32_t>(raw);
  return true;
}

bool sendTelemetry(float distanceCm, int occupancyPct, bool alert) {
  if (!connectWifi()) {
    Serial.println("Wi-Fi no conectado; lectura no enviada");
    return false;
  }

  WiFiClientSecure client;
  client.setCACert(LETS_ENCRYPT_ROOT_CA);
  HTTPClient http;
  if (!http.begin(client, API_URL)) {
    Serial.println("No se pudo iniciar HTTPS");
    return false;
  }

  http.setTimeout(10000);
  http.addHeader("Content-Type", "application/json");
  http.addHeader("X-Device-Token", DEVICE_TOKEN);

  char payload[192];
  snprintf(
    payload,
    sizeof(payload),
    "{\"contenedor_id\":\"%s\",\"distancia_cm\":%.2f,\"porcentaje_llenado\":%d,\"alerta_80\":%s}",
    CONTAINER_ID,
    distanceCm,
    occupancyPct,
    alert ? "true" : "false"
  );

  const int status = http.POST(payload);
  Serial.printf("POST telemetria: HTTP %d\n", status);
  http.end();
  return status == 201;
}

void setup() {
  Serial.begin(115200);
  pinMode(PIN_ULTRASONIC_TRIG, OUTPUT);
  pinMode(PIN_ULTRASONIC_ECHO, INPUT);
  pinMode(PIN_HX711_DOUT, INPUT);
  pinMode(PIN_HX711_SCK, OUTPUT);
  digitalWrite(PIN_HX711_SCK, LOW);

  if (!hasProvisionedSecrets()) {
    Serial.println("Falta secrets.h: configurar Wi-Fi y token de dispositivo");
  }
}

void loop() {
  float distanceCm = 0;
  if (!readMedianDistance(distanceCm)) {
    Serial.println("Lectura ultrasonica invalida; no se envia");
    delay(60000);
    return;
  }

  const float occupancy = constrain(
    ((CONTAINER_HEIGHT_CM - distanceCm) / CONTAINER_HEIGHT_CM) * 100.0f,
    0.0f,
    100.0f
  );
  const int occupancyPct = static_cast<int>(lroundf(occupancy));
  const bool alert = occupancyPct >= ALERT_OCCUPANCY_PCT;

  int32_t rawWeight = 0;
  if (readHx711Raw(rawWeight)) {
    Serial.printf("HX711 bruto (sin calibrar): %ld\n", static_cast<long>(rawWeight));
  } else {
    Serial.println("HX711 no respondio");
  }

  Serial.printf(
    "Distancia: %.2f cm | Llenado: %d%% | Alerta >=80%%: %s\n",
    distanceCm,
    occupancyPct,
    alert ? "si" : "no"
  );

  if (hasProvisionedSecrets()) {
    sendTelemetry(distanceCm, occupancyPct, alert);
  }
  delay(60000);
}
