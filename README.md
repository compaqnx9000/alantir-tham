# 态势感知平台

基于 Vue3 + TypeScript + CesiumJS、Node.js + WebSocket、PostgreSQL + PostGIS、Python + LangChain 的智能态势感知指挥决策平台。

## 技术栈

- **前端**：Vue 3 + TypeScript + Vite + Pinia + Vue Router + Axios
- **后端**：Node.js + Express + TypeScript + WebSocket (ws)
- **数据库**：PostgreSQL + PostGIS
- **AI**：Python + FastAPI + LangChain + 大模型 API

## 快速启动

### 1. 启动数据库

```bash
cp backend/.env.example backend/.env
docker-compose up -d
```

### 2. 运行数据库迁移

```bash
psql -h localhost -U sa -d sa -f database/migrations/001_create_users_and_roles.sql
psql -h localhost -U sa -d sa -f database/migrations/002_seed_roles_and_admin.sql
psql -h localhost -U sa -d sa -f database/migrations/003_create_entities_and_areas.sql
psql -h localhost -U sa -d sa -f database/migrations/004_create_time_series.sql
psql -h localhost -U sa -d sa -f database/migrations/005_create_events_and_alerts.sql
psql -h localhost -U sa -d sa -f database/migrations/006_seed_sprint2.sql
psql -h localhost -U sa -d sa -f database/migrations/007_create_views.sql
```

### 3. 启动后端

```bash
cd backend
npm install
npm run dev
```

### 4. 启动前端

```bash
cd frontend
cp .env.example .env
# 在 .env 中填入你的 Cesium ion token（可选，用于高质量影像）
npm install
npm run dev
```

### 5. 访问

- 前端：`http://localhost:3000`
- 后端：`http://localhost:4000`

默认管理员账号：`admin` / `admin123`
