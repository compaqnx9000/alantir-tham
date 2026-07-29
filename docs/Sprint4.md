# Sprint 4：IoT 数据实时接入

## 目标
实现 IoT 数据 HTTP 接入、WebSocket 实时推送、前端实时面板展示，打通“设备上报 → 后端入库 → WebSocket 广播 → 前端实时展示”的完整链路。

## 已完成功能
1. 后端 WebSocket 服务器挂载到 HTTP 端口
2. `POST /api/ingest/iot` 数据接入端点
3. `GET /api/iot/latest` 历史/最新数据查询
4. 前端 `useWebSocket` 可组合函数
5. `IoTDashboard.vue` 实时 IoT 数据面板

## 后端接口

### 1. 上报 IoT 数据
```bash
curl -X POST http://localhost:4000/api/ingest/iot \
  -H "Content-Type: application/json" \
  -d '{
    "sensor_id": "SENSOR_UUID",
    "lon": 116.40,
    "lat": 39.92,
    "value_json": {"temperature": 32.5, "humidity": 65}
  }'
```

### 2. 查询最新 IoT 数据
```bash
curl "http://localhost:4000/api/iot/latest?limit=20" \
  -H "Authorization: Bearer <token>"
```

### 3. 指定传感器查询
```bash
curl "http://localhost:4000/api/iot/latest?sensor_id=<uuid>&limit=10" \
  -H "Authorization: Bearer <token>"
```

## 前端测试

1. 登录后进入 `/iot`。
2. 页面顶部显示 `WebSocket 已连接`。
3. 列表展示数据库中已有的最新 IoT 记录。
4. 在终端执行 `curl` 向 `/api/ingest/iot` 推送新数据。
5. 前端无需刷新，自动在列表顶部出现新数据。

## WebSocket 消息格式

```json
{
  "type": "iot:data",
  "payload": {
    "id": "...",
    "sensor_id": "...",
    "sensor_name": "IoT-Sensor-01",
    "timestamp": "2026-07-29T...",
    "lon": 116.40,
    "lat": 39.92,
    "value_json": { "temperature": 32.5, "humidity": 65 },
    "received_at": "..."
  }
}
```

## 测试步骤

### 1. 环境准备
```bash
cd D:/WORK/ZeroGLab/Devin-Projects/situation-awareness
docker-compose up -d
# 如未迁移，执行全部 7 个 migration
```

### 2. 启动后端
```bash
cd backend
npm install
npm run dev
```
确认控制台输出 `WebSocket server attached`。

### 3. 启动前端
```bash
cd frontend
npm install
npm run dev
```

### 4. 登录并进入 IoT 页面
- 访问 `http://localhost:3000`
- 使用 `admin` / `admin123` 登录
- 左侧菜单点击“IoT 数据”

### 5. 模拟设备上报
查一个 IoT 传感器 ID：
```bash
curl http://localhost:4000/api/sensors -H "Authorization: Bearer <token>"
```

使用真实 `sensor_id` 上报：
```bash
curl -X POST http://localhost:4000/api/ingest/iot \
  -H "Content-Type: application/json" \
  -d '{
    "sensor_id": "REPLACE_WITH_REAL_UUID",
    "lon": 116.40,
    "lat": 39.92,
    "value_json": {"temperature": 45.0, "humidity": 70, "battery": 60}
  }'
```

### 6. 预期结果
- 后端返回新插入的数据记录。
- 已连接 WebSocket 的前端自动在列表顶部看到该记录。
- 数据库存储在 `iot_data` 表中。

## 已知待优化项
- WebSocket 当前未鉴权，后续应通过 query token 或首次 message 鉴权。
- 缺少设备级 API Key，当前 `ingest/iot` 为公开端点。
- 高并发下建议对 `iot_data` 表按时间分区。

## 下一步

Sprint 5 将实现：
- 目标跟踪数据接入
- 轨迹点实时生成与回放
- 三维地球上实时轨迹绘制
