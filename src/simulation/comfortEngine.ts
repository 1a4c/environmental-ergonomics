export interface RoomEntity {
  id: string;
  label: string;
  x: number; // meters, 0..6.0
  y: number; // meters, 0..4.5
}

export interface RoomObstacle {
  id: string;
  label: string;
  x: number; // center x in meters
  y: number; // center y in meters
  w: number; // width in meters
  h: number; // height in meters
  enabled: boolean;
}

export interface HexCell {
  id: string;
  cx: number;
  cy: number;
  velocity: number; // m/s
  comfortScore: number; // 0..100
  blocked: boolean;
  protectedZone: boolean;
}

export interface SimulationParams {
  scenarioId: string;
  customPrompt: string;
  temperature: number; // 20..34 C
  humidity: number; // 35..85 %
  hrvMs: number; // 25..95 ms
  noiseCeilingDba: number; // 18..45 dBA
  trackingMode: 'follow' | 'avoid_protected' | 'full_room';
  showHexGrid: boolean;
  privacySealed: boolean;
  gustVariance: number; // 0..1
}

export interface SimulationMetrics {
  comfortIndex: number; // %
  noiseDba: number; // dBA
  powerWatts: number; // W
  hexCoveragePct: number; // %
  coveredHexCount: number;
  totalHexCount: number;
  targetRpm: number;
  fanYawDeg: number; // -65..+65 deg relative to +X axis
  louverDeg: number; // -20..+20 deg
  airflowVelocityMs: number; // m/s
  apparentTempC: number;
  breathRateBpm: number;
  fatigueIndex: number; // 0..100
  inferenceLatencyMs: number;
  kFoldAccuracyPct: number;
  bearingTempC: number;
  snrDb: number;
  zkProofHash: string;
  hexCells: HexCell[];
  optimalRoutePoints: Array<{ x: number; y: number }>;
  radarFeatures: Array<{ label: string; value: number; baseline: number }>;
}

export const ROOM_W = 6.0;
export const ROOM_H = 4.5;
export const FAN_POS = { x: 0.48, y: 2.25 };

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

// Ray-AABB intersection test to model Layer 1 (laser, scanned) aerodynamic shadow
export function rayHitsRect(
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  rx: number,
  ry: number,
  rw: number,
  rh: number
): boolean {
  const minX = rx - rw / 2;
  const maxX = rx + rw / 2;
  const minY = ry - rh / 2;
  const maxY = ry + rh / 2;

  const dx = x1 - x0;
  const dy = y1 - y0;

  let tMin = 0;
  let tMax = 1;

  if (Math.abs(dx) < 1e-6) {
    if (x0 < minX || x0 > maxX) return false;
  } else {
    const invD = 1 / dx;
    let t1 = (minX - x0) * invD;
    let t2 = (maxX - x0) * invD;
    if (t1 > t2) [t1, t2] = [t2, t1];
    tMin = Math.max(tMin, t1);
    tMax = Math.min(tMax, t2);
    if (tMin > tMax) return false;
  }

  if (Math.abs(dy) < 1e-6) {
    if (y0 < minY || y0 > maxY) return false;
  } else {
    const invD = 1 / dy;
    let t1 = (minY - y0) * invD;
    let t2 = (maxY - y0) * invD;
    if (t1 > t2) [t1, t2] = [t2, t1];
    tMin = Math.max(tMin, t1);
    tMax = Math.min(tMax, t2);
    if (tMin > tMax) return false;
  }

  return tMin < tMax && tMax > 0 && tMin < 1;
}

function pointInsideRect(x: number, y: number, obs: RoomObstacle, pad = 0.08): boolean {
  return (
    obs.enabled &&
    x >= obs.x - obs.w / 2 - pad &&
    x <= obs.x + obs.w / 2 + pad &&
    y >= obs.y - obs.h / 2 - pad &&
    y <= obs.y + obs.h / 2 + pad
  );
}

// Deterministic hash string for Layer 7 (sealed_proof)
function computeSealedProofHash(
  primary: RoomEntity,
  protectedUser: RoomEntity,
  sealed: boolean,
  tickSeed: number
): string {
  const raw = `${primary.x.toFixed(2)}:${primary.y.toFixed(2)}|${protectedUser.x.toFixed(2)}:${protectedUser.y.toFixed(2)}|${sealed ? 'ZK1' : 'OPEN'}|${Math.floor(tickSeed / 2)}`;
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  for (let i = 0; i < raw.length; i++) {
    const c = raw.charCodeAt(i);
    h1 ^= c;
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= c + (i << 3);
    h2 = Math.imul(h2, 0x85ebca6b);
  }
  const part1 = (h1 >>> 0).toString(16).padStart(8, '0');
  const part2 = (h2 >>> 0).toString(16).padStart(8, '0');
  return `zkp-${part1}${part2}`;
}

export function interpretNaturalPrompt(promptText: string, current: SimulationParams): Partial<SimulationParams> {
  const q = promptText.toLowerCase();
  const patch: Partial<SimulationParams> = { customPrompt: promptText };

  if (q.includes('嬰') || q.includes('baby') || q.includes('老人') || q.includes('避')) {
    patch.trackingMode = 'avoid_protected';
    patch.noiseCeilingDba = Math.min(current.noiseCeilingDba, 25);
    patch.gustVariance = 0.35;
  } else if (q.includes('睡') || q.includes('sleep') || q.includes('靜') || q.includes('夜')) {
    patch.trackingMode = 'full_room';
    patch.noiseCeilingDba = 21;
    patch.gustVariance = 0.28;
    patch.showHexGrid = true;
  } else if (q.includes('追') || q.includes('辦公') || q.includes('熱') || q.includes('強')) {
    patch.trackingMode = 'follow';
    patch.noiseCeilingDba = Math.max(current.noiseCeilingDba, 30);
    patch.gustVariance = 0.42;
  } else if (q.includes('自然') || q.includes('微風') || q.includes('森林')) {
    patch.trackingMode = 'follow';
    patch.gustVariance = 0.74;
    patch.noiseCeilingDba = 26;
  } else if (q.includes('省電') || q.includes('循環') || q.includes('全室') || q.includes('eco')) {
    patch.trackingMode = 'full_room';
    patch.showHexGrid = true;
    patch.gustVariance = 0.25;
  }

  return patch;
}

export function computeSimulation(
  params: SimulationParams,
  primaryUser: RoomEntity,
  protectedUser: RoomEntity,
  obstacles: RoomObstacle[],
  timeSec: number
): SimulationMetrics {
  const activeObstacles = obstacles.filter((o) => o.enabled);

  // Target direction from fan to primary user
  const dxP = primaryUser.x - FAN_POS.x;
  const dyP = primaryUser.y - FAN_POS.y;
  const distP = Math.hypot(dxP, dyP);
  const angleToPrimaryDeg = (Math.atan2(dyP, dxP) * 180) / Math.PI;

  const dxProt = protectedUser.x - FAN_POS.x;
  const dyProt = protectedUser.y - FAN_POS.y;
  const angleToProtDeg = (Math.atan2(dyProt, dxProt) * 180) / Math.PI;

  // Thermal & physiological demand (Layer 2 & Layer 3)
  const thermalLoad = clamp((params.temperature - 22) / 12, 0.1, 1.0);
  const humidityPenalty = clamp((params.humidity - 50) / 50, 0, 0.35);
  const fatigueIndex = Math.round(clamp(100 - (params.hrvMs - 20) * 1.15 + thermalLoad * 18, 12, 92));
  const breathRateBpm = Number((13.2 + fatigueIndex * 0.065 + Math.sin(timeSec * 0.5) * 0.2).toFixed(1));

  // Noise ceiling limits max RPM
  const maxRpmFromNoise = clamp((params.noiseCeilingDba - 14) * 38, 320, 1380);
  const demandRpm = 380 + thermalLoad * 680 + humidityPenalty * 220;
  const gustWave =
    1 +
    params.gustVariance *
      0.18 *
      (Math.sin(timeSec * 1.15) * 0.65 + Math.sin(timeSec * 2.3 + 0.8) * 0.35);
  const targetRpm = Math.round(clamp(demandRpm * gustWave, 320, maxRpmFromNoise));

  // Fan yaw oscillation depending on trackingMode (Layer 4 route)
  let fanYawDeg = angleToPrimaryDeg;
  if (params.trackingMode === 'full_room') {
    fanYawDeg = Math.sin(timeSec * 0.42) * 52;
  } else if (params.trackingMode === 'avoid_protected') {
    // Steer gently around protected user toward primary or bounce off wall
    const diff = angleToPrimaryDeg - angleToProtDeg;
    if (Math.abs(diff) < 24) {
      const evadeSign = diff >= 0 ? 1 : -1;
      fanYawDeg = clamp(angleToProtDeg + evadeSign * 30 + Math.sin(timeSec * 0.7) * 12, -62, 62);
    } else {
      fanYawDeg = clamp(angleToPrimaryDeg + Math.sin(timeSec * 0.55) * 16, -62, 62);
    }
  } else {
    fanYawDeg = clamp(angleToPrimaryDeg + Math.sin(timeSec * 0.65) * 10, -62, 62);
  }

  const louverDeg = Number((Math.sin(timeSec * 0.9) * (6 + params.gustVariance * 14)).toFixed(1));
  const airflowVelocityMs = Number(((targetRpm / 1100) * 2.45 * clamp(1 - distP * 0.08, 0.45, 1)).toFixed(2));
  const noiseDba = Number((14.2 + Math.pow(targetRpm / 340, 1.48) * 3.1).toFixed(1));
  const powerWatts = Number((2.1 + Math.pow(targetRpm / 400, 2.05) * 2.4).toFixed(1));
  const coolingEffectC = airflowVelocityMs * 1.35 * (1 - humidityPenalty * 0.5);
  const apparentTempC = Number((params.temperature - coolingEffectC).toFixed(1));

  // Layer 4: Hexagonal Grid Generation & Coverage calculation
  const hexRadius = 0.42;
  const colStep = hexRadius * 1.5;
  const rowStep = hexRadius * Math.sqrt(3);
  const hexCells: HexCell[] = [];
  let coveredCount = 0;

  for (let col = 0; col < 10; col++) {
    const cx = 0.55 + col * colStep;
    if (cx > ROOM_W - 0.35) continue;
    for (let row = 0; row < 7; row++) {
      const cy = 0.45 + row * rowStep + (col % 2 === 1 ? rowStep / 2 : 0);
      if (cy > ROOM_H - 0.35) continue;

      const blockedByObs = activeObstacles.some((obs) =>
        pointInsideRect(cx, cy, obs, 0.06) ||
        rayHitsRect(FAN_POS.x, FAN_POS.y, cx, cy, obs.x, obs.y, obs.w, obs.h)
      );

      const distToCell = Math.hypot(cx - FAN_POS.x, cy - FAN_POS.y);
      const cellAngle = (Math.atan2(cy - FAN_POS.y, cx - FAN_POS.x) * 180) / Math.PI;
      const distToProt = Math.hypot(cx - protectedUser.x, cy - protectedUser.y);
      const isProtectedZone = distToProt < 0.72;

      // Cone alignment + indirect bounce flow
      const coneSpread = params.trackingMode === 'full_room' ? 68 : 42;
      const angularFit = clamp(1 - Math.abs(cellAngle - fanYawDeg) / coneSpread, 0.15, 1);
      const indirectDiffusion = blockedByObs ? 0.24 : 1.0;
      const rawVel =
        (targetRpm / 1000) *
        2.6 *
        clamp(1 - distToCell / 7.5, 0.22, 1.0) *
        (0.35 + 0.65 * angularFit) *
        indirectDiffusion;

      const vel = Number(
        (params.trackingMode === 'avoid_protected' && isProtectedZone ? rawVel * 0.22 : rawVel).toFixed(2)
      );

      const targetComfortVel = params.trackingMode === 'avoid_protected' && isProtectedZone ? 0.25 : 1.15;
      const comfortScore = Math.round(clamp(100 - Math.abs(vel - targetComfortVel) * 32 - Math.abs(apparentTempC - 24.5) * 4, 42, 99));

      if (vel >= 0.42 || (params.trackingMode === 'avoid_protected' && isProtectedZone)) {
        coveredCount++;
      }

      hexCells.push({
        id: `hex-${col}-${row}`,
        cx,
        cy,
        velocity: vel,
        comfortScore,
        blocked: blockedByObs,
        protectedZone: isProtectedZone,
      });
    }
  }

  const totalHexCount = hexCells.length || 1;
  const hexCoveragePct = Number(((coveredCount / totalHexCount) * 100).toFixed(1));

  // Optimal airflow route polyline (from fan toward primary user, curving past obstacles or protected zone)
  const midX = (FAN_POS.x + primaryUser.x) * 0.5;
  let midY = (FAN_POS.y + primaryUser.y) * 0.5;
  if (params.trackingMode === 'avoid_protected') {
    const pushDir = protectedUser.y <= midY ? 0.95 : -0.95;
    midY = clamp(midY + pushDir, 0.5, ROOM_H - 0.5);
  } else if (activeObstacles.some((obs) => rayHitsRect(FAN_POS.x, FAN_POS.y, primaryUser.x, primaryUser.y, obs.x, obs.y, obs.w, obs.h))) {
    midY = clamp(midY - 0.85, 0.5, ROOM_H - 0.5);
  }

  const optimalRoutePoints = [
    { x: FAN_POS.x, y: FAN_POS.y },
    { x: FAN_POS.x + (midX - FAN_POS.x) * 0.55, y: FAN_POS.y + (midY - FAN_POS.y) * 0.75 },
    { x: midX, y: midY },
    { x: primaryUser.x, y: primaryUser.y },
  ];

  // Overall Human-Centric Comfort Index
  const tempComfortPenalty = Math.abs(apparentTempC - 24.6) * 3.8;
  const noisePenalty = Math.max(0, noiseDba - params.noiseCeilingDba) * 2.5;
  const protectedSafetyBonus = params.trackingMode === 'avoid_protected' ? 3.2 : 0;
  const comfortIndex = Number(
    clamp(98.2 - tempComfortPenalty - noisePenalty + protectedSafetyBonus - (100 - hexCoveragePct) * 0.08, 64, 99.4).toFixed(1)
  );

  // Layer 3 Radar Features
  const radarFeatures = [
    { label: '體感溫控', value: Math.round(clamp(100 - Math.abs(apparentTempC - 24.5) * 12, 35, 98)), baseline: 68 },
    { label: '濕度蒸發', value: Math.round(clamp(96 - Math.abs(params.humidity - 55) * 1.1, 40, 96)), baseline: 64 },
    { label: '風切柔和', value: Math.round(clamp(62 + params.gustVariance * 34, 48, 97)), baseline: 52 },
    { label: '代謝適應', value: Math.round(clamp(100 - fatigueIndex * 0.45, 45, 96)), baseline: 60 },
    { label: '聲學靜謐', value: Math.round(clamp(105 - noiseDba * 1.65, 35, 98)), baseline: 55 },
    { label: '循環均勻', value: Math.round(clamp(hexCoveragePct, 42, 98)), baseline: 58 },
  ];

  return {
    comfortIndex,
    noiseDba,
    powerWatts,
    hexCoveragePct,
    coveredHexCount: coveredCount,
    totalHexCount,
    targetRpm,
    fanYawDeg: Number(fanYawDeg.toFixed(1)),
    louverDeg,
    airflowVelocityMs,
    apparentTempC,
    breathRateBpm,
    fatigueIndex,
    inferenceLatencyMs: Number((11.4 + activeObstacles.length * 1.3).toFixed(1)),
    kFoldAccuracyPct: Number((95.8 - params.gustVariance * 0.6).toFixed(1)),
    bearingTempC: Number((31.4 + powerWatts * 0.62).toFixed(1)),
    snrDb: Number((28.4 - Math.max(0, noiseDba - 25) * 0.25).toFixed(1)),
    zkProofHash: computeSealedProofHash(primaryUser, protectedUser, params.privacySealed, timeSec),
    hexCells,
    optimalRoutePoints,
    radarFeatures,
  };
}
