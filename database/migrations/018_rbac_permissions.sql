-- Expand system role permissions so RBAC gates are usable in COP.
-- admin/analyst: full read + alert ops + analysis
-- operator: own-scope view + ack + tracks (no view:all / alerts:manage)

UPDATE roles
SET permissions = '["users:manage","roles:manage","settings:manage","view:all","alerts:ack","alerts:manage","analysis:read","analysis:write","tracks:read"]'::jsonb
WHERE name = 'admin';

UPDATE roles
SET permissions = '["view:all","analysis:read","analysis:write","alerts:ack","alerts:manage","tracks:read"]'::jsonb
WHERE name = 'analyst';

UPDATE roles
SET permissions = '["view:own","tracks:read","alerts:ack"]'::jsonb
WHERE name = 'operator';

COMMENT ON TABLE roles IS 'RBAC: view:all|view:own, alerts:ack|alerts:manage, analysis:read|write, tracks:read, users:manage';
