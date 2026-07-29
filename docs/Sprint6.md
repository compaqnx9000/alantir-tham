# Sprint 6：卫星轨迹

## 目标
实现卫星 TLE 两行根数解析、SGP4 轨道预报、实时位置广播，并在 Cesium 三维地球上展示卫星轨道线与实时位置。

## 已完成功能
1. 后端集成 `satellite.js` 进行 SGP4 计算
2. `GET /api/satellites` 查询卫星列表
3. `GET /api/satellites/:id/orbit` 计算并存储未来 90 分钟轨道点
4. 定时广播 `satellite:position`（每 5 秒）
5. 前端 `SatelliteLayer.vue` 绘制轨道线与实时卫星点

## 依赖

```bash
cd backend
npm install
```

将安装 `satellite.js` 库。

## 准备真实 TLE

当前种子数据 `ISS` 的 TLE 是占位符，会导致轨道计算失败。请先替换为真实 TLE。

查询已有卫星：
```bash
curl http://localhost:4000/api/satellites -H "Authorization: Bearer <token>"
```

更新 TLE（用真实 TLE替换引号内容）：
```sql
UPDATE satellites
SET tle_line1 = '1 25544U 98067A ...',
    tle_line2 = '2 25544  51.6416 ...'
WHERE name = 'ISS';
```

可从 [Celestrak](https://celestrak.org/NORAD/elements/) 获取最新 ISS TLE。

## 后端接口测试

### 1. 获取卫星
```bash
curl http://localhost:4000/api/satellites -H "Authorization: Bearer <token>"
```

### 2. 计算轨道
```bash
curl "http://localhost:4000/api/satellites/<satellite_id>/orbit?minutes=90&step=1" \
  -H "Authorization: Bearer <token>"
```

预期：返回 90 个左右的轨道点，每个点包含 `lon`、`lat`、`altitude`（单位 km）。

### 3. 实时位置广播
启动后端后，每 5 秒广播一次 `satellite:position` 消息。可在浏览器控制台或 WebSocket 客户端监听。

## 前端测试

1. 登录后进入“三维地球”。
2. 等待 `SatelliteLayer` 加载，右侧地球应出现青色轨道线。
3. 青点沿轨道移动，每 5 秒更新一次实时位置。
4. 若轨道不显示，检查后端是否已替换为有效 TLE。

## WebSocket 消息

```json
{
  "type": "satellite:position",
  "payload": {
    "id": "...",
    "name": "ISS",
    "norad_id": "25544",
    "position": {
      "timestamp": "2026-07-29T...",
      "lon": 116.4,
      "lat": 39.9,
      "altitude": 408.5
    }
  }
}
```

## 完整测试步骤

### 1. 启动后端
```bash
cd backend
npm install
npm run dev
```

### 2. 替换 TLE
获取一条真实 ISS TLE 后，通过 psql 更新 `satellites` 表。

### 3. 计算轨道
```bash
curl "http://localhost:4000/api/satellites/<satellite_id>/orbit" \
  -H "Authorization: Bearer <token>"
```

### 4. 启动前端
```bash
cd frontend
npm run dev
```

### 5. 访问 `/globe`
- 三维地球显示卫星青色轨道线和卫星点。
- 5 秒后卫星点沿轨道移动。

## 已知待优化项
- 当前使用静态 90 分钟轨道线，应定时重新预报以覆盖时间流逝。
- 卫星点可替换为真实卫星 3D 模型。
- 多个卫星时建议按 NORAD ID 分组着色。

## 下一步

Sprint 7 将实现：
- AOI/区域管理页面
- 禁飞区/任务区三维绘制
- 空间查询与进入/离开检测
