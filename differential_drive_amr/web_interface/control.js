// ROS connection
let ros = null;
let statusSubscriber = null;

// Service clients
let serviceClients = {
    hardware: { start: null, stop: null },
    slam: { start: null, stop: null },
    localization: { start: null, stop: null },
    navigation: { start: null, stop: null }
};

// Map visualization
let mapViewer = null;
let gridClient = null;
let robotMarker = null;
let scanClient = null;
let showScan = true;
let mapCanvas = null;
let mapContext = null;
let mapData = null;
let robotPose = null;

// Map saving and waypoints
let saveMapService = null;
let waypointMode = false;
let currentWaypoints = [];
let waypointClickHandler = null;

// Navigation action client
let navActionClient = null;
let currentNavGoal = null;
let navigationStatus = 'idle'; // idle, navigating, succeeded, failed, cancelled

// Connect to ROS
function connectROS() {
    const url = document.getElementById('rosbridge-url').value;

    if (ros && ros.isConnected) {
        addLog('Already connected to ROS');
        return;
    }

    addLog('Connecting to ' + url);

    ros = new ROSLIB.Ros({
        url: url
    });

    ros.on('connection', function() {
        addLog('✅ Connected to ROS!');
        document.getElementById('connection-status').className = 'connection-status connected';
        document.getElementById('connection-status').innerHTML = '✅ Connected to Robot';

        initializeServices();
        subscribeToStatus();
        initializeMapViewer();
        initializeNavigationClient();
    });

    ros.on('error', function(error) {
        addLog('❌ Error: ' + error);
    });

    ros.on('close', function() {
        addLog('⚠️ Connection closed');
        document.getElementById('connection-status').className = 'connection-status disconnected';
        document.getElementById('connection-status').innerHTML = '❌ Disconnected from Robot';
    });
}

// Initialize service clients
function initializeServices() {
    const subsystems = ['hardware', 'slam', 'localization', 'navigation'];

    subsystems.forEach(function(subsystem) {
        serviceClients[subsystem].start = new ROSLIB.Service({
            ros: ros,
            name: '/start_' + subsystem,
            serviceType: 'std_srvs/srv/Trigger'
        });

        serviceClients[subsystem].stop = new ROSLIB.Service({
            ros: ros,
            name: '/stop_' + subsystem,
            serviceType: 'std_srvs/srv/Trigger'
        });
    });

    addLog('Services initialized');
}

// Subscribe to robot status
function subscribeToStatus() {
    statusSubscriber = new ROSLIB.Topic({
        ros: ros,
        name: '/robot_status',
        messageType: 'std_msgs/msg/String'
    });

    statusSubscriber.subscribe(function(message) {
        try {
            // Parse status string to object
            const statusStr = message.data.replace(/'/g, '"').replace(/True/g, 'true').replace(/False/g, 'false');
            const status = JSON.parse(statusStr);
            updateStatusIndicators(status);
        } catch (e) {
            console.error('Error parsing status:', e);
        }
    });
}

// Update status indicators
function updateStatusIndicators(status) {
    Object.keys(status).forEach(function(subsystem) {
        const indicator = document.getElementById(subsystem + '-status');
        if (indicator) {
            if (status[subsystem]) {
                indicator.className = 'status-indicator status-running';
            } else {
                indicator.className = 'status-indicator status-stopped';
            }
        }
    });

    // Show/hide AMCL re-initialization section based on localization status
    var amclReinitSection = document.getElementById('amcl-reinit-section');
    if (amclReinitSection) {
        if (status['localization']) {
            // Localization is running - show the re-init section
            // Only update if it was previously hidden (avoid spam logging)
            if (amclReinitSection.style.display === 'none') {
                amclReinitSection.style.display = 'block';
                // Populate the reinit waypoint selector with current map's waypoints
                updateReinitWaypointSelector();
            }
        } else {
            // Localization stopped - hide the re-init section
            amclReinitSection.style.display = 'none';
        }
    }
}

// Start subsystem
function startSubsystem(subsystem) {
    if (!ros || !ros.isConnected) {
        addLog('❌ Not connected to ROS');
        return;
    }

    addLog('Starting ' + subsystem + '...');

    const request = new ROSLIB.ServiceRequest({});

    serviceClients[subsystem].start.callService(request, function(result) {
        if (result.success) {
            addLog('✅ ' + result.message);
        } else {
            addLog('❌ ' + result.message);
        }
    }, function(error) {
        addLog('❌ Service call failed: ' + error);
    });
}

// Stop subsystem
function stopSubsystem(subsystem) {
    if (!ros || !ros.isConnected) {
        addLog('❌ Not connected to ROS');
        return;
    }

    addLog('Stopping ' + subsystem + '...');

    const request = new ROSLIB.ServiceRequest({});

    serviceClients[subsystem].stop.callService(request, function(result) {
        if (result.success) {
            addLog('✅ ' + result.message);
        } else {
            addLog('❌ ' + result.message);
        }
    }, function(error) {
        addLog('❌ Service call failed: ' + error);
    });
}

// Add log entry
function addLog(message) {
    const logDiv = document.getElementById('status-log');
    const timestamp = new Date().toLocaleTimeString();
    const logEntry = document.createElement('p');
    logEntry.textContent = '[' + timestamp + '] ' + message;
    logDiv.appendChild(logEntry);
    logDiv.scrollTop = logDiv.scrollHeight;
}

// Initialize map viewer with pure Canvas API (no ROS2D dependency)
function initializeMapViewer() {
    if (!ros || !ros.isConnected) {
        addLog('❌ Cannot initialize map: Not connected to ROS');
        return;
    }

    addLog('📍 Initializing map viewer...');

    // Create canvas element
    var container = document.getElementById('map-viewer');
    mapCanvas = document.createElement('canvas');
    mapCanvas.width = container.offsetWidth;
    mapCanvas.height = 500;
    mapCanvas.style.width = '100%';
    mapCanvas.style.height = '500px';
    container.appendChild(mapCanvas);
    mapContext = mapCanvas.getContext('2d');

    addLog('✅ Map canvas created');

    // Subscribe to map topic with QoS compatible with both SLAM and localization
    // Try with transient_local first (for localization), fallback to default (for SLAM)

    function subscribeToMap(useTransientLocal) {
        try {
            var mapListenerConfig = {
                ros: ros,
                name: '/map',
                messageType: 'nav_msgs/msg/OccupancyGrid'
            };

            // Add QoS only if requested and supported
            if (useTransientLocal && typeof ROSLIB.Topic.prototype.advertise !== 'undefined') {
                mapListenerConfig.qos = {
                    durability: 'transient_local',
                    reliability: 'reliable',
                    depth: 10
                };
                addLog('📡 Subscribing to /map topic (QoS: transient_local)...');
            } else {
                addLog('📡 Subscribing to /map topic (default QoS)...');
            }

            var mapListener = new ROSLIB.Topic(mapListenerConfig);

            mapListener.subscribe(function(message) {
                mapData = message;
                addLog('🗺️ Map received: ' + message.info.width + 'x' + message.info.height + ' (resolution: ' + message.info.resolution + 'm)');
                console.log('Map data:', message);
                drawMap();
            });

            return true;
        } catch (error) {
            console.error('Failed to subscribe with ' + (useTransientLocal ? 'transient_local' : 'default') + ' QoS:', error);
            return false;
        }
    }

    // Try transient_local first (for localization), fallback to default (for SLAM)
    if (!subscribeToMap(true)) {
        addLog('⚠️ Falling back to default QoS...');
        subscribeToMap(false);
    }

    // Subscribe to robot pose from AMCL (localization mode)
    var amclPoseListener = new ROSLIB.Topic({
        ros: ros,
        name: '/amcl_pose',
        messageType: 'geometry_msgs/msg/PoseWithCovarianceStamped'
    });

    amclPoseListener.subscribe(function(message) {
        robotPose = message.pose.pose;
        console.log('AMCL Pose received:', robotPose);
        addLog('📍 Robot pose updated (AMCL)');
        drawMap();
    });

    // Subscribe to robot pose from SLAM (mapping mode)
    var slamPoseListener = new ROSLIB.Topic({
        ros: ros,
        name: '/pose',
        messageType: 'geometry_msgs/msg/PoseWithCovarianceStamped'
    });

    slamPoseListener.subscribe(function(message) {
        robotPose = message.pose.pose;
        console.log('SLAM Pose received:', robotPose);
        addLog('📍 Robot pose updated (SLAM)');
        drawMap();
    });

    // Use TF listener for robot pose (works for both SLAM and localization)
    try {
        var tfClient = new ROSLIB.TFClient({
            ros: ros,
            fixedFrame: 'map',
            angularThres: 0.01,
            transThres: 0.01,
            rate: 10.0
        });

        tfClient.subscribe('base_footprint', function(tf) {
            robotPose = {
                position: {
                    x: tf.translation.x,
                    y: tf.translation.y,
                    z: tf.translation.z
                },
                orientation: {
                    x: tf.rotation.x,
                    y: tf.rotation.y,
                    z: tf.rotation.z,
                    w: tf.rotation.w
                }
            };
            console.log('TF Pose received:', robotPose);
            addLog('🤖 Robot position: x=' + robotPose.position.x.toFixed(2) + ', y=' + robotPose.position.y.toFixed(2));
            drawMap();
        });

        addLog('🎯 Listening for robot pose via TF transforms...');
    } catch (error) {
        addLog('⚠️ TF listener error: ' + error.message);
        console.error('TF listener error:', error);
    }

    // Fallback: Subscribe directly to /tf topic
    var tfListener = new ROSLIB.Topic({
        ros: ros,
        name: '/tf',
        messageType: 'tf2_msgs/msg/TFMessage'
    });

    tfListener.subscribe(function(message) {
        // Look for map -> base_footprint transform
        for (var i = 0; i < message.transforms.length; i++) {
            var t = message.transforms[i];
            if (t.header.frame_id === 'map' && t.child_frame_id === 'base_footprint') {
                robotPose = {
                    position: {
                        x: t.transform.translation.x,
                        y: t.transform.translation.y,
                        z: t.transform.translation.z
                    },
                    orientation: {
                        x: t.transform.rotation.x,
                        y: t.transform.rotation.y,
                        z: t.transform.rotation.z,
                        w: t.transform.rotation.w
                    }
                };
                console.log('Direct TF received:', robotPose);
                drawMap();
                break;
            }
        }
    });

    addLog('✅ Map viewer initialized');
    addLog('📡 Subscribed to /tf topic for robot pose');
}

// Draw map and robot on canvas
function drawMap() {
    if (!mapData || !mapCanvas || !mapContext) {
        console.log('drawMap skipped - missing data:', {
            mapData: !!mapData,
            mapCanvas: !!mapCanvas,
            mapContext: !!mapContext
        });
        return;
    }

    var width = mapData.info.width;
    var height = mapData.info.height;
    var resolution = mapData.info.resolution;
    var origin = mapData.info.origin;

    console.log('Drawing map:', {
        width: width,
        height: height,
        resolution: resolution,
        origin: origin,
        robotPose: robotPose
    });

    // Create image data
    var imageData = mapContext.createImageData(width, height);

    // Convert occupancy grid to image
    // Occupancy grid is stored row-major, starting from (0,0) at bottom-left
    for (var y = 0; y < height; y++) {
        for (var x = 0; x < width; x++) {
            var gridIndex = (height - 1 - y) * width + x; // Flip Y-axis for proper orientation
            var value = mapData.data[gridIndex];
            var color;

            if (value === -1) {
                // Unknown
                color = 128;
            } else if (value === 0) {
                // Free space
                color = 255;
            } else {
                // Occupied
                color = 0;
            }

            var pixelIndex = (y * width + x) * 4;
            imageData.data[pixelIndex] = color;     // R
            imageData.data[pixelIndex + 1] = color; // G
            imageData.data[pixelIndex + 2] = color; // B
            imageData.data[pixelIndex + 3] = 255;   // A
        }
    }

    // Clear canvas
    mapContext.fillStyle = '#1a1a1a';
    mapContext.fillRect(0, 0, mapCanvas.width, mapCanvas.height);

    // Calculate scaling to fit canvas
    var scaleX = mapCanvas.width / width;
    var scaleY = mapCanvas.height / height;
    var scale = Math.min(scaleX, scaleY);

    // Center the map
    var offsetX = (mapCanvas.width - width * scale) / 2;
    var offsetY = (mapCanvas.height - height * scale) / 2;

    // Draw map
    var tempCanvas = document.createElement('canvas');
    tempCanvas.width = width;
    tempCanvas.height = height;
    var tempContext = tempCanvas.getContext('2d');
    tempContext.putImageData(imageData, 0, 0);

    mapContext.save();
    mapContext.translate(offsetX, offsetY);
    mapContext.scale(scale, scale);
    mapContext.drawImage(tempCanvas, 0, 0);
    mapContext.restore();

    // Draw robot if we have pose
    if (robotPose) {
        console.log('Drawing robot with pose:', robotPose);
        drawRobot(robotPose, origin, resolution, scale, offsetX, offsetY, width, height);
    } else {
        console.log('No robot pose available yet');
    }

    // Draw waypoints if available
    if (currentWaypoints.length > 0) {
        drawWaypoints(width, height, resolution, origin, scale, offsetX, offsetY);
    }
}

// Draw robot on map
function drawRobot(pose, origin, resolution, scale, offsetX, offsetY, width, height) {
    console.log('drawRobot called with:', {
        pose: pose,
        origin: origin,
        resolution: resolution,
        scale: scale,
        offsetX: offsetX,
        offsetY: offsetY,
        mapWidth: width,
        mapHeight: height
    });

    // Convert world coordinates (meters) to map grid coordinates (pixels)
    var mapX = (pose.position.x - origin.position.x) / resolution;
    var mapY = (pose.position.y - origin.position.y) / resolution;

    console.log('Map grid coordinates:', { mapX: mapX, mapY: mapY });

    // Convert map coordinates to canvas coordinates
    // Note: Canvas Y increases downward, but map Y increases upward
    var canvasX = mapX * scale + offsetX;
    var canvasY = (height - mapY) * scale + offsetY;

    console.log('Canvas coordinates:', {
        canvasX: canvasX,
        canvasY: canvasY,
        canvasWidth: mapCanvas.width,
        canvasHeight: mapCanvas.height
    });

    // Get yaw from quaternion (rotation around Z-axis in ROS)
    var q = pose.orientation;
    var yaw = Math.atan2(2.0 * (q.w * q.z + q.x * q.y), 1.0 - 2.0 * (q.y * q.y + q.z * q.z));

    console.log('Robot yaw:', yaw, 'degrees:', yaw * 180 / Math.PI);

    // Draw robot as triangle pointing in direction of travel
    mapContext.save();
    mapContext.translate(canvasX, canvasY);

    // Rotate for yaw (negate because canvas Y is flipped)
    mapContext.rotate(-yaw);

    var size = 20; // Triangle size for visibility
    mapContext.fillStyle = '#ff0000';
    mapContext.beginPath();
    mapContext.moveTo(size, 0);           // Point forward
    mapContext.lineTo(-size/2, -size/2);  // Back-left
    mapContext.lineTo(-size/2, size/2);   // Back-right
    mapContext.closePath();
    mapContext.fill();

    // Draw white outline for better visibility
    mapContext.strokeStyle = '#ffffff';
    mapContext.lineWidth = 3;
    mapContext.stroke();

    // Draw direction indicator (small line)
    mapContext.beginPath();
    mapContext.moveTo(0, 0);
    mapContext.lineTo(size + 5, 0);
    mapContext.strokeStyle = '#00ff00';
    mapContext.lineWidth = 2;
    mapContext.stroke();

    mapContext.restore();

    // Draw robot pose text overlay
    mapContext.save();
    mapContext.fillStyle = '#00ff00';
    mapContext.font = 'bold 14px monospace';
    mapContext.shadowColor = 'black';
    mapContext.shadowBlur = 4;
    mapContext.fillText('Robot Pose:', 10, 20);
    mapContext.fillText('X: ' + pose.position.x.toFixed(2) + ' m', 10, 40);
    mapContext.fillText('Y: ' + pose.position.y.toFixed(2) + ' m', 10, 60);
    mapContext.fillText('Yaw: ' + (yaw * 180 / Math.PI).toFixed(1) + '°', 10, 80);
    mapContext.restore();

    console.log('✅ Robot drawn successfully at canvas(' + canvasX.toFixed(1) + ', ' + canvasY.toFixed(1) + ')');
}

// Reset map view to default
function resetMapView() {
    if (mapData) {
        drawMap();
        addLog('🔄 Map view reset');
    }
}

// Toggle laser scan overlay
function toggleScanOverlay() {
    showScan = !showScan;
    addLog(showScan ? '✅ Laser scan overlay enabled' : '🔴 Laser scan overlay disabled');
    // TODO: Implement laser scan drawing if needed
}

// Auto-connect on page load (optional)
// window.onload = function() {
//     setTimeout(connectROS, 1000);
// };

// ============================================
// MAP SAVING FUNCTIONALITY
// ============================================

function showSaveMapDialog() {
    if (!ros || !ros.isConnected) {
        addLog('❌ Not connected to ROS');
        alert('Please connect to ROS first');
        return;
    }

    if (!mapData) {
        addLog('❌ No map data available');
        alert('No map available. Start SLAM or localization first.');
        return;
    }

    // Show the save map form
    document.getElementById('save-map-form').style.display = 'block';
    document.getElementById('map-name-input').value = '';
    document.getElementById('map-name-input').focus();
}

function cancelSaveMap() {
    document.getElementById('save-map-form').style.display = 'none';
    document.getElementById('map-name-input').value = '';
}

function confirmSaveMap() {
    var customName = document.getElementById('map-name-input').value.trim();

    // Create service client if not exists
    if (!saveMapService) {
        saveMapService = new ROSLIB.Service({
            ros: ros,
            name: '/save_map',
            serviceType: 'diffdrive_description/srv/SaveMap'
        });
    }

    // Prepare waypoints JSON string
    var waypointsJSON = '';
    if (currentWaypoints.length > 0) {
        waypointsJSON = JSON.stringify(currentWaypoints);
        addLog('📌 Including ' + currentWaypoints.length + ' waypoints in map save');
    }

    // Prepare service request with all data
    var request = new ROSLIB.ServiceRequest({
        map_name: customName || '',  // Empty string for auto-generated name
        waypoints_json: waypointsJSON
    });

    if (customName) {
        addLog('💾 Saving map as: ' + customName);
    } else {
        addLog('💾 Saving map with auto-generated name...');
    }

    // Call service (single atomic call - no race conditions!)
    saveMapService.callService(request, function(result) {
        if (result.success) {
            addLog('✅ ' + result.message);
            addLog('📂 Saved to: ' + result.saved_map_path);
            alert('Map saved successfully!\n\n' +
                  'Map name: ' + result.saved_map_name + '\n' +
                  'Location: ' + result.saved_map_path);

            // Clear waypoints after successful save
            currentWaypoints = [];
            updateWaypointList();

            // Reload available maps
            loadAvailableMaps();
        } else {
            addLog('❌ ' + result.message);
            alert('Failed to save map:\n' + result.message);
        }
    }, function(error) {
        addLog('❌ Service call failed: ' + error);
        alert('Failed to call map save service:\n' + error);
    });

    // Hide form
    document.getElementById('save-map-form').style.display = 'none';
    document.getElementById('map-name-input').value = '';
}

// ============================================
// WAYPOINT MANAGEMENT FUNCTIONALITY
// ============================================

function toggleWaypointMode() {
    waypointMode = !waypointMode;
    var btn = document.getElementById('waypoint-mode-btn');

    if (waypointMode) {
        btn.style.background = '#ff9800';
        btn.textContent = '🎯 Click on Map to Set Location';
        addLog('📌 Waypoint mode enabled - Click on map to select location');

        // Add click listener to map canvas
        if (mapCanvas) {
            waypointClickHandler = function(event) {
                handleMapClick(event);
            };
            mapCanvas.addEventListener('click', waypointClickHandler);
            mapCanvas.style.cursor = 'crosshair';
        }
    } else {
        btn.style.background = '#28a745';
        btn.textContent = '📌 Add Waypoint (Click on Map)';
        addLog('Waypoint mode disabled');

        // Remove click listener
        if (mapCanvas && waypointClickHandler) {
            mapCanvas.removeEventListener('click', waypointClickHandler);
            mapCanvas.style.cursor = 'default';
        }

        // Hide form
        document.getElementById('waypoint-form').style.display = 'none';
    }
}

function handleMapClick(event) {
    if (!waypointMode || !mapData) return;

    var rect = mapCanvas.getBoundingClientRect();
    var canvasX = event.clientX - rect.left;
    var canvasY = event.clientY - rect.top;

    // Convert canvas coordinates back to world coordinates
    var width = mapData.info.width;
    var height = mapData.info.height;
    var resolution = mapData.info.resolution;
    var origin = mapData.info.origin;

    var scaleX = mapCanvas.width / width;
    var scaleY = mapCanvas.height / height;
    var scale = Math.min(scaleX, scaleY);

    var offsetX = (mapCanvas.width - width * scale) / 2;
    var offsetY = (mapCanvas.height - height * scale) / 2;

    // Reverse the transformation
    var mapPixelX = (canvasX - offsetX) / scale;
    var mapPixelY = height - (canvasY - offsetY) / scale;

    // Convert to world coordinates
    var worldX = mapPixelX * resolution + origin.position.x;
    var worldY = mapPixelY * resolution + origin.position.y;

    console.log('Clicked world coordinates:', worldX, worldY);

    // Show form with coordinates
    document.getElementById('waypoint-form').style.display = 'block';
    document.getElementById('waypoint-x').value = worldX.toFixed(3);
    document.getElementById('waypoint-y').value = worldY.toFixed(3);
    document.getElementById('waypoint-name').focus();

    addLog('📍 Location selected: X=' + worldX.toFixed(2) + ', Y=' + worldY.toFixed(2));
}

function saveWaypoint() {
    var name = document.getElementById('waypoint-name').value.trim();
    var desc = document.getElementById('waypoint-desc').value.trim();
    var x = parseFloat(document.getElementById('waypoint-x').value);
    var y = parseFloat(document.getElementById('waypoint-y').value);
    var yaw = parseFloat(document.getElementById('waypoint-yaw').value) || 0.0;

    if (!name) {
        alert('Please enter a waypoint name');
        return;
    }

    if (isNaN(x) || isNaN(y)) {
        alert('Invalid coordinates. Please click on the map first.');
        return;
    }

    var waypoint = {
        id: name.toLowerCase().replace(/\s+/g, '_'),
        name: name,
        x: x,
        y: y,
        z: 0.0,
        yaw: yaw,
        description: desc || '',
        type: 'user',
        created_date: new Date().toISOString()
    };

    currentWaypoints.push(waypoint);

    addLog('✅ Waypoint saved: ' + name + ' at (' + x.toFixed(2) + ', ' + y.toFixed(2) + ')');
    alert('Waypoint "' + name + '" saved successfully!\n\nRemember to save the map to persist waypoints.');

    // Clear form
    document.getElementById('waypoint-name').value = '';
    document.getElementById('waypoint-desc').value = '';
    document.getElementById('waypoint-x').value = '';
    document.getElementById('waypoint-y').value = '';
    document.getElementById('waypoint-yaw').value = '0.0';
    document.getElementById('waypoint-form').style.display = 'none';

    // Disable waypoint mode
    waypointMode = false;
    toggleWaypointMode();

    // Update waypoint list display
    updateWaypointList();

    // Redraw map with waypoints
    drawMap();
}

function cancelWaypoint() {
    document.getElementById('waypoint-form').style.display = 'none';
    document.getElementById('waypoint-name').value = '';
    document.getElementById('waypoint-desc').value = '';
    document.getElementById('waypoint-x').value = '';
    document.getElementById('waypoint-y').value = '';
    document.getElementById('waypoint-yaw').value = '0.0';
}

function showWaypointList() {
    updateWaypointList();
    var listDiv = document.getElementById('waypoint-list');
    if (listDiv.style.display === 'none' || listDiv.innerHTML === '') {
        listDiv.style.display = 'block';
    } else {
        listDiv.style.display = 'none';
    }
}

function updateWaypointList() {
    var listDiv = document.getElementById('waypoint-list');

    if (currentWaypoints.length === 0) {
        listDiv.innerHTML = '<p style="color: #666; padding: 10px;">No waypoints saved yet. Click "Add Waypoint" to create one.</p>';
        return;
    }

    var html = '<div style="background: white; border-radius: 8px; padding: 10px;">';
    html += '<h4 style="margin-top: 0;">Saved Waypoints (' + currentWaypoints.length + ')</h4>';

    currentWaypoints.forEach(function(wp, index) {
        html += '<div style="border-bottom: 1px solid #eee; padding: 8px; display: flex; justify-content: space-between; align-items: center;">';
        html += '<div>';
        html += '<strong style="color: #333;">' + wp.name + '</strong><br>';
        html += '<small style="color: #666;">X: ' + wp.x.toFixed(2) + ', Y: ' + wp.y.toFixed(2) + ', Yaw: ' + wp.yaw.toFixed(2) + '</small>';
        if (wp.description) {
            html += '<br><small style="color: #999;">' + wp.description + '</small>';
        }
        html += '</div>';
        html += '<div>';
        html += '<button onclick="navigateToWaypoint(' + index + ')" style="padding: 5px 10px; background: #007bff; color: white; border: none; border-radius: 4px; margin-right: 5px; cursor: pointer;">Go</button>';
        html += '<button onclick="deleteWaypoint(' + index + ')" style="padding: 5px 10px; background: #dc3545; color: white; border: none; border-radius: 4px; cursor: pointer;">Delete</button>';
        html += '</div>';
        html += '</div>';
    });

    html += '</div>';
    listDiv.innerHTML = html;
    listDiv.style.display = 'block';
}

function deleteWaypoint(index) {
    var wp = currentWaypoints[index];
    if (confirm('Delete waypoint "' + wp.name + '"?')) {
        currentWaypoints.splice(index, 1);
        addLog('🗑️ Deleted waypoint: ' + wp.name);

        updateWaypointList();
        drawMap();
    }
}

function navigateToWaypoint(index) {
    var wp = currentWaypoints[index];
    addLog('🎯 Navigating to waypoint: ' + wp.name);
    sendNavigationGoal(wp);
}

// NOTE: sendWaypointsToBackend() function removed!
// Waypoints are now sent directly in the SaveMap service request.
// No more race conditions or timeouts needed!

// ============================================
// DRAW WAYPOINTS ON MAP
// ============================================

function drawWaypoints(width, height, resolution, origin, scale, offsetX, offsetY) {
    if (!mapContext || currentWaypoints.length === 0) return;

    currentWaypoints.forEach(function(wp) {
        // Convert world coordinates to canvas coordinates
        var mapX = (wp.x - origin.position.x) / resolution;
        var mapY = (wp.y - origin.position.y) / resolution;

        var canvasX = mapX * scale + offsetX;
        var canvasY = (height - mapY) * scale + offsetY;

        // Draw waypoint marker
        mapContext.save();
        mapContext.translate(canvasX, canvasY);

        // Draw pin/marker
        mapContext.fillStyle = '#0080ff';
        mapContext.strokeStyle = '#ffffff';
        mapContext.lineWidth = 2;

        mapContext.beginPath();
        mapContext.arc(0, 0, 8, 0, Math.PI * 2);
        mapContext.fill();
        mapContext.stroke();

        // Draw waypoint name
        mapContext.fillStyle = '#000000';
        mapContext.font = 'bold 12px Arial';
        mapContext.textAlign = 'center';
        mapContext.fillText(wp.name, 0, -15);

        mapContext.restore();
    });
}

// ============================================
// MAP SELECTION AND LOCALIZATION
// ============================================

let availableMaps = [];
let listMapsService = null;
let loadedMapWaypoints = [];
let initAmclTopic = null;

function loadAvailableMaps() {
    console.log('[DEBUG] Loading available maps...');

    if (!ros || !ros.isConnected) {
        addLog('⚠️ Cannot load maps: ROS not connected');
        alert('Please connect to ROS first');
        return;
    }

    // Create service client if not exists
    if (!listMapsService) {
        listMapsService = new ROSLIB.Service({
            ros: ros,
            name: '/list_maps',
            serviceType: 'diffdrive_description/srv/ListMaps'
        });
    }

    // Call service - response contains maps_json directly!
    var request = new ROSLIB.ServiceRequest({});
    listMapsService.callService(request, function(result) {
        if (result.success) {
            try {
                var database = JSON.parse(result.maps_json);
                availableMaps = database.maps || [];

                // Populate dropdown
                var selector = document.getElementById('map-selector');
                selector.innerHTML = '<option value="">-- Choose a map --</option>';

                availableMaps.forEach(function(map) {
                    var option = document.createElement('option');
                    option.value = map.name;
                    option.textContent = map.name + ' (' + map.created_date.substring(0, 10) + ')';
                    option.dataset.path = map.path + '/' + map.yaml_file;
                    selector.appendChild(option);
                });

                addLog('✅ Loaded ' + availableMaps.length + ' maps');
                console.log('[SUCCESS] Loaded maps:', availableMaps);
            } catch (e) {
                addLog('❌ Failed to parse maps list: ' + e.message);
                console.error('[ERROR] Failed to parse maps:', e);
            }
        } else {
            addLog('❌ ' + result.message);
            alert(result.message);
        }
    }, function(error) {
        addLog('❌ Failed to call list maps service: ' + error);
        console.error('[ERROR] Service call failed:', error);
    });
}

function onMapSelected() {
    var selector = document.getElementById('map-selector');
    var selectedMapName = selector.value;

    if (!selectedMapName) {
        document.getElementById('initial-pose-section').style.display = 'none';
        return;
    }

    // Auto-load waypoints when map is selected
    loadSelectedMapWaypoints();
}

function loadSelectedMapWaypoints() {
    var selector = document.getElementById('map-selector');
    var selectedMapName = selector.value;

    if (!selectedMapName) {
        addLog('⚠️ No map selected');
        return;
    }

    if (!ros || !ros.isConnected) {
        alert('ROS not connected!');
        return;
    }

    console.log('[DEBUG] Requesting waypoints for map:', selectedMapName);
    addLog('📍 Loading waypoints for map: ' + selectedMapName);

    // Create service client
    var getWaypointsService = new ROSLIB.Service({
        ros: ros,
        name: '/get_map_waypoints',
        serviceType: 'diffdrive_description/srv/GetMapWaypoints'
    });

    // Prepare service request
    var request = new ROSLIB.ServiceRequest({
        map_name: selectedMapName
    });

    // Call service - response contains waypoints_json directly!
    getWaypointsService.callService(request, function(result) {
        if (result.success) {
            try {
                var waypointsData = JSON.parse(result.waypoints_json);
                loadedMapWaypoints = waypointsData.waypoints || [];

                addLog('✅ Loaded ' + loadedMapWaypoints.length + ' waypoints from map');
                console.log('[SUCCESS] Loaded waypoints:', loadedMapWaypoints);

                // Populate waypoint selector for initial pose
                populateWaypointSelector();

                // Display waypoints in the list with navigation buttons
                displayLoadedWaypoints();
            } catch (e) {
                addLog('❌ Failed to parse waypoints: ' + e.message);
                console.error('[ERROR] Failed to parse waypoints:', e);
                console.error('[ERROR] Raw data:', result.waypoints_json);
            }
        } else {
            addLog('❌ ' + result.message);
            console.error('[ERROR] Service call failed:', result.message);
        }
    }, function(error) {
        addLog('❌ Failed to call get waypoints service: ' + error);
        console.error('[ERROR] Service call failed:', error);
    });
}

function populateWaypointSelector() {
    var waypointSelector = document.getElementById('waypoint-selector');

    // Check if element exists (may not exist in older HTML versions)
    if (!waypointSelector) {
        console.warn('waypoint-selector element not found in HTML');
        addLog('⚠️ Waypoint selector not available (update index.html)');
        return;
    }

    waypointSelector.innerHTML = '<option value="">-- Let AMCL localize (default) --</option>';

    if (loadedMapWaypoints.length > 0) {
        loadedMapWaypoints.forEach(function(wp) {
            var option = document.createElement('option');
            option.value = wp.id;
            option.textContent = wp.name + ' (' + wp.x.toFixed(2) + ', ' + wp.y.toFixed(2) + ')';
            waypointSelector.appendChild(option);
        });

        // Show the initial pose section
        var initialPoseSection = document.getElementById('initial-pose-section');
        if (initialPoseSection) {
            initialPoseSection.style.display = 'block';
        }
        addLog('📌 ' + loadedMapWaypoints.length + ' waypoints available for initial pose');
    } else {
        var initialPoseSection = document.getElementById('initial-pose-section');
        if (initialPoseSection) {
            initialPoseSection.style.display = 'none';
        }
        addLog('ℹ️ No waypoints in this map - AMCL will localize from scratch');
    }
}

function displayLoadedWaypoints() {
    if (loadedMapWaypoints.length === 0) {
        addLog('ℹ️ No waypoints found in this map');
        return;
    }

    // Update the waypoint list display
    var listDiv = document.getElementById('waypoint-list');
    if (!listDiv) return;

    var html = '<div style="background: #e3f2fd; border-radius: 8px; padding: 10px; margin-top: 10px;">';
    html += '<h4 style="margin-top: 0; color: #1976d2;">📍 Loaded Waypoints from Map (' + loadedMapWaypoints.length + ')</h4>';

    loadedMapWaypoints.forEach(function(wp, index) {
        html += '<div style="border-bottom: 1px solid #90caf9; padding: 8px; display: flex; justify-content: space-between; align-items: center;">';
        html += '<div>';
        html += '<strong style="color: #0d47a1;">' + wp.name + '</strong><br>';
        html += '<small style="color: #424242;">X: ' + wp.x.toFixed(2) + ', Y: ' + wp.y.toFixed(2) + ', Yaw: ' + wp.yaw.toFixed(2) + '</small>';
        if (wp.description) {
            html += '<br><small style="color: #616161;">' + wp.description + '</small>';
        }
        html += '</div>';
        html += '<div>';
        html += '<button onclick="navigateToLoadedWaypoint(' + index + ')" style="padding: 5px 10px; background: #1976d2; color: white; border: none; border-radius: 4px; cursor: pointer;">Go</button>';
        html += '</div>';
        html += '</div>';
    });

    html += '</div>';
    listDiv.innerHTML = html + '<hr>' + listDiv.innerHTML;
    listDiv.style.display = 'block';
}

function navigateToLoadedWaypoint(index) {
    var wp = loadedMapWaypoints[index];
    addLog('🎯 Navigating to loaded waypoint: ' + wp.name);
    sendNavigationGoal(wp);
}

function startLocalizationWithMap() {
    var selector = document.getElementById('map-selector');
    var selectedMapName = selector.value;
    var selectedOption = selector.options[selector.selectedIndex];

    if (!selectedMapName) {
        alert('Please select a map first!');
        addLog('❌ No map selected for localization');
        return;
    }

    var mapPath = selectedOption.dataset.path;
    console.log('[DEBUG] Starting localization with map:', mapPath);
    addLog('🗺️ Starting localization with map: ' + selectedMapName);

    // IMPORTANT: Stop SLAM first if it's running (prevents conflicts)
    addLog('⚠️ Stopping SLAM (if running) to prevent /map topic conflicts...');
    stopSubsystem('slam');

    // Wait for SLAM to stop
    setTimeout(function() {
        // Publish selected map to backend
        var mapSelectionTopic = new ROSLIB.Topic({
            ros: ros,
            name: '/selected_map_for_localization',
            messageType: 'std_msgs/msg/String'
        });

        var mapMsg = new ROSLIB.Message({
            data: mapPath
        });

        mapSelectionTopic.publish(mapMsg);
        console.log('[SUCCESS] Published selected map path:', mapPath);

        // Check if an initial pose waypoint is selected
        var waypointSelector = document.getElementById('waypoint-selector');
        var selectedWaypointId = waypointSelector ? waypointSelector.value : '';

        // Wait a moment for backend to receive map selection
        setTimeout(function() {
            // Start localization
            addLog('🚀 Starting localization subsystem...');
            startSubsystem('localization');

            // If a waypoint is selected, initialize AMCL with it after a delay
            if (selectedWaypointId) {
                addLog('📍 Initializing AMCL with waypoint: ' + selectedWaypointId);
                setTimeout(function() {
                    initializeAmclWithWaypoint(selectedMapName, selectedWaypointId);
                }, 5000);  // Wait 5 seconds for AMCL to start
            } else {
                addLog('ℹ️ AMCL will localize from scratch (no initial pose specified)');
            }
        }, 500);
    }, 2000);  // Wait 2 seconds for SLAM to stop
}

function initializeAmclWithWaypoint(mapName, waypointId) {
    if (!ros || !ros.isConnected) {
        addLog('❌ Cannot initialize AMCL: ROS not connected');
        return;
    }

    // Create topic if not exists
    if (!initAmclTopic) {
        initAmclTopic = new ROSLIB.Topic({
            ros: ros,
            name: '/initialize_amcl_with_waypoint',
            messageType: 'std_msgs/msg/String'
        });
    }

    // Create initialization request
    var initData = {
        map_name: mapName,
        waypoint_id: waypointId
    };

    var msg = new ROSLIB.Message({
        data: JSON.stringify(initData)
    });

    // Publish initialization request
    initAmclTopic.publish(msg);
    console.log('[SUCCESS] Published AMCL initialization request:', initData);
    addLog('✅ AMCL initialization request sent for waypoint: ' + waypointId);
}

// Auto-load maps when connected
var originalConnectROS = connectROS;
connectROS = function() {
    originalConnectROS();

    // Wait for connection to establish
    setTimeout(function() {
        if (ros && ros.isConnected) {
            loadAvailableMaps();
        }
    }, 1000);
};

// ============================================
// AMCL RE-INITIALIZATION (AFTER LOCALIZATION STARTED)
// ============================================

function updateReinitWaypointSelector() {
    var reinitSelector = document.getElementById('reinit-waypoint-selector');

    if (!reinitSelector) {
        console.warn('reinit-waypoint-selector element not found');
        return;
    }

    // Clear existing options
    reinitSelector.innerHTML = '<option value="">-- Select a waypoint --</option>';

    // Populate with loaded waypoints from current map
    if (loadedMapWaypoints.length > 0) {
        loadedMapWaypoints.forEach(function(wp) {
            var option = document.createElement('option');
            option.value = wp.id;
            option.textContent = wp.name + ' (' + wp.x.toFixed(2) + ', ' + wp.y.toFixed(2) + ')';
            reinitSelector.appendChild(option);
        });
        addLog('📌 ' + loadedMapWaypoints.length + ' waypoints available for AMCL re-initialization');
    } else {
        addLog('⚠️ No waypoints available for AMCL initialization');
    }
}

function reinitializeAmcl() {
    var reinitSelector = document.getElementById('reinit-waypoint-selector');
    var selectedWaypointId = reinitSelector ? reinitSelector.value : '';

    if (!selectedWaypointId) {
        alert('Please select a waypoint first!');
        addLog('❌ No waypoint selected for AMCL re-initialization');
        return;
    }

    if (!ros || !ros.isConnected) {
        alert('ROS not connected!');
        addLog('❌ Cannot re-initialize AMCL: ROS not connected');
        return;
    }

    // Get the currently selected map name
    var mapSelector = document.getElementById('map-selector');
    var selectedMapName = mapSelector ? mapSelector.value : '';

    if (!selectedMapName) {
        alert('No map selected! Please select a map first.');
        addLog('❌ Cannot re-initialize AMCL: No map selected');
        return;
    }

    // Find the waypoint details
    var selectedWaypoint = null;
    for (var i = 0; i < loadedMapWaypoints.length; i++) {
        if (loadedMapWaypoints[i].id === selectedWaypointId) {
            selectedWaypoint = loadedMapWaypoints[i];
            break;
        }
    }

    if (!selectedWaypoint) {
        alert('Waypoint not found!');
        addLog('❌ Waypoint ' + selectedWaypointId + ' not found in loaded waypoints');
        return;
    }

    addLog('🎯 Re-initializing AMCL with waypoint: ' + selectedWaypoint.name);
    addLog('📍 Position: X=' + selectedWaypoint.x.toFixed(2) + ', Y=' + selectedWaypoint.y.toFixed(2) + ', Yaw=' + selectedWaypoint.yaw.toFixed(2));

    // Call the initialization function
    initializeAmclWithWaypoint(selectedMapName, selectedWaypointId);

    // Show confirmation
    alert('AMCL re-initialized with waypoint: ' + selectedWaypoint.name + '\n\n' +
          'Position: (' + selectedWaypoint.x.toFixed(2) + ', ' + selectedWaypoint.y.toFixed(2) + ')\n' +
          'Orientation: ' + (selectedWaypoint.yaw * 180 / Math.PI).toFixed(1) + '°\n\n' +
          'The robot should now localize at this position.');
}

// ============================================
// NAV2 NAVIGATION GOAL ACTION CLIENT
// ============================================

function initializeNavigationClient() {
    if (!ros || !ros.isConnected) {
        addLog('❌ Cannot initialize navigation client: ROS not connected');
        return;
    }

    // Create Nav2 action client for NavigateToPose
    navActionClient = new ROSLIB.ActionClient({
        ros: ros,
        serverName: '/navigate_to_pose',
        actionName: 'nav2_msgs/action/NavigateToPose'
    });

    addLog('✅ Navigation action client initialized');
    console.log('[NAV] Action client created for /navigate_to_pose');
}

function sendNavigationGoal(waypoint) {
    if (!ros || !ros.isConnected) {
        addLog('❌ Cannot send goal: ROS not connected');
        alert('Please connect to ROS first!');
        return;
    }

    if (!navActionClient) {
        addLog('❌ Navigation client not initialized');
        alert('Navigation client not ready. Try reconnecting.');
        initializeNavigationClient();
        return;
    }

    // Check if navigation subsystem is running
    // (We can't directly check, but we log a warning)
    addLog('📤 Sending navigation goal to: ' + waypoint.name);
    console.log('[NAV] Sending goal:', waypoint);

    // Convert yaw to quaternion
    var quaternion = yawToQuaternion(waypoint.yaw);

    // Create goal message
    var goalMessage = {
        pose: {
            header: {
                frame_id: 'map',
                stamp: {
                    sec: 0,
                    nanosec: 0
                }
            },
            pose: {
                position: {
                    x: waypoint.x,
                    y: waypoint.y,
                    z: waypoint.z || 0.0
                },
                orientation: quaternion
            }
        }
    };

    // Create goal
    currentNavGoal = new ROSLIB.Goal({
        actionClient: navActionClient,
        goalMessage: goalMessage
    });

    // Store waypoint name for UI updates
    currentNavGoal.waypointName = waypoint.name;

    // Set up callbacks
    currentNavGoal.on('feedback', function(feedback) {
        handleNavigationFeedback(feedback);
    });

    currentNavGoal.on('result', function(result) {
        handleNavigationResult(result);
    });

    currentNavGoal.on('status', function(status) {
        handleNavigationStatus(status);
    });

    // Send the goal
    navigationStatus = 'navigating';
    currentNavGoal.send();

    addLog('🚀 Navigation goal sent to Nav2!');
    addLog('📍 Target: ' + waypoint.name + ' at (' + waypoint.x.toFixed(2) + ', ' + waypoint.y.toFixed(2) + ')');

    // Update UI
    updateNavigationUI();
}

function handleNavigationFeedback(feedback) {
    // Feedback contains current pose, distance remaining, etc.
    console.log('[NAV] Feedback:', feedback);

    if (feedback.distance_remaining !== undefined) {
        var distance = feedback.distance_remaining.toFixed(2);
        addLog('🤖 Distance remaining: ' + distance + 'm');
    }

    // You can add more feedback handling here
    // e.g., estimated time remaining, current speed, etc.
}

function handleNavigationResult(result) {
    console.log('[NAV] Result received:', result);

    // Nav2 doesn't return much in result, status tells us more
    var waypointName = currentNavGoal ? currentNavGoal.waypointName : 'unknown';
    addLog('🏁 Navigation completed for: ' + waypointName);
}

function handleNavigationStatus(status) {
    console.log('[NAV] Status update:', status);

    var waypointName = currentNavGoal ? currentNavGoal.waypointName : 'unknown';

    // Status codes from actionlib:
    // 0 = PENDING
    // 1 = ACTIVE
    // 2 = PREEMPTED (cancelled)
    // 3 = SUCCEEDED
    // 4 = ABORTED
    // 5 = REJECTED
    // 6 = PREEMPTING
    // 7 = RECALLING
    // 8 = RECALLED

    if (status.status === 3) {
        // SUCCESS
        navigationStatus = 'succeeded';
        addLog('✅ Successfully reached waypoint: ' + waypointName);
        alert('✅ Navigation Successful!\n\nRobot reached: ' + waypointName);
        currentNavGoal = null;
    } else if (status.status === 4) {
        // ABORTED
        navigationStatus = 'failed';
        addLog('❌ Navigation failed to reach: ' + waypointName);
        alert('❌ Navigation Failed!\n\nCould not reach: ' + waypointName + '\n\nCheck for obstacles or localization issues.');
        currentNavGoal = null;
    } else if (status.status === 2) {
        // CANCELLED
        navigationStatus = 'cancelled';
        addLog('⚠️ Navigation cancelled for: ' + waypointName);
        alert('⚠️ Navigation Cancelled\n\nGoal to ' + waypointName + ' was cancelled.');
        currentNavGoal = null;
    } else if (status.status === 5) {
        // REJECTED
        navigationStatus = 'failed';
        addLog('❌ Navigation goal rejected: ' + waypointName);
        alert('❌ Goal Rejected!\n\nNav2 rejected the goal to: ' + waypointName + '\n\nEnsure navigation stack is running.');
        currentNavGoal = null;
    } else if (status.status === 1) {
        // ACTIVE
        navigationStatus = 'navigating';
        addLog('🤖 Robot is navigating to: ' + waypointName);
    }

    updateNavigationUI();
}

function cancelNavigation() {
    if (!currentNavGoal) {
        addLog('⚠️ No active navigation goal to cancel');
        alert('No active navigation goal');
        return;
    }

    addLog('🛑 Cancelling current navigation goal...');
    currentNavGoal.cancel();
    navigationStatus = 'cancelled';
    updateNavigationUI();
}

function updateNavigationUI() {
    // Update UI elements based on navigation status
    var statusPanel = document.getElementById('nav-goal-status');
    var targetNameSpan = document.getElementById('nav-target-name');
    var statusTextSpan = document.getElementById('nav-goal-status-text');

    if (!statusPanel || !targetNameSpan || !statusTextSpan) {
        console.warn('[NAV UI] Status panel elements not found');
        return;
    }

    var statusText = '';
    var statusColor = '';
    var backgroundColor = '';

    switch(navigationStatus) {
        case 'navigating':
            statusText = '🤖 Navigating...';
            statusColor = '#1565c0';
            backgroundColor = '#e3f2fd';
            statusPanel.style.borderColor = '#2196f3';
            statusPanel.style.display = 'block';
            break;
        case 'succeeded':
            statusText = '✅ Succeeded!';
            statusColor = '#2e7d32';
            backgroundColor = '#e8f5e9';
            statusPanel.style.borderColor = '#4caf50';
            statusPanel.style.display = 'block';
            // Auto-hide after 5 seconds
            setTimeout(function() {
                if (navigationStatus === 'succeeded') {
                    statusPanel.style.display = 'none';
                    navigationStatus = 'idle';
                }
            }, 5000);
            break;
        case 'failed':
            statusText = '❌ Failed';
            statusColor = '#c62828';
            backgroundColor = '#ffebee';
            statusPanel.style.borderColor = '#f44336';
            statusPanel.style.display = 'block';
            // Auto-hide after 5 seconds
            setTimeout(function() {
                if (navigationStatus === 'failed') {
                    statusPanel.style.display = 'none';
                    navigationStatus = 'idle';
                }
            }, 5000);
            break;
        case 'cancelled':
            statusText = '⚠️ Cancelled';
            statusColor = '#f57c00';
            backgroundColor = '#fff3e0';
            statusPanel.style.borderColor = '#ff9800';
            statusPanel.style.display = 'block';
            // Auto-hide after 5 seconds
            setTimeout(function() {
                if (navigationStatus === 'cancelled') {
                    statusPanel.style.display = 'none';
                    navigationStatus = 'idle';
                }
            }, 5000);
            break;
        default:
            statusPanel.style.display = 'none';
            return;
    }

    // Update the panel
    statusPanel.style.backgroundColor = backgroundColor;
    statusTextSpan.textContent = statusText;
    statusTextSpan.style.color = statusColor;

    // Update target name
    if (currentNavGoal && currentNavGoal.waypointName) {
        targetNameSpan.textContent = currentNavGoal.waypointName;
    } else {
        targetNameSpan.textContent = '-';
    }

    // Log to console for debugging
    console.log('[NAV UI] Status:', navigationStatus, statusText);
}

function yawToQuaternion(yaw) {
    // Convert yaw (rotation around Z-axis) to quaternion
    // Quaternion formula: q = [cos(yaw/2), 0, 0, sin(yaw/2)]
    var halfYaw = yaw / 2.0;
    return {
        x: 0.0,
        y: 0.0,
        z: Math.sin(halfYaw),
        w: Math.cos(halfYaw)
    };
}
