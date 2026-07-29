# Sprint 1：认证与权限

## 目标
完成用户登录、JWT 鉴权、角色权限、前端路由守卫的基础能力，为后续模块提供统一的认证入口。

## 已完成功能
1. 工程脚手架（前端、后端、数据库、容器）
2. 用户/角色数据库迁移与种子数据
3. 后端 Auth API：`/api/auth/login`、`/api/auth/register`、`/api/auth/me`、`/api/auth/users`
4. JWT 中间件与权限校验
5. 前端登录页、首页、Pinia 状态、Vue Router 路由守卫

## 测试步骤

### 环境准备

```bash
cd D:/WORK/ZeroGLab/Devin-Projects/situation-awareness
cp backend/.env.example backend/.env
docker-compose up -d
```

```bash
psql -h localhost -U sa -d sa -f database/migrations/001_create_users_and_roles.sql
psql -h localhost -U sa -d sa -f database/migrations/002_seed_roles_and_admin.sql
```

### 后端测试

#### 1. 健康检查
```bash
curl http://localhost:4000/health
```
预期：返回 `{"status":"ok"...}`

#### 2. 管理员登录
```bash
curl -X POST http://localhost:4000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"username":"admin","password":"admin123"}'
```
预期：返回包含 `token` 和 `user` 的 JSON。

#### 3. 获取当前用户
```bash
curl http://localhost:4000/api/auth/me \
  -H "Authorization: Bearer <token>"
```
预期：返回当前用户信息和权限列表。

#### 4. 列出用户（admin）
```bash
curl http://localhost:4000/api/auth/users \
  -H "Authorization: Bearer <token>"
```
预期：返回用户列表，包含 `roles` 数组。

#### 5. 权限校验
```bash
curl http://localhost:4000/api/auth/users \
  -H "Authorization: Bearer <operator-token>"
```
预期：返回 403 Forbidden。

### 前端测试

1. 打开 `http://localhost:3000`
2. 未登录时自动跳转到 `/login`
3. 使用 `admin` / `admin123` 登录
4. 登录成功后跳转到首页，显示用户名、角色、权限
5. 点击退出，回到登录页
6. 手动输入错误密码，显示错误提示

## 已知待优化项
- 注册接口目前未限制权限，Sprint 后续接入管理员权限控制。
- 缺少刷新 Token 机制，当前 Token 24h 过期。
- 未接入邮箱/短信验证。
