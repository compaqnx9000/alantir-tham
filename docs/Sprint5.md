# Sprint 5：目标跟踪

## 目标
实现目标检测数据接入、轨迹生成、轨迹点历史查询，并在 Cesium 三维地球上实时展示目标位置和尾迹，形成“检测 → 轨迹 → 三维呈现”的闭环。

## 已完成功能
1. 后端 `POST /api/ingest/detection` 接入单次检测
2. `GET /api/tracks` 查询活动目标
3. `GET /api/tracks/:id/points` 查询轨迹点历史
4. 检测数据入库后广播 `track:update` 消息
5. 前端 `TrackLayer.vue` 实时渲染目标点与轨迹线
6. `TrackList.vue` 侧边栏展示活动目标列表

## 后端接口

### 1. 获取平台 ID
```bash
curl http://localhost:4000/api/sensors -H "Authorization: Bearer <token>"
curl http://localhost:4000/api/tracks -H "Authorization: Bearer <token>"
```

### 2. 获取活动目标
```bash
curl http://localhost:4000/api/tracks -H "Authorization: Bearer <token>"
```

### 3. 获取轨迹点
```bash
curl "http://localhost:4000/api/tracks/<track_id>/points" \
  -H "Authorization: Bearer <token>"
```

### 4. 上报检测
```bash
curl -X POST http://localhost:4000/api/ingest/detection \
  -H "Content-Type: application/json" \
  -d '{
    "platform_id": "REPLACE_WITH_PLATFORM_UUID",
    "sensor_id": "REPLACE_WITH_SENSOR_UUID",
    "lon": 116.41,
    "lat": 39.86,
    "altitude": 300,
    "speed": 80,
    "heading": 45,
    "confidence": 0.92
  }'
```

如果省略 `platform_id`，系统会自动创建一个 `unknown` 平台并生成新轨迹。

## 前端测试

1. 登录后进入“三维地球”。
2. 左侧“目标跟踪”面板显示当前活动目标。
3. 三维地球上黄色点表示目标，黄色连线表示轨迹。
4. 使用 `curl` 连续向 `/api/ingest/detection` 推送同一 `platform_id` 的多个点。
5. 前端无需刷新，新点自动加入轨迹，轨迹线实时延长。

## WebSocket 消息

```json
{
  "type": "track:update",
  "payload": {
    "id": "...",
    "platform_name": "UAV-001",
    "latest_lon": 116.41,
    "latest_lat": 39.86,
    "latest_altitude": 300,
    "latest_speed": 80,
    "latest_heading": 45,
    "latest_time": "..."
  }
}
```

## 完整测试步骤

### 1. 启动环境
```bash
cd D:/WORK/ZeroGLab/Devin-Projects/situation-awareness
docker-compose up -d
cd backend
npm run dev

cd ../frontend
npm run dev
```

### 2. 获取 token 和平台 ID
```bash
TOKEN=$(curl -s -X POST http://localhost:4000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"username":"admin","password":"admin123"}' | jq -r '.token')

PLATFORM_ID=$(curl -s http://localhost:4000/api/sensors -H "Authorization: Bearer $TOKEN" | jq -r '.[0].id')
SENSOR_ID=$(curl -s http://localhost:4000/api/sensors -H "Authorization: Bearer $TOKEN" | jq -r '.[0].id')
```

### 3. 连续上报（模拟跟踪）
```bash
for i in 0 1 2 3 4; do
  curl -X POST http://localhost:4000/api/ingest/detection \
    -H "Content-Type: application/json" \
    -d "{
      \"platform_id\": \"$PLATFORM_ID\",
      \"sensor_id\": \"$SENSOR_ID\",
      \"lon\": 116.30,
      \"lat\": 39.85,
      \"altitude\": 300,
      \"speed\": 80,
      \"heading\": 45,
      \"confidence\": 0.9
    }"
  sleep 1
done
```

注意：上述示例未改变经纬度，实际应每次递增一点，使轨迹延长。

### 4. 预期
- 后端返回 `track:update` 并通过 WebSocket 广播。
- 前端 `TrackList` 显示最新位置。
- 三维地球黄色目标点显示，随着点增多，尾迹线逐渐变长。

## 已知待优化项
- 当前轨迹关联仅按 `platform_id` 与 `active` 状态匹配，尚未实现多传感器数据融合与航迹关联。
- 轨迹点数量增多后，应做抽稀或只保留最近 N 个点。
- 建议为每个目标添加 3D 模型/图标而非单纯色点。

## 下一步

Sprint 6 将实现：
- 卫星 TLE 解析与轨道预报
- 三维地球卫星轨道线
- 卫星实时位置更新
