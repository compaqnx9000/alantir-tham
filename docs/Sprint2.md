# Sprint 2：数据库与 PostGIS 基础

## 目标
建立态势感知核心数据模型，覆盖传感器、平台、区域、卫星、轨迹、IoT、事件、告警等实体，为后续实时数据接入与分析提供统一存储。

## 已完成功能
1. PostGIS 扩展启用与核心实体表（sensors / platforms / areas / satellites）
2. 时序数据表（tracks / track_points / iot_data / satellite_orbits）
3. 事件与告警表（events / alert_rules / alerts）
4. 种子数据与汇总视图（v_track_summary / v_active_targets / v_iot_latest）

## 数据库迁移文件

| 文件 | 说明 |
|---|---|
| `001_create_users_and_roles.sql` | Sprint 1 用户/角色 |
| `002_seed_roles_and_admin.sql` | Sprint 1 种子 |
| `003_create_entities_and_areas.sql` | 核心实体与区域 |
| `004_create_time_series.sql` | 轨迹/IoT/轨道时序表 |
| `005_create_events_and_alerts.sql` | 事件与告警 |
| `006_seed_sprint2.sql` | 样本数据 |
| `007_create_views.sql` | 汇总视图 |

## 测试步骤

### 1. 启动数据库
```bash
docker-compose up -d
```

### 2. 执行全部迁移
```bash
psql -h localhost -U sa -d sa -f database/migrations/001_create_users_and_roles.sql
psql -h localhost -U sa -d sa -f database/migrations/002_seed_roles_and_admin.sql
psql -h localhost -U sa -d sa -f database/migrations/003_create_entities_and_areas.sql
psql -h localhost -U sa -d sa -f database/migrations/004_create_time_series.sql
psql -h localhost -U sa -d sa -f database/migrations/005_create_events_and_alerts.sql
psql -h localhost -U sa -d sa -f database/migrations/006_seed_sprint2.sql
psql -h localhost -U sa -d sa -f database/migrations/007_create_views.sql
```

### 3. 验证 PostGIS
```sql
SELECT PostGIS_Version();
```
预期：返回 PostGIS 版本信息。

### 4. 验证核心实体
```sql
SELECT COUNT(*) FROM sensors;
SELECT COUNT(*) FROM platforms;
SELECT COUNT(*) FROM areas;
SELECT COUNT(*) FROM satellites;
```
预期：分别返回 3, 2, 2, 1。

### 5. 验证轨迹点
```sql
SELECT * FROM v_track_summary;
```
预期：返回 `UAV-001` 轨迹，包含最新点经纬度、高度、速度。

### 6. 验证空间查询
```sql
SELECT t.*
FROM track_points t
JOIN areas a ON a.name = 'No-Fly-Zone-01'
WHERE ST_Intersects(t.geom, a.geom);
```
预期：返回进入禁飞区的轨迹点（根据种子数据可能为空或若干条）。

### 7. 验证 IoT 最新视图
```sql
SELECT * FROM v_iot_latest;
```
预期：返回 `IoT-Sensor-01` 最新遥测数据。

## 下一步
Sprint 3 将基于这些表实现：
- IoT 数据接入 API
- 目标跟踪 API
- 轨迹点查询 / 回放
