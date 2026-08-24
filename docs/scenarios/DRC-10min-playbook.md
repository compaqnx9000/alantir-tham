# 想定演练：刚果（金）CAMP-LUBA · 10 分钟多征兆预警

> 代号：`DRC-EAST-AIRWATCH-01`  
> 保护目标：矿业营地 **CAMP-LUBA**（约 `27.48, -11.66`，上加丹加）  
> 目的：用多种征兆（不仅飞机）在袭击窗口前完成认领 / 调查 / COA

---

## 如何开演（模拟数据）

需要管理员权限账号（`settings:manage` 或 `view:all`）。

### 加速模式（推荐演示，约 90 秒播完）

```bash
# 登录后带 JWT
curl -X POST http://localhost:4000/api/simulation/drc-10min \
  -H "Authorization: Bearer <TOKEN>" \
  -H "Content-Type: application/json" \
  -d "{\"mode\":\"fast\"}"
```

### 实时 10 分钟

```bash
curl -X POST http://localhost:4000/api/simulation/drc-10min \
  -H "Authorization: Bearer <TOKEN>" \
  -H "Content-Type: application/json" \
  -d "{\"mode\":\"realtime\"}"
```

### 其它

| 接口 | 作用 |
|------|------|
| `POST /api/simulation/drc-10min/seed` | 只种子区域/营地/规则，不播时间线 |
| `GET /api/simulation/drc-10min/status` | 查看是否在跑 |
| `POST /api/simulation/drc-10min/stop` | 停止 |

也可用仓库脚本：

```powershell
cd backend
node ../scripts/run-drc-10min.mjs fast
# 或: node ../scripts/run-drc-10min.mjs realtime
```

---

## COP 操作席位（开演前）

1. 打开地球视图，飞到刚果（金）东部 / `CAMP-LUBA`
2. 打开**区域**图层（应出现 `DRC-NOGO-*`、`CAMP-LUBA-Buffer-20km`）
3. 打开**告警馈送** + **值班台** `/duty`
4. 打开**遥测**面板（周界 IoT）
5. 准备好**调查抽屉**与 COA

---

## 10 分钟时间线（想定分钟）

| 分 | 征兆 | 你在 COP 上应看到 | 建议动作 |
|----|------|-------------------|----------|
| **0** | 态势简报 | WS `scenario:drc` M0；区域已就位 | 值班交班：强调极高风险四省禁入 |
| **1** | **OSINT 集结传闻** | L3 告警「武装人员集结」 | 钉进调查，标低置信 |
| **2** | **道路设卡 / 车队延误** | L3 道路异常告警 | 停发非必要补给；记路线 |
| **3** | **空情初现**（北基伍） | 多条 `SIM-AIR-*` 航迹 + 空情告警 | 叠航迹，确认在 NO-GO 区 |
| **4** | **空情汇聚东南** | L5 空情升级 | **橙色预警**；值班认领 |
| **5** | **周界踩点** | 遥测运动触发 + IoT 告警 | 加强东北扇区观察哨 |
| **6** | **烟火 + 空情中段** | 烟火告警；航迹继续南压 | 排除日常火点；升权关注 |
| **7** | **游行改道贴近营地** | 民情告警 + 航迹进加丹加方向 | 主干道管控；人员减少外出 |
| **8** | **红色窗口** | L5 营地缓冲威胁 + 周界升级 | **COA：A 加固，准备 B 撤离**；医疗待命 |
| **9** | 决策点 | 航迹最终接近 | 下达任务；通报客户 |
| **10** | 结束 | `scenario:drc` done | 写回结果；复盘审计 |

---

## 成功标准（10 分钟内）

- [ ] 至少认领 1 条 L4/L5 告警  
- [ ] 调查案件钉选：营地 + ≥1 告警/航迹  
- [ ] 选定 COA 并下达 ≥1 任务  
- [ ] 值班台留一条交接笔记  

---

## 模拟能力说明

| 征兆 | 是否注入后端 | 说明 |
|------|--------------|------|
| 风险区 / 营地缓冲 | ✅ | `areas` |
| 航空器航迹 | ✅ | `SIM-AIR-01..05` + `track:update` |
| 告警 | ✅ | `alert:new`（OSINT/道路/空情/烟火/周界/营地） |
| 周界 IoT | ✅ | `iot:data` + 告警 |
| NASA FIRMS 真火点层 | ❌ | 用「烟火目击」告警代替，避免伪造卫星源 |
| 真实 ADS-B 民航 | ❌ | 用仿真平台航迹，避免污染真源 |

---

## 通报话术（M8 红色）

> 空情自北基伍异常南压，叠加 OSINT 集结传闻、补给线设卡、周界连续触发与游行改道。研判 **CAMP-LUBA 遭袭/侦察风险升高**。即刻就地加固，非必要人员准备分段撤离，医疗确认急救与后送。
