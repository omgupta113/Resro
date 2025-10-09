# Saved Maps Directory

This directory contains all maps saved via the web interface.

## Directory Structure

```
maps/
├── map_database.json          # Master index of all saved maps
├── map_20251008_143022/       # Individual map directory
│   ├── map_20251008_143022.yaml
│   ├── map_20251008_143022.pgm
│   └── waypoints.json
├── office_map/
│   ├── office_map.yaml
│   ├── office_map.pgm
│   └── waypoints.json
└── warehouse_map/
    ├── warehouse_map.yaml
    ├── warehouse_map.pgm
    └── waypoints.json
```

## Files Description

### Map Files
- **`.yaml`** - Map metadata (resolution, origin, thresholds)
- **`.pgm`** - Map image (occupancy grid)
- **`waypoints.json`** - Named locations/waypoints for this map

### Database File
- **`map_database.json`** - Index of all saved maps with metadata

## Waypoints JSON Format

```json
{
  "map_name": "office_map",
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
      "type": "default"
    },
    {
      "id": "desk_a",
      "name": "Desk A",
      "x": 2.5,
      "y": 3.2,
      "z": 0.0,
      "yaw": 1.57,
      "description": "Delivery point A",
      "type": "delivery"
    }
  ]
}
```

## Usage

### Save Current Map
Use the web interface "Save Current Map" button while SLAM or localization is running.

### Load Saved Map
```bash
ros2 launch diffdrive_description localization_nav.launch.py map:=/path/to/map.yaml
```

### Navigate to Waypoint
Waypoints can be used programmatically or via the web interface to send navigation goals.

## Notes

- Maps are automatically named with timestamp: `map_YYYYMMDD_HHMMSS`
- Each map has its own waypoints file
- Waypoints can be added/edited via web interface
- All files are in standard ROS2 Nav2 format
