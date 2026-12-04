import React, { useState } from 'react';
import { SCENARIO_PRESETS } from '../data/architectureData';
import { RoomObstacle, SimulationParams } from '../simulation/comfortEngine';
import { Pause, Play, Camera, ShieldCheck, ShieldAlert } from 'lucide-react';

interface ControlDeckProps {
  params: SimulationParams;
  obstacles: RoomObstacle[];
  isRunning: boolean;
  inferenceLatencyMs: number;
  onUpdateParams: (patch: Partial<SimulationParams>) => void;
  onSelectScenario: (scenarioId: string) => void;
  onApplyPrompt: (promptText: string) => void;
  onToggleObstacle: (id: string) => void;
  onToggleRunning: () => void;
  onTakeSnapshot: () => void;
}

export const ControlDeck: React.FC<ControlDeckProps> = ({
  params,
  obstacles,
  isRunning,
  inferenceLatencyMs,
  onUpdateParams,
  onSelectScenario,
  onApplyPrompt,
  onToggleObstacle,
  onToggleRunning,
  onTakeSnapshot,
}) => {
  const [promptInput, setPromptInput] = useState(params.customPrompt);

  const handlePromptSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (promptInput.trim()) {
      onApplyPrompt(promptInput.trim());
    }
  };

  return (
    <aside className="bg-white border border-slate-200 rounded-lg p-5 flex flex-col gap-5 h-full">
      {/* Section 1: Scenario & Prompted Draft Mode */}
      <div className="flex flex-col gap-2.5">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-slate-900">情境提示與草稿推論</h2>
          <span className="text-xs font-mono tabular-nums text-sky-700">
            draft_mode {inferenceLatencyMs} ms
          </span>
        </div>

        <div className="grid grid-cols-2 gap-1.5">
          {SCENARIO_PRESETS.map((preset) => {
            const active = params.scenarioId === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => {
                  onSelectScenario(preset.id);
                  setPromptInput(preset.promptText);
                }}
                className={`px-2.5 py-2 text-xs font-medium rounded-md border text-left transition-colors truncate cursor-pointer ${
                  active
                    ? 'bg-slate-900 border-slate-900 text-white'
                    : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                }`}
                title={preset.label}
              >
                {preset.label}
              </button>
            );
          })}
        </div>

        <form onSubmit={handlePromptSubmit} className="flex gap-1.5 mt-1">
          <input
            type="text"
            value={promptInput}
            onChange={(e) => setPromptInput(e.target.value)}
            placeholder="輸入情境指令，如：避開嬰兒、睡眠靜音..."
            aria-label="情境語意提示輸入"
            className="flex-1 min-w-0 px-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-md text-slate-800 focus:outline-none focus:border-sky-600"
          />
          <button
            type="submit"
            className="px-3 py-1.5 text-xs font-medium bg-sky-600 text-white rounded-md hover:bg-sky-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            套用提示
          </button>
        </form>
      </div>

      <div className="border-t border-slate-200" />

      {/* Section 2: Environment & Physiological Sliders */}
      <div className="flex flex-col gap-3.5">
        <h3 className="text-xs font-semibold text-slate-700">環境感測與生理回饋參數</h3>

        <label className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between text-xs">
            <span className="text-slate-600">室內乾球溫度</span>
            <span className="font-mono tabular-nums font-medium text-slate-900">
              {params.temperature.toFixed(1)} °C
            </span>
          </div>
          <input
            type="range"
            min={20}
            max={34}
            step={0.5}
            value={params.temperature}
            onChange={(e) => onUpdateParams({ temperature: Number(e.target.value) })}
            className="lab-slider w-full"
          />
        </label>

        <label className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between text-xs">
            <span className="text-slate-600">相對濕度</span>
            <span className="font-mono tabular-nums font-medium text-slate-900">
              {params.humidity} %
            </span>
          </div>
          <input
            type="range"
            min={35}
            max={85}
            step={1}
            value={params.humidity}
            onChange={(e) => onUpdateParams({ humidity: Number(e.target.value) })}
            className="lab-slider w-full"
          />
        </label>

        <label className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between text-xs">
            <span className="text-slate-600">生理心率變異 (HRV)</span>
            <span className="font-mono tabular-nums font-medium text-slate-900">
              {params.hrvMs} ms
            </span>
          </div>
          <input
            type="range"
            min={25}
            max={95}
            step={1}
            value={params.hrvMs}
            onChange={(e) => onUpdateParams({ hrvMs: Number(e.target.value) })}
            className="lab-slider w-full"
          />
        </label>

        <label className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between text-xs">
            <span className="text-slate-600">聲壓靜音上限</span>
            <span className="font-mono tabular-nums font-medium text-slate-900">
              {params.noiseCeilingDba} dBA
            </span>
          </div>
          <input
            type="range"
            min={18}
            max={45}
            step={1}
            value={params.noiseCeilingDba}
            onChange={(e) => onUpdateParams({ noiseCeilingDba: Number(e.target.value) })}
            className="lab-slider w-full"
          />
        </label>
      </div>

      <div className="border-t border-slate-200" />

      {/* Section 3: Tracking Mode & Spatial Switches */}
      <div className="flex flex-col gap-3">
        <h3 className="text-xs font-semibold text-slate-700">追蹤策略與空間網格</h3>

        <div className="grid grid-cols-3 gap-1 p-1 bg-slate-100 rounded-md">
          {(
            [
              { id: 'follow', label: '動態追風' },
              { id: 'avoid_protected', label: '避開保護區' },
              { id: 'full_room', label: '全室循環' },
            ] as const
          ).map((mode) => (
            <button
              key={mode.id}
              type="button"
              onClick={() => onUpdateParams({ trackingMode: mode.id })}
              className={`px-2 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                params.trackingMode === mode.id
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {mode.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap gap-1.5">
          {obstacles.map((obs) => (
            <button
              key={obs.id}
              type="button"
              onClick={() => onToggleObstacle(obs.id)}
              className={`px-2.5 py-1 text-xs rounded-md border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                obs.enabled
                  ? 'bg-slate-100 border-slate-300 text-slate-900 font-medium'
                  : 'bg-white border-slate-200 text-slate-400'
              }`}
            >
              {obs.enabled ? `■ ${obs.label}` : `□ ${obs.label}`}
            </button>
          ))}
          <button
            type="button"
            onClick={() => onUpdateParams({ showHexGrid: !params.showHexGrid })}
            className={`px-2.5 py-1 text-xs rounded-md border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              params.showHexGrid
                ? 'bg-sky-50 border-sky-300 text-sky-800 font-medium'
                : 'bg-white border-slate-200 text-slate-500'
            }`}
          >
            {params.showHexGrid ? '■ 六角網格' : '□ 六角網格'}
          </button>
        </div>

        <button
          type="button"
          onClick={() => onUpdateParams({ privacySealed: !params.privacySealed })}
          className={`flex items-center justify-between px-3 py-2 text-xs font-medium rounded-md border transition-colors cursor-pointer ${
            params.privacySealed
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : 'bg-rose-50 border-rose-200 text-rose-900'
          }`}
        >
          <span className="flex items-center gap-2">
            {params.privacySealed ? <ShieldCheck className="w-4 h-4" /> : <ShieldAlert className="w-4 h-4" />}
            本地零知識影像封存 (sealed_proof)
          </span>
          <span className="font-mono">{params.privacySealed ? 'ON' : 'OFF'}</span>
        </button>
      </div>

      {/* Section 4: Playback & Snapshot Actions */}
      <div className="mt-auto pt-3 border-t border-slate-200 flex items-center gap-2">
        <button
          type="button"
          onClick={onToggleRunning}
          className="flex-1 flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium rounded-md border border-slate-300 bg-white text-slate-800 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          {isRunning ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
          {isRunning ? '暫停模擬' : '繼續模擬'}
        </button>
        <button
          type="button"
          onClick={onTakeSnapshot}
          className="flex-1 flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium rounded-md bg-slate-900 text-white hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Camera className="w-3.5 h-3.5" />
          建立快照
        </button>
      </div>
    </aside>
  );
};
