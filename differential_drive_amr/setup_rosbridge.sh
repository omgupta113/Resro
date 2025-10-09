#!/bin/bash

# Install rosbridge_suite for web interface
echo "Installing rosbridge_suite..."
sudo apt update
sudo apt install -y ros-humble-rosbridge-suite

# Optional: Install web video server for camera streaming
echo "Installing web_video_server (optional)..."
sudo apt install -y ros-humble-web-video-server

echo "Installation complete!"
echo "Run: source /opt/ros/humble/setup.bash"
