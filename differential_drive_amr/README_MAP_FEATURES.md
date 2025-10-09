# 🗺️ Map Saving & Waypoint Management - Quick Start

## What's New?

Your robot web interface now includes:
- **💾 One-Click Map Saving** - Save SLAM maps with a button click
- **📍 Interactive Waypoints** - Click map to create named locations
- **🎯 Visual Navigation** - See waypoints displayed on map
- **📊 JSON Database** - Structured waypoint storage

---

## 🚀 Quick Setup (5 Minutes)

### Step 1: Install Dependencies
```bash
cd ~/robit/robit_ws/src/differential_drive_amr
chmod +x install_dependencies.sh
./install_dependencies.sh
```

### Step 2: Build Package
```bash
cd ~/robit/robit_ws
colcon build --packages-select diffdrive_description
source install/setup.bash
```

### Step 3: Launch Server
```bash
ros2 launch diffdrive_description robot_server.launch.py
```

### Step 4: Open Web Interface
```
http://<ROBOT_IP>:8080
```

**That's it! You're ready to save maps and create waypoints.**

---

## 📖 How to Use

### Save a Map

1. Start Hardware + SLAM
2. Drive robot to build map
3. Click **"💾 Save Current Map"** button
4. Map saved to `maps/map_YYYYMMDD_HHMMSS/`

**Saved Files:**
- `map_YYYYMMDD_HHMMSS.yaml` - Map metadata
- `map_YYYYMMDD_HHMMSS.pgm` - Map image
- `waypoints.json` - Waypoint database

### Create Waypoints

1. Click **"📌 Add Waypoint"** button
2. Click desired location on map
3. Enter waypoint name (e.g., "Home", "Desk A")
4. Optionally add description and yaw angle
5. Click **"Save Waypoint"**
6. Blue marker appears on map

### View Waypoints

- Click **"📋 View All Waypoints"**
- See list with coordinates
- Click **"Go"** to navigate (future)
- Click **"Delete"** to remove

---

## 📁 Where Are Files Saved?

### Source Directory
```
~/robit/robit_ws/src/differential_drive_amr/maps/
```

### After Installation
```
~/robit/robit_ws/install/diffdrive_description/share/diffdrive_description/maps/
```

### Directory Structure
```
maps/
├── map_database.json              # Index of all maps
└── map_20251008_143022/           # Individual map folder
    ├── map_20251008_143022.yaml   # Map metadata
    ├── map_20251008_143022.pgm    # Map image
    └── waypoints.json              # Waypoints for this map
```

---

## 🎯 Example Workflow

### Scenario: Mapping Office Floor

```bash
# 1. Launch robot server
ros2 launch diffdrive_description robot_server.launch.py

# 2. Open web interface: http://192.168.1.100:8080
# 3. Connect to ROSBridge
# 4. Click "Start Hardware"
# 5. Click "Start SLAM"
# 6. Drive robot around office
# 7. Click "Save Current Map"
# 8. Add waypoints:
#    - Click "Add Waypoint"
#    - Click on map at entrance → Name: "Main Door"
#    - Click on map at desk → Name: "My Desk"
#    - Click on map at kitchen → Name: "Kitchen"
# 9. Click "View All Waypoints" to see list
# 10. Maps and waypoints saved!
```

### Load Saved Map for Navigation

```bash
ros2 launch diffdrive_description localization_nav.launch.py \
    map:=~/robit/robit_ws/src/differential_drive_amr/maps/map_20251008_143022/map_20251008_143022.yaml
```

---

## 🎨 Web Interface Features

### New Buttons

| Button | Function |
|--------|----------|
| 💾 Save Current Map | Save map from SLAM/localization |
| 📌 Add Waypoint | Enable click-to-place mode |
| 📋 View All Waypoints | Show/hide waypoint list |

### Visual Elements

| Element | Meaning |
|---------|---------|
| 🔴 Red Triangle | Your robot |
| 🟢 Green Line | Robot's forward direction |
| 🔵 Blue Circle | Saved waypoint |
| ⚫ Black | Walls/obstacles |
| ⚪ White | Free space |

---

## 🔧 ROS2 Services

### Save Map Service

```bash
# Service name
/save_current_map

# Type
std_srvs/srv/Trigger

# Call from terminal
ros2 service call /save_current_map std_srvs/srv/Trigger

# Response
success: true
message: "Map saved successfully as 'map_20251008_143022'"
```

### Check Services

```bash
# List all services
ros2 service list

# Check map_saver is running
ros2 node list | grep map_saver

# View map topic
ros2 topic echo /map --once
```

---

## 📊 Waypoint JSON Format

Waypoints are stored in standard JSON:

```json
{
  "map_name": "map_20251008_143022",
  "created_date": "2025-10-08T14:30:22",
  "last_modified": "2025-10-08T15:45:10",
  "waypoints": [
    {
      "id": "home",
      "name": "Home",
      "x": 0.0,
      "y": 0.0,
      "z": 0.0,
      "yaw": 0.0,
      "description": "Starting position",
      "type": "user"
    },
    {
      "id": "desk_a",
      "name": "Desk A",
      "x": 2.5,
      "y": 3.2,
      "z": 0.0,
      "yaw": 1.57,
      "description": "Delivery point",
      "type": "user"
    }
  ]
}
```

**Coordinates:** In meters, relative to map origin

**Yaw:** In radians (0 = facing +X direction)

---

## 🐛 Troubleshooting

### "No map data available" Error

**Problem:** Can't save map

**Solution:**
```bash
# Check /map topic is publishing
ros2 topic list | grep /map
ros2 topic hz /map

# Ensure SLAM or localization is running
# Start with: "Start Hardware" → "Start SLAM"
```

### Waypoint Click Not Working

**Problem:** Clicking map does nothing

**Solution:**
- Ensure waypoint mode is enabled (orange button)
- Check map is loaded and visible
- Open browser console (F12) for errors
- Refresh page and reconnect

### Map Saved But Can't Find It

**Problem:** Where did my map go?

**Solution:**
```bash
# Check maps directory
ls ~/robit/robit_ws/src/differential_drive_amr/maps/

# View map database
cat ~/robit/robit_ws/src/differential_drive_amr/maps/map_database.json

# Most recent map is at bottom of database
```

---

## 📚 Documentation

Detailed guides available:

| Document | Description |
|----------|-------------|
| [MAP_WAYPOINT_USAGE.md](MAP_WAYPOINT_USAGE.md) | Complete user guide |
| [IMPLEMENTATION_SUMMARY.md](IMPLEMENTATION_SUMMARY.md) | Technical details |
| [QUICK_START.md](QUICK_START.md) | Server setup |
| [maps/README.md](maps/README.md) | Directory structure |

---

## ✅ Feature Checklist

What you can do now:

- [x] Save maps from web interface
- [x] Maps stored in ROS2 standard format
- [x] Create waypoints by clicking map
- [x] View list of all waypoints
- [x] Delete unwanted waypoints
- [x] Waypoints displayed as markers on map
- [x] Export waypoints as JSON
- [x] Load saved maps for navigation
- [ ] Navigate to waypoints (coming soon)
- [ ] Edit existing waypoints (coming soon)
- [ ] Import/export waypoint sets (coming soon)

---

## 🎓 Tips & Best Practices

### Naming Waypoints

✅ **Good Names:**
- "Home"
- "Charging_Station"
- "Desk_A"
- "Loading_Bay"

❌ **Avoid:**
- Special characters (@, #, $)
- Very long names
- Duplicate names

### When to Save Maps

- After exploring new areas
- When map looks complete and accurate
- Before making major changes
- At end of mapping session

### Waypoint Placement

- Click center of open areas (not too close to walls)
- Set yaw angle for docking/delivery positions
- Add descriptions for complex locations
- Test navigation to each waypoint

---

## 🚀 Next Steps

1. **Try it out:** Map a room and add waypoints
2. **Read full guide:** [MAP_WAYPOINT_USAGE.md](MAP_WAYPOINT_USAGE.md)
3. **Customize:** Edit waypoint JSON manually if needed
4. **Integrate:** Use waypoints in your navigation scripts

---

## 💡 Pro Tips

**Coordinate Systems:**
- X-axis = Forward (red)
- Y-axis = Left (green)
- Z-axis = Up (blue)
- Yaw = 0 means facing +X direction

**Browser Console:**
Press F12 to see debug info like:
- Clicked coordinates
- Waypoint data
- Map information

**JSON Editing:**
You can manually edit waypoints:
```bash
nano ~/robit/robit_ws/src/differential_drive_amr/maps/map_20251008_143022/waypoints.json
```

---

## 🎉 You're All Set!

Start mapping and creating waypoints right away. No coding required - everything is done through the web interface!

**Questions?** Check the documentation or open browser console (F12) for debug info.

**Happy Mapping! 🗺️🤖**
