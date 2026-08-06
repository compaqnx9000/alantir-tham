# 项目规则与常用命令

## 项目简介

态势感知平台，前后端 + AI 服务 + PostGIS 数据库。

## 常用启动命令

```bash
# 数据库
docker-compose up -d postgres redis

# 初始化数据库（Windows PowerShell）
Get-ChildItem database/migrations/*.sql | ForEach-Object { psql -h localhost -U sa -d sa -f $_.FullName }

# 后端
cd backend
npm install
npm run dev

# 前端
cd frontend
npm install
npm run dev

# AI 服务
cd ai-service
.venv\Scripts\activate
uvicorn app.main:app --host 0.0.0.0 --port 5000
```

## 构建命令

```bash
cd backend && npm run build
cd frontend && npm run build
cd ai-service && pip install -r requirements.txt
```

## 测试命令

```bash
bash scripts/smoke-test.sh
```

## 关键端点

- 前端：`http://localhost:5173`
- 后端：`http://localhost:4000`
- 后端健康：`http://localhost:4000/health`
- 后端指标：`http://localhost:4000/metrics`
- AI 服务：`http://localhost:5000`
- 默认管理员：`admin` / `admin123`

## 环境配置要点

- `backend/.env`：DATABASE_URL、JWT_SECRET、AI_SERVICE_URL
- `ai-service/.env`：OPENAI_API_KEY、BACKEND_URL
- `frontend/.env`：VITE_API_BASE_URL（可选）

## 注意事项

- 卫星 TLE 需使用真实两行根数。
- AI 功能依赖 `OPENAI_API_KEY`。
- 提交前使用 `git status` 确认变更。
- 前端所有浮层/弹窗须可拖拽：根节点加 `v-draggable-panel`，用 `<header>` 或 `[data-drag-handle]` 作为拖动手柄（见 `frontend/src/directives/draggablePanel.ts`）。
