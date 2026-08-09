/***************************************************************
   Motor driver function definitions - by James Nugen
   *************************************************************/

#ifdef L298_MOTOR_DRIVER
  /* Direction pins (IN1-IN4) - plain digital, no PWM required.
     Physical wiring: LEFT motor is on 7/8, RIGHT motor is on 12/4. */
  #define LEFT_MOTOR_IN1  7
  #define LEFT_MOTOR_IN2  8
  #define RIGHT_MOTOR_IN1   12
  #define RIGHT_MOTOR_IN2   4

  /* Speed pins (ENA/ENB) - MUST be PWM-capable.
     On Uno/Nano, PWM only exists on pins 3, 5, 6, 9, 10, 11.
     Pin 3 is reserved for the left encoder (see encoder_driver.h),
     so speed control uses 10 and 11. These stay paired with the same
     L298N channel as their direction pins above. */
  #define LEFT_MOTOR_ENABLE  11
  #define RIGHT_MOTOR_ENABLE 10
#endif

#ifdef BTS7960_MOTOR_DRIVER
  // Left motor BTS7960 pins
  #define LEFT_MOTOR_RPWM  9   // Left motor forward PWM
  #define LEFT_MOTOR_LPWM  10   // Left motor backward PWM
  // Left motor enable pins (R_EN, L_EN) - hardwired to 5V

  // Right motor BTS7960 pins
  #define RIGHT_MOTOR_RPWM 5 // Right motor forward PWM
  #define RIGHT_MOTOR_LPWM 6// Right motor backward PWM
  // Right motor enable pins (R_EN, L_EN) - hardwired to 5V
#endif


void initMotorController();
void setMotorSpeed(int i, int spd);
void setMotorSpeeds(int leftSpeed, int rightSpeed);
