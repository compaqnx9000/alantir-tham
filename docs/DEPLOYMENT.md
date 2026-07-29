# 生产部署指南

## 环境要求

- Docker Engine 20.10+
- Docker Compose 1.29+
- OpenAI API Key
- 至少 4GB 可用内存

## 配置

1. 后端环境变量：
```bash
cp backend/.env.example backend/.env
```

编辑 `backend/.env`：
```env
PORT=4000
DATABASE_URL=postgres://sa:sa123@postgres:5432/sa
JWT_SECRET=your-production-secret
AI_SERVICE_URL=http://ai-service:5000
```

2. AI 服务环境变量：
```bash
cp ai-service/.env.example ai-service/.env
```

编辑 `ai-service/.env`：
```env
OPENAI_API_KEY=sk-...
OPENAI_BASE_URL=https://api.openai.com/v1
LLM_MODEL=gpt-3.5-turbo
BACKEND_URL=http://backend:4000
```

## 构建并启动

```bash
docker-compose up -d --build
```

首次启动后需要初始化数据库：
```bash
for f in database/migrations/*.sql; do
  docker cp "$f" sa-postgres:/tmp/
  docker exec sa-postgres psql -U sa -d sa -f "/tmp/$(basename "$f")"
done
```

## 访问

- 前端：`http://localhost`
- 后端：`http://localhost:4000`
- AI 服务：`http://localhost:5000`
- 后端健康：`http://localhost:4000/health`
- 后端指标：`http://localhost:4000/metrics`

## 服务清单

| 服务 | 容器名 | 端口 | 作用 |
|---|---|---|---|
| PostgreSQL/PostGIS | sa-postgres | 5432 | 主数据库 |
| Redis | sa-redis | 6379 | 缓存（预留） |
| 后端 | sa-backend | 4000 | API 与 WebSocket |
| AI 服务 | sa-ai | 5000 | LangChain 大模型服务 |
| 前端 | sa-frontend | 80 | Nginx 静态站点 |

## 日志

```bash
docker logs -f sa-backend
docker logs -f sa-ai
docker logs -f sa-frontend
```

## 扩容

如需水平扩展后端，可将 `backend` 改为独立镜像并通过外部负载均衡调度。当前 `docker-compose.yml` 适合单机部署。
