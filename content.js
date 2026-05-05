const EXT_CLASS = {
  trigger: "scg-trigger-btn",
  panel: "scg-panel",
  overlay: "scg-overlay"
};

const DEFAULT_SETTINGS = {
  apiBase: "https://api.openai.com/v1",
  apiKey: "",
  model: "gpt-4o-mini",
  candidateCount: 3,
  selectedTemplateId: "default",
  templates: [{ id: "default", name: "通用礼貌", prompt: "请给出友好且有观点的简洁回复。" }]
};

let activeTweet = null;
let mutationStarted = false;

function getSettings() {
  return new Promise((resolve) => {
    chrome.storage.sync.get(DEFAULT_SETTINGS, (cfg) => resolve(cfg));
  });
}

function queryTweetText(articleEl) {
  const textNodes = articleEl.querySelectorAll('[data-testid="tweetText"]');
  return Array.from(textNodes)
    .map((n) => n.innerText.trim())
    .filter(Boolean)
    .join("\n");
}

function queryContextText(articleEl) {
  const quoted = articleEl.querySelector('[data-testid="tweet"] [role="link"] [data-testid="tweetText"]');
  return quoted?.innerText?.trim() || "";
}

function getActionBar(articleEl) {
  return articleEl.querySelector('[role="group"]');
}

function ensureButton(articleEl) {
  const actionBar = getActionBar(articleEl);
  if (!actionBar || actionBar.querySelector(`.${EXT_CLASS.trigger}`)) return;
  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = EXT_CLASS.trigger;
  btn.textContent = "智能评论";
  btn.addEventListener("click", async (e) => {
    e.preventDefault();
    e.stopPropagation();
    activeTweet = articleEl;
    const tweetText = queryTweetText(articleEl);
    const contextText = queryContextText(articleEl);
    await openPanel({ tweetText, contextText });
  });
  actionBar.appendChild(btn);
}

function ensureButtonsInFeed(root = document) {
  const tweets = root.querySelectorAll('article[data-testid="tweet"]');
  tweets.forEach((tweet) => ensureButton(tweet));
}

function buildOverlay() {
  let overlay = document.querySelector(`.${EXT_CLASS.overlay}`);
  if (overlay) return overlay;
  overlay = document.createElement("div");
  overlay.className = EXT_CLASS.overlay;
  overlay.addEventListener("click", (e) => {
    if (e.target === overlay) overlay.remove();
  });
  document.body.appendChild(overlay);
  return overlay;
}

function renderPanelSkeleton(settings, textPreview) {
  const overlay = buildOverlay();
  overlay.innerHTML = "";
  const panel = document.createElement("div");
  panel.className = EXT_CLASS.panel;
  panel.innerHTML = `
    <div class="scg-head">
      <strong>智能评论</strong>
      <button class="scg-close" type="button">关闭</button>
    </div>
    <div class="scg-section">
      <label>模板</label>
      <select id="scg-template"></select>
    </div>
    <div class="scg-section">
      <label>推文内容预览</label>
      <textarea id="scg-preview" readonly></textarea>
    </div>
    <div class="scg-actions">
      <button id="scg-generate" type="button">生成候选评论</button>
      <span id="scg-loading" class="scg-loading">生成中...</span>
    </div>
    <div id="scg-result" class="scg-result"></div>
  `;
  overlay.appendChild(panel);
  panel.querySelector(".scg-close").addEventListener("click", () => overlay.remove());
  const sel = panel.querySelector("#scg-template");
  settings.templates.forEach((tpl) => {
    const opt = document.createElement("option");
    opt.value = tpl.id;
    opt.textContent = tpl.name;
    if (tpl.id === settings.selectedTemplateId) opt.selected = true;
    sel.appendChild(opt);
  });
  panel.querySelector("#scg-preview").value = textPreview;
  return panel;
}

async function openPanel({ tweetText, contextText = "" }) {
  const settings = await getSettings();
  const fullText = contextText ? `${tweetText}\n\n[转推上下文]\n${contextText}` : tweetText;
  const panel = renderPanelSkeleton(settings, fullText);
  const generateBtn = panel.querySelector("#scg-generate");
  const loadingEl = panel.querySelector("#scg-loading");
  const resultEl = panel.querySelector("#scg-result");
  generateBtn.addEventListener("click", async () => {
    loadingEl.style.display = "inline";
    generateBtn.disabled = true;
    resultEl.innerHTML = "";
    try {
      const tplId = panel.querySelector("#scg-template").value;
      const template = settings.templates.find((t) => t.id === tplId) || settings.templates[0];
      const items = await generateCandidates(fullText, template.prompt, settings);
      if (!items.length) {
        resultEl.innerHTML = '<div class="scg-item">未获取到有效候选，请调整 Prompt 再试。</div>';
      } else {
        items.forEach((text, idx) => {
          const item = document.createElement("button");
          item.type = "button";
          item.className = "scg-item";
          item.textContent = `${idx + 1}. ${text}`;
          item.addEventListener("click", () => fillReplyBox(text));
          resultEl.appendChild(item);
        });
      }
    } catch (err) {
      resultEl.innerHTML = `<div class="scg-item scg-error">生成失败：${err.message}</div>`;
    } finally {
      loadingEl.style.display = "none";
      generateBtn.disabled = false;
    }
  });
}

async function generateCandidates(tweetText, prompt, settings) {
  if (!settings.apiKey) throw new Error("请先在设置页填写 API Key");
  const endpoint = `${settings.apiBase.replace(/\/$/, "")}/chat/completions`;
  const n = Math.max(3, Math.min(5, settings.candidateCount || 3));
  const sys = `${prompt}\n输出要求：返回${n}条候选评论，每条单独一行，不要编号。`;
  const body = {
    model: settings.model,
    temperature: 0.8,
    messages: [
      { role: "system", content: sys },
      { role: "user", content: `推文内容：\n${tweetText}` }
    ]
  };
  const resp = await fetch(endpoint, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${settings.apiKey}`
    },
    body: JSON.stringify(body)
  });
  if (!resp.ok) {
    const t = await resp.text();
    throw new Error(`API ${resp.status}: ${t.slice(0, 160)}`);
  }
  const data = await resp.json();
  const content = data?.choices?.[0]?.message?.content || "";
  return content
    .split("\n")
    .map((s) => s.replace(/^\s*[-\d.]+\s*/, "").trim())
    .filter(Boolean)
    .slice(0, n);
}

function findReplyEditor() {
  const editors = document.querySelectorAll('[data-testid="tweetTextarea_0"], div[role="textbox"][contenteditable="true"]');
  return editors[0] || null;
}

function fillReplyBox(text) {
  const target = findReplyEditor();
  if (!target) {
    alert("未找到回复输入框，请先点击推文的回复按钮。");
    return;
  }
  target.focus();
  const selection = window.getSelection();
  const range = document.createRange();
  range.selectNodeContents(target);
  selection.removeAllRanges();
  selection.addRange(range);
  document.execCommand("insertText", false, text);
}

chrome.runtime.onMessage.addListener((message) => {
  if (message?.type !== "SMART_COMMENT_FROM_SELECTION") return;
  const text = message?.payload?.text?.trim();
  if (!text) return;
  openPanel({ tweetText: text, contextText: "" });
});

function startObserver() {
  if (mutationStarted) return;
  mutationStarted = true;
  ensureButtonsInFeed(document);
  const observer = new MutationObserver((records) => {
    for (const record of records) {
      record.addedNodes.forEach((node) => {
        if (!(node instanceof HTMLElement)) return;
        if (node.matches?.('article[data-testid="tweet"]')) {
          ensureButton(node);
        } else {
          ensureButtonsInFeed(node);
        }
      });
    }
  });
  observer.observe(document.body, { childList: true, subtree: true });
}

startObserver();
