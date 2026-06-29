const state = {
  language: getInitialLanguage(),
  statusKey: "status.ready",
  statusVars: {},
  statusText: "Ready",
  modelOptions: [],
  currentModelType: null,
  sessionId: null,
  width: 0,
  height: 0,
  promptType: "point",
  pointLabel: 1,
  points: [],
  hoverPoint: null,
  box: null,
  draftBox: null,
  dragStart: null,
  textDetectionBox: null,
  maskDataUrl: null,
  overlayDataUrl: null,
  lastMaskPromptId: null,
  selectedMaskPromptId: null,
  uploadedMaskDataUrl: null,
  predictTimer: null,
  abortController: null,
  requestId: 0,
};

const BASE_PATH = (() => {
  const marker = "/SAM";
  const path = window.location.pathname;
  return path === marker || path.startsWith(`${marker}/`) ? marker : "";
})();

let I18N = {
  "zh-Hant": {
    app: { title: "SAM 提示工作室" },
    language: "語言",
    uploadImage: "上傳圖片",
    downloadMask: "下載遮罩",
    dropImage: "拖放圖片到這裡",
    prompt: "提示",
    promptTypes: {
      point: "點",
      box: "框",
      text: "文字",
      mask: "遮罩",
    },
    foreground: "前景",
    background: "背景",
    hoverPreview: "游標預覽",
    currentBox: "目前框選",
    textPlaceholder: "人、車、杯子",
    threshold: "閾值",
    runTextPrompt: "執行文字提示",
    useLastMask: "使用上一個遮罩",
    uploadMask: "上傳遮罩",
    runMaskPrompt: "執行遮罩提示",
    actions: "操作",
    undo: "撤銷",
    clear: "清除",
    result: "結果",
    mode: "模式",
    points: "點數",
    score: "分數",
    area: "面積",
    textBox: "文字框",
    maskPrompt: "遮罩提示",
    model: "模型",
    device: "裝置",
    image: "圖片",
    maskPromptStates: {
      uploaded: "已上傳",
      lastResult: "上一個結果",
    },
    modelStates: {
      loaded: "已載入",
      standby: "待載入",
      offline: "離線",
    },
    status: {
      ready: "準備就緒",
      buildingEmbedding: "正在建立影像 embedding...",
      imageLoaded: "{name} 已載入",
      runningText: "正在執行文字偵測...",
      runningMask: "正在執行遮罩提示...",
      runningBox: "正在執行框提示...",
      updatingMask: "正在更新遮罩...",
      maskUpdated: "遮罩已更新",
    },
  },
  en: {
    app: { title: "SAM Prompt Studio" },
    language: "Language",
    uploadImage: "Upload image",
    downloadMask: "Download mask",
    dropImage: "Drop an image",
    prompt: "Prompt",
    promptTypes: {
      point: "Point",
      box: "Box",
      text: "Text",
      mask: "Mask",
    },
    foreground: "Foreground",
    background: "Background",
    hoverPreview: "Hover preview",
    currentBox: "Current box",
    textPlaceholder: "person, car, cup",
    threshold: "Threshold",
    runTextPrompt: "Run text prompt",
    useLastMask: "Use last mask",
    uploadMask: "Upload mask",
    runMaskPrompt: "Run mask prompt",
    actions: "Actions",
    undo: "Undo",
    clear: "Clear",
    result: "Result",
    mode: "Mode",
    points: "Points",
    score: "Score",
    area: "Area",
    textBox: "Text box",
    maskPrompt: "Mask prompt",
    model: "Model",
    device: "Device",
    image: "Image",
    maskPromptStates: {
      uploaded: "Uploaded",
      lastResult: "Last result",
    },
    modelStates: {
      loaded: "Loaded",
      standby: "Standby",
      offline: "Offline",
    },
    status: {
      ready: "Ready",
      buildingEmbedding: "Building image embedding...",
      imageLoaded: "{name} loaded",
      runningText: "Running text detector...",
      runningMask: "Running mask prompt...",
      runningBox: "Running box prompt...",
      updatingMask: "Updating mask...",
      maskUpdated: "Mask updated",
    },
  },
  ja: {
    app: { title: "SAM プロンプトスタジオ" },
    language: "言語",
    uploadImage: "画像をアップロード",
    downloadMask: "マスクをダウンロード",
    dropImage: "画像をドロップ",
    prompt: "プロンプト",
    promptTypes: {
      point: "点",
      box: "ボックス",
      text: "テキスト",
      mask: "マスク",
    },
    foreground: "前景",
    background: "背景",
    hoverPreview: "ホバーでプレビュー",
    currentBox: "現在のボックス",
    textPlaceholder: "人物、車、カップ",
    threshold: "しきい値",
    runTextPrompt: "テキストプロンプトを実行",
    useLastMask: "前回のマスクを使用",
    uploadMask: "マスクをアップロード",
    runMaskPrompt: "マスクプロンプトを実行",
    actions: "操作",
    undo: "元に戻す",
    clear: "クリア",
    result: "結果",
    mode: "モード",
    points: "点数",
    score: "スコア",
    area: "面積",
    textBox: "テキストボックス",
    maskPrompt: "マスクプロンプト",
    model: "モデル",
    device: "デバイス",
    image: "画像",
    maskPromptStates: {
      uploaded: "アップロード済み",
      lastResult: "前回の結果",
    },
    modelStates: {
      loaded: "読み込み済み",
      standby: "待機中",
      offline: "オフライン",
    },
    status: {
      ready: "準備完了",
      buildingEmbedding: "画像 embedding を作成中...",
      imageLoaded: "{name} を読み込みました",
      runningText: "テキスト検出を実行中...",
      runningMask: "マスクプロンプトを実行中...",
      runningBox: "ボックスプロンプトを実行中...",
      updatingMask: "マスクを更新中...",
      maskUpdated: "マスクを更新しました",
    },
  },
};

I18N = {
  "zh-Hant": {
    app: { title: "SAM \u63d0\u793a\u5de5\u4f5c\u5ba4" },
    languages: { zhHant: "\u7e41\u4e2d", ja: "\u65e5\u672c\u8a9e" },
    language: "\u8a9e\u8a00",
    uploadImage: "\u4e0a\u50b3\u5716\u7247",
    downloadMask: "\u4e0b\u8f09\u906e\u7f69",
    dropImage: "\u62d6\u653e\u5716\u7247\u5230\u9019\u88e1",
    prompt: "\u63d0\u793a",
    promptTypes: { point: "\u9ede", box: "\u6846", text: "\u6587\u5b57", mask: "\u906e\u7f69" },
    foreground: "\u524d\u666f",
    background: "\u80cc\u666f",
    hoverPreview: "\u6e38\u6a19\u9810\u89bd",
    currentBox: "\u76ee\u524d\u6846\u9078",
    textPlaceholder: "\u4eba\u3001\u8eca\u3001\u676f\u5b50",
    threshold: "\u95be\u503c",
    runTextPrompt: "\u57f7\u884c\u6587\u5b57\u63d0\u793a",
    useLastMask: "\u4f7f\u7528\u4e0a\u4e00\u500b\u906e\u7f69",
    uploadMask: "\u4e0a\u50b3\u906e\u7f69",
    runMaskPrompt: "\u57f7\u884c\u906e\u7f69\u63d0\u793a",
    actions: "\u64cd\u4f5c",
    undo: "\u64a4\u92b7",
    clear: "\u6e05\u9664",
    result: "\u7d50\u679c",
    mode: "\u6a21\u5f0f",
    points: "\u9ede\u6578",
    score: "\u5206\u6578",
    area: "\u9762\u7a4d",
    textBox: "\u6587\u5b57\u6846",
    maskPrompt: "\u906e\u7f69\u63d0\u793a",
    model: "\u6a21\u578b",
    samModel: "SAM \u6a21\u578b",
    switchModel: "\u5207\u63db\u6a21\u578b",
    device: "\u88dd\u7f6e",
    image: "\u5716\u7247",
    maskPromptStates: { uploaded: "\u5df2\u4e0a\u50b3", lastResult: "\u4e0a\u4e00\u500b\u7d50\u679c" },
    modelStates: { loaded: "\u5df2\u8f09\u5165", standby: "\u5f85\u8f09\u5165", offline: "\u96e2\u7dda" },
    modelHints: {
      missingShort: "\u672a\u4e0b\u8f09",
      current: "\u76ee\u524d\u4f7f\u7528\uff1a{model}",
      ready: "{model} \u5df2\u4e0b\u8f09\uff0c\u53ef\u5207\u63db",
      missing: "{model} \u5c1a\u672a\u4e0b\u8f09\uff1a{filename}",
    },
    status: {
      ready: "\u6e96\u5099\u5c31\u7dd2",
      buildingEmbedding: "\u6b63\u5728\u5efa\u7acb\u5f71\u50cf embedding...",
      imageLoaded: "{name} \u5df2\u8f09\u5165",
      runningText: "\u6b63\u5728\u57f7\u884c\u6587\u5b57\u5075\u6e2c...",
      runningMask: "\u6b63\u5728\u57f7\u884c\u906e\u7f69\u63d0\u793a...",
      runningBox: "\u6b63\u5728\u57f7\u884c\u6846\u63d0\u793a...",
      updatingMask: "\u6b63\u5728\u66f4\u65b0\u906e\u7f69...",
      maskUpdated: "\u906e\u7f69\u5df2\u66f4\u65b0",
      switchingModel: "\u6b63\u5728\u5207\u63db\u5230 {model}...",
      modelSwitched: "\u5df2\u5207\u63db\u5230 {model}\uff0c\u8acb\u91cd\u65b0\u4e0a\u50b3\u5716\u7247",
    },
  },
  en: {
    app: { title: "SAM Prompt Studio" },
    languages: { zhHant: "Traditional Chinese", ja: "Japanese" },
    language: "Language",
    uploadImage: "Upload image",
    downloadMask: "Download mask",
    dropImage: "Drop an image",
    prompt: "Prompt",
    promptTypes: { point: "Point", box: "Box", text: "Text", mask: "Mask" },
    foreground: "Foreground",
    background: "Background",
    hoverPreview: "Hover preview",
    currentBox: "Current box",
    textPlaceholder: "person, car, cup",
    threshold: "Threshold",
    runTextPrompt: "Run text prompt",
    useLastMask: "Use last mask",
    uploadMask: "Upload mask",
    runMaskPrompt: "Run mask prompt",
    actions: "Actions",
    undo: "Undo",
    clear: "Clear",
    result: "Result",
    mode: "Mode",
    points: "Points",
    score: "Score",
    area: "Area",
    textBox: "Text box",
    maskPrompt: "Mask prompt",
    model: "Model",
    samModel: "SAM model",
    switchModel: "Switch model",
    device: "Device",
    image: "Image",
    maskPromptStates: { uploaded: "Uploaded", lastResult: "Last result" },
    modelStates: { loaded: "Loaded", standby: "Standby", offline: "Offline" },
    modelHints: {
      missingShort: "missing",
      current: "Current: {model}",
      ready: "{model} is downloaded and can be selected",
      missing: "{model} is not downloaded: {filename}",
    },
    status: {
      ready: "Ready",
      buildingEmbedding: "Building image embedding...",
      imageLoaded: "{name} loaded",
      runningText: "Running text detector...",
      runningMask: "Running mask prompt...",
      runningBox: "Running box prompt...",
      updatingMask: "Updating mask...",
      maskUpdated: "Mask updated",
      switchingModel: "Switching to {model}...",
      modelSwitched: "Switched to {model}. Upload the image again.",
    },
  },
  ja: {
    app: { title: "SAM \u30d7\u30ed\u30f3\u30d7\u30c8\u30b9\u30bf\u30b8\u30aa" },
    languages: { zhHant: "\u7e41\u4f53\u4e2d\u56fd\u8a9e", ja: "\u65e5\u672c\u8a9e" },
    language: "\u8a00\u8a9e",
    uploadImage: "\u753b\u50cf\u3092\u30a2\u30c3\u30d7\u30ed\u30fc\u30c9",
    downloadMask: "\u30de\u30b9\u30af\u3092\u30c0\u30a6\u30f3\u30ed\u30fc\u30c9",
    dropImage: "\u753b\u50cf\u3092\u30c9\u30ed\u30c3\u30d7",
    prompt: "\u30d7\u30ed\u30f3\u30d7\u30c8",
    promptTypes: { point: "\u70b9", box: "\u30dc\u30c3\u30af\u30b9", text: "\u30c6\u30ad\u30b9\u30c8", mask: "\u30de\u30b9\u30af" },
    foreground: "\u524d\u666f",
    background: "\u80cc\u666f",
    hoverPreview: "\u30db\u30d0\u30fc\u3067\u30d7\u30ec\u30d3\u30e5\u30fc",
    currentBox: "\u73fe\u5728\u306e\u30dc\u30c3\u30af\u30b9",
    textPlaceholder: "\u4eba\u7269\u3001\u8eca\u3001\u30ab\u30c3\u30d7",
    threshold: "\u3057\u304d\u3044\u5024",
    runTextPrompt: "\u30c6\u30ad\u30b9\u30c8\u30d7\u30ed\u30f3\u30d7\u30c8\u3092\u5b9f\u884c",
    useLastMask: "\u524d\u56de\u306e\u30de\u30b9\u30af\u3092\u4f7f\u7528",
    uploadMask: "\u30de\u30b9\u30af\u3092\u30a2\u30c3\u30d7\u30ed\u30fc\u30c9",
    runMaskPrompt: "\u30de\u30b9\u30af\u30d7\u30ed\u30f3\u30d7\u30c8\u3092\u5b9f\u884c",
    actions: "\u64cd\u4f5c",
    undo: "\u5143\u306b\u623b\u3059",
    clear: "\u30af\u30ea\u30a2",
    result: "\u7d50\u679c",
    mode: "\u30e2\u30fc\u30c9",
    points: "\u70b9\u6570",
    score: "\u30b9\u30b3\u30a2",
    area: "\u9762\u7a4d",
    textBox: "\u30c6\u30ad\u30b9\u30c8\u30dc\u30c3\u30af\u30b9",
    maskPrompt: "\u30de\u30b9\u30af\u30d7\u30ed\u30f3\u30d7\u30c8",
    model: "\u30e2\u30c7\u30eb",
    samModel: "SAM \u30e2\u30c7\u30eb",
    switchModel: "\u30e2\u30c7\u30eb\u3092\u5207\u308a\u66ff\u3048",
    device: "\u30c7\u30d0\u30a4\u30b9",
    image: "\u753b\u50cf",
    maskPromptStates: { uploaded: "\u30a2\u30c3\u30d7\u30ed\u30fc\u30c9\u6e08\u307f", lastResult: "\u524d\u56de\u306e\u7d50\u679c" },
    modelStates: { loaded: "\u8aad\u307f\u8fbc\u307f\u6e08\u307f", standby: "\u5f85\u6a5f\u4e2d", offline: "\u30aa\u30d5\u30e9\u30a4\u30f3" },
    modelHints: {
      missingShort: "\u672a\u30c0\u30a6\u30f3\u30ed\u30fc\u30c9",
      current: "\u73fe\u5728\uff1a{model}",
      ready: "{model} \u306f\u30c0\u30a6\u30f3\u30ed\u30fc\u30c9\u6e08\u307f\u3067\u3059",
      missing: "{model} \u306f\u672a\u30c0\u30a6\u30f3\u30ed\u30fc\u30c9\u3067\u3059\uff1a{filename}",
    },
    status: {
      ready: "\u6e96\u5099\u5b8c\u4e86",
      buildingEmbedding: "\u753b\u50cf embedding \u3092\u4f5c\u6210\u4e2d...",
      imageLoaded: "{name} \u3092\u8aad\u307f\u8fbc\u307f\u307e\u3057\u305f",
      runningText: "\u30c6\u30ad\u30b9\u30c8\u691c\u51fa\u3092\u5b9f\u884c\u4e2d...",
      runningMask: "\u30de\u30b9\u30af\u30d7\u30ed\u30f3\u30d7\u30c8\u3092\u5b9f\u884c\u4e2d...",
      runningBox: "\u30dc\u30c3\u30af\u30b9\u30d7\u30ed\u30f3\u30d7\u30c8\u3092\u5b9f\u884c\u4e2d...",
      updatingMask: "\u30de\u30b9\u30af\u3092\u66f4\u65b0\u4e2d...",
      maskUpdated: "\u30de\u30b9\u30af\u3092\u66f4\u65b0\u3057\u307e\u3057\u305f",
      switchingModel: "{model} \u306b\u5207\u308a\u66ff\u3048\u4e2d...",
      modelSwitched: "{model} \u306b\u5207\u308a\u66ff\u3048\u307e\u3057\u305f\u3002\u753b\u50cf\u3092\u518d\u30a2\u30c3\u30d7\u30ed\u30fc\u30c9\u3057\u3066\u304f\u3060\u3055\u3044\u3002",
    },
  },
};

const elements = {
  languageSelect: document.querySelector("#languageSelect"),
  fileInput: document.querySelector("#fileInput"),
  downloadButton: document.querySelector("#downloadButton"),
  statusText: document.querySelector("#statusText"),
  dropZone: document.querySelector("#dropZone"),
  emptyState: document.querySelector("#emptyState"),
  stage: document.querySelector("#stage"),
  sourceImage: document.querySelector("#sourceImage"),
  maskOverlay: document.querySelector("#maskOverlay"),
  promptCanvas: document.querySelector("#promptCanvas"),
  promptTabs: [...document.querySelectorAll("[data-prompt-type]")],
  pointControls: document.querySelector("#pointControls"),
  boxControls: document.querySelector("#boxControls"),
  textControls: document.querySelector("#textControls"),
  maskControls: document.querySelector("#maskControls"),
  foregroundButton: document.querySelector("#foregroundButton"),
  backgroundButton: document.querySelector("#backgroundButton"),
  hoverToggle: document.querySelector("#hoverToggle"),
  textPrompt: document.querySelector("#textPrompt"),
  textThreshold: document.querySelector("#textThreshold"),
  textThresholdValue: document.querySelector("#textThresholdValue"),
  runTextButton: document.querySelector("#runTextButton"),
  maskFileInput: document.querySelector("#maskFileInput"),
  useLastMaskButton: document.querySelector("#useLastMaskButton"),
  runMaskButton: document.querySelector("#runMaskButton"),
  undoButton: document.querySelector("#undoButton"),
  clearButton: document.querySelector("#clearButton"),
  pointCount: document.querySelector("#pointCount"),
  promptModeValue: document.querySelector("#promptModeValue"),
  scoreValue: document.querySelector("#scoreValue"),
  areaValue: document.querySelector("#areaValue"),
  textDetectionValue: document.querySelector("#textDetectionValue"),
  maskPromptValue: document.querySelector("#maskPromptValue"),
  boxValue: document.querySelector("#boxValue"),
  modelState: document.querySelector("#modelState"),
  textModelState: document.querySelector("#textModelState"),
  deviceValue: document.querySelector("#deviceValue"),
  imageSize: document.querySelector("#imageSize"),
  samModelSelect: document.querySelector("#samModelSelect"),
  switchModelButton: document.querySelector("#switchModelButton"),
  modelSwitchHint: document.querySelector("#modelSwitchHint"),
};

function getInitialLanguage() {
  const saved = localStorage.getItem("sam-language");
  if (["zh-Hant", "en", "ja"].includes(saved)) return saved;
  const locale = navigator.language || "";
  if (locale.startsWith("ja")) return "ja";
  if (locale.startsWith("zh")) return "zh-Hant";
  return "en";
}

function t(key, vars = {}) {
  const value = key.split(".").reduce((acc, part) => acc?.[part], I18N[state.language]) ??
    key.split(".").reduce((acc, part) => acc?.[part], I18N.en) ??
    key;
  if (typeof value !== "string") return key;
  return value.replace(/\{(\w+)\}/g, (_, name) => vars[name] ?? "");
}

function applyLanguage() {
  document.documentElement.lang = state.language;
  document.title = t("app.title");
  elements.languageSelect.value = state.language;
  document.querySelectorAll("[data-i18n]").forEach((node) => {
    node.textContent = t(node.dataset.i18n);
  });
  document.querySelectorAll("[data-i18n-placeholder]").forEach((node) => {
    node.setAttribute("placeholder", t(node.dataset.i18nPlaceholder));
  });
  elements.promptModeValue.textContent = promptName(state.promptType);
  if (state.statusKey) {
    elements.statusText.textContent = t(state.statusKey, state.statusVars);
  } else {
    elements.statusText.textContent = state.statusText;
  }
  renderModelOptions();
  updateControls();
}

function apiUrl(path) {
  return `${BASE_PATH}${path}`;
}

function proxiedUrl(url) {
  if (!url || !url.startsWith("/")) return url;
  return `${BASE_PATH}${url}`;
}

function setStatus(message) {
  state.statusKey = null;
  state.statusText = message;
  elements.statusText.textContent = message;
}

function setStatusKey(key, vars = {}) {
  state.statusKey = key;
  state.statusVars = vars;
  elements.statusText.textContent = t(key, vars);
}

function setPromptType(type) {
  state.promptType = type;
  state.hoverPoint = null;
  state.draftBox = null;
  state.dragStart = null;
  elements.promptTabs.forEach((button) => {
    button.classList.toggle("active", button.dataset.promptType === type);
  });
  elements.pointControls.hidden = type !== "point";
  elements.boxControls.hidden = type !== "box";
  elements.textControls.hidden = type !== "text";
  elements.maskControls.hidden = type !== "mask";
  elements.promptModeValue.textContent = promptName(type);
  drawPrompts();
  updateControls();
}

function setPointLabel(label) {
  state.pointLabel = label;
  elements.foregroundButton.classList.toggle("active", label === 1);
  elements.backgroundButton.classList.toggle("active", label === 0);
}

function promptName(value) {
  return t(`promptTypes.${value}`);
}

function updateControls() {
  const hasImage = Boolean(state.sessionId);
  const hasPoints = state.points.length > 0;
  const hasBox = Boolean(state.box);
  const hasMaskPrompt = Boolean(state.selectedMaskPromptId || state.uploadedMaskDataUrl);
  const hasText = elements.textPrompt.value.trim().length > 0;

  elements.undoButton.disabled = !(hasPoints || hasBox);
  elements.clearButton.disabled = !(hasPoints || hasBox || state.textDetectionBox || hasMaskPrompt);
  elements.downloadButton.disabled = !state.maskDataUrl;
  elements.runTextButton.disabled = !hasImage || !hasText;
  elements.useLastMaskButton.disabled = !hasImage || !state.lastMaskPromptId;
  elements.runMaskButton.disabled = !hasImage || !hasMaskPrompt;
  updateModelSwitchControls();

  elements.pointCount.textContent = String(state.points.length);
  elements.imageSize.textContent = hasImage ? `${state.width} x ${state.height}` : "-";
  elements.boxValue.textContent = hasBox ? formatBox(state.box) : "-";
  elements.maskPromptValue.textContent = state.uploadedMaskDataUrl
    ? t("maskPromptStates.uploaded")
    : state.selectedMaskPromptId
      ? t("maskPromptStates.lastResult")
      : "-";
}

function clearResult() {
  state.maskDataUrl = null;
  state.overlayDataUrl = null;
  state.textDetectionBox = null;
  elements.maskOverlay.removeAttribute("src");
  elements.scoreValue.textContent = "-";
  elements.areaValue.textContent = "-";
  elements.textDetectionValue.textContent = "-";
  updateControls();
  drawPrompts();
}

async function readHealth() {
  try {
    const response = await fetch(apiUrl("/api/health"));
    const data = await response.json();
    state.currentModelType = data.sam.model_type;
    if (Array.isArray(data.models)) {
      state.modelOptions = data.models;
      renderModelOptions();
    }
    elements.modelState.textContent = data.sam.loaded
      ? t("modelStates.loaded")
      : t("modelStates.standby");
    elements.textModelState.textContent = data.text_prompt?.loaded
      ? t("modelStates.loaded")
      : t("modelStates.standby");
    elements.deviceValue.textContent = data.sam.device || "-";
  } catch {
    elements.modelState.textContent = t("modelStates.offline");
    elements.textModelState.textContent = t("modelStates.offline");
  }
}

async function readModels() {
  try {
    const response = await fetch(apiUrl("/api/models"));
    const data = await readJsonResponse(response);
    state.currentModelType = data.current.model_type;
    state.modelOptions = data.models || [];
    renderModelOptions();
  } catch (error) {
    elements.modelSwitchHint.textContent = error.message;
  }
}

async function uploadFile(file) {
  if (!file) return;
  clearTimeout(state.predictTimer);
  if (state.abortController) state.abortController.abort();
  resetImageState();
  setStatusKey("status.buildingEmbedding");

  const form = new FormData();
  form.append("file", file);
  const response = await fetch(apiUrl("/api/upload"), { method: "POST", body: form });
  const data = await readJsonResponse(response);

  state.sessionId = data.session_id;
  state.currentModelType = data.model_type || state.currentModelType;
  state.width = data.width;
  state.height = data.height;
  elements.deviceValue.textContent = data.device || "-";
  elements.modelState.textContent = t("modelStates.loaded");
  elements.imageSize.textContent = `${data.width} x ${data.height}`;
  elements.sourceImage.onload = () => {
    elements.emptyState.hidden = true;
    elements.stage.hidden = false;
    resizeCanvas();
    drawPrompts();
    setStatusKey("status.imageLoaded", { name: file.name });
    updateControls();
  };
  elements.sourceImage.src = `${proxiedUrl(data.image_url)}?t=${Date.now()}`;
}

function resetImageState() {
  state.sessionId = null;
  state.width = 0;
  state.height = 0;
  state.points = [];
  state.hoverPoint = null;
  state.box = null;
  state.draftBox = null;
  state.dragStart = null;
  state.lastMaskPromptId = null;
  state.selectedMaskPromptId = null;
  state.uploadedMaskDataUrl = null;
  elements.stage.hidden = true;
  elements.emptyState.hidden = false;
  elements.sourceImage.removeAttribute("src");
  clearResult();
}

async function readJsonResponse(response) {
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data.detail || `HTTP ${response.status}`);
  }
  return data;
}

function eventToImagePoint(event) {
  const rect = elements.sourceImage.getBoundingClientRect();
  const x = ((event.clientX - rect.left) / rect.width) * state.width;
  const y = ((event.clientY - rect.top) / rect.height) * state.height;
  return {
    x: Math.max(0, Math.min(state.width - 1, x)),
    y: Math.max(0, Math.min(state.height - 1, y)),
  };
}

function resizeCanvas() {
  if (!elements.sourceImage.complete || !state.width || !state.height) return;
  const rect = elements.sourceImage.getBoundingClientRect();
  const dpr = window.devicePixelRatio || 1;
  elements.promptCanvas.width = Math.max(1, Math.round(rect.width * dpr));
  elements.promptCanvas.height = Math.max(1, Math.round(rect.height * dpr));
  elements.promptCanvas.style.width = `${rect.width}px`;
  elements.promptCanvas.style.height = `${rect.height}px`;
  drawPrompts();
}

function drawPrompts() {
  const canvas = elements.promptCanvas;
  const ctx = canvas.getContext("2d");
  const rect = elements.sourceImage.getBoundingClientRect();
  const dpr = window.devicePixelRatio || 1;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, rect.width, rect.height);

  if (state.box) drawBox(ctx, state.box, rect, "#2b6fb8", false);
  if (state.draftBox) drawBox(ctx, state.draftBox, rect, "#2b6fb8", true);
  if (state.textDetectionBox) drawBox(ctx, state.textDetectionBox, rect, "#8b5cf6", false);
  for (const point of state.points) drawPoint(ctx, point, rect, false);
  if (state.hoverPoint) drawPoint(ctx, state.hoverPoint, rect, true);
}

function drawPoint(ctx, point, rect, isPreview) {
  const x = (point.x / state.width) * rect.width;
  const y = (point.y / state.height) * rect.height;
  const fill = point.label === 1 ? "#18a884" : "#d65f38";
  ctx.save();
  ctx.lineWidth = isPreview ? 2 : 3;
  ctx.strokeStyle = isPreview ? "rgba(27, 31, 35, 0.45)" : "#ffffff";
  ctx.fillStyle = fill;
  ctx.globalAlpha = isPreview ? 0.65 : 1;
  ctx.beginPath();
  ctx.arc(x, y, isPreview ? 7 : 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawBox(ctx, box, rect, color, isDraft) {
  const x0 = (box.x0 / state.width) * rect.width;
  const y0 = (box.y0 / state.height) * rect.height;
  const x1 = (box.x1 / state.width) * rect.width;
  const y1 = (box.y1 / state.height) * rect.height;
  ctx.save();
  ctx.strokeStyle = color;
  ctx.fillStyle = isDraft ? "rgba(43, 111, 184, 0.12)" : "rgba(43, 111, 184, 0.08)";
  ctx.lineWidth = 2.5;
  ctx.setLineDash(isDraft ? [6, 4] : []);
  ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
  ctx.strokeRect(x0, y0, x1 - x0, y1 - y0);
  ctx.restore();
}

function schedulePrediction(delay = 90) {
  clearTimeout(state.predictTimer);
  state.predictTimer = window.setTimeout(runPrediction, delay);
}

async function runPrediction() {
  if (!state.sessionId) return;
  const payload = buildPredictPayload();
  if (!payload) {
    clearResult();
    return;
  }

  const requestId = ++state.requestId;
  if (state.abortController) state.abortController.abort();
  state.abortController = new AbortController();
  setStatusKey(statusKeyForCurrentPrompt());

  try {
    const response = await fetch(apiUrl("/api/predict"), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      signal: state.abortController.signal,
    });
    const data = await readJsonResponse(response);
    if (requestId !== state.requestId) return;

    state.overlayDataUrl = data.overlay;
    state.maskDataUrl = data.mask;
    state.lastMaskPromptId = data.mask_prompt_id;
    if (state.promptType === "mask" && !state.uploadedMaskDataUrl) {
      state.selectedMaskPromptId = data.mask_prompt_id;
    }
    state.textDetectionBox = data.text_detection ? boxArrayToObject(data.text_detection.box) : null;
    elements.maskOverlay.src = data.overlay;
    elements.scoreValue.textContent = data.score.toFixed(3);
    elements.areaValue.textContent = `${(data.area_ratio * 100).toFixed(1)}%`;
    elements.textDetectionValue.textContent = data.text_detection
      ? `${data.text_detection.label} ${data.text_detection.score.toFixed(2)}`
      : "-";
    elements.textModelState.textContent = data.text_detection
      ? t("modelStates.loaded")
      : elements.textModelState.textContent;
    setStatusKey("status.maskUpdated");
    updateControls();
    drawPrompts();
  } catch (error) {
    if (error.name === "AbortError") return;
    setStatus(error.message);
  }
}

function buildPredictPayload() {
  const payload = { session_id: state.sessionId };
  if (state.promptType === "point") {
    const points = state.hoverPoint ? [...state.points, state.hoverPoint] : state.points;
    if (!points.length) return null;
    payload.points = points;
  }
  if (state.promptType === "box") {
    if (!state.box) return null;
    payload.box = state.box;
  }
  if (state.promptType === "text") {
    const prompt = elements.textPrompt.value.trim();
    if (!prompt) return null;
    payload.text = {
      prompt,
      threshold: Number(elements.textThreshold.value),
    };
  }
  if (state.promptType === "mask") {
    const mask = {};
    if (state.uploadedMaskDataUrl) mask.data_url = state.uploadedMaskDataUrl;
    else if (state.selectedMaskPromptId) mask.prompt_id = state.selectedMaskPromptId;
    if (!mask.data_url && !mask.prompt_id) return null;
    payload.mask = mask;
    if (state.points.length) payload.points = state.points;
  }
  return payload;
}

function statusKeyForCurrentPrompt() {
  if (state.promptType === "text") return "status.runningText";
  if (state.promptType === "mask") return "status.runningMask";
  if (state.promptType === "box") return "status.runningBox";
  return "status.updatingMask";
}

function renderModelOptions() {
  if (!elements.samModelSelect) return;
  const previousValue = elements.samModelSelect.value;
  elements.samModelSelect.innerHTML = "";
  for (const option of state.modelOptions) {
    const node = document.createElement("option");
    node.value = option.id;
    node.disabled = !option.exists;
    node.textContent = `${option.label}${option.exists ? "" : ` (${t("modelHints.missingShort")})`}`;
    elements.samModelSelect.appendChild(node);
  }

  if (state.modelOptions.some((option) => option.id === previousValue)) {
    elements.samModelSelect.value = previousValue;
  } else if (state.currentModelType) {
    elements.samModelSelect.value = state.currentModelType;
  }
  updateModelSwitchControls();
}

function updateModelSwitchControls() {
  if (!elements.samModelSelect || !state.modelOptions.length) return;
  const option = selectedModelOption();
  const canSwitch = option && option.exists && option.id !== state.currentModelType;
  elements.switchModelButton.disabled = !canSwitch;

  if (!option) {
    elements.modelSwitchHint.textContent = "-";
    return;
  }

  if (!option.exists) {
    elements.modelSwitchHint.textContent = t("modelHints.missing", {
      model: option.label,
      filename: option.filename,
    });
    return;
  }

  elements.modelSwitchHint.textContent = t(
    option.id === state.currentModelType ? "modelHints.current" : "modelHints.ready",
    { model: option.label },
  );
}

function selectedModelOption() {
  return state.modelOptions.find((option) => option.id === elements.samModelSelect.value);
}

async function switchSamModel() {
  const option = selectedModelOption();
  if (!option || !option.exists || option.id === state.currentModelType) return;

  setStatusKey("status.switchingModel", { model: option.label });
  elements.switchModelButton.disabled = true;
  const response = await fetch(apiUrl("/api/models/switch"), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ model_type: option.id }),
  });
  const data = await readJsonResponse(response);
  state.currentModelType = data.current.model_type;
  state.modelOptions = data.models || [];
  resetImageState();
  renderModelOptions();
  setStatusKey("status.modelSwitched", { model: option.label });
  readHealth();
}

function boxArrayToObject(box) {
  return {
    x0: box[0],
    y0: box[1],
    x1: box[2],
    y1: box[3],
  };
}

function normalizeBox(start, end) {
  return {
    x0: Math.min(start.x, end.x),
    y0: Math.min(start.y, end.y),
    x1: Math.max(start.x, end.x),
    y1: Math.max(start.y, end.y),
  };
}

function formatBox(box) {
  const width = Math.round(box.x1 - box.x0);
  const height = Math.round(box.y1 - box.y0);
  return `${width} x ${height}`;
}

function clearPrompts() {
  state.points = [];
  state.hoverPoint = null;
  state.box = null;
  state.draftBox = null;
  state.dragStart = null;
  state.textDetectionBox = null;
  state.selectedMaskPromptId = null;
  state.uploadedMaskDataUrl = null;
  elements.maskFileInput.value = "";
  clearResult();
}

function bindEvents() {
  elements.languageSelect.addEventListener("change", () => {
    state.language = elements.languageSelect.value;
    localStorage.setItem("sam-language", state.language);
    applyLanguage();
    readHealth();
  });

  elements.samModelSelect.addEventListener("change", updateModelSwitchControls);
  elements.switchModelButton.addEventListener("click", () => {
    switchSamModel().catch((error) => setStatus(error.message));
  });

  elements.fileInput.addEventListener("change", (event) => {
    uploadFile(event.target.files[0]).catch((error) => setStatus(error.message));
  });

  elements.promptTabs.forEach((button) => {
    button.addEventListener("click", () => setPromptType(button.dataset.promptType));
  });

  elements.foregroundButton.addEventListener("click", () => setPointLabel(1));
  elements.backgroundButton.addEventListener("click", () => setPointLabel(0));

  elements.textThreshold.addEventListener("input", () => {
    elements.textThresholdValue.textContent = Number(elements.textThreshold.value).toFixed(2);
  });
  elements.textPrompt.addEventListener("input", updateControls);
  elements.runTextButton.addEventListener("click", () => runPrediction());

  elements.useLastMaskButton.addEventListener("click", () => {
    state.selectedMaskPromptId = state.lastMaskPromptId;
    state.uploadedMaskDataUrl = null;
    elements.maskFileInput.value = "";
    updateControls();
    runPrediction();
  });

  elements.maskFileInput.addEventListener("change", (event) => {
    const file = event.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      state.uploadedMaskDataUrl = reader.result;
      state.selectedMaskPromptId = null;
      updateControls();
      if (state.promptType === "mask") runPrediction();
    };
    reader.readAsDataURL(file);
  });
  elements.runMaskButton.addEventListener("click", () => runPrediction());

  elements.undoButton.addEventListener("click", () => {
    if (state.points.length) state.points.pop();
    else state.box = null;
    drawPrompts();
    updateControls();
    if (["point", "mask"].includes(state.promptType)) schedulePrediction(0);
  });

  elements.clearButton.addEventListener("click", clearPrompts);

  elements.downloadButton.addEventListener("click", () => {
    if (!state.maskDataUrl) return;
    const link = document.createElement("a");
    link.href = state.maskDataUrl;
    link.download = `sam-mask-${state.sessionId}.png`;
    link.click();
  });

  elements.stage.addEventListener("pointerdown", (event) => {
    if (!state.sessionId) return;
    event.preventDefault();
    const point = eventToImagePoint(event);
    if (state.promptType === "box") {
      state.dragStart = point;
      state.draftBox = normalizeBox(point, point);
      elements.stage.setPointerCapture(event.pointerId);
      drawPrompts();
      return;
    }
    if (state.promptType === "point" || state.promptType === "mask") {
      const label = event.button === 2 ? 0 : state.pointLabel;
      state.points.push({ ...point, label });
      state.hoverPoint = null;
      drawPrompts();
      updateControls();
      schedulePrediction(0);
    }
  });

  elements.stage.addEventListener("pointermove", (event) => {
    if (!state.sessionId) return;
    const point = eventToImagePoint(event);
    if (state.promptType === "box" && state.dragStart) {
      state.draftBox = normalizeBox(state.dragStart, point);
      drawPrompts();
      return;
    }
    if (state.promptType === "point" && elements.hoverToggle.checked) {
      state.hoverPoint = { ...point, label: state.pointLabel };
      drawPrompts();
      schedulePrediction(120);
    }
  });

  elements.stage.addEventListener("pointerup", (event) => {
    if (state.promptType !== "box" || !state.dragStart || !state.draftBox) return;
    elements.stage.releasePointerCapture(event.pointerId);
    const box = state.draftBox;
    state.dragStart = null;
    state.draftBox = null;
    if (box.x1 - box.x0 >= 4 && box.y1 - box.y0 >= 4) {
      state.box = box;
      drawPrompts();
      updateControls();
      schedulePrediction(0);
    } else {
      drawPrompts();
    }
  });

  elements.stage.addEventListener("contextmenu", (event) => event.preventDefault());
  elements.stage.addEventListener("pointerleave", () => {
    if (!state.hoverPoint) return;
    state.hoverPoint = null;
    drawPrompts();
    if (state.promptType === "point") schedulePrediction(0);
  });

  elements.hoverToggle.addEventListener("change", () => {
    state.hoverPoint = null;
    drawPrompts();
    if (!elements.hoverToggle.checked && state.promptType === "point") schedulePrediction(0);
  });

  for (const eventName of ["dragenter", "dragover"]) {
    elements.dropZone.addEventListener(eventName, (event) => {
      event.preventDefault();
      elements.dropZone.classList.add("dragging");
    });
  }

  for (const eventName of ["dragleave", "drop"]) {
    elements.dropZone.addEventListener(eventName, (event) => {
      event.preventDefault();
      elements.dropZone.classList.remove("dragging");
    });
  }

  elements.dropZone.addEventListener("drop", (event) => {
    const file = event.dataTransfer.files[0];
    uploadFile(file).catch((error) => setStatus(error.message));
  });

  window.addEventListener("resize", resizeCanvas);
}

bindEvents();
applyLanguage();
readHealth();
readModels();
updateControls();
