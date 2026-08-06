-- Allow ontology type 'aircraft' (OpenSky LIVE AIRCRAFT auto-persist).
ALTER TABLE objects DROP CONSTRAINT IF EXISTS objects_type_check;
ALTER TABLE objects ADD CONSTRAINT objects_type_check CHECK (type IN (
  'vessel', 'facility', 'event', 'area', 'country', 'platform', 'aircraft', 'sensor', 'unknown'
));
