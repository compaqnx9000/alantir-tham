INSERT INTO roles (name, description, permissions, is_system)
VALUES
  ('admin', '系统管理员', '["users:manage", "roles:manage", "settings:manage", "view:all"]', true),
  ('analyst', '态势分析员', '["view:all", "analysis:read", "analysis:write"]', true),
  ('operator', '值班操作员', '["view:own", "tracks:read", "alerts:ack"]', true)
ON CONFLICT (name) DO NOTHING;

INSERT INTO users (username, email, password_hash, display_name)
VALUES (
  'admin',
  'admin@sa.local',
  crypt('admin123', gen_salt('bf')),
  '系统管理员'
)
ON CONFLICT (username) DO NOTHING;

INSERT INTO user_roles (user_id, role_id)
SELECT u.id, r.id
FROM users u, roles r
WHERE u.username = 'admin' AND r.name = 'admin'
ON CONFLICT DO NOTHING;
