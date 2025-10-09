# 🧪 Waypoint Save Testing & Debugging Guide

## ⚠️ **IMPORTANT: Apply Changes First**

Since the code was modified AFTER you launched the robot server and opened the browser, you need to:

### Step 1: Restart Robot Server
```bash
# Stop current server (Ctrl+C in the terminal where it's running)

# Restart it
cd ~/robit/robit_ws
source install/setup.bash
ros2 launch diffdrive_description robot_server.launch.py
```

### Step 2: Hard Refresh Browser
In your web browser:
- **Chrome/Edge**: Press `Ctrl + Shift + R` (or `Cmd + Shift + R` on Mac)
- **Firefox**: Press `Ctrl + F5` (or `Cmd + Shift + R` on Mac)
- **Or**: Clear browser cache completely

This ensures you're using the NEW JavaScript code with waypoint sending.

---

## 🧪 **Test Procedure**

### Test 1: Verify JavaScript Changes Are Loaded

1. Open web interface: `http://<ROBOT_IP>:8080`
2. Press **F12** to open Developer Console
3. Look for the `sendWaypointsToBackend` function:
   - Type in console: `typeof sendWaypointsToBackend`
   - Should return: `"function"`
4. Check if function has debug logs:
   - Type: `sendWaypointsToBackend.toString()`
   - Should contain: `console.log('[DEBUG]')`

**If this fails**: You're still using old cached JavaScript. Clear cache and hard refresh again!

---

### Test 2: Add Waypoints and Check Console

1. Connect to ROS (click Connect button)
2. Start Hardware + SLAM
3. Open browser console (F12)
4. Click "Add Waypoint" button
5. Click on map to select location
6. Fill in waypoint name (e.g., "Test1")
7. Click "Save Waypoint"

**Expected Console Output:**
```
[DEBUG] sendWaypointsToBackend called, currentWaypoints: [{...}]
[DEBUG] Sending waypoints JSON: [{"id":"test1","name":"Test1",...}]
[SUCCESS] Published 1 waypoints to /set_waypoints_data
```

**If you see this**: Frontend is working! ✅

**If you DON'T see this**:
- Check if `sendWaypointsToBackend()` is being called in `saveWaypoint()` function
- View source of control.js to verify changes are there

---

### Test 3: Verify Backend Receives Waypoints

Open a new terminal and monitor the backend:

```bash
# Monitor the topic
ros2 topic echo /set_waypoints_data
```

Now add a waypoint in the web interface.

**Expected Output:**
```yaml
data: '[{"id":"test1","name":"Test1","x":1.5,"y":2.3,"z":0.0,"yaw":0.0,"description":"","type":"user","created_date":"2025-10-09T..."}]'
---
```

**If you see this**: Backend is receiving waypoints! ✅

**If you DON'T see this**:
- Check if ROS bridge is connected
- Check browser console for errors
- Verify topic exists: `ros2 topic list | grep waypoints`

---

### Test 4: Check Backend Logs

Monitor the map_saver_service logs:

```bash
ros2 node list | grep map_saver
# Should show: /map_saver_service

# Check if it's receiving waypoints
# Watch the terminal where robot_server.launch.py is running
```

When you add waypoints, you should see:
```
[INFO] [map_saver_service]: Waypoints data received: 1 waypoints
[INFO] [map_saver_service]: Waypoints data received: 2 waypoints
[INFO] [map_saver_service]: Waypoints data received: 3 waypoints
```

**If you see this**: Backend is storing waypoints! ✅

---

### Test 5: Save Map with Waypoints

1. Add 3-4 waypoints using web interface
2. Check browser console - should see "Published X waypoints" for each one
3. Click "Save Current Map"
4. Enter map name (e.g., "test_waypoints")
5. Click "Save Map"

**Expected:**
- Console should show another "Published X waypoints" message
- After 300ms delay, map save service is called
- Backend logs should show:
  ```
  [INFO] [map_saver_service]: Waypoints data received: 4 waypoints
  [INFO] [map_saver_service]: Using 4 waypoints from frontend
  [INFO] [map_saver_service]: Created waypoints file: .../waypoints.json with 4 waypoints
  [INFO] [map_saver_service]: Map saved successfully as 'test_waypoints' in ...
  ```

---

### Test 6: Verify Saved Waypoints

```bash
# Find the saved map
cd ~/robit/robit_ws/src/differential_drive_amr/maps/
ls -lt  # See latest map folder

# View waypoints file
cat test_waypoints/waypoints.json
```

**Expected:** Should contain all 4 waypoints you added!

```json
{
  "map_name": "test_waypoints",
  "created_date": "2025-10-09T...",
  "last_modified": "2025-10-09T...",
  "waypoints": [
    {
      "id": "test1",
      "name": "Test1",
      "x": 1.5,
      "y": 2.3,
      "z": 0.0,
      "yaw": 0.0,
      "description": "First test point",
      "type": "user",
      "created_date": "2025-10-09T..."
    },
    {
      "id": "test2",
      "name": "Test2",
      ...
    },
    ...
  ]
}
```

**If it only shows the default "Home" waypoint**:
- Backend didn't receive waypoints before save was called
- Increase timeout in `confirmSaveMap()` from 200/300ms to 500ms
- Or there's a timing/race condition issue

---

## 🐛 **Common Issues & Solutions**

### Issue 1: Only Default "Home" Waypoint Saved

**Symptoms:** Waypoints.json only contains:
```json
{
  "waypoints": [
    {
      "id": "home",
      "name": "Home",
      "x": 0.0,
      "y": 0.0,
      ...
    }
  ]
}
```

**Possible Causes:**
1. ❌ Browser using old cached JavaScript (no `sendWaypointsToBackend` function)
2. ❌ Waypoints not being sent before map save
3. ❌ Timing issue - backend clears waypoints before save

**Solutions:**
```bash
# 1. Hard refresh browser (Ctrl+Shift+R)
# 2. Clear browser cache completely
# 3. Verify function exists in console:
#    typeof sendWaypointsToBackend
# 4. Check console for debug messages when adding waypoints
# 5. Increase timeout in confirmSaveMap() to 500ms
```

---

### Issue 2: Console Shows "ROS not connected"

**Symptoms:** Console shows:
```
[ERROR] ROS not connected
```

**Solution:**
- Click "Connect" button in web interface
- Check ROSBridge URL is correct (ws://localhost:9090 or ws://<ROBOT_IP>:9090)
- Verify rosbridge is running: `ros2 node list | grep rosbridge`

---

### Issue 3: No Console Debug Messages

**Symptoms:** No `[DEBUG]` messages in browser console when adding waypoints

**Solutions:**
1. Check if browser console is open (F12)
2. Verify JavaScript file has changes:
   ```bash
   grep -n "console.log.*DEBUG.*sendWaypointsToBackend" \
     ~/robit/robit_ws/src/differential_drive_amr/web_interface/control.js
   ```
   Should return line numbers
3. Hard refresh browser (Ctrl+Shift+R)
4. View page source (Ctrl+U) and check control.js has the changes

---

### Issue 4: Topic Not Receiving Data

**Symptoms:** `ros2 topic echo /set_waypoints_data` shows nothing

**Solutions:**
1. Verify topic exists after adding waypoint:
   ```bash
   ros2 topic list | grep waypoints
   ```
2. Check if frontend published:
   - Browser console should show: `[SUCCESS] Published X waypoints`
3. Check ROSBridge connection:
   ```bash
   ros2 topic list | grep rosbridge
   ```

---

### Issue 5: Backend Not Logging Waypoint Receipt

**Symptoms:** Backend logs don't show "Waypoints data received"

**Solutions:**
1. Check if map_saver_service is running:
   ```bash
   ros2 node list | grep map_saver
   ```
2. Check node info:
   ```bash
   ros2 node info /map_saver_service
   ```
   Should show `/set_waypoints_data` in Subscribers list
3. Restart robot_server.launch.py
4. Check if backend has the fix:
   ```bash
   grep "waypoints_data = json.loads" \
     ~/robit/robit_ws/install/diffdrive_description/lib/diffdrive_description/map_saver_service.py
   ```

---

## 🔍 **Debug Checklist**

Use this checklist to systematically debug:

- [ ] Robot server restarted after code changes
- [ ] Browser hard refreshed (Ctrl+Shift+R)
- [ ] Browser console open (F12)
- [ ] `sendWaypointsToBackend` function exists (type in console)
- [ ] Function contains debug logs (check toString())
- [ ] Connected to ROS (green indicator)
- [ ] Hardware + SLAM started
- [ ] Map is visible in web interface
- [ ] Add waypoint button works
- [ ] Console shows debug messages when adding waypoint
- [ ] `ros2 topic echo /set_waypoints_data` receives data
- [ ] Backend logs show "Waypoints data received"
- [ ] Save map button works
- [ ] Console shows waypoints sent before save
- [ ] Backend logs show "Using X waypoints from frontend"
- [ ] Saved JSON file contains waypoints

---

## 📊 **Expected Data Flow**

```
User adds waypoint
    ↓
saveWaypoint() called
    ↓
currentWaypoints.push(waypoint)
    ↓
sendWaypointsToBackend() called
    ↓
[DEBUG] log in console
    ↓
Publish to /set_waypoints_data
    ↓
[SUCCESS] log in console
    ↓
Backend receives on /set_waypoints_data
    ↓
set_waypoints_callback() called
    ↓
self.waypoints_json = msg.data
    ↓
[INFO] "Waypoints data received: X waypoints"

---

User clicks "Save Map"
    ↓
confirmSaveMap() called
    ↓
sendWaypointsToBackend() called (again)
    ↓
[DEBUG] + [SUCCESS] logs
    ↓
Backend receives latest waypoints
    ↓
setTimeout 200-300ms
    ↓
saveMapNow() called
    ↓
/save_current_map service called
    ↓
Backend save_map_callback()
    ↓
create_waypoints_file() called
    ↓
Check self.waypoints_json
    ↓
IF waypoints_json exists:
    Parse and use waypoints
    [INFO] "Using X waypoints from frontend"
ELSE:
    Use default "Home" waypoint
    [INFO] "No waypoints received"
    ↓
Save to waypoints.json
    ↓
Clear self.waypoints_json
```

---

## 🎯 **Quick Test Command**

Run this complete test sequence:

```bash
# Terminal 1: Launch server
cd ~/robit/robit_ws
source install/setup.bash
ros2 launch diffdrive_description robot_server.launch.py

# Terminal 2: Monitor waypoints topic
ros2 topic echo /set_waypoints_data

# Terminal 3: Monitor saved maps
watch -n 1 "ls -lt ~/robit/robit_ws/src/differential_drive_amr/maps/ | head -n 5"

# Browser:
# 1. Hard refresh (Ctrl+Shift+R)
# 2. Open console (F12)
# 3. Connect to ROS
# 4. Start Hardware + SLAM
# 5. Add 3 waypoints (watch Terminal 2 for data)
# 6. Save map as "final_test"
# 7. Check Terminal 3 for new folder
# 8. Run: cat ~/robit/robit_ws/src/differential_drive_amr/maps/final_test/waypoints.json
```

---

## ✅ **Success Criteria**

Test is successful when:

1. ✅ Browser console shows debug messages when adding waypoints
2. ✅ `ros2 topic echo /set_waypoints_data` shows waypoint data
3. ✅ Backend logs show "Waypoints data received: X waypoints"
4. ✅ Backend logs show "Using X waypoints from frontend"
5. ✅ Saved waypoints.json contains all added waypoints (not just "Home")
6. ✅ Each waypoint has correct x, y, name, description, yaw values

---

## 📞 **Still Not Working?**

If you've followed all steps and it still only saves "Home" waypoint:

1. **Capture full debug output:**
   ```bash
   # Save browser console output to file
   # Right-click in console → Save as...

   # Save backend logs
   ros2 launch diffdrive_description robot_server.launch.py 2>&1 | tee server_logs.txt
   ```

2. **Check timing issue:**
   - Increase timeout in `confirmSaveMap()` from 200/300ms to 1000ms
   - Test again

3. **Manual topic test:**
   ```bash
   # Manually publish waypoints
   ros2 topic pub /set_waypoints_data std_msgs/msg/String \
     'data: "[{\"id\":\"test\",\"name\":\"Test\",\"x\":1.0,\"y\":2.0,\"z\":0.0,\"yaw\":0.0,\"description\":\"manual test\",\"type\":\"user\"}]"' \
     --once

   # Then immediately call save service
   ros2 service call /save_current_map std_srvs/srv/Trigger

   # Check saved waypoints
   ls -lt ~/robit/robit_ws/src/differential_drive_amr/maps/ | head -n 2
   cat ~/robit/robit_ws/src/differential_drive_amr/maps/<latest>/waypoints.json
   ```

4. **Verify installed files match source:**
   ```bash
   diff ~/robit/robit_ws/src/differential_drive_amr/web_interface/control.js \
        ~/robit/robit_ws/install/diffdrive_description/share/diffdrive_description/web_interface/control.js

   # Should show no differences (files are symlinked)
   ```

---

**Good luck! 🍀**

The fix is in place - it's just a matter of ensuring the updated code is running!
