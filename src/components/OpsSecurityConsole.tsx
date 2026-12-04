import React, { useState } from 'react';
import { SimulationMetrics, SimulationParams } from '../simulation/comfortEngine';
import { CheckCircle2, Lock, Unlock, RefreshCw, AlertTriangle } from 'lucide-react';

export interface ComfortSnapshot {
  id: string;
  name: string;
  createdAt: string;
  params: SimulationParams;
  comfortIndex: number;
  noiseDba: number;
}

interface OpsSecurityConsoleProps {
  params: SimulationParams;
  metrics: SimulationMetrics;
  snapshots: ComfortSnapshot[];
  firmwareVersion: string;
  onRestoreSnapshot: (snap: ComfortSnapshot) => void;
  onDeployFirmware: (nextVersion: string) => void;
  onTogglePrivacySealed: (sealed: boolean) => void;
}

const DEMO_PIN = '7024';

export const OpsSecurityConsole: React.FC<OpsSecurityConsoleProps> = ({
  params,
  metrics,
  snapshots,
  firmwareVersion,
  onRestoreSnapshot,
  onDeployFirmware,
  onTogglePrivacySealed,
}) => {
  const [otaProgress, setOtaProgress] = useState<number | null>(null);
  const [pinInput, setPinInput] = useState('');
  const [pinUnlocked, setPinUnlocked] = useState(false);
  const [pinError, setPinError] = useState('');
  const [tamperSimulated, setTamperSimulated] = useState(false);

  const handleOtaDeploy = () => {
    if (otaProgress !== null) return;
    setOtaProgress(15);
    const step1 = setTimeout(() => setOtaProgress(62), 450);
    const step2 = setTimeout(() => {
      setOtaProgress(100);
      const nextVer = firmwareVersion === 'v2.4.1-comfort' ? 'v2.4.2-acoustic' : 'v2.4.1-comfort';
      onDeployFirmware(nextVer);
      setTimeout(() => setOtaProgress(null), 900);
    }, 1050);
    return () => {
      clearTimeout(step1);
      clearTimeout(step2);
    };
  };

  const handleVerifyPin = (e: React.FormEvent) => {
    e.preventDefault();
    if (pinInput.trim() === DEMO_PIN) {
      setPinUnlocked(true);
      setPinError('');
      setTamperSimulated(false);
    } else {
      setPinError('密鑰錯誤（展示預設驗證碼為 7024）');
    }
  };

  return (
    <section id="ops-security-section" className="grid grid-cols-1 lg:grid-cols-2 gap-5">
      {/* Layer 6: Deployment & Ops */}
      <div className="bg-white border border-slate-200 rounded-lg p-6 flex flex-col gap-5">
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 pb-4">
          <div>
            <p className="text-xs text-slate-500">第六層 · 部署與維運 (deploy / register / hosting / snapshot / monitored)</p>
            <h3 className="text-lg font-semibold text-slate-900 mt-1">韌體熱更新、軸承監控與舒適快照</h3>
          </div>
          <span className="text-xs font-mono text-emerald-700 whitespace-nowrap shrink-0">
            ● 設備在線註冊
          </span>
        </div>

        {/* Monitored Health Grid */}
        <div className="grid grid-cols-3 gap-3">
          <div className="bg-slate-50 border border-slate-200 rounded-md p-3">
            <div className="text-xs text-slate-500">BLDC 軸承溫度</div>
            <div className="text-lg font-mono tabular-nums font-semibold text-slate-900 mt-1">
              {metrics.bearingTempC} °C
            </div>
            <div className="text-[11px] text-emerald-700 mt-0.5">● 潤滑狀態正常</div>
          </div>
          <div className="bg-slate-50 border border-slate-200 rounded-md p-3">
            <div className="text-xs text-slate-500">註冊設備識別</div>
            <div className="text-sm font-mono font-semibold text-slate-900 mt-1 truncate">
              AF-7L-0942
            </div>
            <div className="text-[11px] text-slate-500 mt-0.5">Edge 託管優先</div>
          </div>
          <div className="bg-slate-50 border border-slate-200 rounded-md p-3">
            <div className="text-xs text-slate-500">現行韌體版本</div>
            <div className="text-sm font-mono font-semibold text-slate-900 mt-1 truncate">
              {firmwareVersion}
            </div>
            <div className="text-[11px] text-sky-700 mt-0.5">雙分區安全備援</div>
          </div>
        </div>

        {/* OTA Hot Deploy Control */}
        <div className="flex items-center justify-between gap-4 bg-slate-50 border border-slate-200 rounded-md px-4 py-3">
          <div className="min-w-0">
            <div className="text-xs font-semibold text-slate-900">OTA 雙分區熱更新 (deploy)</div>
            <div className="text-xs text-slate-600 mt-0.5">
              {otaProgress === null
                ? '可於無風感中斷狀態下更新低噪聲控制曲線'
                : otaProgress < 100
                  ? `正在驗證簽章並寫入備援分區 (${otaProgress}%)`
                  : '熱更新切換完成，已啟用新控制模型'}
            </div>
          </div>
          <button
            type="button"
            onClick={handleOtaDeploy}
            disabled={otaProgress !== null}
            className="px-3 py-1.5 text-xs font-medium rounded-md bg-slate-900 text-white hover:bg-slate-800 disabled:opacity-60 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${otaProgress !== null ? 'animate-spin' : ''}`} />
            {otaProgress !== null ? '部署中' : '執行 OTA 更新'}
          </button>
        </div>

        {/* Snapshot History List */}
        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between">
            <h4 className="text-xs font-semibold text-slate-700">環境舒適度快照 (snapshot)</h4>
            <span className="text-xs text-slate-500">點選可立即還原參數</span>
          </div>
          <div className="divide-y divide-slate-200 border border-slate-200 rounded-md max-h-44 overflow-y-auto">
            {snapshots.map((snap) => (
              <div
                key={snap.id}
                className="px-3 py-2.5 flex items-center justify-between gap-3 hover:bg-slate-50 transition-colors"
              >
                <div className="min-w-0">
                  <div className="text-xs font-medium text-slate-900 truncate">{snap.name}</div>
                  <div className="text-[11px] text-slate-500 font-mono tabular-nums mt-0.5">
                    {snap.createdAt} · {snap.params.temperature.toFixed(1)}°C · {snap.noiseDba} dBA · 舒適 {snap.comfortIndex}%
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onRestoreSnapshot(snap)}
                  className="px-2.5 py-1 text-xs font-medium border border-slate-300 rounded text-slate-700 hover:bg-white hover:text-slate-900 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  還原此快照
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Layer 7: Security & Privacy */}
      <div className="bg-white border border-slate-200 rounded-lg p-6 flex flex-col gap-5">
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 pb-4">
          <div>
            <p className="text-xs text-slate-500">第七層 · 隱私保護與防護 (sealed_proof / password / theft)</p>
            <h3 className="text-lg font-semibold text-slate-900 mt-1">零知識空間證明與本地存取安全</h3>
          </div>
          <span
            className={`text-xs font-mono whitespace-nowrap shrink-0 ${
              tamperSimulated
                ? 'text-rose-700 font-semibold'
                : params.privacySealed
                  ? 'text-emerald-700'
                  : 'text-amber-700'
            }`}
          >
            {tamperSimulated
              ? '▲ 防拆機警報觸發'
              : params.privacySealed
                ? '■ 隱私封存保護中'
                : '▲ 原始影像未封存'}
          </span>
        </div>

        {/* Zero-Knowledge Spatial Proof Card */}
        <div className="bg-slate-50 border border-slate-200 rounded-md p-4 flex flex-col gap-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-slate-800">
              本地零知識空間承諾 (sealed_proof)
            </span>
            <button
              type="button"
              onClick={() => onTogglePrivacySealed(!params.privacySealed)}
              className="text-xs font-medium text-sky-700 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
            >
              {params.privacySealed ? '切換為未封存比較' : '立即恢復封存'}
            </button>
          </div>
          <div className="font-mono text-xs bg-white border border-slate-200 rounded px-3 py-2 text-slate-800 break-all">
            {metrics.zkProofHash}
          </div>
          <p className="text-xs text-slate-600 leading-relaxed">
            {params.privacySealed
              ? '魚眼視覺感測幀僅在邊緣 NPU 記憶體駐留 4 ms 即覆寫銷毀，對外只輸出上述空間座標雜湊證明，確保居家影像零外洩。'
              : '注意：目前處於診斷未封存測試態，建議立即恢復 sealed_proof 以防止原始視覺資料曝露。'}
          </p>
        </div>

        {/* Local Password / PIN Access Gate */}
        <div className="bg-slate-50 border border-slate-200 rounded-md p-4 flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-800 flex items-center gap-1.5">
              {pinUnlocked ? <Unlock className="w-3.5 h-3.5 text-emerald-700" /> : <Lock className="w-3.5 h-3.5 text-slate-700" />}
              本地端安全密鑰驗證 (password)
            </span>
            <span className="text-xs font-mono text-slate-500">展示驗證碼: 7024</span>
          </div>

          {!pinUnlocked ? (
            <form onSubmit={handleVerifyPin} className="flex items-center gap-2">
              <input
                type="password"
                value={pinInput}
                onChange={(e) => setPinInput(e.target.value)}
                placeholder="輸入 4 位數本地密鑰 (7024)"
                aria-label="輸入本地安全密鑰"
                className="flex-1 min-w-0 px-3 py-1.5 text-xs font-mono bg-white border border-slate-200 rounded-md focus:outline-none focus:border-sky-600"
              />
              <button
                type="submit"
                className="px-3 py-1.5 text-xs font-medium bg-slate-900 text-white rounded-md hover:bg-slate-800 whitespace-nowrap shrink-0 cursor-pointer"
              >
                解鎖診斷權限
              </button>
            </form>
          ) : (
            <div className="flex items-center justify-between text-xs text-emerald-800 bg-emerald-50 border border-emerald-200 rounded px-3 py-2">
              <span className="flex items-center gap-1.5 font-medium">
                <CheckCircle2 className="w-4 h-4" /> 已通過本地金鑰驗證，允許檢視設備校準日誌
              </span>
              <button
                type="button"
                onClick={() => {
                  setPinUnlocked(false);
                  setPinInput('');
                }}
                className="text-slate-600 hover:text-slate-900 underline cursor-pointer"
              >
                重新鎖定
              </button>
            </div>
          )}
          {pinError && <p className="text-xs text-rose-700">{pinError}</p>}
        </div>

        {/* Physical Tamper & Theft Test */}
        <div className="flex items-center justify-between gap-4 border border-slate-200 rounded-md px-4 py-3">
          <div className="min-w-0">
            <div className="text-xs font-semibold text-slate-900 flex items-center gap-1.5">
              <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />
              硬體防拆與異常搬移偵測 (theft)
            </div>
            <p className="text-xs text-slate-600 mt-0.5">
              {tamperSimulated
                ? '已觸發安全鎖定：暫停遠端連線並須輸入本地密鑰解除警報。'
                : '目前機體姿態穩定，韌體完整性簽章核對相符。'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setTamperSimulated((v) => !v)}
            className={`px-3 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              tamperSimulated
                ? 'bg-rose-600 border-rose-600 text-white'
                : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50'
            }`}
          >
            {tamperSimulated ? '解除模擬警報' : '測試異常觸發'}
          </button>
        </div>
      </div>
    </section>
  );
};
