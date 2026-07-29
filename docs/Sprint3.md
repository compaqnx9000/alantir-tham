# Sprint 3：三维地球底座

## 目标
集成 CesiumJS 构建三维地球，连接后端传感器/区域数据，在地图上展示传感器点位与区域多边形，为后续态势叠加提供可视化底座。

## 已完成功能
1. 前端集成 CesiumJS + Vite 插件
2. `CesiumGlobe.vue` 基础地球组件（默认视角中国上空）
3. 后端 `GET /api/sensors` 与 `GET /api/areas` 空间数据接口
4. 前端 `SensorLayer.vue` 与 `AreaLayer.vue`，动态渲染点位与多边形
5. `GlobeView.vue` 三维地球页面与路由 `/globe`

## 测试步骤

### 1. 环境准备

确保 Sprint 1、2 已跑通，数据库已迁移并导入种子数据：

```bash
cd D:/WORK/ZeroGLab/Devin-Projects/situation-awareness
docker-compose up -d

# 如未执行过
psql -h localhost -U sa -d sa -f database/migrations/001_create_users_and_roles.sql
psql -h localhost -U sa -d sa -f database/migrations/002_seed_roles_and_admin.sql
psql -h localhost -U sa -d sa -f database/migrations/003_create_entities_and_areas.sql
psql -h localhost -U sa -d sa -f database/migrations/004_create_time_series.sql
psql -h localhost -U sa -d sa -f database/migrations/005_create_events_and_alerts.sql
psql -h localhost -U sa -d sa -f database/migrations/006_seed_sprint2.sql
psql -h localhost -U sa -d sa -f database/migrations/007_create_views.sql
```

### 2. 后端接口测试

```bash
# 登录获取 token
curl -X POST http://localhost:4000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"username":"admin","password":"admin123"}'
```

```bash
# 获取传感器列表（含 lon/lat）
curl http://localhost:4000/api/sensors \
  -H "Authorization: Bearer <token>"
```

```bash
# 获取区域列表（GeoJSON）
curl http://localhost:4000/api/areas \
  -H "Authorization: Bearer <token>"
```

预期：返回 3 个传感器和 2 个区域，坐标/GeoJSON 正确。

### 3. 前端三维地球

```bash
cd frontend
cp .env.example .env
npm install
npm run dev
```

打开 `http://localhost:3000`：

1. 使用 `admin` / `admin123` 登录。
2. 在首页点击“进入三维地球”或左侧“三维地球”菜单。
3. 页面显示 Cesium 三维地球，视角飞往中国上空。
4. 等待传感器点位与区域多边形加载：
   - 绿色点为 IoT 设备
   - 橙色点为无人机
   - 蓝色点为雷达
   - 红色半透明面为禁飞区
   - 绿色半透明面为 AOI
5. 旋转、缩放地球，确认点位和多边形随视角正确渲染。

### 4. 异常处理

- 若 Cesium 影像不显示：检查 `frontend/.env` 中的 `VITE_CESIUM_ION_TOKEN` 或暂时不填（使用默认）。
- 若接口报 401：确认 `localStorage` 中有 `sa_token`。

## 下一步

Sprint 4 将实现：
- IoT 数据实时接入与三维热力/数值显示
- WebSocket 数据推送
- 时序数据可视化
