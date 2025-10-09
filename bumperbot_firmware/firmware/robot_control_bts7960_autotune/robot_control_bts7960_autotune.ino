#include <PID_v1.h>
#include "pidautotuner.h"

// BTS7960 H-Bridge Connection PINs
#define RIGHT_RPWM 5    // Forward PWM for right motor
#define RIGHT_LPWM 6    // Reverse PWM for right motor
#define LEFT_RPWM 9     // Forward PWM for left motor
#define LEFT_LPWM 10    // Reverse PWM for left motor

// Wheel Encoders Connection PINs
#define right_encoder_phaseA 3  // Interrupt
#define right_encoder_phaseB 4
#define left_encoder_phaseA 2   // Interrupt
#define left_encoder_phaseB 7

// Auto-tuning variables
PIDAutotuner rightTuner = PIDAutotuner();
PIDAutotuner leftTuner = PIDAutotuner();
bool tuningMode = false;
bool tuningRightMotor = false;
bool tuningLeftMotor = false;
bool tuningComplete = false;
unsigned long tuningLoopTime = 0;
const unsigned long tuningInterval = 100000; // 100ms in microseconds

// Encoders
volatile unsigned int right_encoder_counter = 0;
volatile unsigned int left_encoder_counter = 0;
String right_wheel_sign = "p";
String left_wheel_sign = "p";
unsigned long last_millis = 0;
const unsigned long interval = 100;

// Serial parsing
bool is_right_wheel_cmd = false;
bool is_left_wheel_cmd = false;
bool is_right_wheel_forward = true;
bool is_left_wheel_forward = true;
char value[] = "00.00";
uint8_t value_idx = 0;

// PID variables
double right_wheel_cmd_vel = 0.0;
double left_wheel_cmd_vel = 0.0;
double right_wheel_meas_vel = 0.0;
double left_wheel_meas_vel = 0.0;
double right_wheel_cmd = 0.0;
double left_wheel_cmd = 0.0;

// Auto-tuned PID parameters (will be updated by auto-tuner)
double Kp_r = 5.00;
double Ki_r = 0.00;
double Kd_r = 0.00;
double Kp_l = 5.00;
double Ki_l = 0.00;
double Kd_l = 0.00;

PID rightMotor(&right_wheel_meas_vel, &right_wheel_cmd, &right_wheel_cmd_vel, Kp_r, Ki_r, Kd_r, DIRECT);
PID leftMotor(&left_wheel_meas_vel, &left_wheel_cmd, &left_wheel_cmd_vel, Kp_l, Ki_l, Kd_l, DIRECT);

void setup() {
  // Initialize BTS7960 pins
  pinMode(RIGHT_RPWM, OUTPUT);
  pinMode(RIGHT_LPWM, OUTPUT);
  pinMode(LEFT_RPWM, OUTPUT);
  pinMode(LEFT_LPWM, OUTPUT);

  // Initialize motors to stopped state
  setRightMotor(0, true);
  setLeftMotor(0, true);

  rightMotor.SetMode(AUTOMATIC);
  leftMotor.SetMode(AUTOMATIC);
  rightMotor.SetOutputLimits(0, 255);
  leftMotor.SetOutputLimits(0, 255);

  Serial.begin(115200);

  // Initialize encoders
  pinMode(right_encoder_phaseB, INPUT);
  pinMode(left_encoder_phaseB, INPUT);
  attachInterrupt(digitalPinToInterrupt(right_encoder_phaseA), rightEncoderCallback, RISING);
  attachInterrupt(digitalPinToInterrupt(left_encoder_phaseA), leftEncoderCallback, RISING);

  Serial.println("BTS7960 Motor Control with PID Auto-Tuning Ready!");
  Serial.println("Commands:");
  Serial.println("  TUNE_RIGHT - Auto-tune right motor");
  Serial.println("  TUNE_LEFT  - Auto-tune left motor");
  Serial.println("  TUNE_BOTH  - Auto-tune both motors");
  Serial.println("  SHOW_GAINS - Show current PID gains");
  Serial.println("  Normal operation: rp05.00,ln03.00,");
  Serial.println();
}

void loop() {
  if (tuningMode) {
    handleAutoTuning();
  } else {
    handleNormalOperation();
  }
}

void handleAutoTuning() {
  unsigned long currentMicros = micros();

  if (currentMicros - tuningLoopTime >= tuningInterval) {
    tuningLoopTime = currentMicros;

    // Update encoder readings
    updateVelocities();

    if (tuningRightMotor && !rightTuner.isFinished()) {
      // Tune right motor
      double output = rightTuner.tunePID(right_wheel_meas_vel, currentMicros);
      setRightMotor(output, true);
      setLeftMotor(0, true); // Keep left motor stopped

      Serial.print("Right Motor Tuning - Cycle: ");
      Serial.print(rightTuner.getCycle());
      Serial.print(", Velocity: ");
      Serial.print(right_wheel_meas_vel);
      Serial.print(", Output: ");
      Serial.println(output);

    } else if (tuningRightMotor && rightTuner.isFinished()) {
      // Right motor tuning complete
      setRightMotor(0, true);

      Kp_r = rightTuner.getKp();
      Ki_r = rightTuner.getKi();
      Kd_r = rightTuner.getKd();

      Serial.println("\n=== RIGHT MOTOR TUNING COMPLETE ===");
      Serial.println("Optimized PID Parameters:");
      Serial.print("Kp_r = "); Serial.println(Kp_r, 4);
      Serial.print("Ki_r = "); Serial.println(Ki_r, 4);
      Serial.print("Kd_r = "); Serial.println(Kd_r, 4);
      Serial.println("=====================================\n");

      rightMotor.SetTunings(Kp_r, Ki_r, Kd_r);
      tuningRightMotor = false;

      if (tuningLeftMotor) {
        startLeftMotorTuning();
      } else {
        tuningMode = false;
        tuningComplete = true;
        Serial.println("Auto-tuning complete! Returning to normal operation.");
      }

    } else if (tuningLeftMotor && !leftTuner.isFinished()) {
      // Tune left motor
      double output = leftTuner.tunePID(left_wheel_meas_vel, currentMicros);
      setRightMotor(0, true); // Keep right motor stopped
      setLeftMotor(output, true);

      Serial.print("Left Motor Tuning - Cycle: ");
      Serial.print(leftTuner.getCycle());
      Serial.print(", Velocity: ");
      Serial.print(left_wheel_meas_vel);
      Serial.print(", Output: ");
      Serial.println(output);

    } else if (tuningLeftMotor && leftTuner.isFinished()) {
      // Left motor tuning complete
      setLeftMotor(0, true);

      Kp_l = leftTuner.getKp();
      Ki_l = leftTuner.getKi();
      Kd_l = leftTuner.getKd();

      Serial.println("\n=== LEFT MOTOR TUNING COMPLETE ===");
      Serial.println("Optimized PID Parameters:");
      Serial.print("Kp_l = "); Serial.println(Kp_l, 4);
      Serial.print("Ki_l = "); Serial.println(Ki_l, 4);
      Serial.print("Kd_l = "); Serial.println(Kd_l, 4);
      Serial.println("===================================\n");

      leftMotor.SetTunings(Kp_l, Ki_l, Kd_l);
      tuningLeftMotor = false;
      tuningMode = false;
      tuningComplete = true;
      Serial.println("Auto-tuning complete! Returning to normal operation.");
    }

    // Reset encoder counters
    right_encoder_counter = 0;
    left_encoder_counter = 0;
  }

  // Check for abort command
  if (Serial.available()) {
    String input = Serial.readStringUntil('\n');
    input.trim();
    if (input == "ABORT") {
      abortTuning();
    }
  }
}

void handleNormalOperation() {
  // Handle serial commands
  if (Serial.available()) {
    String input = Serial.readStringUntil('\n');
    input.trim();

    if (input == "TUNE_RIGHT") {
      startRightMotorTuning();
      return;
    } else if (input == "TUNE_LEFT") {
      startLeftMotorTuning();
      return;
    } else if (input == "TUNE_BOTH") {
      startBothMotorsTuning();
      return;
    } else if (input == "SHOW_GAINS") {
      showCurrentGains();
      return;
    } else {
      // Parse regular motor commands
      parseMotorCommand(input);
    }
  }

  // Regular motor control loop
  unsigned long current_millis = millis();
  if (current_millis - last_millis >= interval) {
    updateVelocities();

    rightMotor.Compute();
    leftMotor.Compute();

    // Apply commands
    if (right_wheel_cmd_vel == 0.0) right_wheel_cmd = 0.0;
    if (left_wheel_cmd_vel == 0.0) left_wheel_cmd = 0.0;

    setRightMotor(right_wheel_cmd, is_right_wheel_forward);
    setLeftMotor(left_wheel_cmd, is_left_wheel_forward);

    // Send encoder feedback
    String encoder_read = "r" + right_wheel_sign + String(right_wheel_meas_vel) +
                         ",l" + left_wheel_sign + String(left_wheel_meas_vel) + ",";
    Serial.println(encoder_read);

    last_millis = current_millis;
    right_encoder_counter = 0;
    left_encoder_counter = 0;
  }
}

void startRightMotorTuning() {
  Serial.println("Starting RIGHT motor auto-tuning...");
  Serial.println("Target velocity: 3.0 rad/s");
  Serial.println("This will take about 1-2 minutes. Send 'ABORT' to stop.");

  tuningMode = true;
  tuningRightMotor = true;
  tuningLeftMotor = false;

  // Configure auto-tuner for right motor
  rightTuner.setTargetInputValue(3.0);  // Target 3 rad/s
  rightTuner.setLoopInterval(tuningInterval);
  rightTuner.setOutputRange(0, 255);
  rightTuner.setZNMode(PIDAutotuner::ZNModeNoOvershoot); // Safest mode
  rightTuner.setTuningCycles(8); // Reduce cycles for faster tuning

  rightTuner.startTuningLoop(micros());
  tuningLoopTime = micros();

  // Reset encoder counters
  right_encoder_counter = 0;
  left_encoder_counter = 0;
}

void startLeftMotorTuning() {
  Serial.println("Starting LEFT motor auto-tuning...");
  Serial.println("Target velocity: 3.0 rad/s");
  Serial.println("This will take about 1-2 minutes. Send 'ABORT' to stop.");

  tuningMode = true;
  tuningRightMotor = false;
  tuningLeftMotor = true;

  // Configure auto-tuner for left motor
  leftTuner.setTargetInputValue(3.0);  // Target 3 rad/s
  leftTuner.setLoopInterval(tuningInterval);
  leftTuner.setOutputRange(0, 255);
  leftTuner.setZNMode(PIDAutotuner::ZNModeNoOvershoot); // Safest mode
  leftTuner.setTuningCycles(8); // Reduce cycles for faster tuning

  leftTuner.startTuningLoop(micros());
  tuningLoopTime = micros();

  // Reset encoder counters
  right_encoder_counter = 0;
  left_encoder_counter = 0;
}

void startBothMotorsTuning() {
  Serial.println("Starting BOTH motors auto-tuning...");
  Serial.println("Will tune right motor first, then left motor.");
  tuningRightMotor = true;
  tuningLeftMotor = true;
  startRightMotorTuning(); // Start with right motor
}

void abortTuning() {
  Serial.println("Auto-tuning ABORTED!");
  tuningMode = false;
  tuningRightMotor = false;
  tuningLeftMotor = false;
  setRightMotor(0, true);
  setLeftMotor(0, true);
  right_wheel_cmd_vel = 0;
  left_wheel_cmd_vel = 0;
}

void showCurrentGains() {
  Serial.println("\n=== CURRENT PID GAINS ===");
  Serial.print("Right Motor - Kp: "); Serial.print(Kp_r, 4);
  Serial.print(", Ki: "); Serial.print(Ki_r, 4);
  Serial.print(", Kd: "); Serial.println(Kd_r, 4);
  Serial.print("Left Motor  - Kp: "); Serial.print(Kp_l, 4);
  Serial.print(", Ki: "); Serial.print(Ki_l, 4);
  Serial.print(", Kd: "); Serial.println(Kd_l, 4);
  Serial.println("========================\n");
}

void updateVelocities() {
  right_wheel_meas_vel = (10 * right_encoder_counter * (60.0/698.0)) * 0.10472;
  left_wheel_meas_vel = (10 * left_encoder_counter * (60.0/698.0)) * 0.10472;
}

void parseMotorCommand(String input) {
  // Parse the existing command format: rp05.00,ln03.00,
  for (int i = 0; i < input.length(); i++) {
    char chr = input.charAt(i);

    if (chr == 'r') {
      is_right_wheel_cmd = true;
      is_left_wheel_cmd = false;
      value_idx = 0;
    } else if (chr == 'l') {
      is_right_wheel_cmd = false;
      is_left_wheel_cmd = true;
      value_idx = 0;
    } else if (chr == 'p') {
      if (is_right_wheel_cmd) is_right_wheel_forward = true;
      else if (is_left_wheel_cmd) is_left_wheel_forward = true;
    } else if (chr == 'n') {
      if (is_right_wheel_cmd) is_right_wheel_forward = false;
      else if (is_left_wheel_cmd) is_left_wheel_forward = false;
    } else if (chr == ',') {
      if (is_right_wheel_cmd) {
        right_wheel_cmd_vel = atof(value);
      } else if (is_left_wheel_cmd) {
        left_wheel_cmd_vel = atof(value);
      }
      value_idx = 0;
      strcpy(value, "00.00");
    } else if (value_idx < 5) {
      value[value_idx] = chr;
      value_idx++;
    }
  }
}

void setRightMotor(double speed, bool forward) {
  if (speed == 0) {
    analogWrite(RIGHT_RPWM, 0);
    analogWrite(RIGHT_LPWM, 0);
  } else if (forward) {
    analogWrite(RIGHT_RPWM, (int)constrain(speed, 0, 255));
    analogWrite(RIGHT_LPWM, 0);
  } else {
    analogWrite(RIGHT_RPWM, 0);
    analogWrite(RIGHT_LPWM, (int)constrain(speed, 0, 255));
  }
}

void setLeftMotor(double speed, bool forward) {
  if (speed == 0) {
    analogWrite(LEFT_RPWM, 0);
    analogWrite(LEFT_LPWM, 0);
  } else if (forward) {
    analogWrite(LEFT_RPWM, (int)constrain(speed, 0, 255));
    analogWrite(LEFT_LPWM, 0);
  } else {
    analogWrite(LEFT_RPWM, 0);
    analogWrite(LEFT_LPWM, (int)constrain(speed, 0, 255));
  }
}

void rightEncoderCallback() {
  if (digitalRead(right_encoder_phaseB) == HIGH) {
    right_wheel_sign = "p";
  } else {
    right_wheel_sign = "n";
  }
  right_encoder_counter++;
}

void leftEncoderCallback() {
  if (digitalRead(left_encoder_phaseB) == HIGH) {
    left_wheel_sign = "n";
  } else {
    left_wheel_sign = "p";
  }
  left_encoder_counter++;
}