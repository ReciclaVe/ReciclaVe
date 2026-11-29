#include <Arduino.h>
#include <Preferences.h>
#include <math.h>

// Pin assignments require hardware review before energizing.
static constexpr uint8_t PIN_ULTRASONIC_TRIG = 4;
static constexpr uint8_t PIN_ULTRASONIC_ECHO = 5;
static constexpr uint8_t PIN_TEMPERATURE = 6;
static constexpr uint8_t PIN_LID = 7;
static constexpr uint8_t PIN_HX711_DOUT = 10;
static constexpr uint8_t PIN_HX711_SCK = 11;
static constexpr uint8_t PIN_BATTERY_ADC = 1;
static constexpr float ALERT_PCT = 80.0f;

Preferences config;

struct Telemetry {
  float medianDistanceCm;
  float occupationPct;
  float accumulatedKg;
  float batteryV;
  float temperatureC;
  bool lidOpen;
};

float median7(float values[], size_t count) {
  for (size_t i = 1; i < count; ++i) {
    float key = values[i];
    size_t j = i;
    while (j > 0 && values[j - 1] > key) {
      values[j] = values[j - 1];
      --j;
    }
    values[j] = key;
  }
  return values[count / 2];
}

float speedOfSound(float temperatureC) {
  return 331.3f * sqrtf(1.0f + temperatureC / 273.15f);
}

float readUltrasonicCm(float temperatureC) {
  digitalWrite(PIN_ULTRASONIC_TRIG, LOW);
  delayMicroseconds(4);
  digitalWrite(PIN_ULTRASONIC_TRIG, HIGH);
  delayMicroseconds(10);
  digitalWrite(PIN_ULTRASONIC_TRIG, LOW);
  unsigned long echoUs = pulseIn(PIN_ULTRASONIC_ECHO, HIGH, 30000);
  if (echoUs == 0) return -1.0f;
  float distanceCm = (echoUs * speedOfSound(temperatureC) / 2.0f) * 100.0f;
  return distanceCm;
}

bool lidIsOpen() {
  return digitalRead(PIN_LID) == LOW;
}

Telemetry* readTelemetry() {
  static Telemetry reading;
  reading.lidOpen = lidIsOpen();
  if (reading.lidOpen) return &reading;

  reading.temperatureC = 24.0f; // DS18B20/BME280 integration placeholder.
  float heightCm = config.getFloat("height_cm", 50.0f);
  float samples[7];
  size_t valid = 0;
  for (size_t i = 0; i < 7; ++i) {
    delay(65);
    float distance = readUltrasonicCm(reading.temperatureC);
    if (distance >= 20.0f && distance <= heightCm) samples[valid++] = distance;
  }
  if (valid < 5) {
    reading.medianDistanceCm = -1.0f;
    return &reading;
  }

  reading.medianDistanceCm = median7(samples, valid);
  reading.occupationPct = constrain(
    ((heightCm - reading.medianDistanceCm) / heightCm) * 100.0f,
    0.0f,
    100.0f
  );

  reading.accumulatedKg = 0.0f; // HX711 integration requires calibrated scale and tare.
  uint32_t adc = analogRead(PIN_BATTERY_ADC);
  reading.batteryV = (adc / 4095.0f) * 3.3f * 2.0f;
  return &reading;
}

void setup() {
  config.begin("reciclave", false);
  pinMode(PIN_ULTRASONIC_TRIG, OUTPUT);
  pinMode(PIN_ULTRASONIC_ECHO, INPUT);
  pinMode(PIN_LID, INPUT_PULLUP);
  analogReadResolution(12);
  Serial.begin(115200);
}

void loop() {
  Telemetry* reading = readTelemetry();
  if (reading->lidOpen) {
    Serial.println("{\"discarded\":\"lid_open\"}");
  } else if (reading->medianDistanceCm >= 0.0f) {
    Serial.printf(
      "{\"nodo_id\":\"NOD-SAA-001\",\"punto_id\":\"PTO-FIG-01\",\"entidad_id\":\"ENT-COM-FIG-01\",\"timestamp\":\"manual-sync-required\",\"distancia_cm\":%.2f,\"ocupacion_pct\":%.2f,\"peso_acumulado_kg\":%.2f,\"voltaje_bateria_v\":%.2f,\"temperatura_c\":%.2f,\"estado_tapa\":\"cerrada\"}\n",
      reading->medianDistanceCm,
      reading->occupationPct,
      reading->accumulatedKg,
      reading->batteryV,
      reading->temperatureC
    );
  }
  delay(60000);
}
