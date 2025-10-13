#!/bin/bash

echo "=================================================="
echo "  AMCL Initialization Feature - Build & Test"
echo "=================================================="
echo ""

# Colors
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
NC='\033[0m' # No Color

# Navigate to workspace
cd ~/robit/robit_ws || exit 1

echo -e "${YELLOW}Step 1: Building package...${NC}"
colcon build --packages-select diffdrive_description --symlink-install
BUILD_STATUS=$?

if [ $BUILD_STATUS -eq 0 ]; then
    echo -e "${GREEN}✅ Build successful!${NC}"
else
    echo -e "${RED}❌ Build failed!${NC}"
    exit 1
fi

echo ""
echo -e "${YELLOW}Step 2: Sourcing install...${NC}"
source install/setup.bash
echo -e "${GREEN}✅ Sourced!${NC}"

echo ""
echo "=================================================="
echo "  Verification Checks"
echo "=================================================="

# Check if amcl_initializer.py exists
echo ""
echo -e "${YELLOW}Checking amcl_initializer.py...${NC}"
if [ -f "src/differential_drive_amr/scripts/amcl_initializer.py" ]; then
    echo -e "${GREEN}✅ amcl_initializer.py exists${NC}"

    # Check if executable
    if [ -x "src/differential_drive_amr/scripts/amcl_initializer.py" ]; then
        echo -e "${GREEN}✅ amcl_initializer.py is executable${NC}"
    else
        echo -e "${YELLOW}⚠️  Making amcl_initializer.py executable...${NC}"
        chmod +x src/differential_drive_amr/scripts/amcl_initializer.py
    fi
else
    echo -e "${RED}❌ amcl_initializer.py not found!${NC}"
fi

# Check if installed correctly
echo ""
echo -e "${YELLOW}Checking installation...${NC}"
if [ -f "install/diffdrive_description/lib/diffdrive_description/amcl_initializer.py" ]; then
    echo -e "${GREEN}✅ amcl_initializer.py installed to lib${NC}"
else
    echo -e "${RED}❌ amcl_initializer.py not installed!${NC}"
fi

# Check documentation
echo ""
echo -e "${YELLOW}Checking documentation...${NC}"
if [ -f "src/differential_drive_amr/docs/AMCL_INITIALIZATION_GUIDE.md" ]; then
    echo -e "${GREEN}✅ User guide exists${NC}"
else
    echo -e "${RED}❌ User guide missing!${NC}"
fi

if [ -f "src/differential_drive_amr/docs/SOLUTION_SUMMARY.md" ]; then
    echo -e "${GREEN}✅ Solution summary exists${NC}"
else
    echo -e "${RED}❌ Solution summary missing!${NC}"
fi

# Check web interface files
echo ""
echo -e "${YELLOW}Checking web interface updates...${NC}"
if grep -q "waypoint-selector" src/differential_drive_amr/web_interface/index.html; then
    echo -e "${GREEN}✅ index.html updated with waypoint selector${NC}"
else
    echo -e "${RED}❌ index.html not updated!${NC}"
fi

if grep -q "initializeAmclWithWaypoint" src/differential_drive_amr/web_interface/control.js; then
    echo -e "${GREEN}✅ control.js updated with initialization logic${NC}"
else
    echo -e "${RED}❌ control.js not updated!${NC}"
fi

echo ""
echo "=================================================="
echo "  Test Commands (Run after starting robot)"
echo "=================================================="
echo ""
echo "1. Launch robot server:"
echo "   ros2 launch diffdrive_description robot_server.launch.py"
echo ""
echo "2. Check nodes:"
echo "   ros2 node list | grep amcl_initializer"
echo ""
echo "3. Test initialization (replace with your map/waypoint):"
echo "   ros2 topic pub /initialize_amcl_with_waypoint std_msgs/msg/String \\"
echo "     \"data: '{\\\"map_name\\\": \\\"your_map\\\", \\\"waypoint_id\\\": \\\"home\\\"}\'\" \\"
echo "     --once"
echo ""
echo "4. Monitor initial pose:"
echo "   ros2 topic echo /initialpose"
echo ""
echo "5. Open web interface:"
echo "   http://localhost:8080"
echo ""
echo "=================================================="
echo -e "${GREEN}Build and verification complete!${NC}"
echo "=================================================="
