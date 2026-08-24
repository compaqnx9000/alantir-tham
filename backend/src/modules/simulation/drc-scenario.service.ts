/**
 * DRC CAMP-LUBA 10-minute multi-indicator scenario for COP demos.
 * Injects areas, tracks, IoT, and alerts on a timed schedule.
 */
import { pool } from '../../db';
import { createArea, listAreas } from '../areas/areas.service';
import { createRule, listRules } from '../alerts/alert-rules.service';
import { createEvent } from '../alerts/events.service';
import { createAlert, getAlertDetails } from '../alerts/alerts.service';
import { processDetection } from '../tracks/tracks.service';
import { evaluateTrackPoint } from '../alerts/alert-engine.service';
import { insertIotData } from '../iot/iot.service';
import { broadcast } from '../websocket/websocket.service';

const TAG = '[drc-10min]';
const SCENARIO_ATTR = { scenario: 'DRC-EAST-AIRWATCH-01' };

/** CAMP-LUBA near Lubumbashi (Haut-Katanga). */
export const CAMP = { lon: 27.48, lat: -11.66, name: 'CAMP-LUBA' };

/** Simplified risk polygons [lon, lat] rings (closed). */
const AREAS: {
  name: string;
  type: string;
  ring: number[][];
  attributes: Record<string, any>;
}[] = [
  {
    name: 'DRC-NOGO-Nord-Kivu',
    type: 'no_fly',
    ring: [
      [28.5, -2.2],
      [30.2, -2.2],
      [30.2, 0.4],
      [28.5, 0.4],
      [28.5, -2.2],
    ],
    attributes: { ...SCENARIO_ATTR, risk: 'extreme', province: 'Nord-Kivu', policy: 'no_go' },
  },
  {
    name: 'DRC-NOGO-Ituri',
    type: 'no_fly',
    ring: [
      [28.0, 1.0],
      [30.5, 1.0],
      [30.5, 3.2],
      [28.0, 3.2],
      [28.0, 1.0],
    ],
    attributes: { ...SCENARIO_ATTR, risk: 'extreme', province: 'Ituri', policy: 'no_go' },
  },
  {
    name: 'DRC-HIGH-Haut-Katanga',
    type: 'zone',
    ring: [
      [26.8, -12.4],
      [28.2, -12.4],
      [28.2, -10.8],
      [26.8, -10.8],
      [26.8, -12.4],
    ],
    attributes: { ...SCENARIO_ATTR, risk: 'high', province: 'Haut-Katanga', policy: 'high_risk' },
  },
  {
    name: 'CAMP-LUBA-Buffer-20km',
    type: 'aoi',
    // rough square ~0.18 deg ≈ 20 km
    ring: [
      [27.3, -11.84],
      [27.66, -11.84],
      [27.66, -11.48],
      [27.3, -11.48],
      [27.3, -11.84],
    ],
    attributes: { ...SCENARIO_ATTR, camp: CAMP.name, radiusKm: 20 },
  },
];

/** Aircraft path: Nord-Kivu corridor → SE toward camp (fractions 0..1). */
const AIR_PATH: { lon: number; lat: number }[] = [
  { lon: 29.2, lat: -1.0 },
  { lon: 28.9, lat: -3.2 },
  { lon: 28.4, lat: -5.5 },
  { lon: 28.0, lat: -7.8 },
  { lon: 27.7, lat: -9.8 },
  { lon: 27.55, lat: -11.1 },
  { lon: 27.5, lat: -11.45 },
];

type RunState = {
  running: boolean;
  startedAt: number;
  timers: NodeJS.Timeout[];
  mode: 'realtime' | 'fast';
  tickMs: number;
};

let run: RunState | null = null;

function lerpPath(t: number) {
  const clamped = Math.max(0, Math.min(1, t));
  const seg = clamped * (AIR_PATH.length - 1);
  const i = Math.floor(seg);
  const f = seg - i;
  const a = AIR_PATH[i];
  const b = AIR_PATH[Math.min(i + 1, AIR_PATH.length - 1)];
  return {
    lon: a.lon + (b.lon - a.lon) * f,
    lat: a.lat + (b.lat - a.lat) * f,
  };
}

async function ensureNamedArea(def: (typeof AREAS)[0]) {
  const all = await listAreas();
  const hit = all.find((a) => a.name === def.name);
  const area = hit
    ? hit
    : await createArea({
        name: def.name,
        type: def.type,
        coordinates: def.ring,
        attributes: def.attributes,
      });
  try {
    const { ensureAreaObject } = await import('../ontology/ontology.service');
    await ensureAreaObject({ id: area.id, name: area.name, type: area.type });
    await pool.query(
      `UPDATE objects o
       SET geom = a.geom, updated_at = NOW()
       FROM object_aliases al
       JOIN areas a ON a.id = al.value::uuid
       WHERE al.scheme = 'area' AND al.value = $1 AND o.id = al.object_id`,
      [area.id]
    );
  } catch (err: any) {
    console.warn(`${TAG} ensureAreaObject`, err?.message || err);
  }
  return area;
}

async function ensureSensor(name: string, type: string, lon: number, lat: number) {
  const existing = await pool.query(`SELECT id FROM sensors WHERE name = $1 LIMIT 1`, [name]);
  if (existing.rows[0]) return existing.rows[0].id as string;
  const res = await pool.query(
    `INSERT INTO sensors (name, type, status, location, config, metadata)
     VALUES ($1, $2, 'active', ST_SetSRID(ST_MakePoint($3, $4), 4326), '{}'::jsonb, $5::jsonb)
     RETURNING id`,
    [name, type, lon, lat, JSON.stringify(SCENARIO_ATTR)]
  );
  return res.rows[0].id as string;
}

async function ensurePlatform(name: string, type: string, attrs: Record<string, any>) {
  const existing = await pool.query(`SELECT id FROM platforms WHERE name = $1 LIMIT 1`, [name]);
  if (existing.rows[0]) return existing.rows[0].id as string;
  const res = await pool.query(
    `INSERT INTO platforms (name, type, attributes)
     VALUES ($1, $2, $3::jsonb)
     RETURNING id`,
    [name, type, JSON.stringify({ ...SCENARIO_ATTR, ...attrs })]
  );
  return res.rows[0].id as string;
}

async function ensureFacilityObject() {
  const existing = await pool.query(
    `SELECT id FROM objects WHERE type = 'facility' AND name = $1 LIMIT 1`,
    [CAMP.name]
  );
  if (existing.rows[0]) return existing.rows[0].id as string;
  const res = await pool.query(
    `INSERT INTO objects (type, name, status, props, geom)
     VALUES ('facility', $1, 'active', $2::jsonb,
             ST_SetSRID(ST_MakePoint($3, $4), 4326))
     RETURNING id`,
    [
      CAMP.name,
      JSON.stringify({
        ...SCENARIO_ATTR,
        country: 'CD',
        province: 'Haut-Katanga',
        role: 'mining_camp',
      }),
      CAMP.lon,
      CAMP.lat,
    ]
  );
  return res.rows[0].id as string;
}

async function ensureScenarioRule(name: string, patch: {
  rule_type: string;
  severity: number;
  area_id?: string | null;
  conditions?: Record<string, any>;
  sla_ack_minutes?: number;
  sla_resolve_minutes?: number;
  description?: string;
}) {
  const rules = await listRules();
  const hit = rules.find((r) => r.name === name);
  if (hit) return hit;
  return createRule({
    name,
    rule_type: patch.rule_type,
    description: patch.description || 'DRC 10-min scenario',
    conditions: patch.conditions || { scenario: 'DRC-EAST-AIRWATCH-01' },
    severity: patch.severity,
    area_id: patch.area_id || undefined,
    enabled: true,
    sla_ack_minutes: patch.sla_ack_minutes ?? 5,
    sla_resolve_minutes: patch.sla_resolve_minutes ?? 30,
  });
}

async function raiseAlert(opts: {
  ruleId: string;
  eventType: string;
  severity: number;
  lon: number;
  lat: number;
  description: string;
  areaId?: string | null;
  platformId?: string | null;
  sensorId?: string | null;
  payload?: Record<string, any>;
}) {
  const event = await createEvent({
    event_type: opts.eventType,
    severity: opts.severity,
    lon: opts.lon,
    lat: opts.lat,
    area_id: opts.areaId || undefined,
    platform_id: opts.platformId || undefined,
    sensor_id: opts.sensorId || undefined,
    description: opts.description,
    payload: { ...SCENARIO_ATTR, ...(opts.payload || {}) },
  });
  const alert = await createAlert(event.id, opts.ruleId, opts.severity);
  const details = await getAlertDetails(alert.id);
  const payload = details || {
    ...alert,
    description: opts.description,
    event_lat: opts.lat,
    event_lng: opts.lon,
  };
  broadcast('alert:new', payload);
  return payload;
}

export type DrcScenarioAssets = {
  areas: Record<string, string>;
  sensors: { radar: string; iotCamp: string };
  platforms: string[];
  rules: Record<string, string>;
  campObjectId: string;
};

export async function ensureDrcScenarioAssets(): Promise<DrcScenarioAssets> {
  const areas: Record<string, string> = {};
  for (const def of AREAS) {
    const a = await ensureNamedArea(def);
    areas[def.name] = a.id;
  }

  const radar = await ensureSensor('DRC-ADS-B-Feed-01', 'radar', 29.0, -1.2);
  const iotCamp = await ensureSensor('CAMP-LUBA-Perimeter-01', 'iot', CAMP.lon, CAMP.lat);

  const platforms: string[] = [];
  for (let i = 1; i <= 5; i++) {
    platforms.push(
      await ensurePlatform(`SIM-AIR-0${i}`, 'aircraft', {
        callsign: `SA0${i}`,
        sim: true,
      })
    );
  }

  const campObjectId = await ensureFacilityObject();

  const ruleOsint = await ensureScenarioRule('DRC-OSINT-Threat-Spike', {
    rule_type: 'custom',
    severity: 3,
    description: 'OSINT / human intel threat spike near camp',
    sla_ack_minutes: 10,
    sla_resolve_minutes: 45,
  });
  const ruleAir = await ensureScenarioRule('DRC-AIR-MASS-CROSS-NFZ', {
    rule_type: 'area',
    severity: 5,
    area_id: areas['DRC-NOGO-Nord-Kivu'],
    conditions: { type: 'enter', action: 'alert', mode: 'enter' },
    sla_ack_minutes: 5,
    sla_resolve_minutes: 30,
  });
  const ruleCamp = await ensureScenarioRule('DRC-CAMP-PERIMETER', {
    rule_type: 'area',
    severity: 5,
    area_id: areas['CAMP-LUBA-Buffer-20km'],
    conditions: { type: 'enter', action: 'alert', mode: 'enter' },
    sla_ack_minutes: 5,
    sla_resolve_minutes: 20,
  });
  const ruleIot = await ensureScenarioRule('DRC-IoT-Perimeter-Trip', {
    rule_type: 'custom',
    severity: 4,
    description: 'Camp perimeter sensor trip / anomaly',
    conditions: { path: 'motion', operator: '>', threshold: 0 },
    sla_ack_minutes: 5,
    sla_resolve_minutes: 20,
  });
  const ruleFire = await ensureScenarioRule('DRC-Approach-Fire-Smoke', {
    rule_type: 'custom',
    severity: 4,
    description: 'Smoke/fire sighting on approach corridor',
  });
  const ruleRoad = await ensureScenarioRule('DRC-Road-Anomaly', {
    rule_type: 'custom',
    severity: 3,
    description: 'Road checkpoint / convoy delay',
  });

  return {
    areas,
    sensors: { radar, iotCamp },
    platforms,
    rules: {
      osint: ruleOsint.id,
      air: ruleAir.id,
      camp: ruleCamp.id,
      iot: ruleIot.id,
      fire: ruleFire.id,
      road: ruleRoad.id,
    },
    campObjectId,
  };
}

async function emitAirborne(
  assets: DrcScenarioAssets,
  progress: number,
  count: number,
  note: string
) {
  const base = lerpPath(progress);
  for (let i = 0; i < count; i++) {
    const platformId = assets.platforms[i % assets.platforms.length];
    const lon = base.lon + (i - 2) * 0.04;
    const lat = base.lat + (i % 2 === 0 ? 0.03 : -0.03);
    const { track, point } = await processDetection({
      platform_id: platformId,
      sensor_id: assets.sensors.radar,
      lon,
      lat,
      altitude: 5500 + i * 120,
      speed: 420 + i * 5,
      heading: 160,
      confidence: 0.9,
    });
    if (track) {
      await evaluateTrackPoint(track, point);
      broadcast('track:update', track);
    }
  }
  console.log(`${TAG} air x${count} @ ${base.lat.toFixed(3)},${base.lon.toFixed(3)} — ${note}`);
}

async function emitIot(
  assets: DrcScenarioAssets,
  value: Record<string, any>,
  description: string,
  raise = true
) {
  const data = await insertIotData({
    sensor_id: assets.sensors.iotCamp,
    lon: CAMP.lon + (Math.random() - 0.5) * 0.01,
    lat: CAMP.lat + (Math.random() - 0.5) * 0.01,
    value_json: { ...value, scenario: SCENARIO_ATTR.scenario },
  });
  broadcast('iot:data', data);
  if (raise) {
    await raiseAlert({
      ruleId: assets.rules.iot,
      eventType: 'iot_perimeter',
      severity: 4,
      lon: CAMP.lon,
      lat: CAMP.lat,
      description,
      sensorId: assets.sensors.iotCamp,
      payload: { value },
    });
  }
  console.log(`${TAG} iot — ${description}`);
}

function schedule(tickMs: number, minute: number, fn: () => Promise<void>) {
  if (!run) return;
  const t = setTimeout(() => {
    void fn().catch((err) => console.warn(`${TAG} tick ${minute} failed`, err?.message || err));
  }, minute * tickMs);
  run.timers.push(t);
}

export function getDrcScenarioStatus() {
  if (!run?.running) {
    return { running: false as const };
  }
  const elapsed = Date.now() - run.startedAt;
  const minute = Math.min(10, Math.floor(elapsed / run.tickMs));
  return {
    running: true as const,
    mode: run.mode,
    tickMs: run.tickMs,
    elapsedMs: elapsed,
    approxMinute: minute,
    camp: CAMP,
  };
}

export function stopDrcScenario() {
  if (!run) return { stopped: false };
  for (const t of run.timers) clearTimeout(t);
  run.running = false;
  run = null;
  broadcast('scenario:drc', { phase: 'stopped', scenario: SCENARIO_ATTR.scenario });
  return { stopped: true };
}

/**
 * @param mode realtime = 10 wall minutes; fast = ~90s (each "minute" = 9s)
 */
export async function startDrc10Min(opts: { mode?: 'realtime' | 'fast' } = {}) {
  if (run?.running) {
    return { ok: false, message: 'Scenario already running', status: getDrcScenarioStatus() };
  }

  const mode = opts.mode === 'realtime' ? 'realtime' : 'fast';
  const tickMs = mode === 'realtime' ? 60_000 : 9_000;

  const assets = await ensureDrcScenarioAssets();
  run = { running: true, startedAt: Date.now(), timers: [], mode, tickMs };

  broadcast('scenario:drc', {
    phase: 'start',
    mode,
    tickMs,
    scenario: SCENARIO_ATTR.scenario,
    camp: CAMP,
    areas: assets.areas,
    campObjectId: assets.campObjectId,
    playbook: 'Open globe → enable areas + tracks + telemetry → Duty desk',
  });

  // M0 — posture brief
  schedule(tickMs, 0, async () => {
    broadcast('scenario:drc', {
      phase: 'M0',
      title: '态势简报',
      text: '刚果（金）东部极高风险四省严禁前往；CAMP-LUBA 位于上加丹加高风险区。开始监控空情与周界。',
    });
  });

  // M1 — OSINT rumor
  schedule(tickMs, 1, async () => {
    await raiseAlert({
      ruleId: assets.rules.osint,
      eventType: 'osint_threat',
      severity: 3,
      lon: CAMP.lon + 0.15,
      lat: CAMP.lat + 0.08,
      description:
        '【OSINT】营地东北方向出现「武装人员集结」传闻（低置信）。建议与空情/周界交叉验证。',
      areaId: assets.areas['CAMP-LUBA-Buffer-20km'],
      payload: { confidence: 0.35, source: 'local_radio_social' },
    });
    broadcast('scenario:drc', { phase: 'M1', title: '开源威胁升温' });
  });

  // M2 — road anomaly / convoy
  schedule(tickMs, 2, async () => {
    await raiseAlert({
      ruleId: assets.rules.road,
      eventType: 'road_anomaly',
      severity: 3,
      lon: 27.62,
      lat: -11.4,
      description:
        '【道路异常】补给线北段临时设卡，车队延误；当地向导拒跑该路段。可能清场或踩点。',
      payload: { route: 'LUBA-NORTH-SUPPLY' },
    });
    broadcast('scenario:drc', { phase: 'M2', title: '道路设卡/车队延误' });
  });

  // M3 — first aircraft in Nord-Kivu
  schedule(tickMs, 3, async () => {
    await emitAirborne(assets, 0.05, 3, '进入北基伍走廊');
    await raiseAlert({
      ruleId: assets.rules.air,
      eventType: 'air_mass_cross',
      severity: 4,
      lon: 29.2,
      lat: -1.0,
      description:
        '【空情】北基伍极高风险区出现多架次航空器过境（密度高于日常走廊）。开始追踪航向。',
      areaId: assets.areas['DRC-NOGO-Nord-Kivu'],
      platformId: assets.platforms[0],
    });
    broadcast('scenario:drc', { phase: 'M3', title: '空情密度上升' });
  });

  // M4 — mass air + southeast vector
  schedule(tickMs, 4, async () => {
    await emitAirborne(assets, 0.25, 5, '向东南汇聚');
    await raiseAlert({
      ruleId: assets.rules.air,
      eventType: 'air_mass_cross',
      severity: 5,
      lon: 28.7,
      lat: -3.5,
      description:
        '【空情升级】滑动窗口内 ≥5 架次，航迹呈东南向（朝加丹加/营地方向）汇聚。橙色预警。',
      areaId: assets.areas['DRC-NOGO-Nord-Kivu'],
      platformId: assets.platforms[1],
    });
    broadcast('scenario:drc', { phase: 'M4', title: '空情汇聚·橙色' });
  });

  // M5 — perimeter IoT trips
  schedule(tickMs, 5, async () => {
    await emitIot(
      assets,
      { motion: 1, sector: 'NE', contacts: 3, battery: 72 },
      '【周界】东北扇区红外/运动传感器连续触发（疑似踩点）'
    );
    broadcast('scenario:drc', { phase: 'M5', title: '周界踩点' });
  });

  // M6 — fire/smoke on approach + more air
  schedule(tickMs, 6, async () => {
    await emitAirborne(assets, 0.55, 4, '接近走廊中段');
    await raiseAlert({
      ruleId: assets.rules.fire,
      eventType: 'fire_smoke',
      severity: 4,
      lon: 27.9,
      lat: -9.5,
      description:
        '【烟火】接近走廊中段出现烟火/燃烧点报告（非确认交火）。可能牵制或侦察伴随。',
      payload: { kind: 'smoke_sighting' },
    });
    broadcast('scenario:drc', { phase: 'M6', title: '烟火+空情' });
  });

  // M7 — protest divert + air nearer camp
  schedule(tickMs, 7, async () => {
    await emitAirborne(assets, 0.75, 4, '进入上加丹加方向');
    await raiseAlert({
      ruleId: assets.rules.osint,
      eventType: 'civil_unrest',
      severity: 3,
      lon: 27.55,
      lat: -11.55,
      description:
        '【游行改道】原计划城区集会改路线贴近营地补给主干道，局部冲突风险上升。',
      areaId: assets.areas['CAMP-LUBA-Buffer-20km'],
    });
    broadcast('scenario:drc', { phase: 'M7', title: '游行改道+航迹逼近' });
  });

  // M8 — continuous perimeter + camp buffer threat
  schedule(tickMs, 8, async () => {
    await emitAirborne(assets, 0.88, 3, '逼近营地缓冲圈');
    await emitIot(
      assets,
      { motion: 1, sector: 'N', contacts: 6, radio_noise: true, battery: 68 },
      '【周界升级】北扇区连续触发 + 通信噪声；建议戒严/进掩体'
    );
    await raiseAlert({
      ruleId: assets.rules.camp,
      eventType: 'camp_threat_window',
      severity: 5,
      lon: CAMP.lon,
      lat: CAMP.lat,
      description:
        '【红色窗口】空情逼近营地 20km 缓冲圈 + 周界异动叠加。建议立即选定 COA（就地加固 / 分段撤离）。',
      areaId: assets.areas['CAMP-LUBA-Buffer-20km'],
      platformId: assets.platforms[0],
    });
    broadcast('scenario:drc', { phase: 'M8', title: '红色预警·COA' });
  });

  // M9 — decision / final tracks
  schedule(tickMs, 9, async () => {
    await emitAirborne(assets, 0.95, 2, '最终接近');
    broadcast('scenario:drc', {
      phase: 'M9',
      title: '决策点',
      text: '值班长：认领 L5 告警 → 钉调查 → COA A 加固并准备 B 撤离；医疗组确认疟疾/外伤包。',
    });
  });

  // M10 — end
  schedule(tickMs, 10, async () => {
    broadcast('scenario:drc', {
      phase: 'M10',
      title: '想定结束',
      text: '预警窗口结束。成功条件：已认领、已建案件、已选定 COA 并下达任务。可写回结果（实警加固 / 虚警降级）。',
      done: true,
    });
    if (run) {
      for (const t of run.timers) clearTimeout(t);
      run.running = false;
      run = null;
    }
    console.log(`${TAG} complete`);
  });

  console.log(`${TAG} started mode=${mode} tickMs=${tickMs}`);
  return {
    ok: true,
    mode,
    tickMs,
    durationMs: 10 * tickMs,
    camp: CAMP,
    assets: {
      areas: assets.areas,
      campObjectId: assets.campObjectId,
      platformCount: assets.platforms.length,
      rules: Object.keys(assets.rules),
    },
    tips: [
      '地球视图打开区域图层，定位 CAMP-LUBA（约 27.48, -11.66）',
      '打开遥测面板看周界 IoT；值班台认领 L4/L5 告警',
      '调查抽屉钉选营地与告警，生成 COA',
      mode === 'fast' ? '当前为加速模式：约 90 秒播完 10 个想定分钟' : '实时模式：10 分钟墙钟',
    ],
  };
}
