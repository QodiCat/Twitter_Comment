const DEFAULT_SETTINGS = {
  apiBase: "https://api.openai.com/v1",
  apiKey: "",
  model: "gpt-4o-mini",
  candidateCount: 3,
  selectedTemplateId: "default",
  templates: [
    {
      id: "default",
      name: "通用礼貌",
      prompt: "你是一个高质量社交媒体助手。请给出简洁、友好、真实、不夸张的回复。"
    }
  ]
};

const $ = (id) => document.getElementById(id);

function uid() {
  return "tpl_" + Math.random().toString(36).slice(2, 10);
}

function setStatus(text, ok = true) {
  const el = $("status");
  el.style.color = ok ? "#86efac" : "#fca5a5";
  el.textContent = text;
}

function loadSettings() {
  chrome.storage.sync.get(DEFAULT_SETTINGS, (cfg) => {
    $("apiBase").value = cfg.apiBase;
    $("apiKey").value = cfg.apiKey;
    $("model").value = cfg.model;
    $("candidateCount").value = cfg.candidateCount;
    renderTemplateOptions(cfg.templates, cfg.selectedTemplateId);
    loadTemplateEditor(cfg.templates, cfg.selectedTemplateId);
  });
}

function renderTemplateOptions(templates, selectedId) {
  const sel = $("templateSelect");
  sel.innerHTML = "";
  templates.forEach((tpl) => {
    const opt = document.createElement("option");
    opt.value = tpl.id;
    opt.textContent = tpl.name;
    if (tpl.id === selectedId) opt.selected = true;
    sel.appendChild(opt);
  });
}

function loadTemplateEditor(templates, selectedId) {
  const current = templates.find((t) => t.id === selectedId) || templates[0];
  if (!current) return;
  $("templateName").value = current.name;
  $("templatePrompt").value = current.prompt;
}

function withSettings(mutator) {
  chrome.storage.sync.get(DEFAULT_SETTINGS, (cfg) => {
    const updated = mutator(cfg) || cfg;
    chrome.storage.sync.set(updated, () => {
      loadSettings();
    });
  });
}

$("templateSelect").addEventListener("change", () => {
  const id = $("templateSelect").value;
  withSettings((cfg) => {
    cfg.selectedTemplateId = id;
    return cfg;
  });
});

$("newTemplate").addEventListener("click", () => {
  withSettings((cfg) => {
    const item = {
      id: uid(),
      name: "新模板",
      prompt: "请用专业、简洁的语气回复，并给出明确观点。"
    };
    cfg.templates.push(item);
    cfg.selectedTemplateId = item.id;
    setStatus("已新建模板");
    return cfg;
  });
});

$("saveTemplate").addEventListener("click", () => {
  withSettings((cfg) => {
    const id = cfg.selectedTemplateId;
    const idx = cfg.templates.findIndex((t) => t.id === id);
    if (idx < 0) return cfg;
    cfg.templates[idx] = {
      ...cfg.templates[idx],
      name: $("templateName").value.trim() || "未命名模板",
      prompt: $("templatePrompt").value.trim() || DEFAULT_SETTINGS.templates[0].prompt
    };
    setStatus("模板已保存");
    return cfg;
  });
});

$("deleteTemplate").addEventListener("click", () => {
  withSettings((cfg) => {
    if (cfg.templates.length <= 1) {
      setStatus("至少保留一个模板", false);
      return cfg;
    }
    cfg.templates = cfg.templates.filter((t) => t.id !== cfg.selectedTemplateId);
    cfg.selectedTemplateId = cfg.templates[0].id;
    setStatus("模板已删除");
    return cfg;
  });
});

$("saveAll").addEventListener("click", () => {
  chrome.storage.sync.get(DEFAULT_SETTINGS, (cfg) => {
    const merged = {
      ...cfg,
      apiBase: $("apiBase").value.trim() || DEFAULT_SETTINGS.apiBase,
      apiKey: $("apiKey").value.trim(),
      model: $("model").value.trim() || DEFAULT_SETTINGS.model,
      candidateCount: Math.max(3, Math.min(5, Number($("candidateCount").value) || 3))
    };
    chrome.storage.sync.set(merged, () => setStatus("设置已保存"));
  });
});

loadSettings();
