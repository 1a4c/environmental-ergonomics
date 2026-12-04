import React, { useEffect, useRef, useState } from 'react';
import {
  FAN_POS,
  ROOM_H,
  ROOM_W,
  RoomEntity,
  RoomObstacle,
  SimulationMetrics,
  SimulationParams,
  rayHitsRect,
} from '../simulation/comfortEngine';

interface RoomAirflowCanvasProps {
  params: SimulationParams;
  metrics: SimulationMetrics;
  primaryUser: RoomEntity;
  protectedUser: RoomEntity;
  obstacles: RoomObstacle[];
  isRunning: boolean;
  onMovePrimaryUser: (x: number, y: number) => void;
  onMoveProtectedUser: (x: number, y: number) => void;
  onMoveObstacle: (id: string, x: number, y: number) => void;
}

interface FlowParticle {
  t: number; // 0..1 progress along flow
  angleOffset: number;
  speedScale: number;
  radialDrift: number;
}

export const RoomAirflowCanvas: React.FC<RoomAirflowCanvasProps> = ({
  params,
  metrics,
  primaryUser,
  protectedUser,
  obstacles,
  isRunning,
  onMovePrimaryUser,
  onMoveProtectedUser,
  onMoveObstacle,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const particlesRef = useRef<FlowParticle[]>([]);
  const dragTargetRef = useRef<{ type: 'primary' | 'protected' | 'obstacle'; id?: string } | null>(null);

  const [hoverProbe, setHoverProbe] = useState<{ x: number; y: number; vel: number } | null>(null);
  const [showLidarRays, setShowLidarRays] = useState(true);
  const [showFlowRoute, setShowFlowRoute] = useState(true);

  // Initialize deterministic streamline particles once
  useEffect(() => {
    if (particlesRef.current.length === 0) {
      const pts: FlowParticle[] = [];
      for (let i = 0; i < 64; i++) {
        pts.push({
          t: (i / 64) % 1,
          angleOffset: ((i % 13) - 6) * 3.4,
          speedScale: 0.78 + (i % 5) * 0.11,
          radialDrift: ((i % 7) - 3) * 0.04,
        });
      }
      particlesRef.current = pts;
    }
  }, []);

  // Coordinate helpers
  const getMeterCoords = (clientX: number, clientY: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    const pad = 28;
    const usableW = rect.width - pad * 2;
    const usableH = rect.height - pad * 2;
    const mx = ((clientX - rect.left - pad) / usableW) * ROOM_W;
    const my = ((clientY - rect.top - pad) / usableH) * ROOM_H;
    return {
      x: Math.max(0.35, Math.min(ROOM_W - 0.35, mx)),
      y: Math.max(0.35, Math.min(ROOM_H - 0.35, my)),
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const pt = getMeterCoords(e.clientX, e.clientY);
    if (!pt) return;

    const dPrimary = Math.hypot(pt.x - primaryUser.x, pt.y - primaryUser.y);
    if (dPrimary < 0.45) {
      dragTargetRef.current = { type: 'primary' };
      e.currentTarget.setPointerCapture(e.pointerId);
      return;
    }

    const dProt = Math.hypot(pt.x - protectedUser.x, pt.y - protectedUser.y);
    if (dProt < 0.45) {
      dragTargetRef.current = { type: 'protected' };
      e.currentTarget.setPointerCapture(e.pointerId);
      return;
    }

    for (const obs of obstacles) {
      if (
        obs.enabled &&
        Math.abs(pt.x - obs.x) <= obs.w / 2 + 0.12 &&
        Math.abs(pt.y - obs.y) <= obs.h / 2 + 0.12
      ) {
        dragTargetRef.current = { type: 'obstacle', id: obs.id };
        e.currentTarget.setPointerCapture(e.pointerId);
        return;
      }
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const pt = getMeterCoords(e.clientX, e.clientY);
    if (!pt) return;

    // Nearest hex velocity for crosshair readout
    let nearestVel = metrics.airflowVelocityMs;
    let bestD = Infinity;
    for (const cell of metrics.hexCells) {
      const d = Math.hypot(pt.x - cell.cx, pt.y - cell.cy);
      if (d < bestD) {
        bestD = d;
        nearestVel = cell.velocity;
      }
    }
    setHoverProbe({ x: pt.x, y: pt.y, vel: nearestVel });

    if (!dragTargetRef.current) return;
    if (dragTargetRef.current.type === 'primary') {
      onMovePrimaryUser(Number(pt.x.toFixed(2)), Number(pt.y.toFixed(2)));
    } else if (dragTargetRef.current.type === 'protected') {
      onMoveProtectedUser(Number(pt.x.toFixed(2)), Number(pt.y.toFixed(2)));
    } else if (dragTargetRef.current.type === 'obstacle' && dragTargetRef.current.id) {
      onMoveObstacle(dragTargetRef.current.id, Number(pt.x.toFixed(2)), Number(pt.y.toFixed(2)));
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (dragTargetRef.current) {
      dragTargetRef.current = null;
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    }
  };

  useEffect(() => {
    let animId = 0;
    let lastTs = performance.now();

    const draw = (now: number) => {
      const dt = Math.min(0.05, (now - lastTs) / 1000);
      lastTs = now;

      const canvas = canvasRef.current;
      const container = containerRef.current;
      if (!canvas || !container) {
        animId = requestAnimationFrame(draw);
        return;
      }

      const dpr = window.devicePixelRatio || 1;
      const rect = container.getBoundingClientRect();
      const width = Math.max(320, Math.floor(rect.width));
      const height = Math.max(320, Math.floor(rect.height));

      if (canvas.width !== width * dpr || canvas.height !== height * dpr) {
        canvas.width = width * dpr;
        canvas.height = height * dpr;
      }

      const ctx = canvas.getContext('2d');
      if (!ctx) {
        animId = requestAnimationFrame(draw);
        return;
      }

      ctx.save();
      ctx.scale(dpr, dpr);

      const pad = 28;
      const usableW = width - pad * 2;
      const usableH = height - pad * 2;
      const toPxX = (mx: number) => pad + (mx / ROOM_W) * usableW;
      const toPxY = (my: number) => pad + (my / ROOM_H) * usableH;
      const scaleM = Math.min(usableW / ROOM_W, usableH / ROOM_H);

      // Clear background
      ctx.fillStyle = '#F8FAFC';
      ctx.fillRect(0, 0, width, height);

      // Room floor surface
      ctx.fillStyle = '#FFFFFF';
      ctx.strokeStyle = '#CBD5E1';
      ctx.lineWidth = 1.5;
      ctx.fillRect(pad, pad, usableW, usableH);
      ctx.strokeRect(pad, pad, usableW, usableH);

      // 1-meter architectural gridlines
      ctx.strokeStyle = '#F1F5F9';
      ctx.lineWidth = 1;
      for (let gx = 1; gx < ROOM_W; gx++) {
        const px = toPxX(gx);
        ctx.beginPath();
        ctx.moveTo(px, pad);
        ctx.lineTo(px, pad + usableH);
        ctx.stroke();
      }
      for (let gy = 1; gy < ROOM_H; gy++) {
        const py = toPxY(gy);
        ctx.beginPath();
        ctx.moveTo(pad, py);
        ctx.lineTo(pad + usableW, py);
        ctx.stroke();
      }

      // Axis ticks
      ctx.fillStyle = '#94A3B8';
      ctx.font = '10px "IBM Plex Mono", monospace';
      for (let gx = 0; gx <= ROOM_W; gx += 1) {
        ctx.fillText(`${gx}m`, toPxX(gx) - 8, pad + usableH + 14);
      }

      // Layer 4: Hexagonal Airflow Coverage Mesh (hexa, coverage)
      if (params.showHexGrid) {
        const hexR = 0.42 * scaleM * 0.94;
        for (const cell of metrics.hexCells) {
          const cx = toPxX(cell.cx);
          const cy = toPxY(cell.cy);
          ctx.beginPath();
          for (let s = 0; s < 6; s++) {
            const ang = (Math.PI / 3) * s;
            const hx = cx + hexR * Math.cos(ang);
            const hy = cy + hexR * Math.sin(ang);
            if (s === 0) ctx.moveTo(hx, hy);
            else ctx.lineTo(hx, hy);
          }
          ctx.closePath();

          if (cell.blocked) {
            ctx.fillStyle = 'rgba(226, 232, 240, 0.45)';
            ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
          } else if (cell.protectedZone && params.trackingMode === 'avoid_protected') {
            ctx.fillStyle = 'rgba(16, 185, 129, 0.14)';
            ctx.strokeStyle = 'rgba(16, 185, 129, 0.45)';
          } else {
            const norm = Math.min(1, cell.velocity / 1.8);
            const alpha = 0.06 + norm * 0.32;
            ctx.fillStyle = `rgba(2, 132, 199, ${alpha.toFixed(2)})`;
            ctx.strokeStyle = `rgba(14, 165, 233, ${(0.18 + norm * 0.35).toFixed(2)})`;
          }
          ctx.lineWidth = 1;
          ctx.fill();
          ctx.stroke();
        }
      }

      // Layer 1: Fish-eye 180-deg FOV cone
      const fanPxX = toPxX(FAN_POS.x);
      const fanPxY = toPxY(FAN_POS.y);
      const yawRad = (metrics.fanYawDeg * Math.PI) / 180;
      const coneSpreadRad = (params.trackingMode === 'full_room' ? 48 : 28) * (Math.PI / 180);

      ctx.beginPath();
      ctx.moveTo(fanPxX, fanPxY);
      ctx.arc(fanPxX, fanPxY, scaleM * 5.2, yawRad - coneSpreadRad, yawRad + coneSpreadRad);
      ctx.closePath();
      const grad = ctx.createRadialGradient(fanPxX, fanPxY, 10, fanPxX, fanPxY, scaleM * 5.2);
      grad.addColorStop(0, 'rgba(14, 165, 233, 0.16)');
      grad.addColorStop(1, 'rgba(14, 165, 233, 0.01)');
      ctx.fillStyle = grad;
      ctx.fill();

      // Layer 1: Laser spatial scan rays (laser, scanned)
      if (showLidarRays) {
        const activeObs = obstacles.filter((o) => o.enabled);
        ctx.strokeStyle = 'rgba(217, 119, 6, 0.35)';
        ctx.lineWidth = 1;
        for (let deg = -65; deg <= 65; deg += 10) {
          const rad = (deg * Math.PI) / 180;
          let maxDist = 5.6;
          for (let step = 0.4; step <= 5.6; step += 0.12) {
            const tx = FAN_POS.x + Math.cos(rad) * step;
            const ty = FAN_POS.y + Math.sin(rad) * step;
            if (tx >= ROOM_W || ty <= 0 || ty >= ROOM_H) {
              maxDist = step;
              break;
            }
            if (activeObs.some((o) => rayHitsRect(FAN_POS.x, FAN_POS.y, tx, ty, o.x, o.y, o.w, o.h))) {
              maxDist = step;
              break;
            }
          }
          const endX = toPxX(FAN_POS.x + Math.cos(rad) * maxDist);
          const endY = toPxY(FAN_POS.y + Math.sin(rad) * maxDist);
          ctx.beginPath();
          ctx.moveTo(fanPxX, fanPxY);
          ctx.lineTo(endX, endY);
          ctx.stroke();

          ctx.fillStyle = 'rgba(217, 119, 6, 0.75)';
          ctx.fillRect(endX - 2, endY - 2, 4, 4);
        }
      }

      // Obstacles (scanned aerodynamic barriers)
      for (const obs of obstacles) {
        if (!obs.enabled) continue;
        const ox = toPxX(obs.x - obs.w / 2);
        const oy = toPxY(obs.y - obs.h / 2);
        const ow = (obs.w / ROOM_W) * usableW;
        const oh = (obs.h / ROOM_H) * usableH;

        ctx.fillStyle = '#E2E8F0';
        ctx.strokeStyle = '#64748B';
        ctx.lineWidth = 1.5;
        ctx.fillRect(ox, oy, ow, oh);
        ctx.strokeRect(ox, oy, ow, oh);

        ctx.fillStyle = '#334155';
        ctx.font = '500 11px "Plus Jakarta Sans", "Noto Sans TC", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(obs.label, ox + ow / 2, oy + oh / 2 + 4);
        ctx.textAlign = 'left';
      }

      // Layer 4: Optimal Airflow Route spline (route)
      if (showFlowRoute && metrics.optimalRoutePoints.length >= 4) {
        const pts = metrics.optimalRoutePoints.map((p) => ({ x: toPxX(p.x), y: toPxY(p.y) }));
        ctx.save();
        ctx.setLineDash([6, 4]);
        ctx.strokeStyle = '#0284C7';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(pts[0].x, pts[0].y);
        ctx.bezierCurveTo(pts[1].x, pts[1].y, pts[2].x, pts[2].y, pts[3].x, pts[3].y);
        ctx.stroke();
        ctx.restore();
      }

      // Layer 5: Laminar Flow Particles (cruise, valve)
      const speedFactor = (metrics.targetRpm / 900) * (isRunning ? 1 : 0);
      for (const p of particlesRef.current) {
        p.t = (p.t + dt * 0.38 * p.speedScale * speedFactor) % 1;
        const spreadAngle = ((metrics.fanYawDeg + p.angleOffset + metrics.louverDeg * 0.4) * Math.PI) / 180;
        const reach = 0.25 + p.t * 4.8;
        const mx = FAN_POS.x + Math.cos(spreadAngle) * reach;
        const my = FAN_POS.y + Math.sin(spreadAngle) * reach + p.radialDrift * p.t * 2;

        if (mx > 0.2 && mx < ROOM_W - 0.15 && my > 0.15 && my < ROOM_H - 0.15) {
          const blocked = obstacles.some(
            (o) =>
              o.enabled &&
              mx >= o.x - o.w / 2 &&
              mx <= o.x + o.w / 2 &&
              my >= o.y - o.h / 2 &&
              my <= o.y + o.h / 2
          );
          if (!blocked) {
            const px = toPxX(mx);
            const py = toPxY(my);
            const alpha = (1 - p.t) * 0.72;
            ctx.strokeStyle = `rgba(2, 132, 199, ${alpha.toFixed(2)})`;
            ctx.lineWidth = 1.6;
            ctx.beginPath();
            ctx.moveTo(px, py);
            ctx.lineTo(px + Math.cos(spreadAngle) * 10, py + Math.sin(spreadAngle) * 10);
            ctx.stroke();
          }
        }
      }

      // Protected Zone (Infant / Elder)
      const protX = toPxX(protectedUser.x);
      const protY = toPxY(protectedUser.y);
      const isAvoid = params.trackingMode === 'avoid_protected';

      ctx.beginPath();
      ctx.arc(protX, protY, scaleM * 0.62, 0, Math.PI * 2);
      ctx.fillStyle = isAvoid ? 'rgba(5, 150, 105, 0.10)' : 'rgba(148, 163, 184, 0.10)';
      ctx.fill();
      ctx.setLineDash([4, 3]);
      ctx.strokeStyle = isAvoid ? '#059669' : '#94A3B8';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.beginPath();
      ctx.arc(protX, protY, 12, 0, Math.PI * 2);
      ctx.fillStyle = isAvoid ? '#059669' : '#64748B';
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.font = '600 10px "IBM Plex Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText('B', protX, protY + 3.5);

      ctx.fillStyle = isAvoid ? '#065F46' : '#475569';
      ctx.font = '600 11px "Plus Jakarta Sans", "Noto Sans TC", sans-serif';
      ctx.fillText(
        isAvoid ? `${protectedUser.label}（避風保護區）` : protectedUser.label,
        protX,
        protY + 26
      );

      // Primary User (eye tracking target)
      const priX = toPxX(primaryUser.x);
      const priY = toPxY(primaryUser.y);

      // Tracking reticle corners
      ctx.strokeStyle = params.privacySealed ? '#0284C7' : '#DC2626';
      ctx.lineWidth = 1.5;
      const rBox = 20;
      ctx.strokeRect(priX - rBox, priY - rBox, rBox * 2, rBox * 2);

      ctx.beginPath();
      ctx.arc(priX, priY, 13, 0, Math.PI * 2);
      ctx.fillStyle = '#0F172A';
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.font = '600 10px "IBM Plex Mono", monospace';
      ctx.fillText('A', priX, priY + 3.5);

      ctx.fillStyle = '#0F172A';
      ctx.font = '600 11px "Plus Jakarta Sans", "Noto Sans TC", sans-serif';
      ctx.fillText(
        params.privacySealed ? `${primaryUser.label}（ZK 座標鎖定）` : `${primaryUser.label}（未封存影像）`,
        priX,
        priY + 32
      );
      ctx.textAlign = 'left';

      // Smart Fan Hardware Unit at FAN_POS
      ctx.save();
      ctx.translate(fanPxX, fanPxY);
      ctx.rotate(yawRad);
      // Fan housing
      ctx.fillStyle = '#0F172A';
      ctx.beginPath();
      ctx.arc(0, 0, 16, 0, Math.PI * 2);
      ctx.fill();
      // Louver / Nozzle indicator (valve)
      ctx.fillStyle = '#0EA5E9';
      ctx.fillRect(8, -10, 8, 20);
      ctx.restore();

      ctx.fillStyle = '#0F172A';
      ctx.font = '600 11px "IBM Plex Mono", monospace';
      ctx.fillText(`${metrics.targetRpm} RPM`, fanPxX - 18, fanPxY - 24);

      ctx.restore();
      animId = requestAnimationFrame(draw);
    };

    animId = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(animId);
  }, [params, metrics, primaryUser, protectedUser, obstacles, isRunning, showLidarRays, showFlowRoute]);

  return (
    <div className="bg-white border border-slate-200 rounded-lg flex flex-col h-full">
      {/* Canvas Toolbar Header */}
      <div className="px-4 py-3 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <h2 className="text-sm font-semibold text-slate-900">
            室內空間流場與感知模擬畫布（6.0m × 4.5m）
          </h2>
          <span className="text-xs text-slate-500 hidden sm:inline">
            可拖曳人物 A/B 與傢俱障礙物即時重算
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowLidarRays((v) => !v)}
            className={`px-3 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              showLidarRays
                ? 'bg-amber-50 border-amber-300 text-amber-800'
                : 'bg-white border-slate-200 text-slate-600 hover:text-slate-900'
            }`}
          >
            雷射掃描 (laser)
          </button>
          <button
            type="button"
            onClick={() => setShowFlowRoute((v) => !v)}
            className={`px-3 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              showFlowRoute
                ? 'bg-sky-50 border-sky-300 text-sky-800'
                : 'bg-white border-slate-200 text-slate-600 hover:text-slate-900'
            }`}
          >
            最佳流道 (route)
          </button>
        </div>
      </div>

      {/* Interactive Canvas Stage */}
      <div ref={containerRef} className="relative flex-1 min-h-[380px] lg:min-h-[430px] w-full">
        <canvas
          ref={canvasRef}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerLeave={() => {
            setHoverProbe(null);
            dragTargetRef.current = null;
          }}
          className="w-full h-full block cursor-crosshair touch-none"
        />

        {/* Top-right Telemetry Crosshair HUD */}
        <div className="pointer-events-none absolute top-3 right-3 bg-white/95 border border-slate-200 rounded-md px-3 py-2 text-xs font-mono tabular-nums text-slate-700">
          {hoverProbe ? (
            <div className="flex items-center gap-3">
              <span>X: {hoverProbe.x.toFixed(2)} m</span>
              <span>Y: {hoverProbe.y.toFixed(2)} m</span>
              <span className="text-sky-700 font-medium">風速: {hoverProbe.vel.toFixed(2)} m/s</span>
            </div>
          ) : (
            <span>移動游標探測六角網格流速 · 拖曳 A/B 調整目標位置</span>
          )}
        </div>

        {/* Bottom-left Security & Tracking State Label (Text-First, No Hue-Only) */}
        <div className="pointer-events-none absolute bottom-3 left-3 bg-white/95 border border-slate-200 rounded-md px-3 py-1.5 text-xs flex items-center gap-3">
          <span className={params.privacySealed ? 'text-emerald-700 font-medium' : 'text-rose-700 font-medium'}>
            {params.privacySealed ? '■ 零知識隱私封存啟用 (sealed_proof)' : '▲ 警告：視覺原始影像未封存'}
          </span>
          <span className="text-slate-300" aria-hidden="true">|</span>
          <span className="text-slate-700 font-mono tabular-nums">
            偏航角 {metrics.fanYawDeg}° · 導風閥 {metrics.louverDeg}°
          </span>
        </div>
      </div>
    </div>
  );
};
