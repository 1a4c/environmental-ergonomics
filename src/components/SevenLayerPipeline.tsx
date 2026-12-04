import React, { useState } from 'react';
import { LayerId, SEVEN_LAYERS } from '../data/architectureData';
import { RoomEntity, RoomObstacle, SimulationMetrics, SimulationParams } from '../simulation/comfortEngine';
import { ArrowRight } from 'lucide-react';

interface SevenLayerPipelineProps {
  params: SimulationParams;
  metrics: SimulationMetrics;
  primaryUser: RoomEntity;
  protectedUser: RoomEntity;
  obstacles: RoomObstacle[];
  snapshotCount: number;
  firmwareVersion: string;
}

export const SevenLayerPipeline: React.FC<SevenLayerPipelineProps> = ({
  params,
  metrics,
  primaryUser,
  protectedUser,
  obstacles,
  snapshotCount,
  firmwareVersion,
}) => {
  const [activeLayerId, setActiveLayerId] = useState<LayerId>('perception');
  const [selectedModuleKey, setSelectedModuleKey] = useState<string>('eye');

  const activeLayer = SEVEN_LAYERS.find((l) => l.id === activeLayerId) ?? SEVEN_LAYERS[0];
  const activeModule =
    activeLayer.modules.find((m) => m.key === selectedModuleKey) ?? activeLayer.modules[0];

  const handleSelectLayer = (layerId: LayerId) => {
    setActiveLayerId(layerId);
    const layer = SEVEN_LAYERS.find((l) => l.id === layerId);
    if (layer && layer.modules.length > 0) {
      setSelectedModuleKey(layer.modules[0].key);
    }
  };

  const activeObstaclesCount = obstacles.filter((o) => o.enabled).length;

  const getLayerLiveReadouts = (id: LayerId): Array<{ label: string; value: string }> => {
    switch (id) {
      case 'perception':
        return [
          { label: '主要目標座標 (eye)', value: `(${primaryUser.x.toFixed(2)}m, ${primaryUser.y.toFixed(2)}m)` },
          { label: '保護目標座標', value: `(${protectedUser.x.toFixed(2)}m, ${protectedUser.y.toFixed(2)}m)` },
          { label: '掃描障礙物 (scanned)', value: `${activeObstaclesCount} 組實體邊界` },
        ];
      case 'signal':
        return [
          { label: '信噪比 (matched)', value: `${metrics.snrDb} dB` },
          { label: '非接觸呼吸率 (wave)', value: `${metrics.breathRateBpm} bpm` },
          { label: '生理疲勞指標 (transform)', value: `${metrics.fatigueIndex} / 100` },
        ];
      case 'inference':
        return [
          { label: '草稿推論延遲 (draft_mode)', value: `${metrics.inferenceLatencyMs} ms` },
          { label: '五折交叉驗證 (k_fold)', value: `${metrics.kFoldAccuracyPct} %` },
          { label: '目標體感溫度 (pooled)', value: `${metrics.apparentTempC.toFixed(1)} °C` },
        ];
      case 'optimization':
        return [
          { label: '六角網格覆蓋 (hexa)', value: `${metrics.hexCoveragePct} % (${metrics.coveredHexCount}/${metrics.totalHexCount})` },
          { label: '最佳化能耗 (opt)', value: `${metrics.powerWatts.toFixed(1)} W` },
          { label: '聲壓級預估 (searched)', value: `${metrics.noiseDba.toFixed(1)} dBA` },
        ];
      case 'control':
        return [
          { label: '無刷馬達轉速 (loop)', value: `${metrics.targetRpm} RPM` },
          { label: '擺頭偏航角 (cruise)', value: `${metrics.fanYawDeg}°` },
          { label: '導風葉片角 (valve)', value: `${metrics.louverDeg}°` },
        ];
      case 'ops':
        return [
          { label: '線圈與軸承溫升 (monitored)', value: `${metrics.bearingTempC} °C` },
          { label: '現行韌體版本 (deploy)', value: firmwareVersion },
          { label: '已儲存舒適快照 (snapshot)', value: `${snapshotCount} 筆` },
        ];
      case 'security':
        return [
          { label: '零知識封存狀態 (sealed_proof)', value: params.privacySealed ? '已封存本地影像' : '未封存警告' },
          { label: '空間雜湊證明', value: metrics.zkProofHash },
          { label: '雲端上傳原始影像', value: '0 bytes' },
        ];
    }
  };

  const liveReadouts = getLayerLiveReadouts(activeLayer.id);

  return (
    <section id="pipeline-section" className="bg-white border border-slate-200 rounded-lg p-6 flex flex-col gap-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-slate-200 pb-4">
        <div>
          <p className="text-xs text-slate-500">系統架構解析 · 7-Layer Human-Centric Pipeline</p>
          <h2 className="text-xl font-semibold text-slate-900 mt-1">
            七層管線架構與人因體驗技術圖譜
          </h2>
        </div>
        <p className="text-xs text-slate-600 max-w-md">
          點選任一層級與技術模組，檢視即時演算法輸出與人因舒適度的對應機制。
        </p>
      </div>

      {/* Horizontal 7-Layer Stepper */}
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2">
        {SEVEN_LAYERS.map((layer) => {
          const isActive = layer.id === activeLayer.id;
          return (
            <button
              key={layer.id}
              type="button"
              onClick={() => handleSelectLayer(layer.id)}
              className={`px-3 py-2.5 rounded-md border text-left transition-colors cursor-pointer ${
                isActive
                  ? 'bg-slate-900 border-slate-900 text-white'
                  : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
              }`}
            >
              <div className="flex items-center justify-between text-[11px] font-mono tabular-nums opacity-80">
                <span>{layer.index}</span>
                <span>{layer.modules.length} 模組</span>
              </div>
              <div className="text-sm font-semibold mt-1 truncate">{layer.nameZh}</div>
              <div className={`text-[11px] truncate ${isActive ? 'text-slate-300' : 'text-slate-500'}`}>
                {layer.nameEn}
              </div>
            </button>
          );
        })}
      </div>

      {/* Layer Detail Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left 7 cols: Summary + Module Buttons + Selected Module Detail */}
        <div className="lg:col-span-7 flex flex-col gap-5">
          <div>
            <div className="flex items-center gap-2 text-xs text-slate-500">
              <span className="font-mono">{activeLayer.index}</span>
              <span aria-hidden="true">·</span>
              <span>{activeLayer.nameEn}</span>
            </div>
            <h3 className="text-lg font-semibold text-slate-900 mt-1">{activeLayer.nameZh}</h3>
            <p className="text-sm text-slate-600 leading-relaxed mt-1.5">{activeLayer.summaryZh}</p>
          </div>

          {/* Interactive Technical Module Keys */}
          <div className="flex flex-col gap-2">
            <span className="text-xs font-medium text-slate-500">技術組成模組（點選檢視人因效益）</span>
            <div className="flex flex-wrap gap-2">
              {activeLayer.modules.map((mod) => {
                const selected = mod.key === activeModule.key;
                return (
                  <button
                    key={mod.key}
                    type="button"
                    onClick={() => setSelectedModuleKey(mod.key)}
                    className={`px-3 py-1.5 text-xs font-mono rounded-md border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      selected
                        ? 'bg-sky-600 border-sky-600 text-white font-medium'
                        : 'bg-white border-slate-300 text-slate-800 hover:border-sky-500'
                    }`}
                  >
                    {mod.key} · {mod.labelZh}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Active Module Specification Block */}
          <div className="bg-slate-50 border border-slate-200 rounded-md p-4 flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-semibold text-slate-900">
                {activeModule.labelZh}
                <span className="ml-2 font-mono text-xs text-sky-700 font-normal">
                  [{activeModule.key}]
                </span>
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs leading-relaxed">
              <div>
                <div className="text-slate-500 font-medium mb-1">工程技術機制</div>
                <p className="text-slate-800">{activeModule.roleZh}</p>
              </div>
              <div>
                <div className="text-slate-500 font-medium mb-1">人因舒適度落地價值</div>
                <p className="text-slate-800">{activeModule.humanImpactZh}</p>
              </div>
            </div>
          </div>
        </div>

        {/* Right 5 cols: Live Layer Telemetry & Handoff Contract */}
        <div className="lg:col-span-5 bg-slate-50 border border-slate-200 rounded-md p-5 flex flex-col gap-4">
          <div className="flex items-center justify-between">
            <h4 className="text-xs font-semibold text-slate-700">即時模擬管線數據輸出</h4>
            <span className="text-xs font-mono text-emerald-700">● 同步計算中</span>
          </div>

          <div className="divide-y divide-slate-200 border-y border-slate-200">
            {liveReadouts.map((item) => (
              <div key={item.label} className="py-2.5 flex items-center justify-between gap-3 text-xs">
                <span className="text-slate-600">{item.label}</span>
                <span className="font-mono tabular-nums font-medium text-slate-900 text-right">
                  {item.value}
                </span>
              </div>
            ))}
          </div>

          <div className="text-xs text-slate-600 flex items-start gap-2 pt-1">
            <ArrowRight className="w-4 h-4 text-sky-600 shrink-0 mt-0.5" />
            <div>
              <span className="font-medium text-slate-800">管線交接契約：</span>
              {activeLayer.handoffOutputZh}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
