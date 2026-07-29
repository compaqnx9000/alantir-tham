# Sprint 7：区域与空间分析

## 目标
完成区域（AOI/禁飞区/任务区/通用区）的 CRUD、空间查询（点是否在区域内、目标是否进入区域、附近目标），并提供前端管理页面。

## 已完成功能
1. 后端区域 CRUD：`GET /api/areas`、`POST /api/areas`、`PUT /api/areas/:id`、`DELETE /api/areas/:id`
2. 空间查询：`POST /api/areas/contains`、`GET /api/areas/:id/targets`、`GET /api/areas/nearby/targets`
3. PostGIS `ST_Intersects`、`ST_DWithin` 实现空间分析
4. 前端 `AreaManager.vue` 管理区域列表与创建

## API 测试

### 1. 创建区域
```bash
curl -X POST http://localhost:4000/api/areas \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer <token>" \
  -d '{
    "name": "Test AOI",
    "type": "aoi",
    "coordinates": [
      [116.30, 39.85],
      [116.35, 39.85],
      [116.35, 39.90],
      [116.30, 39.90],
      [116.30, 39.85]
    ]
  }'
```

### 2. 查询区域
```bash
curl http://localhost:4000/api/areas -H "Authorization: Bearer <token>"
```

### 3. 判断点是否在任意区域内
```bash
curl -X POST http://localhost:4000/api/areas/contains \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer <token>" \
  -d '{"lon": 116.32, "lat": 39.87}'
```

### 4. 查询区域内目标
```bash
curl http://localhost:4000/api/areas/<area_id>/targets \
  -H "Authorization: Bearer <token>"
```

### 5. 查询附近目标
```bash
curl "http://localhost:4000/api/areas/nearby/targets?lon=116.32&lat=39.87&radius=50000" \
  -H "Authorization: Bearer <token>"
```

## 前端测试

1. 登录后进入“区域管理”。
2. 页面列出已有区域（Beijing AOI、No-Fly-Zone-01 等）。
3. 在表单中输入名称、选择类型、粘贴 WGS84 坐标数组。
4. 点击“创建区域”，列表自动刷新。
5. 切换至“三维地球”，新区域以半透明多边形显示。
6. 调用 `/api/areas/contains` 或 `/api/areas/nearby/targets` 验证空间查询。

## 注意事项

- 坐标数组第一个点与最后一个点不必须相同，后端会自动闭合多边形。
- `type` 必须是 `aoi`、`no_fly`、`mission`、`admin`、`zone` 之一。
- `ST_DWithin` 的 `radius` 单位为米。

## 完整测试步骤

### 1. 创建区域
```bash
curl -X POST http://localhost:4000/api/areas \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer <token>" \
  -d '{
    "name": "TestZone",
    "type": "no_fly",
    "coordinates": [
      [116.33, 39.86],
      [116.36, 39.86],
      [116.36, 39.89],
      [116.33, 39.89],
      [116.33, 39.86]
    ]
  }'
```

### 2. 判断点是否在区域内
```bash
curl -X POST http://localhost:4000/api/areas/contains \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer <token>" \
  -d '{"lon": 116.345, "lat": 39.875}'
```

预期返回包含 `TestZone` 的数组。

### 3. 查询区域外点
```bash
curl -X POST http://localhost:4000/api/areas/contains \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer <token>" \
  -d '{"lon": 116.0, "lat": 39.0}'
```

预期返回空数组。

## 已知待优化项
- 区域创建应支持在 Cesium 三维地球上直接点击绘制。
- 空间查询应与告警规则联动（进入/离开自动触发告警）。
- 应支持区域聚合统计、区域热力图。

## 下一步

Sprint 8 将实现：
- 告警规则引擎
- 进入/离开区域告警
- 告警中心与告警确认
