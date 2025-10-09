cmake_minimum_required(VERSION 3.8)
project(diffdrive_description)

if(CMAKE_COMPILER_IS_GNUCXX OR CMAKE_CXX_COMPILER_ID MATCHES "Clang")
  add_compile_options(-Wall -Wextra -Wpedantic)
endif()

# find dependencies
find_package(ament_cmake REQUIRED)

# Install directories (urdf, launch, rviz, config, web_interface, maps)
install(
  DIRECTORY urdf launch rviz config web_interface maps
  DESTINATION share/${PROJECT_NAME}/
)

# Install scripts to share directory (where launch file expects them)
install(
  DIRECTORY scripts/
  DESTINATION share/${PROJECT_NAME}/scripts
  USE_SOURCE_PERMISSIONS
)

# Also install scripts to lib directory (standard ROS2 practice for executables)
install(
  PROGRAMS
    scripts/imu.py
    scripts/velocity_forwarder.py
    scripts/robot_control_manager.py
    scripts/map_saver_service.py
    scripts/print_access_info.py
  DESTINATION lib/${PROJECT_NAME}
)

ament_package()