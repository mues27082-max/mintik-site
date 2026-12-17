/* Mintik frontend — chat UI for mintik.loc.cc
   The backend (Railway) holds the OpenRouter key; this file never does. */
"use strict";

/* ================================================================
   تنظیم سرور چت:
   بعد از ساخت سرور روی Railway، نشانی آن را اینجا بگذار، مثلاً:
   const BACKEND_URL = "https://mintik-ai.up.railway.app";
   ================================================================ */
const BACKEND_URL = "https://YOUR-RAILWAY-APP.up.railway.app";

const MODELS = [
  { id: "openrouter/free", label: "مینتیک هوشمند (خودکار)", provider: "OpenRouter", context: 200000, desc: "بهترین مدل رایگانِ در دسترس، خودکار انتخاب می‌شود" },
  { id: "z-ai/glm-5.3:free", label: "GLM 5.3", provider: "Z.ai", context: 1048576, desc: "مدل قدرتمند با حافظه خیلی بزرگ" },
  { id: "~z-ai/glm-latest:free", label: "GLM آخرین نسخه", provider: "Z.ai", context: 1048576, desc: "همیشه تازه‌ترین نسخه GLM" },
  { id: "google/gemma-4-31b-it:free", label: "Gemma 4 — 31B", provider: "Google", context: 262144, desc: "مدل بزرگ گوگل برای پاسخ‌های دقیق" },
  { id: "google/gemma-4-26b-a4b-it:free", label: "Gemma 4 — 26B", provider: "Google", context: 262144, desc: "نسخه سریع‌تر Gemma گوگل" },
  { id: "nvidia/nemotron-3-ultra-550b-a55b:free", label: "Nemotron 3 Ultra", provider: "NVIDIA", context: 1000000, desc: "بزرگ‌ترین مدل رایگان انویدیا" },
  { id: "nvidia/nemotron-3.5-lightning:free", label: "Nemotron 3.5 Lightning", provider: "NVIDIA", context: 1000000, desc: "پاسخ‌های سریع انویدیا" },
  { id: "nvidia/nemotron-3.5-super-vl:free", label: "Nemotron 3.5 Super VL", provider: "NVIDIA", context: 1000000, desc: "مدل چندرسانه‌ای انویدیا" },
  { id: "nvidia/nemotron-3-nano-omni-30b-a3b-reasoning:free", label: "Nemotron 3 Nano Omni", provider: "NVIDIA", context: 256000, desc: "مدل استدلالی سبک انویدیا" },
  { id: "liquid/lfm-3-1.7b:free", label: "LFM3 — 1.7B", provider: "LiquidAI", context: 262144, desc: "مدل سبک و سریع برای کارهای روزمره" },
  { id: "recursive/flint-v1.1:free", label: "Flint 1.1", provider: "Recursive", context: 262144, desc: "مدل گفت‌وگوی Flint" },
  { id: "~recursive/flint-latest:free", label: "Flint آخرین نسخه", provider: "Recursive", context: 262144, desc: "همیشه تازه‌ترین نسخه Flint" },
  { id: "scaledown/toolcall:free", label: "Toolcall", provider: "ScaleDown", context: 1000000, desc: "مناسب کارهای ابزاری و برنامه‌نویسی" },
  { id: "scaledown/toolcall-fast:free", label: "Toolcall Fast", provider: "ScaleDown", context: 100000, desc: "نسخه سریع Toolcall" },
];

const SUGGESTIONS = [
  "چرا آسمان آبی است؟ ساده توضیح بده",
  "برای یک کانال یوتیوب علمی، ۵ ایده ویدیو بده",
  "این جمله را به انگلیسی ترجمه کن: موفقیت با تلاش به دست می‌آید",
  "یک برنامه مطالعه یک‌هفته‌ای برای امتحان ریاضی بچین",
  "یک کپشن کوتاه و جذاب برای عکس غروب بنویس",
];

const STORAGE_KEY = "mintik-chats-v1";
const MODEL_KEY = "mintik-model-v1";
const MAX_HISTORY_SENT = 24; // messages sent to backend per request

// ---------------------------------------------------------------- state
let chats = loadChats(); // [{id, title, messages:[{role,content}]}]
let activeChatId = chats.length ? chats[0].id : null;
let sending = false;
let backendReady = false;

const $ = (id) => document.getElementById(id);
const messagesEl = $("messages");
const inputEl = $("composerInput");
const sendBtn = $("sendBtn");
const modelSelect = $("modelSelect");

// ---------------------------------------------------------------- storage
function loadChats() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}
function saveChats() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(chats.slice(0, 50)));
  } catch { /* storage full/blocked — chat still works in memory */ }
}
function activeChat() {
  return chats.find((c) => c.id === activeChatId) || null;
}

// ---------------------------------------------------------------- models UI
function faNumber(n) {
  return n.toLocaleString("fa-IR");
}
function contextLabel(ctx) {
  if (ctx >= 1000000) return "حافظه " + faNumber(Math.round(ctx / 1000)) + " هزار واژه";
  return "حافظه " + faNumber(Math.round(ctx / 1000)) + " هزار واژه";
}

function buildModelUI() {
  const saved = localStorage.getItem(MODEL_KEY);
  for (const m of MODELS) {
    const opt = document.createElement("option");
    opt.value = m.id;
    opt.textContent = m.label;
    modelSelect.appendChild(opt);
  }
  if (saved && MODELS.some((m) => m.id === saved)) modelSelect.value = saved;
  modelSelect.addEventListener("change", () => {
    try { localStorage.setItem(MODEL_KEY, modelSelect.value); } catch { /* ignore */ }
  });

  const grid = $("modelGrid");
  for (const m of MODELS) {
    const card = document.createElement("article");
    card.className = "card model-card";
    const provider = document.createElement("p");
    provider.className = "provider";
    provider.textContent = m.provider;
    const h = document.createElement("h3");
    h.textContent = m.label;
    const p = document.createElement("p");
    p.textContent = m.desc;
    const ctx = document.createElement("span");
    ctx.className = "ctx";
    ctx.textContent = contextLabel(m.context);
    const free = document.createElement("span");
    free.className = "free-tag";
    free.textContent = "رایگان";
    card.append(provider, h, p, ctx, free);
    grid.appendChild(card);
  }
}

// ---------------------------------------------------------------- markdown-lite
// Escape first, then apply a tiny safe subset: code blocks, inline code,
// bold, headings, lists, paragraphs. No raw HTML ever reaches the DOM.
function escapeHtml(s) {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function renderMarkdown(text) {
  const codeBlocks = [];
  let t = escapeHtml(text).replace(/```[a-zA-Z0-9_-]*\n?([\s\S]*?)```/g, (_, code) => {
    codeBlocks.push(code.replace(/\n$/, ""));
    return "\u0000CODE" + (codeBlocks.length - 1) + "\u0000";
  });
  t = t.replace(/`([^`\n]+)`/g, "<code>$1</code>");
  t = t.replace(/\*\*([^*\n]+)\*\*/g, "<strong>$1</strong>");
  t = t.replace(/(^|\n)#{1,3}\s+(.+)/g, "$1<h4>$2</h4>");
  t = t.replace(/(^|\n)\s*[-•]\s+(.+)/g, "$1<li>$2</li>");
  t = t.replace(/(<li>[\s\S]*?<\/li>)(?!\s*<li>)/g, "<ul>$1</ul>");
  t = t
    .split(/\n{2,}/)
    .map((block) => {
      const b = block.trim();
      if (!b) return "";
      if (/^<(ul|h4|pre)/.test(b) || b.includes("\u0000CODE")) return b.replace(/\n/g, "<br>");
      return "<p>" + b.replace(/\n/g, "<br>") + "</p>";
    })
    .join("");
  t = t.replace(/\u0000CODE(\d+)\u0000/g, (_, i) => "<pre><code>" + codeBlocks[Number(i)] + "</code></pre>");
  return t;
}

// ---------------------------------------------------------------- chat rendering
function scrollToBottom() {
  messagesEl.scrollTop = messagesEl.scrollHeight;
}

function addMessageEl(role, content, opts = {}) {
  const wrap = document.createElement("div");
  wrap.className = "msg " + role + (opts.error ? " error" : "");
  const avatar = document.createElement("div");
  avatar.className = "msg-avatar";
  avatar.textContent = role === "assistant" ? "M" : "تو";
  const bubble = document.createElement("div");
  bubble.className = "msg-bubble";
  if (opts.typing) {
    bubble.innerHTML = '<span class="typing"><span></span><span></span><span></span></span>';
  } else if (role === "assistant" && !opts.error) {
    bubble.innerHTML = renderMarkdown(content);
  } else {
    bubble.textContent = content;
  }
  wrap.append(avatar, bubble);
  messagesEl.appendChild(wrap);
  scrollToBottom();
  return bubble;
}

function renderEmptyState() {
  messagesEl.innerHTML = "";
  const empty = document.createElement("div");
  empty.className = "empty-state";
  empty.innerHTML =
    '<div class="big">✦</div><h3>سلام! من مینتیکم</h3>' +
    "<p>هر سؤالی داری فارسی بنویس؛ یا یکی از پیشنهادهای پایین را انتخاب کن.</p>";
  messagesEl.appendChild(empty);
}

function renderActiveChat() {
  const chat = activeChat();
  if (!chat || chat.messages.length === 0) {
    renderEmptyState();
    return;
  }
  messagesEl.innerHTML = "";
  for (const m of chat.messages) addMessageEl(m.role, m.content);
  scrollToBottom();
}

function renderHistory() {
  const list = $("historyList");
  list.innerHTML = "";
  if (!chats.length) {
    const li = document.createElement("li");
    li.className = "side-note";
    li.textContent = "هنوز گفت‌وگویی نداری.";
    list.appendChild(li);
    return;
  }
  for (const chat of chats) {
    const li = document.createElement("li");
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "history-item" + (chat.id === activeChatId ? " active" : "");
    const title = document.createElement("span");
    title.className = "h-title";
    title.textContent = chat.title || "گفت‌وگوی تازه";
    const del = document.createElement("span");
    del.className = "h-del";
    del.textContent = "✕";
    del.title = "حذف گفت‌وگو";
    del.addEventListener("click", (e) => {
      e.stopPropagation();
      chats = chats.filter((c) => c.id !== chat.id);
      if (activeChatId === chat.id) activeChatId = chats.length ? chats[0].id : null;
      saveChats();
      renderHistory();
      renderActiveChat();
    });
    btn.append(title, del);
    btn.addEventListener("click", () => {
      activeChatId = chat.id;
      renderHistory();
      renderActiveChat();
      closeSidebar();
    });
    li.appendChild(btn);
    list.appendChild(li);
  }
}

function newChat() {
  const chat = { id: Date.now().toString(36) + Math.random().toString(36).slice(2, 7), title: "گفت‌وگوی تازه", messages: [] };
  chats.unshift(chat);
  activeChatId = chat.id;
  saveChats();
  renderHistory();
  renderActiveChat();
  closeSidebar();
  inputEl.focus();
}

// ---------------------------------------------------------------- backend
function backendConfigured() {
  return BACKEND_URL && !BACKEND_URL.includes("YOUR-RAILWAY-APP");
}

async function checkBackend() {
  const status = $("backendStatus");
  const banner = $("backendBanner");
  if (!backendConfigured()) {
    backendReady = false;
    status.textContent = "سرور چت: وصل نشده";
    status.className = "backend-status bad";
    banner.hidden = false;
    return;
  }
  try {
    const res = await fetch(BACKEND_URL.replace(/\/$/, "") + "/health", { method: "GET" });
    const data = await res.json().catch(() => null);
    if (res.ok && data && data.ok && data.configured) {
      backendReady = true;
      status.textContent = "سرور چت: آماده ●";
      status.className = "backend-status ok";
      banner.hidden = true;
    } else {
      backendReady = false;
      status.textContent = "سرور چت: در حال آماده‌سازی";
      status.className = "backend-status bad";
      banner.hidden = false;
    }
  } catch {
    backendReady = false;
    status.textContent = "سرور چت: در دسترس نیست";
    status.className = "backend-status bad";
    banner.hidden = false;
  }
}

async function streamChat(model, history, onToken) {
  const res = await fetch(BACKEND_URL.replace(/\/$/, "") + "/api/chat", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ model, messages: history, stream: true }),
  });

  const contentType = res.headers.get("content-type") || "";
  if (!res.ok || contentType.includes("application/json")) {
    const data = await res.json().catch(() => null);
    throw new Error((data && data.error) || "پاسخی از سرور نیامد؛ کمی بعد دوباره تلاش کن.");
  }
  if (!res.body) throw new Error("پاسخی از سرور نیامد؛ کمی بعد دوباره تلاش کن.");

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let full = "";
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split("\n");
    buffer = lines.pop() || "";
    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed.startsWith("data:")) continue;
      const data = trimmed.slice(5).trim();
      if (data === "[DONE]") continue;
      try {
        const json = JSON.parse(data);
        if (json.error) throw new Error(json.error);
        const delta =
          json.choices && json.choices[0] && json.choices[0].delta
            ? json.choices[0].delta.content
            : "";
        if (delta) {
          full += delta;
          onToken(full);
        }
      } catch (err) {
        if (err instanceof SyntaxError) continue; // partial/keepalive line
        throw err;
      }
    }
  }
  return full;
}

// ---------------------------------------------------------------- send flow
async function sendMessage(text) {
  const clean = text.trim();
  if (!clean || sending) return;

  if (!activeChat()) newChat();
  const chat = activeChat();
  if (chat.messages.length === 0) {
    chat.title = clean.slice(0, 42);
    messagesEl.innerHTML = "";
  }
  chat.messages.push({ role: "user", content: clean });
  saveChats();
  renderHistory();
  addMessageEl("user", clean);
  inputEl.value = "";
  autoGrow();

  if (!backendConfigured()) {
    addMessageEl(
      "assistant",
      "سرور چت مینتیک هنوز وصل نشده است؛ به‌محض وصل شدن، همین‌جا می‌توانی چت کنی.",
      { error: true }
    );
    return;
  }

  sending = true;
  sendBtn.disabled = true;
  const bubble = addMessageEl("assistant", "", { typing: true });
  let gotToken = false;

  try {
    const history = chat.messages.slice(-MAX_HISTORY_SENT);
    const reply = await streamChat(modelSelect.value, history, (partial) => {
      gotToken = true;
      bubble.innerHTML = renderMarkdown(partial);
      scrollToBottom();
    });
    if (!reply.trim()) throw new Error("پاسخی از مدل دریافت نشد؛ دوباره تلاش کن.");
    bubble.innerHTML = renderMarkdown(reply);
    chat.messages.push({ role: "assistant", content: reply });
    saveChats();
  } catch (err) {
    const msg =
      err && err.message
        ? err.message
        : "اتصال به سرور چت برقرار نشد؛ اینترنتت را بررسی کن و دوباره تلاش کن.";
    bubble.parentElement.classList.add("error");
    bubble.textContent = gotToken ? msg : msg;
    if (!backendReady) checkBackend();
  } finally {
    sending = false;
    sendBtn.disabled = false;
    scrollToBottom();
    inputEl.focus();
  }
}

// ---------------------------------------------------------------- composer
function autoGrow() {
  inputEl.style.height = "auto";
  inputEl.style.height = Math.min(inputEl.scrollHeight, 150) + "px";
}
inputEl.addEventListener("input", autoGrow);
inputEl.addEventListener("keydown", (e) => {
  if (e.key === "Enter" && !e.shiftKey) {
    e.preventDefault();
    sendMessage(inputEl.value);
  }
});
$("composer").addEventListener("submit", (e) => {
  e.preventDefault();
  sendMessage(inputEl.value);
});

function buildChips() {
  const wrap = $("chips");
  for (const s of SUGGESTIONS) {
    const chip = document.createElement("button");
    chip.type = "button";
    chip.className = "chip";
    chip.textContent = s;
    chip.addEventListener("click", () => sendMessage(s));
    wrap.appendChild(chip);
  }
}

// ---------------------------------------------------------------- sidebar (mobile)
const sideEl = $("chatSide");
const backdropEl = $("sideBackdrop");
function openSidebar() {
  sideEl.classList.add("open");
  backdropEl.hidden = false;
}
function closeSidebar() {
  sideEl.classList.remove("open");
  backdropEl.hidden = true;
}
$("sideToggle").addEventListener("click", openSidebar);
backdropEl.addEventListener("click", closeSidebar);
$("newChatBtn").addEventListener("click", newChat);

// ---------------------------------------------------------------- init
buildModelUI();
buildChips();
renderHistory();
renderActiveChat();
checkBackend();
