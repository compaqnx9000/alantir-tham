export interface Sensor {
  id: string;
  name: string;
  type: string;
  status: string;
  lon: number | null;
  lat: number | null;
  config: Record<string, any>;
  metadata: Record<string, any>;
}

export interface Area {
  id: string;
  name: string;
  type: string;
  geojson: {
    type: string;
    coordinates: number[][][];
  };
  attributes: Record<string, any>;
}
