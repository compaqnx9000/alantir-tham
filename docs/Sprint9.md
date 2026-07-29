# Sprint 9：AI 问答助手

## 目标
集成 Python + LangChain + 大模型 API，实现一个态势感知 AI 助手，支持针对目标、告警、IoT 数据的自然语言问答。

## 已完成功能
1. 独立 `ai-service`：FastAPI + LangChain + ChatOpenAI
2. `POST /ai/ask`：问题分类 + 上下文检索 + 大模型生成
3. 支持 `target`、`alert`、`iot` 三类上下文
4. 后端 `/api/ai/ask` 代理并透传 Token
5. 前端 `AIAssistant.vue` 对话界面

## 架构

```
前端 AIAssistant.vue
    ↓ POST /api/ai/ask
Node.js 后端（透传 Token）
    ↓ POST http://localhost:5000/ai/ask
Python ai-service
    ↓ 分类 intent
    ↓ 调用 /api/tracks /api/alerts /api/iot/latest
    ↓ 使用 LangChain ChatOpenAI 生成回答
```

## 环境配置

1. 复制配置：
```bash
cd ai-service
cp .env.example .env
```

2. 编辑 `.env`：
```env
OPENAI_API_KEY=sk-...
OPENAI_BASE_URL=https://api.openai.com/v1
LLM_MODEL=gpt-3.5-turbo
BACKEND_URL=http://localhost:4000
```

3. 安装依赖：
```bash
python -m venv .venv
source .venv/bin/activate  # Windows: .venv\Scripts\activate
pip install -r requirements.txt
```

4. 启动 AI 服务：
```bash
uvicorn app.main:app --host 0.0.0.0 --port 5000 --reload
```

5. 配置后端 `.env`：
```env
AI_SERVICE_URL=http://localhost:5000
```

## 后端接口

```bash
curl -X POST http://localhost:4000/api/ai/ask \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer <token>" \
  -d '{"question": "最近有什么告警？"}'
```

## 前端测试

1. 登录后进入“AI 助手”。
2. 输入问题，例如：
   - `UAV-001 在哪里？`
   - `最近有什么告警？`
   - `IoT 温度传感器数据如何？`
3. AI 服务会自动分类问题、拉取上下文、返回中文回答。

## Python 服务直接测试

```bash
curl -X POST http://localhost:5000/ai/ask \
  -H "Content-Type: application/json" \
  -d '{
    "question": "最近有什么告警？",
    "token": "<jwt_token>"
  }'
```

## 完整测试步骤

### 1. 启动基础服务
```bash
docker-compose up -d
cd backend
npm install
npm run dev

cd ../ai-service
python -m venv .venv
.venv\Scripts\activate
pip install -r requirements.txt
uvicorn app.main:app --host 0.0.0.0 --port 5000

cd ../frontend
npm install
npm run dev
```

### 2. 登录获取 token
```bash
curl -X POST http://localhost:4000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"username":"admin","password":"admin123"}'
```

### 3. 测试 AI 问答
```bash
curl -X POST http://localhost:4000/api/ai/ask \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer <token>" \
  -d '{"question": "最近有什么告警？"}'
```

### 4. 前端
访问 `http://localhost:5173/ai`，在输入框中提问。

## 已知待优化项
- 当前分类基于关键词匹配，应使用 Embedding/向量检索。
- 大模型可支持流式 SSE 输出，提升体验。
- 应支持会话历史和多轮对话。
- 向量知识库（RAG）尚未建立。

## 下一步

Sprint 10 将实现：
- 大模型语义分析与摘要
- 趋势预测与异常检测
- 生成态势分析报告
