# Sprint 11：多源数据融合与关联图谱

## 目标
构建多源数据融合能力，将目标、传感器、区域、告警等实体以关系图谱方式呈现，支持点击节点查看融合上下文。

## 已完成功能
1. 后端 `GET /api/graph`：动态构建图谱节点与边
2. 后端 `GET /api/graph/context?type=&id=`：单实体融合上下文查询
3. 节点类型：`track`、`sensor`、`area`、`alert`
4. 边类型：`detected_by`、`in`、`related_to`
5. 前端 `GraphView.vue`：使用 Cytoscape.js 可视化图谱，点击节点展示融合数据

## 实体与关系

| 节点类型 | 颜色 | 含义 |
|---|---|---|
| track | 蓝 | 活动目标 |
| sensor | 绿 | 传感器 |
| area | 黄 | 区域/禁飞区/任务区 |
| alert | 红 | 告警 |

| 边 | 含义 |
|---|---|
| track -[detected_by]-> sensor | 目标被某传感器探测到 |
| track -[in]-> area | 目标当前位于某区域 |
| sensor -[in]-> area | 传感器位于某区域 |
| alert -[related_to]-> track | 告警与目标相关 |
| alert -[in]-> area | 告警发生在某区域 |

## 后端接口

### 1. 获取全图
```bash
curl http://localhost:4000/api/graph -H "Authorization: Bearer <token>"
```

响应：
```json
{
  "nodes": [{ "id": "track:...", "type": "track", "label": "UAV-001" }],
  "edges": [{ "id": "...", "source": "track:...", "target": "area:...", "label": "in" }]
}
```

### 2. 获取实体融合上下文
```bash
curl "http://localhost:4000/api/graph/context?type=track&id=<track_id>" \
  -H "Authorization: Bearer <token>"
```

## 前端测试

1. 登录后进入“关联图谱”。
2. 页面渲染节点和边，并自动布局。
3. 点击任意节点，右侧显示该实体的融合上下文。
4. 蓝色节点为目标，黄色为区域，绿色为传感器，红色为告警。

## 完整测试步骤

### 1. 生成数据
```bash
# 创建区域
AREA_ID=$(curl -s -X POST http://localhost:4000/api/areas \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer <token>" \
  -d '{"name":"NFZ","type":"no_fly","coordinates":[[116.35,39.88],[116.40,39.88],[116.40,39.92],[116.35,39.92],[116.35,39.88]]}' | jq -r '.id')

# 上报目标进入区域
curl -X POST http://localhost:4000/api/ingest/detection \
  -H "Content-Type: application/json" \
  -d "{\"sensor_id\": \"SENSOR_UUID\", \"lon\": 116.37, \"lat\": 39.90}"

# 创建区域告警规则并触发
curl -X POST http://localhost:4000/api/alert-rules \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer <token>" \
  -d "{\"name\":\"NFZ Alert\",\"rule_type\":\"area\",\"area_id\":\"$AREA_ID\",\"severity\":5,\"enabled\":true}"

curl -X POST http://localhost:4000/api/ingest/detection \
  -H "Content-Type: application/json" \
  -d "{\"sensor_id\": \"SENSOR_UUID\", \"lon\": 116.37, \"lat\": 39.90}"
```

### 2. 查看图谱
```bash
curl http://localhost:4000/api/graph -H "Authorization: Bearer <token>" | jq '.nodes | length'
```

### 3. 查看融合上下文
```bash
TRACK_ID=$(curl -s http://localhost:4000/api/tracks -H "Authorization: Bearer <token>" | jq -r '.[0].id')
curl "http://localhost:4000/api/graph/context?type=track&id=$TRACK_ID" \
  -H "Authorization: Bearer <token>"
```

### 4. 前端
访问 `http://localhost:5173/graph`，点击节点查看融合上下文。

## 已知待优化项
- 当前图谱在数据量大时性能需优化，建议按视图或时间窗裁剪。
- 未支持拖拽缩放、搜索、过滤。
- 未引入 Neo4j 等图数据库，当前为动态 SQL 构图。
- 应支持导出图谱图片/PDF。

## 下一步

Sprint 12 将实现：
- 系统集成测试
- 性能与可观测性
- 生产部署配置
- 文档整理与最终交付
