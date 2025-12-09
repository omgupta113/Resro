/***************************************************************
   Motor driver function definitions - by James Nugen
   *************************************************************/

#ifdef L298_MOTOR_DRIVER
  #define RIGHT_MOTOR_BACKWARD 5
  #define LEFT_MOTOR_BACKWARD  6
  #define RIGHT_MOTOR_FORWARD  9
  #define LEFT_MOTOR_FORWARD   10
  #define RIGHT_MOTOR_ENABLE 12
  #define LEFT_MOTOR_ENABLE 13
#endif

#ifdef BTS7960_MOTOR_DRIVER
  // Left motor BTS7960 pins
  #define LEFT_MOTOR_RPWM  5   // Left motor forward PWM
  #define LEFT_MOTOR_LPWM  6   // Left motor backward PWM
  // Left motor enable pins (R_EN, L_EN) - hardwired to 5V

  // Right motor BTS7960 pins
  #define RIGHT_MOTOR_RPWM 9   // Right motor forward PWM
  #define RIGHT_MOTOR_LPWM 10  // Right motor backward PWM
  // Right motor enable pins (R_EN, L_EN) - hardwired to 5V
#endif


void initMotorController();
void setMotorSpeed(int i, int spd);
void setMotorSpeeds(int leftSpeed, int rightSpeed);
