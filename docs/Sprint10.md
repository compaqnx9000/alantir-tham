# Sprint 10：大模型语义分析与预测

## 目标
在前一 Sprint 问答基础上，增加大模型驱动的态势摘要、异常检测、趋势预测和结构化报告功能。

## 已完成功能
1. AI 服务 `POST /ai/analyze`，支持 `summary` / `anomaly` / `forecast` / `report` 四种模式
2. 后端 `/api/ai/analyze` 代理并透传 Token
3. 前端 `AIAnalysis.vue` 提供态势摘要、异常检测、趋势预测、生成报告四个按钮
4. 支持用户输入额外关注点，注入大模型提示词

## 分析模式

- `summary`：基于 tracks、alerts、iot 数据生成态势摘要
- `anomaly`：识别并解释当前异常点
- `forecast`：预测未来 30 分钟至 2 小时态势
- `report`：生成结构化态势报告

## 后端接口

```bash
curl -X POST http://localhost:4000/api/ai/analyze \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer <token>" \
  -d '{
    "type": "summary",
    "question": "重点关注 UAV-001"
  }'
```

响应：
```json
{
  "result": "...",
  "type": "summary",
  "context": { "active_tracks": [...], "active_alerts": [...], "recent_iot": [...] }
}
```

## 前端测试

1. 登录后进入“AI 分析”。
2. 在输入框中填写可选关注点（可空）。
3. 点击“态势摘要”“异常检测”“趋势预测”“生成报告”任一按钮。
4. 等待大模型返回结果，显示在页面。
5. 多次分析后，“历史分析”会保留记录。

## Python 服务直接测试

```bash
curl -X POST http://localhost:5000/ai/analyze \
  -H "Content-Type: application/json" \
  -d '{
    "type": "report",
    "token": "<jwt_token>",
    "question": ""
  }'
```

## 完整测试步骤

### 1. 启动服务
```bash
cd backend
npm run dev

cd ../ai-service
.venv\Scripts\activate
uvicorn app.main:app --host 0.0.0.0 --port 5000

cd ../frontend
npm run dev
```

### 2. 登录并调用分析
```bash
TOKEN=$(curl -s -X POST http://localhost:4000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"username":"admin","password":"admin123"}' | jq -r '.token')

curl -X POST http://localhost:4000/api/ai/analyze \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $TOKEN" \
  -d '{"type":"anomaly","question":"重点看禁飞区"}'
```

### 3. 前端
访问 `http://localhost:5173/ai-analysis`。

## 已知待优化项
- 当前预测完全依赖 LLM 语义推理，未引入统计/机器学习时序模型。
- 未对上下文做压缩和 RAG，数据量大时会导致 token 超限。
- 未支持导出 PDF/Word 报告。

## 下一步

Sprint 11 将实现：
- 多源数据融合与关联图谱
- 目标-区域-传感器关系图谱
- 可视化关联分析
