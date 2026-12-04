export type LayerId =
  | 'perception'
  | 'signal'
  | 'inference'
  | 'optimization'
  | 'control'
  | 'ops'
  | 'security';

export interface TechModuleSpec {
  key: string;
  labelZh: string;
  roleZh: string;
  humanImpactZh: string;
}

export interface LayerSpec {
  id: LayerId;
  index: string;
  nameZh: string;
  nameEn: string;
  summaryZh: string;
  handoffOutputZh: string;
  modules: TechModuleSpec[];
}

export interface ScenarioPreset {
  id: string;
  label: string;
  promptText: string;
  description: string;
  temperature: number;
  humidity: number;
  hrvMs: number;
  noiseCeilingDba: number;
  trackingMode: 'follow' | 'avoid_protected' | 'full_room';
  showHexGrid: boolean;
  gustVariance: number;
}

export const SCENARIO_PRESETS: ScenarioPreset[] = [
  {
    id: 'natural_breeze',
    label: '自然微風模式',
    promptText: '模擬森林間歇微風，維持舒適體感並避免持續直吹疲勞',
    description: '結合 HRV 節律調節導風葉片起伏，輸出不規則柔和陣風',
    temperature: 27.5,
    humidity: 58,
    hrvMs: 62,
    noiseCeilingDba: 26,
    trackingMode: 'follow',
    showHexGrid: true,
    gustVariance: 0.72,
  },
  {
    id: 'sleep_quiet',
    label: '深層睡眠靜音',
    promptText: '夜間極靜音巡航，降低風切與高頻共振並柔和環流',
    description: '鎖定 21 dBA 以下無感巡航，以六角間接循環取代直吹',
    temperature: 25.5,
    humidity: 55,
    hrvMs: 78,
    noiseCeilingDba: 21,
    trackingMode: 'full_room',
    showHexGrid: true,
    gustVariance: 0.28,
  },
  {
    id: 'focus_work',
    label: '專注辦公追風',
    promptText: '偵測使用者坐姿位置精準送風，提升清醒度與散熱效率',
    description: '透過魚眼鎖定主要使用者座標，低功耗集中氣流通道',
    temperature: 28.8,
    humidity: 62,
    hrvMs: 46,
    noiseCeilingDba: 31,
    trackingMode: 'follow',
    showHexGrid: false,
    gustVariance: 0.4,
  },
  {
    id: 'infant_safe',
    label: '嬰幼兒避風保護',
    promptText: '自動識別嬰兒/長輩保護區並繞道循環，嚴禁冷風直吹',
    description: '啟動避讓路徑規劃，保留空間對流同時隔離敏感區域',
    temperature: 26.8,
    humidity: 56,
    hrvMs: 58,
    noiseCeilingDba: 24,
    trackingMode: 'avoid_protected',
    showHexGrid: true,
    gustVariance: 0.35,
  },
  {
    id: 'eco_circulation',
    label: '節能全室循環',
    promptText: '以最低瓦數達成六角網格全室空氣均勻置換',
    description: '數學最佳化葉片轉速曲線與擺頭角度，最大化空氣交換率',
    temperature: 29.2,
    humidity: 64,
    hrvMs: 55,
    noiseCeilingDba: 28,
    trackingMode: 'full_room',
    showHexGrid: true,
    gustVariance: 0.22,
  },
];

export const SEVEN_LAYERS: LayerSpec[] = [
  {
    id: 'perception',
    index: '01',
    nameZh: '感知層',
    nameEn: 'Perception',
    summaryZh: '透過全景視覺與雷射空間測距，建立即時人體位置與室內空氣動力學障礙模型。',
    handoffOutputZh: '輸出空間點雲網格、障礙物遮蔽邊界與目標人物距離向量至訊號處理層',
    modules: [
      {
        key: 'eye',
        labelZh: '動態視覺追蹤',
        roleZh: '即時偵測並鎖定主要使用者與嬰幼兒/長輩等敏感目標姿態',
        humanImpactZh: '實現自動「追風」降溫或主動「避開直吹」的差異化貼心送風',
      },
      {
        key: 'fish-eye',
        labelZh: '180° 魚眼廣角掃描',
        roleZh: '單鏡頭覆蓋沙發、書桌與床鋪等全室活動範圍，消除追蹤死角',
        humanImpactZh: '使用者在房間內自由移動時，氣流無須手動調整即可平順跟隨',
      },
      {
        key: 'laser',
        labelZh: '雷射測距感測',
        roleZh: '發射低功率光束量測牆面與大型傢俱的精確距離',
        humanImpactZh: '準確估算氣流撞擊牆面後的反彈路徑，提升間接循環效率',
      },
      {
        key: 'scanned',
        labelZh: '3D 空間障礙建模',
        roleZh: '整合多角度掃描點雲，描繪阻擋氣流的桌子、櫃體等障礙幾何',
        humanImpactZh: '避免風扇對著障礙物空轉吹風，減少無效噪音與能耗浪費',
      },
    ],
  },
  {
    id: 'signal',
    index: '02',
    nameZh: '訊號處理層',
    nameEn: 'Signal Processing',
    summaryZh: '過濾馬達運轉雜訊與環境背景音，並解析非接觸式生理波形以評估體感負荷。',
    handoffOutputZh: '輸出高信噪比呼吸/HRV 特徵序列與語音喚醒脈衝至特徵推論層',
    modules: [
      {
        key: 'wave',
        labelZh: '生理波形擷取',
        roleZh: '以毫米波雷達遠距量測胸腔微動呼吸波與心跳間期振盪',
        humanImpactZh: '無需穿戴手環即可感知使用者是否處於焦躁、悶熱或深睡狀態',
      },
      {
        key: 'echo',
        labelZh: '超音波回波偵測',
        roleZh: '分析聲波與雷達反射回波的時間延遲，輔助低光源環境存在判斷',
        humanImpactZh: '關燈睡眠時依然能穩定確認人員位置，不依賴可見光照明',
      },
      {
        key: 'noise',
        labelZh: '背景雜訊抑制',
        roleZh: '自適應濾除馬達電磁音、室外車流與室內談話干擾訊號',
        humanImpactZh: '在吵雜客廳中仍能聽清輕聲指令，且感測不誤判',
      },
      {
        key: 'matched',
        labelZh: '匹配濾波精準接收',
        roleZh: '對目標語音與生理特徵頻段進行相關性匹配放大',
        humanImpactZh: '大幅提升遠距離語音控制與微弱呼吸訊號的辨識率',
      },
      {
        key: 'transform',
        labelZh: '時頻域舒適度轉換',
        roleZh: '將原始時域波形轉換為 HRV 交感/副交感神經平衡與疲勞指標',
        humanImpactZh: '將冷冰冰的感測數字翻譯為真實的「體感悶熱與疲勞指數」',
      },
    ],
  },
  {
    id: 'inference',
    index: '03',
    nameZh: '特徵與推論層',
    nameEn: 'Feature & Inference',
    summaryZh: '融合多維環境與生理特徵進行交叉驗證建模，並以極低延遲回應情境提示。',
    handoffOutputZh: '輸出個人化 PMV 舒適目標向量與草稿風速策略至優化決策層',
    modules: [
      {
        key: 'feature',
        labelZh: '舒適度特徵提取',
        roleZh: '量化溫濕度、風切敏感度、代謝率與環境聲壓六大關鍵維度',
        humanImpactZh: '精準區分每個人對風速強弱與溫度變化的不同忍受度',
      },
      {
        key: 'k_fold',
        labelZh: 'K-Fold 交叉驗證',
        roleZh: '在本地歷史偏好資料上進行五折交叉驗證，防止單日氣候過擬合',
        humanImpactZh: '跨季節換季時依然維持高準確率，不需反覆手動調校',
      },
      {
        key: 'pooled',
        labelZh: '多維特徵池化',
        roleZh: '將空間距離、生理 HRV 與室溫感測值池化為統一狀態張量',
        humanImpactZh: '單一指標波動時系統不會劇烈忽快忽慢，風感保持連貫自然',
      },
      {
        key: 'prompted',
        labelZh: '情境語意提示解析',
        roleZh: '接收使用者口語或快速預設（如「自然微風」、「避開嬰兒」）',
        humanImpactZh: '用日常人話取代複雜的遙控器段數調整，直覺傳達需求',
      },
      {
        key: 'draft_mode',
        labelZh: '低延遲草稿推論',
        roleZh: '在 18 毫秒內先輸出安全平滑的初步風速與擺頭目標策略',
        humanImpactZh: '說出指令後立即感受到風扇平順回應，消除機器卡頓延遲感',
      },
    ],
  },
  {
    id: 'optimization',
    index: '04',
    nameZh: '優化與決策層',
    nameEn: 'Optimization & Decision',
    summaryZh: '以六角網格劃分室內空間，在滿足舒適前提下求解最低功耗與最低噪音的送風軌跡。',
    handoffOutputZh: '輸出六角權重矩陣、最佳擺頭角度序列與低噪音 RPM 曲線至控制層',
    modules: [
      {
        key: 'hexa',
        labelZh: '六角網格空間劃分',
        roleZh: '將平面空間離散為等距六角鋪排單元，消除矩形網格邊角誤差',
        humanImpactZh: '讓氣流均勻擴散至每個生活角落，告別局部過冷與死角悶熱',
      },
      {
        key: 'coverage',
        labelZh: '全室覆蓋率最佳化',
        roleZh: '動態計算各六角單元的空氣交換貢獻度與目標覆蓋比例',
        humanImpactZh: '搭配冷氣時可加速全室均溫，減少空調壓縮機高頻運轉',
      },
      {
        key: 'route',
        labelZh: '氣流避障路徑規劃',
        roleZh: '利用牆面導流與角度避讓規劃出繞過嬰兒床或書櫃的氣流軌跡',
        humanImpactZh: '同時兼顧同室成人降溫與敏感族群免受冷風直吹的雙重需求',
      },
      {
        key: 'searched',
        labelZh: '多目標搜尋求解',
        roleZh: '在舒適度、聲壓級與功耗構成的解空間中搜尋帕累托最優解',
        humanImpactZh: '永遠選擇「一樣涼爽但更安靜、更省電」的運轉組合',
      },
      {
        key: 'opt',
        labelZh: '能效與靜音曲線',
        roleZh: '輸出避開葉片共振頻帶的最佳轉速—功耗包絡線',
        humanImpactZh: '長時間運轉僅需個位數瓦數電力，且幾乎察覺不到馬達存在',
      },
    ],
  },
  {
    id: 'control',
    index: '05',
    nameZh: '控制層',
    nameEn: 'Control',
    summaryZh: '透過閉迴路無刷直流馬達與導風葉片伺服控制，實現無段平滑巡航與自然陣風律動。',
    handoffOutputZh: '輸出實際轉速電流、導風閥角與動態阻尼狀態至維運層監控',
    modules: [
      {
        key: 'loop',
        labelZh: 'BLDC 閉迴路控制',
        roleZh: '以高頻霍爾感測回授即時修正轉矩誤差，消除風壓擾動波動',
        humanImpactZh: '風速穩定細膩，不會因電壓微幅起伏而產生嗡嗡低頻噪聲',
      },
      {
        key: 'cruise',
        labelZh: '無段變速巡航',
        roleZh: '將階躍目標轉速轉換為連續 S-Curve 平滑加速曲線',
        humanImpactZh: '模式切換時風感如絲般過渡，不因突然強風而驚擾睡眠',
      },
      {
        key: 'settle',
        labelZh: '共振抑制與快速收斂',
        roleZh: '主動阻尼演算法在 400ms 內吸收葉片加減速產生的機械微振',
        humanImpactZh: '消除傳統風扇換檔時的「喀噠」與殼體共振異音',
      },
      {
        key: 'valve',
        labelZh: '智慧導風閥微調',
        roleZh: '精準控制導流百葉的俯仰與偏轉微角度，塑造擴散或集中氣流',
        humanImpactZh: '重現自然界微風的寬頻散射感，吹久不頭痛、皮膚不緊繃',
      },
      {
        key: 'pump',
        labelZh: '空氣對流泵浦耦合',
        roleZh: '協同空間冷熱空氣分層循環量，提升垂直溫度混合速率',
        humanImpactZh: '消除「頭熱腳冷」或「天花板熱氣積聚」的體感不均現象',
      },
    ],
  },
  {
    id: 'ops',
    index: '06',
    nameZh: '部署與維運層',
    nameEn: 'Deployment & Ops',
    summaryZh: '支援安全雲端註冊、演算法熱更新與馬達健康預測監控，讓產品越用越聰明且持久靜音。',
    handoffOutputZh: '輸出裝置健康診斷報告、韌體版本簽章與系統快照紀錄',
    modules: [
      {
        key: 'register',
        labelZh: '設備安全註冊',
        roleZh: '建立唯一硬體金鑰識別與裝置能力描述檔',
        humanImpactZh: '確保每一台出廠風扇皆具備可追溯的校準基準參數',
      },
      {
        key: 'hosting',
        labelZh: '邊緣與雲端模型託管',
        roleZh: '同步經過大規模匿名環境驗證的最新聲學降噪與控制參數集',
        humanImpactZh: '持續吸收新世代空氣動力學模型紅利，無須更換硬體',
      },
      {
        key: 'deploy',
        labelZh: 'OTA 無感熱更新',
        roleZh: '於待機時段雙分區安全部署新韌體，失敗自動回滾',
        humanImpactZh: '在日常使用零中斷的情況下獲得更安靜、更節能的演算法升級',
      },
      {
        key: 'snapshot',
        labelZh: '環境舒適快照',
        roleZh: '一鍵保存當前室溫、擺頭範圍與個人偏好設定狀態',
        humanImpactZh: '隨時重現最令全家人滿意的午後閱讀或夜間睡眠氣流環境',
      },
      {
        key: 'monitored',
        labelZh: '軸承與溫升預測監控',
        roleZh: '持續追蹤馬達線圈溫升與軸承微振動頻譜異常',
        humanImpactZh: '在異音出現或部件磨損前主動提醒清潔濾網與保養',
      },
    ],
  },
  {
    id: 'security',
    index: '07',
    nameZh: '安全層',
    nameEn: 'Security',
    summaryZh: '透過本地端零知識空間證明與硬體存取加密，確保視覺與生理感知絕不外洩居家隱私。',
    handoffOutputZh: '輸出不可逆空間雜湊憑證與本地安全鎖定狀態',
    modules: [
      {
        key: 'sealed_proof',
        labelZh: '零知識空間封存證明',
        roleZh: '原始魚眼影像在邊緣晶片即時銷毀，僅以加密數學證明輸出座標合法性',
        humanImpactZh: '享有精準追風與嬰兒保護便利，同時 100% 杜絕影像上傳或偷窺風險',
      },
      {
        key: 'password',
        labelZh: '本地端密鑰存取控制',
        roleZh: '診斷與遠端變更控制權限需經高強度本地金鑰驗證',
        humanImpactZh: '防止未授權鄰近裝置惡意連線操控風扇或讀取作息習慣',
      },
      {
        key: 'theft',
        labelZh: '防竄改與異常離線偵測',
        roleZh: '感測韌體完整性校驗與非預期拆機/搬移警報鎖定',
        humanImpactZh: '確保感測模組未被替換植入惡意程式碼，守護家庭物聯網邊界',
      },
    ],
  },
];
