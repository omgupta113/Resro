#!/bin/bash

echo "============================================"
echo "Installing Dependencies for Map Saver"
echo "============================================"

# Python dependencies for map saving
echo ""
echo "Installing Python packages..."
pip3 install pillow numpy pyyaml

# ROS2 dependencies
echo ""
echo "Installing ROS2 packages..."
sudo apt update
sudo apt install -y \
    ros-humble-nav-msgs \
    ros-humble-geometry-msgs

echo ""
echo "============================================"
echo "✅ Installation Complete!"
echo "============================================"
echo ""
echo "Next steps:"
echo "1. Build package: cd ~/robit/robit_ws && colcon build --packages-select diffdrive_description"
echo "2. Source workspace: source install/setup.bash"
echo "3. Launch server: ros2 launch diffdrive_description robot_server.launch.py"
echo ""
