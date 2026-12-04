import React from 'react';
import { SimulationMetrics } from '../simulation/comfortEngine';

interface TelemetryChartsProps {
  metrics: SimulationMetrics;
  timeSec: number;
}

export const TelemetryCharts: React.FC<TelemetryChartsProps> = ({ metrics, timeSec }) => {
  // 1. Signal Processing Waveform Path (Layer 2: wave, noise, matched, transform)
  const waveW = 360;
  const waveH = 140;
  const waveMid = waveH / 2;
  const samples = 72;

  const rawPoints: string[] = [];
  const cleanPoints: string[] = [];
  const freqScale = metrics.breathRateBpm / 14;

  for (let i = 0; i <= samples; i++) {
    const x = (i / samples) * waveW;
    const phase = (i / samples) * Math.PI * 4 * freqScale + timeSec * 2.2;
    const breath = Math.sin(phase) * 24 + Math.sin(phase * 2.1 + 0.5) * 9;
    // Simulated motor & room background noise attenuated by matched filter
    const noiseAmp = Math.max(4, (metrics.noiseDba - 16) * 0.85);
    const highFreqNoise =
      Math.sin(i * 2.7 + timeSec * 9) * noiseAmp +
      Math.cos(i * 4.3 - timeSec * 6) * (noiseAmp * 0.55);

    const yRaw = waveMid - (breath + highFreqNoise);
    const yClean = waveMid - breath;
    rawPoints.push(`${x.toFixed(1)},${yRaw.toFixed(1)}`);
    cleanPoints.push(`${x.toFixed(1)},${yClean.toFixed(1)}`);
  }

  // 2. Hexagonal Radar Chart (Layer 3: feature, k_fold, pooled)
  const radarCx = 140;
  const radarCy = 112;
  const radarR = 76;
  const features = metrics.radarFeatures;

  const getPolygonPath = (radii: number[]) =>
    radii
      .map((r, idx) => {
        const angle = -Math.PI / 2 + (idx * Math.PI * 2) / features.length;
        const px = radarCx + r * Math.cos(angle);
        const py = radarCy + r * Math.sin(angle);
        return `${px.toFixed(1)},${py.toFixed(1)}`;
      })
      .join(' ');

  const activePoly = getPolygonPath(features.map((f) => (f.value / 100) * radarR));
  const baselinePoly = getPolygonPath(features.map((f) => (f.baseline / 100) * radarR));

  // 3. BLDC Closed-Loop Settling Curve (Layer 5: loop, cruise, settle)
  const stepW = 360;
  const stepH = 140;
  const stepSamples = 60;
  const bldcPoints: string[] = [];
  const legacyPoints: string[] = [];
  const targetRatio = Math.min(0.92, Math.max(0.28, metrics.targetRpm / 1380));

  for (let i = 0; i <= stepSamples; i++) {
    const u = i / stepSamples; // 0..1 normalized 1.2s window
    const x = 24 + u * (stepW - 36);
    const baseY = stepH - 22;
    const spanY = stepH - 42;

    // Smooth S-curve closed-loop (loop + cruise + settle)
    const sCurve = 1 / (1 + Math.exp(-11 * (u - 0.28)));
    const bldcY = baseY - sCurve * targetRatio * spanY;

    // Traditional step fan: sudden jump + underdamped mechanical resonance
    let legacyResp = 0;
    if (u > 0.14) {
      const tu = u - 0.14;
      legacyResp = targetRatio * (1 - Math.exp(-4.2 * tu) * Math.cos(26 * tu));
    }
    const legacyY = baseY - legacyResp * spanY;

    bldcPoints.push(`${x.toFixed(1)},${bldcY.toFixed(1)}`);
    legacyPoints.push(`${x.toFixed(1)},${legacyY.toFixed(1)}`);
  }

  return (
    <section id="signals-section" className="grid grid-cols-1 lg:grid-cols-3 gap-5">
      {/* Chart 1: Layer 2 Signal Processing */}
      <div className="bg-white border border-slate-200 rounded-lg p-5 flex flex-col gap-3">
        <div className="flex items-start justify-between gap-2">
          <div>
            <p className="text-xs text-slate-500">第二層 · 訊號處理 (wave / matched / noise)</p>
            <h3 className="text-base font-semibold text-slate-900 mt-0.5">降噪與生理呼吸波形解析</h3>
          </div>
          <span className="text-xs font-mono tabular-nums text-sky-700 font-medium">
            SNR {metrics.snrDb} dB
          </span>
        </div>

        <svg
          viewBox={`0 0 ${waveW} ${waveH}`}
          className="w-full h-36 bg-slate-50 border border-slate-200 rounded"
          role="img"
          aria-label="降噪前後生理呼吸波形對比圖"
        >
          <line x1="0" y1={waveMid} x2={waveW} y2={waveMid} stroke="#E2E8F0" strokeDasharray="3 3" />
          <polyline
            fill="none"
            stroke="#94A3B8"
            strokeWidth="1.2"
            points={rawPoints.join(' ')}
            opacity="0.7"
          />
          <polyline fill="none" stroke="#0284C7" strokeWidth="2.2" points={cleanPoints.join(' ')} />
        </svg>

        <div className="flex items-center justify-between text-xs text-slate-600 pt-1">
          <div className="flex items-center gap-3">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-0.5 bg-slate-400 inline-block" /> 原始回波雜訊
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-0.5 bg-sky-600 inline-block" /> 匹配濾波波形
            </span>
          </div>
          <span className="font-mono tabular-nums text-slate-900">
            呼吸 {metrics.breathRateBpm} bpm · 疲勞 {metrics.fatigueIndex}
          </span>
        </div>
      </div>

      {/* Chart 2: Layer 3 Feature & Inference Radar */}
      <div className="bg-white border border-slate-200 rounded-lg p-5 flex flex-col gap-3">
        <div className="flex items-start justify-between gap-2">
          <div>
            <p className="text-xs text-slate-500">第三層 · 特徵推論 (feature / k_fold / pooled)</p>
            <h3 className="text-base font-semibold text-slate-900 mt-0.5">六維人因舒適度特徵池化</h3>
          </div>
          <span className="text-xs font-mono tabular-nums text-emerald-700 font-medium">
            5-Fold {metrics.kFoldAccuracyPct}%
          </span>
        </div>

        <svg
          viewBox="0 0 280 220"
          className="w-full h-36 bg-slate-50 border border-slate-200 rounded"
          role="img"
          aria-label="六維度舒適度特徵雷達圖"
        >
          {[0.33, 0.66, 1].map((scale, sIdx) => (
            <polygon
              key={sIdx}
              points={getPolygonPath(features.map(() => radarR * scale))}
              fill="none"
              stroke="#CBD5E1"
              strokeWidth="1"
            />
          ))}
          {features.map((f, idx) => {
            const angle = -Math.PI / 2 + (idx * Math.PI * 2) / features.length;
            const x2 = radarCx + radarR * Math.cos(angle);
            const y2 = radarCy + radarR * Math.sin(angle);
            const lx = radarCx + (radarR + 22) * Math.cos(angle);
            const ly = radarCy + (radarR + 16) * Math.sin(angle);
            return (
              <g key={f.label}>
                <line x1={radarCx} y1={radarCy} x2={x2} y2={y2} stroke="#CBD5E1" strokeWidth="1" />
                <text
                  x={lx}
                  y={ly + 3}
                  textAnchor="middle"
                  className="fill-slate-700 text-[9px] font-medium"
                >
                  {f.label}
                </text>
              </g>
            );
          })}
          <polygon
            points={baselinePoly}
            fill="none"
            stroke="#94A3B8"
            strokeWidth="1.2"
            strokeDasharray="3 3"
          />
          <polygon
            points={activePoly}
            fill="rgba(2, 132, 199, 0.18)"
            stroke="#0284C7"
            strokeWidth="2"
          />
        </svg>

        <div className="flex items-center justify-between text-xs text-slate-600 pt-1">
          <div className="flex items-center gap-3">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-0.5 bg-sky-600 inline-block" /> 智慧特徵池化
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-0.5 border-t border-dashed border-slate-400 inline-block" /> 傳統定速基準
            </span>
          </div>
          <span className="font-mono tabular-nums text-slate-900">
            體感 {metrics.apparentTempC.toFixed(1)} °C
          </span>
        </div>
      </div>

      {/* Chart 3: Layer 5 Closed-Loop Motor Control */}
      <div className="bg-white border border-slate-200 rounded-lg p-5 flex flex-col gap-3">
        <div className="flex items-start justify-between gap-2">
          <div>
            <p className="text-xs text-slate-500">第五層 · 馬達控制 (loop / cruise / settle)</p>
            <h3 className="text-base font-semibold text-slate-900 mt-0.5">BLDC 無感平滑巡航與抑振曲線</h3>
          </div>
          <span className="text-xs font-mono tabular-nums text-slate-900 font-medium">
            {metrics.targetRpm} RPM
          </span>
        </div>

        <svg
          viewBox={`0 0 ${stepW} ${stepH}`}
          className="w-full h-36 bg-slate-50 border border-slate-200 rounded"
          role="img"
          aria-label="閉迴路馬達與傳統階躍轉速響應曲線"
        >
          <line x1="24" y1={stepH - 22} x2={stepW - 12} y2={stepH - 22} stroke="#CBD5E1" strokeWidth="1" />
          <line x1="24" y1="16" x2="24" y2={stepH - 22} stroke="#CBD5E1" strokeWidth="1" />
          <polyline
            fill="none"
            stroke="#D97706"
            strokeWidth="1.3"
            strokeDasharray="4 3"
            points={legacyPoints.join(' ')}
          />
          <polyline fill="none" stroke="#059669" strokeWidth="2.2" points={bldcPoints.join(' ')} />
          <text x="30" y="24" className="fill-slate-400 text-[9px] font-mono">
            RPM 目標響應收斂 (&lt; 400 ms)
          </text>
        </svg>

        <div className="flex items-center justify-between text-xs text-slate-600 pt-1">
          <div className="flex items-center gap-3">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-0.5 bg-emerald-600 inline-block" /> 閉迴路無感巡航
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-0.5 border-t border-dashed border-amber-600 inline-block" /> 傳統階躍共振
            </span>
          </div>
          <span className="font-mono tabular-nums text-slate-900">
            軸承 {metrics.bearingTempC} °C
          </span>
        </div>
      </div>
    </section>
  );
};
