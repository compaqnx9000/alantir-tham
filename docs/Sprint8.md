# Sprint 8：告警与规则引擎

## 目标
实现告警规则配置、事件/告警生成、实时告警广播，以及前端告警中心，支持进入区域告警和 IoT 阈值告警。

## 已完成功能
1. 后端告警规则 CRUD：`/api/alert-rules`
2. 后端告警 CRUD 与状态流转：`/api/alerts`
3. 告警引擎：检测数据接入后自动评估区域规则，IoT 接入后评估阈值规则
4. WebSocket `alert:new` 实时推送
5. 前端 `AlertCenter.vue`：规则创建、告警列表、确认/解决

## 后端接口

### 1. 获取告警规则
```bash
curl http://localhost:4000/api/alert-rules -H "Authorization: Bearer <token>"
```

### 2. 创建区域告警规则
```bash
curl -X POST http://localhost:4000/api/alert-rules \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer <token>" \
  -d '{
    "name": "进入禁飞区告警",
    "rule_type": "area",
    "area_id": "YOUR_NO_FLY_ZONE_AREA_ID",
    "severity": 5,
    "enabled": true
  }'
```

### 3. 创建 IoT 阈值规则
```bash
curl -X POST http://localhost:4000/api/alert-rules \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer <token>" \
  -d '{
    "name": "温度过高",
    "rule_type": "custom",
    "conditions": { "path": "temperature", "operator": ">", "threshold": 80 },
    "severity": 4,
    "enabled": true
  }'
```

### 4. 获取告警
```bash
curl "http://localhost:4000/api/alerts?status=new" -H "Authorization: Bearer <token>"
```

### 5. 确认/解决告警
```bash
curl -X POST http://localhost:4000/api/alerts/<alert_id>/ack \
  -H "Authorization: Bearer <token>"

curl -X POST http://localhost:4000/api/alerts/<alert_id>/resolve \
  -H "Authorization: Bearer <token>"
```

## 前端测试

1. 登录后进入“告警中心”。
2. 在“创建告警规则”中选择类型：
   - 区域：选择一个区域（如 No-Fly-Zone-01）。
   - IoT：填写字段 `temperature`、操作符 `>`、阈值 `80`。
3. 点击“创建规则”。
4. 切换标签页查看“已配置规则”。
5. 触发区域告警：向 `/api/ingest/detection` 推送一个进入禁飞区的点。
6. 触发 IoT 告警：向 `/api/ingest/iot` 推送 `{"temperature": 90}`。
7. 告警列表自动出现新告警，状态为“未处理”。
8. 点击“确认”和“解决”，状态依次变更。

## WebSocket 消息

```json
{
  "type": "alert:new",
  "payload": {
    "id": "...",
    "rule_id": "...",
    "event_id": "...",
    "severity": 5,
    "status": "new",
    "rule_name": "进入禁飞区告警",
    "rule_type": "area",
    "event_type": "area_entry",
    "description": "UAV-001 进入 No-Fly-Zone-01"
  }
}
```

## 完整测试步骤

### 1. 创建禁飞区
```bash
curl -X POST http://localhost:4000/api/areas \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer <token>" \
  -d '{
    "name": "NFZ-Test",
    "type": "no_fly",
    "coordinates": [
      [116.35, 39.88],
      [116.40, 39.88],
      [116.40, 39.92],
      [116.35, 39.92],
      [116.35, 39.88]
    ]
  }'
```

### 2. 创建区域告警规则
```bash
AREA_ID=$(curl -s http://localhost:4000/api/areas -H "Authorization: Bearer <token>" | jq -r '.[0].id')

curl -X POST http://localhost:4000/api/alert-rules \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer <token>" \
  -d "{
    \"name\": \"进入 NFZ-Test 告警\",
    \"rule_type\": \"area\",
    \"area_id\": \"$AREA_ID\",
    \"severity\": 5,
    \"enabled\": true
  }"
```

### 3. 触发目标进入禁飞区
```bash
curl -X POST http://localhost:4000/api/ingest/detection \
  -H "Content-Type: application/json" \
  -d '{
    "sensor_id": "SENSOR_UUID",
    "lon": 116.37,
    "lat": 39.90,
    "altitude": 300
  }'
```

### 4. 查看告警
```bash
curl "http://localhost:4000/api/alerts?status=new" -H "Authorization: Bearer <token>"
```

### 5. 确认并解决
```bash
ALERT_ID=$(curl -s "http://localhost:4000/api/alerts?status=new" -H "Authorization: Bearer <token>" | jq -r '.[0].id')

curl -X POST "http://localhost:4000/api/alerts/$ALERT_ID/ack" \
  -H "Authorization: Bearer <token>"

curl -X POST "http://localhost:4000/api/alerts/$ALERT_ID/resolve" \
  -H "Authorization: Bearer <token>"
```

## 已知待优化项
- 告警应支持声音/弹窗提醒。
- 区域进入/离开应去重，避免连续点触发重复告警。
- 告警应支持短信/邮件/企业微信等通知渠道。

## 下一步

Sprint 9 将实现：
- AI 问答助手
- LangChain 工具调用
- 大模型态势问答
