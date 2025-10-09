# 📝 Custom Map Names Feature

## Overview

You can now save maps with your own custom names instead of auto-generated timestamps!

---

## 🎯 How to Use

### Option 1: Custom Name (Recommended)

1. Click **"💾 Save Current Map"** button
2. A dialog appears with an input field
3. Enter your desired map name (e.g., `office_floor1`, `warehouse_a`)
4. Click **"💾 Save Map"**
5. Map is saved with your custom name

### Option 2: Auto-Generated Name

1. Click **"💾 Save Current Map"** button
2. **Leave the input field empty**
3. Click **"💾 Save Map"**
4. Map is saved with timestamp: `map_YYYYMMDD_HHMMSS`

---

## ✅ Valid Map Names

**Good Names:**
- `office_floor1`
- `warehouse_a`
- `parking_lot_2`
- `building_b`
- `home_map`

**Naming Rules:**
- Only letters, numbers, underscores (`_`), and hyphens (`-`)
- No spaces (automatically converted to underscores)
- No special characters like `@`, `#`, `$`, etc.
- Keep names descriptive but concise

**Examples of Auto-Sanitization:**
- `Office Floor 1` → `Office_Floor_1`
- `Warehouse@A` → `Warehouse_A`
- `Map #2` → `Map__2`

---

## 📁 Saved File Structure

### With Custom Name `office_floor1`:
```
maps/
└── office_floor1/
    ├── office_floor1.yaml
    ├── office_floor1.pgm
    └── waypoints.json
```

### With Auto-Generated Name:
```
maps/
└── map_20251008_143022/
    ├── map_20251008_143022.yaml
    ├── map_20251008_143022.pgm
    └── waypoints.json
```

---

## 🔄 Workflow Examples

### Example 1: Office Mapping Project
```
Day 1: Map east wing
  → Name: "office_east_wing"

Day 2: Map west wing
  → Name: "office_west_wing"

Day 3: Complete map
  → Name: "office_complete"
```

### Example 2: Multiple Floors
```
Floor 1: Name "building_a_floor1"
Floor 2: Name "building_a_floor2"
Floor 3: Name "building_a_floor3"
```

### Example 3: Iterative Mapping
```
Draft: Leave empty (auto: map_20251008_140000)
V1: "warehouse_v1"
V2: "warehouse_v2"
Final: "warehouse_final"
```

---

## ⚠️ Important Notes

### Duplicate Names
- If a map with the same name already exists, save will **fail**
- You'll see an error: "Map 'office_floor1' already exists"
- Choose a different name or rename/delete the existing map

### Name Sanitization
- Invalid characters are automatically replaced with underscores
- Example: `Office@#Floor$1` becomes `Office__Floor_1`

### Case Sensitivity
- Map names are case-sensitive on Linux
- `Office_Map` and `office_map` are different

---

## 🎨 UI Walkthrough

### 1. Click Save Button
```
[💾 Save Current Map]  ← Click this
```

### 2. Dialog Appears
```
┌─────────────────────────────────────┐
│ 💾 Save Map                         │
├─────────────────────────────────────┤
│ Enter Map Name                      │
│ ┌─────────────────────────────────┐ │
│ │ office_floor1                   │ │
│ └─────────────────────────────────┘ │
│                                     │
│ 💡 Tip: Leave empty for auto name  │
│                                     │
│ [💾 Save Map]  [Cancel]            │
└─────────────────────────────────────┘
```

### 3. Success Message
```
✅ Map saved successfully as 'office_floor1'
   in /path/to/maps/office_floor1
```

---

## 🔧 Technical Details

### How It Works

1. **User enters name** in web interface
2. **JavaScript publishes** name to `/set_map_name` topic
3. **map_saver_service** receives and sanitizes name
4. **Service call** triggers map save with custom name
5. **Files created** with custom name prefix

### ROS2 Topic

```bash
# Topic used for custom names
/set_map_name

# Message type
std_msgs/msg/String

# Publish custom name from command line (for testing)
ros2 topic pub /set_map_name std_msgs/msg/String "{data: 'office_floor1'}" --once

# Then call save service
ros2 service call /save_current_map std_srvs/srv/Trigger
```

---

## 🐛 Troubleshooting

### Problem: Name Not Saved
**Symptom:** Custom name ignored, still uses timestamp

**Solutions:**
- Wait 0.2 seconds between setting name and saving
- Check `/set_map_name` topic: `ros2 topic echo /set_map_name`
- Verify map_saver_service is running: `ros2 node list | grep map_saver`

### Problem: "Map already exists" Error
**Symptom:** Cannot save with chosen name

**Solutions:**
- Choose a different name
- Delete/rename existing map:
  ```bash
  cd ~/robit/robit_ws/src/differential_drive_amr/maps
  mv office_floor1 office_floor1_old
  ```

### Problem: Invalid Characters in Name
**Symptom:** Name has underscores instead of what you typed

**Cause:** Automatic sanitization replaced invalid characters

**Solution:** Use only letters, numbers, underscores, and hyphens

---

## 💡 Best Practices

### 1. **Use Descriptive Names**
- Good: `warehouse_loading_bay`
- Bad: `map1`, `test`, `asdf`

### 2. **Include Version/Date if Iterating**
- `office_2025_01_15`
- `warehouse_v2`
- `building_draft`

### 3. **Consistent Naming Convention**
Choose one style and stick to it:
- `snake_case`: `office_floor_1`
- `kebab-case`: `office-floor-1`
- `CamelCase`: `OfficeFloor1` (not recommended)

### 4. **Document in Description**
After saving, edit `waypoints.json` to add description:
```json
{
  "map_name": "office_floor1",
  "description": "Complete office floor 1 map - January 2025",
  ...
}
```

---

## 📊 Examples

### Research Lab
```
lab_main_area
lab_storage_room
lab_equipment_zone
```

### Warehouse
```
warehouse_receiving
warehouse_storage_a
warehouse_storage_b
warehouse_shipping
```

### Multi-Building Campus
```
building_a_floor1
building_a_floor2
building_b_floor1
building_b_floor2
```

---

## 🚀 Quick Reference

```bash
# Build and launch
cd ~/robit/robit_ws
colcon build --packages-select diffdrive_description
source install/setup.bash
ros2 launch diffdrive_description robot_server.launch.py

# Access web interface
http://<ROBOT_IP>:8080

# Save map with custom name:
1. Click "💾 Save Current Map"
2. Enter name: "my_awesome_map"
3. Click "💾 Save Map"

# Result:
maps/my_awesome_map/
  ├── my_awesome_map.yaml
  ├── my_awesome_map.pgm
  └── waypoints.json
```

---

## ✨ Benefits

✅ **Easy Organization** - Find maps by name instead of timestamp
✅ **Professional** - Present maps with meaningful names
✅ **Version Control** - Track iterations with v1, v2, etc.
✅ **Team Collaboration** - Shared understanding of map names
✅ **Flexible** - Use auto-generated names when needed

---

Enjoy naming your maps! 🗺️✨
