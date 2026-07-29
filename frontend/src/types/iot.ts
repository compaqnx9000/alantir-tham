export interface IotData {
  id: string;
  sensor_id: string;
  sensor_name?: string;
  timestamp: string;
  lon: number | null;
  lat: number | null;
  value_json: Record<string, any>;
  received_at: string;
}
