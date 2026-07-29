# 态势感知平台

基于 Vue 3 + TypeScript + CesiumJS、Node.js + Express + WebSocket、PostgreSQL + PostGIS、Python + FastAPI + LangChain 的智能态势感知指挥决策平台。

## 技术栈

- **前端**：Vue 3 + TypeScript + Vite + Pinia + Vue Router + Axios + CesiumJS + Cytoscape.js
- **后端**：Node.js + Express + TypeScript + WebSocket (ws) + prom-client
- **数据库**：PostgreSQL + PostGIS
- **AI**：Python + FastAPI + LangChain + OpenAI 大模型 API
- **部署**：Docker + Docker Compose + Nginx

## 已完成功能 Sprint 1-12

- **Sprint 1**：多租户 RBAC 用户认证与权限
- **Sprint 2**：PostGIS 数据库与种子数据
- **Sprint 3**：Cesium 三维地球基础
- **Sprint 4**：WebSocket 与 IoT 实时数据
- **Sprint 5**：目标跟踪与三维轨迹
- **Sprint 6**：卫星 TLE 轨迹
- **Sprint 7**：区域与空间分析
- **Sprint 8**：告警规则与告警中心
- **Sprint 9**：AI 问答助手
- **Sprint 10**：大模型语义分析与预测
- **Sprint 11**：多源数据融合与关联图谱
- **Sprint 12**：可观测性、Docker 部署与最终交付

## 快速启动（本地开发）

### 1. 启动数据库

```bash
cp backend/.env.example backend/.env
cp ai-service/.env.example ai-service/.env
docker-compose up -d postgres redis
```

### 2. 初始化数据库

```bash
for f in database/migrations/*.sql; do
  psql -h localhost -U sa -d sa -f "$f"
done
```

或 Windows PowerShell：

```powershell
Get-ChildItem database/migrations/*.sql | ForEach-Object { psql -h localhost -U sa -d sa -f $_.FullName }
```

### 3. 启动后端

```bash
cd backend
npm install
npm run dev
```

后端监听 `http://localhost:4000`，指标端点 `http://localhost:4000/metrics`。

### 4. 启动 AI 服务

```bash
cd ai-service
python -m venv .venv
source .venv/bin/activate
# Windows: .venv\Scripts\activate
pip install -r requirements.txt
# 编辑 .env 填入 OPENAI_API_KEY
uvicorn app.main:app --host 0.0.0.0 --port 5000
```

### 5. 启动前端

```bash
cd frontend
npm install
npm run dev
```

前端默认 `http://localhost:5173`。

### 6. 访问

- 前端：`http://localhost:5173`
- 后端：`http://localhost:4000`
- 后端健康：`http://localhost:4000/health`
- 后端指标：`http://localhost:4000/metrics`
- AI 服务：`http://localhost:5000`

默认管理员账号：`admin` / `admin123`

## Docker 全栈部署

```bash
cp backend/.env.example backend/.env
# 编辑 .env，设置 JWT_SECRET、AI_SERVICE_URL 等
docker-compose up -d --build
```

详细部署说明见 [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md)。

## 冒烟测试

```bash
bash scripts/smoke-test.sh
```

## 项目结构

```
situation-awareness/
├── backend/          # Node.js + Express 后端
├── frontend/         # Vue 3 + Cesium 前端
├── ai-service/       # Python + FastAPI + LangChain AI 服务
├── database/         # PostGIS 迁移脚本
├── docs/             # 各 Sprint 文档
├── scripts/          # 集成测试脚本
└── docker-compose.yml
```

## 核心 API

- `POST /api/auth/login`
- `GET  /api/sensors`
- `GET  /api/areas`
- `GET  /api/tracks`
- `POST /api/ingest/detection`
- `POST /api/ingest/iot`
- `GET  /api/satellites`
- `GET  /api/alerts`
- `POST /api/ai/ask`
- `POST /api/ai/analyze`
- `GET  /api/graph`
- `GET  /health`
- `GET  /metrics`

## 注意事项

- 卫星 TLE 测试需要使用真实两行根数替换种子数据中的占位符。
- AI 服务需要配置 `OPENAI_API_KEY` 才能工作。
- `JWT_SECRET` 和 `OPENAI_API_KEY` 在生产环境中必须修改。

## 许可证

MIT
