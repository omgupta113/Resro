# 🚀 Quick Start: AMCL Initialization with Waypoints

## ⚡ 30-Second Overview

Initialize AMCL localization at a known position using saved waypoints for instant localization (no waiting for robot to move around).

---

## 📖 3-Step Usage

### Step 1: Launch Robot Server
```bash
cd ~/robit/robit_ws
source install/setup.bash
ros2 launch diffdrive_description robot_server.launch.py
```

### Step 2: Open Web Interface
```
Browser → http://<ROBOT_IP>:8080
```

### Step 3: Start Localization with Initial Pose
1. **Select Map** from dropdown
2. **Select Initial Pose Waypoint** (optional) - appears automatically
3. **Click "Start Localization"**
4. ✅ Robot appears at waypoint position instantly!

---

## 🎯 What This Solves

| Without Initial Pose | With Initial Pose |
|---------------------|-------------------|
| ❌ 30-60 sec to localize | ✅ 1-5 sec to localize |
| ❌ Robot must move around | ✅ Works while stationary |
| ❌ Particles spread everywhere | ✅ Particles concentrated |
| ❌ High CPU usage | ✅ Lower CPU usage |

---

## 🔧 Command Line Usage

### Test Initialization
```bash
ros2 topic pub /initialize_amcl_with_waypoint std_msgs/msg/String \
  "data: '{\"map_name\": \"office_map\", \"waypoint_id\": \"home\"}'" \
  --once
```

### Verify It Worked
```bash
# See initial pose published
ros2 topic echo /initialpose --once

# Check AMCL pose converged
ros2 topic echo /amcl_pose --once
```

---

## 📂 Adding Waypoints to Your Maps

Waypoints are saved automatically when you:
1. Create waypoints in the web interface (click on map)
2. Save the map with waypoints included

Located at: `maps/<map_name>/waypoints.json`

Example:
```json
{
  "map_name": "office",
  "waypoints": [
    {
      "id": "home",
      "name": "Home Position",
      "x": 0.0,
      "y": 0.0,
      "yaw": 0.0
    }
  ]
}
```

---

## 🐛 Quick Troubleshooting

### Initial Pose Not Applied?

```bash
# 1. Check initializer node is running
ros2 node list | grep amcl_initializer
# Should show: /amcl_initializer

# 2. Check AMCL is running
ros2 node list | grep amcl
# Should show: /amcl

# 3. Restart if needed
# Stop localization, wait 5 seconds, start again
```

### Wrong Position?

```bash
# Verify waypoint coordinates
cat ~/robit/robit_ws/install/diffdrive_description/share/diffdrive_description/maps/<MAP_NAME>/waypoints.json
```

---

## 📚 Full Documentation

- **Complete Guide**: `docs/AMCL_INITIALIZATION_GUIDE.md`
- **Technical Details**: `docs/SOLUTION_SUMMARY.md`
- **Main README**: `README.md`

---

## ✅ Success Checklist

- [ ] Build successful: `./BUILD_AND_TEST.sh`
- [ ] Robot server launched
- [ ] Web interface accessible
- [ ] Map selected from dropdown
- [ ] Waypoint selector appears
- [ ] Initial pose waypoint selected
- [ ] Localization started
- [ ] Robot marker at correct position on map
- [ ] AMCL pose topic publishing

---

**That's it!** Your robot now starts localization at known positions instantly. 🎉
