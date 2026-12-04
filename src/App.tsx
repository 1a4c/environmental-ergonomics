import { useEffect, useMemo, useState } from 'react';
import { SCENARIO_PRESETS } from './data/architectureData';
import {
  RoomEntity,
  RoomObstacle,
  SimulationParams,
  computeSimulation,
  interpretNaturalPrompt,
} from './simulation/comfortEngine';
import { ControlDeck } from './components/ControlDeck';
import { RoomAirflowCanvas } from './components/RoomAirflowCanvas';
import { TelemetryCharts } from './components/TelemetryCharts';
import { SevenLayerPipeline } from './components/SevenLayerPipeline';
import { ComfortSnapshot, OpsSecurityConsole } from './components/OpsSecurityConsole';

const INITIAL_PRESET = SCENARIO_PRESETS[0];

const INITIAL_PARAMS: SimulationParams = {
  scenarioId: INITIAL_PRESET.id,
  customPrompt: INITIAL_PRESET.promptText,
  temperature: INITIAL_PRESET.temperature,
  humidity: INITIAL_PRESET.humidity,
  hrvMs: INITIAL_PRESET.hrvMs,
  noiseCeilingDba: INITIAL_PRESET.noiseCeilingDba,
  trackingMode: INITIAL_PRESET.trackingMode,
  showHexGrid: INITIAL_PRESET.showHexGrid,
  privacySealed: true,
  gustVariance: INITIAL_PRESET.gustVariance,
};

const INITIAL_PRIMARY_USER: RoomEntity = {
  id: 'user-a',
  label: '使用者 A（沙發）',
  x: 4.35,
  y: 1.55,
};

const INITIAL_PROTECTED_USER: RoomEntity = {
  id: 'user-b',
  label: '嬰兒/長輩 B',
  x: 4.15,
  y: 3.45,
};

const INITIAL_OBSTACLES: RoomObstacle[] = [
  { id: 'desk', label: '書桌', x: 2.55, y: 1.25, w: 0.95, h: 0.65, enabled: true },
  { id: 'sofa', label: '茶几', x: 2.75, y: 2.85, w: 0.85, h: 0.65, enabled: true },
  { id: 'cabinet', label: '矮櫃', x: 5.25, y: 2.35, w: 0.55, h: 1.15, enabled: false },
];

const INITIAL_SNAPSHOTS: ComfortSnapshot[] = [
  {
    id: 'snap-1',
    name: '午後閱讀自然微風（預設）',
    createdAt: '14:20',
    params: INITIAL_PARAMS,
    comfortIndex: 96.4,
    noiseDba: 24.8,
  },
  {
    id: 'snap-2',
    name: '夜間嬰兒房避風巡航',
    createdAt: '22:45',
    params: {
      ...INITIAL_PARAMS,
      scenarioId: 'infant_safe',
      temperature: 26.5,
      humidity: 56,
      noiseCeilingDba: 22,
      trackingMode: 'avoid_protected',
      showHexGrid: true,
      gustVariance: 0.32,
    },
    comfortIndex: 97.1,
    noiseDba: 21.4,
  },
];

export default function App() {
  const [params, setParams] = useState<SimulationParams>(INITIAL_PARAMS);
  const [primaryUser, setPrimaryUser] = useState<RoomEntity>(INITIAL_PRIMARY_USER);
  const [protectedUser, setProtectedUser] = useState<RoomEntity>(INITIAL_PROTECTED_USER);
  const [obstacles, setObstacles] = useState<RoomObstacle[]>(INITIAL_OBSTACLES);
  const [isRunning, setIsRunning] = useState(true);
  const [timeSec, setTimeSec] = useState(0);
  const [firmwareVersion, setFirmwareVersion] = useState('v2.4.1-comfort');
  const [snapshots, setSnapshots] = useState<ComfortSnapshot[]>(INITIAL_SNAPSHOTS);
  const [noticeBanner, setNoticeBanner] = useState<string | null>(null);

  useEffect(() => {
    if (!isRunning) return;
    const timer = window.setInterval(() => {
      setTimeSec((t) => t + 0.12);
    }, 120);
    return () => window.clearInterval(timer);
  }, [isRunning]);

  const metrics = useMemo(
    () => computeSimulation(params, primaryUser, protectedUser, obstacles, timeSec),
    [params, primaryUser, protectedUser, obstacles, timeSec]
  );

  const showTransientNotice = (msg: string) => {
    setNoticeBanner(msg);
    window.setTimeout(() => {
      setNoticeBanner((prev) => (prev === msg ? null : prev));
    }, 2800);
  };

  const handleUpdateParams = (patch: Partial<SimulationParams>) => {
    setParams((prev) => ({ ...prev, ...patch }));
  };

  const handleSelectScenario = (scenarioId: string) => {
    const preset = SCENARIO_PRESETS.find((p) => p.id === scenarioId);
    if (!preset) return;
    setParams((prev) => ({
      ...prev,
      scenarioId: preset.id,
      customPrompt: preset.promptText,
      temperature: preset.temperature,
      humidity: preset.humidity,
      hrvMs: preset.hrvMs,
      noiseCeilingDba: preset.noiseCeilingDba,
      trackingMode: preset.trackingMode,
      showHexGrid: preset.showHexGrid,
      gustVariance: preset.gustVariance,
    }));
  };

  const handleApplyPrompt = (promptText: string) => {
    const patch = interpretNaturalPrompt(promptText, params);
    setParams((prev) => ({ ...prev, ...patch }));
    showTransientNotice(`已透過草稿推論 (${metrics.inferenceLatencyMs} ms) 解析情境：「${promptText}」`);
  };

  const handleToggleObstacle = (id: string) => {
    setObstacles((prev) =>
      prev.map((obs) => (obs.id === id ? { ...obs, enabled: !obs.enabled } : obs))
    );
  };

  const handleMoveObstacle = (id: string, x: number, y: number) => {
    setObstacles((prev) => prev.map((obs) => (obs.id === id ? { ...obs, x, y } : obs)));
  };

  const handleTakeSnapshot = () => {
    const now = new Date();
    const hh = String(now.getHours()).padStart(2, '0');
    const mm = String(now.getMinutes()).padStart(2, '0');
    const currentPreset = SCENARIO_PRESETS.find((p) => p.id === params.scenarioId);
    const snap: ComfortSnapshot = {
      id: `snap-${Date.now()}`,
      name: `${currentPreset ? currentPreset.label : '自訂情境'} · ${params.temperature.toFixed(1)}°C`,
      createdAt: `${hh}:${mm}`,
      params: { ...params },
      comfortIndex: metrics.comfortIndex,
      noiseDba: metrics.noiseDba,
    };
    setSnapshots((prev) => [snap, ...prev]);
    showTransientNotice(`已建立狀態快照：${snap.name}`);
  };

  const handleResetAll = () => {
    setParams(INITIAL_PARAMS);
    setPrimaryUser(INITIAL_PRIMARY_USER);
    setProtectedUser(INITIAL_PROTECTED_USER);
    setObstacles(INITIAL_OBSTACLES);
    setIsRunning(true);
    showTransientNotice('已重置為標準人因模擬預設參數');
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      {/* Strict 3-Zone Top Bar */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-xs border-b border-slate-200">
        <div className="max-w-[1380px] mx-auto px-6 h-16 flex items-center justify-between gap-8">
          <a
            href="#simulation-stage"
            className="text-base sm:text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
          >
            AeroFlow 七層人因風控實驗室
          </a>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600">
            <a href="#simulation-stage" className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0">
              空間流場模擬
            </a>
            <a href="#signals-section" className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0">
              訊號與推論
            </a>
            <a href="#pipeline-section" className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0">
              七層管線圖譜
            </a>
            <a href="#ops-security-section" className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0">
              安全與維運
            </a>
          </nav>

          <button
            type="button"
            onClick={handleResetAll}
            className="px-4 py-2 text-xs font-medium text-white bg-slate-900 rounded-md hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            重置預設參數
          </button>
        </div>
      </header>

      <main className="flex-1 max-w-[1380px] w-full mx-auto px-4 sm:px-6 py-6 flex flex-col gap-6">
        {/* Editorial Scientific Header */}
        <section className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b border-slate-200 pb-5">
          <div className="max-w-3xl">
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
              <span>感知</span>
              <span aria-hidden="true">→</span>
              <span>訊號處理</span>
              <span aria-hidden="true">→</span>
              <span>特徵與推論</span>
              <span aria-hidden="true">→</span>
              <span>優化與決策</span>
              <span aria-hidden="true">→</span>
              <span>控制</span>
              <span aria-hidden="true">→</span>
              <span>維運</span>
              <span aria-hidden="true">→</span>
              <span>安全</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 mt-1.5 [text-wrap:balance]">
              智能風扇七層管線架構與人因體驗模擬台
            </h1>
            <p className="text-sm text-slate-600 mt-1.5 leading-relaxed">
              將被動送風家電轉化為主動感知、靜音節能、保護隱私且精準契合人體生理節律的智慧空調輔助系統。
            </p>
          </div>

          {noticeBanner && (
            <div
              role="status"
              className="bg-sky-50 border border-sky-200 text-sky-900 px-3.5 py-2 rounded-md text-xs font-medium shrink-0"
            >
              {noticeBanner}
            </div>
          )}
        </section>

        {/* Primary Simulation Split Console */}
        <section id="simulation-stage" className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
          <div className="lg:col-span-4 xl:col-span-3">
            <ControlDeck
              params={params}
              obstacles={obstacles}
              isRunning={isRunning}
              inferenceLatencyMs={metrics.inferenceLatencyMs}
              onUpdateParams={handleUpdateParams}
              onSelectScenario={handleSelectScenario}
              onApplyPrompt={handleApplyPrompt}
              onToggleObstacle={handleToggleObstacle}
              onToggleRunning={() => setIsRunning((r) => !r)}
              onTakeSnapshot={handleTakeSnapshot}
            />
          </div>

          <div className="lg:col-span-8 xl:col-span-9">
            <RoomAirflowCanvas
              params={params}
              metrics={metrics}
              primaryUser={primaryUser}
              protectedUser={protectedUser}
              obstacles={obstacles}
              isRunning={isRunning}
              onMovePrimaryUser={(x, y) => setPrimaryUser((u) => ({ ...u, x, y }))}
              onMoveProtectedUser={(x, y) => setProtectedUser((u) => ({ ...u, x, y }))}
              onMoveObstacle={handleMoveObstacle}
            />
          </div>
        </section>

        {/* Full-Width 4-Column KPI Telemetry Strip */}
        <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white border border-slate-200 rounded-lg p-4">
            <div className="text-xs text-slate-500">人因體感舒適度指標</div>
            <div className="mt-1.5 flex items-baseline gap-1.5">
              <span className="text-2xl sm:text-3xl font-mono tabular-nums font-bold text-slate-900">
                {metrics.comfortIndex.toFixed(1)}
              </span>
              <span className="text-xs font-mono text-slate-400">%</span>
            </div>
            <div className="text-xs text-emerald-700 mt-1 font-mono tabular-nums">
              體感溫度 {metrics.apparentTempC.toFixed(1)} °C · HRV {params.hrvMs} ms
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-lg p-4">
            <div className="text-xs text-slate-500">閉迴路運轉聲壓級</div>
            <div className="mt-1.5 flex items-baseline gap-1.5">
              <span className="text-2xl sm:text-3xl font-mono tabular-nums font-bold text-slate-900">
                {metrics.noiseDba.toFixed(1)}
              </span>
              <span className="text-xs font-mono text-slate-400">dBA</span>
            </div>
            <div className="text-xs text-slate-600 mt-1 font-mono tabular-nums">
              靜音上限 {params.noiseCeilingDba} dBA · {metrics.targetRpm} RPM
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-lg p-4">
            <div className="text-xs text-slate-500">最佳化瞬時功耗</div>
            <div className="mt-1.5 flex items-baseline gap-1.5">
              <span className="text-2xl sm:text-3xl font-mono tabular-nums font-bold text-slate-900">
                {metrics.powerWatts.toFixed(1)}
              </span>
              <span className="text-xs font-mono text-slate-400">W</span>
            </div>
            <div className="text-xs text-sky-700 mt-1 font-mono tabular-nums">
              目標氣流風速 {metrics.airflowVelocityMs.toFixed(2)} m/s
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-lg p-4">
            <div className="text-xs text-slate-500">六角網格送風覆蓋率</div>
            <div className="mt-1.5 flex items-baseline gap-1.5">
              <span className="text-2xl sm:text-3xl font-mono tabular-nums font-bold text-slate-900">
                {metrics.hexCoveragePct.toFixed(1)}
              </span>
              <span className="text-xs font-mono text-slate-400">%</span>
            </div>
            <div className="text-xs text-slate-600 mt-1 font-mono tabular-nums">
              {metrics.coveredHexCount} / {metrics.totalHexCount} 六角單元有效循環
            </div>
          </div>
        </section>

        {/* 3-Column Live Scientific Telemetry Charts */}
        <TelemetryCharts metrics={metrics} timeSec={timeSec} />

        {/* Interactive 7-Layer Architecture Explorer */}
        <SevenLayerPipeline
          params={params}
          metrics={metrics}
          primaryUser={primaryUser}
          protectedUser={protectedUser}
          obstacles={obstacles}
          snapshotCount={snapshots.length}
          firmwareVersion={firmwareVersion}
        />

        {/* Layer 6 Ops & Layer 7 Security Console */}
        <OpsSecurityConsole
          params={params}
          metrics={metrics}
          snapshots={snapshots}
          firmwareVersion={firmwareVersion}
          onRestoreSnapshot={(snap) => {
            setParams(snap.params);
            showTransientNotice(`已還原快照：「${snap.name}」`);
          }}
          onDeployFirmware={(nextVer) => {
            setFirmwareVersion(nextVer);
            showTransientNotice(`OTA 熱更新成功：已切換至 ${nextVer}`);
          }}
          onTogglePrivacySealed={(sealed) => {
            handleUpdateParams({ privacySealed: sealed });
          }}
        />
      </main>

      <footer className="border-t border-slate-200 bg-white mt-8">
        <div className="max-w-[1380px] mx-auto px-6 py-5 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-500">
          <span>AeroFlow 七層人因風控實驗室 · 智慧家電人因工程架構模擬平台</span>
          <span>感知 · 訊號 · 推論 · 決策 · 控制 · 維運 · 零知識隱私保護</span>
        </div>
      </footer>
    </div>
  );
}
