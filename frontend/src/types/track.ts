export interface Track {
  id: string;
  platform_id: string;
  platform_name: string;
  platform_type: string;
  status: string;
  start_time: string;
  end_time: string;
  confidence: number;
  latest_time: string;
  latest_lon: number;
  latest_lat: number;
  latest_altitude: number;
  latest_speed: number;
  latest_heading: number;
}

export interface TrackPoint {
  id: string;
  track_id: string;
  timestamp: string;
  lon: number;
  lat: number;
  altitude: number;
  speed: number;
  heading: number;
  sensor_id: string;
  confidence: number;
}
