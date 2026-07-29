export interface Satellite {
  id: string;
  name: string;
  norad_id: string;
  tle_line1: string;
  tle_line2: string;
  attributes: Record<string, any>;
}

export interface SatellitePosition {
  timestamp: string;
  lon: number;
  lat: number;
  altitude: number;
}
