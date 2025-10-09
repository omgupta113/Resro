#!/bin/bash

# Test Waypoint Topic Communication
# This script tests if waypoints can be sent and received properly

echo "=========================================="
echo "🧪 Waypoint Topic Test"
echo "=========================================="
echo ""

# Check if ROS is sourced
if ! command -v ros2 &> /dev/null; then
    echo "❌ ROS2 not found. Please source your workspace:"
    echo "   source ~/robit/robit_ws/install/setup.bash"
    exit 1
fi

# Check if map_saver_service is running
echo "1️⃣  Checking if map_saver_service is running..."
if ros2 node list | grep -q "map_saver_service"; then
    echo "   ✅ map_saver_service is running"
else
    echo "   ❌ map_saver_service is NOT running"
    echo "   Start it with: ros2 launch diffdrive_description robot_server.launch.py"
    exit 1
fi

# Check if service subscribes to waypoints topic
echo ""
echo "2️⃣  Checking if service subscribes to /set_waypoints_data..."
if ros2 node info /map_saver_service 2>&1 | grep -q "/set_waypoints_data"; then
    echo "   ✅ Subscribed to /set_waypoints_data"
else
    echo "   ❌ NOT subscribed to /set_waypoints_data"
    echo "   The backend might be using old code"
    exit 1
fi

# Send test waypoint
echo ""
echo "3️⃣  Sending test waypoint..."
TEST_DATA='[{"id":"test_waypoint","name":"Test Waypoint","x":1.5,"y":2.3,"z":0.0,"yaw":0.0,"description":"Test from script","type":"user","created_date":"2025-10-09T00:00:00"}]'

ros2 topic pub /set_waypoints_data std_msgs/msg/String "data: '$TEST_DATA'" --once

echo "   ✅ Test waypoint published"
echo "   Data: $TEST_DATA"

# Wait a moment
sleep 1

# Check topic list
echo ""
echo "4️⃣  Checking if topic exists..."
if ros2 topic list | grep -q "/set_waypoints_data"; then
    echo "   ✅ Topic /set_waypoints_data exists"

    # Show topic info
    echo ""
    echo "   Topic info:"
    ros2 topic info /set_waypoints_data | sed 's/^/   /'
else
    echo "   ❌ Topic does not exist"
fi

echo ""
echo "=========================================="
echo "✅ Test Complete!"
echo "=========================================="
echo ""
echo "📋 Next steps:"
echo "   1. Check backend logs for: 'Waypoints data received: 1 waypoints'"
echo "   2. Open web interface and hard refresh (Ctrl+Shift+R)"
echo "   3. Add waypoints via web interface"
echo "   4. Check console for debug messages"
echo "   5. Save map and verify waypoints.json"
echo ""
echo "📖 For detailed testing guide, see:"
echo "   ~/robit/robit_ws/src/differential_drive_amr/WAYPOINT_TESTING_GUIDE.md"
echo ""
