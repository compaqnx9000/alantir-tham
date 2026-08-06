export interface IssFeature {
  id: string;
  name: string;
  noradId: number;
  lat: number;
  lng: number;
  altKm: number;
  velocityKmS: number | null;
  epoch: string;
}
