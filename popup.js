// popup.js

const els = {
  mainTabs: document.getElementById("mainTabs"),
  formView: document.getElementById("formView"),
  historyView: document.getElementById("historyView"),
  historyList: document.getElementById("historyList"),
  historyCount: document.getElementById("historyCount"),
  clearHistoryBtn: document.getElementById("clearHistoryBtn"),
  settingsView: document.getElementById("settingsView"),
  apiUrl: document.getElementById("apiUrl"),
  apiKey: document.getElementById("apiKey"),
  apiModel: document.getElementById("apiModel"),
  saveSettingsBtn: document.getElementById("saveSettingsBtn"),
  cancelSettingsBtn: document.getElementById("cancelSettingsBtn"),
  formatTabs: document.getElementById("formatTabs"),
  generateBtn: document.getElementById("generateBtn"),
  status: document.getElementById("status"),
  resultView: document.getElementById("resultView"),
  resultBackBtn: document.getElementById("resultBackBtn"),
  resultTitle: document.getElementById("resultTitle"),
  sections: document.getElementById("sections"),
  copyAllBtn: document.getElementById("copyAllBtn"),
};

const DEFAULTS = {
  apiUrl: "https://openrouter.ai/api/v1/chat/completions",
  apiKey: "",
  apiModel: "anthropic/claude-sonnet-4.5",
};

// ---------- View switching ----------
// formView/historyView/settingsView = tab utama (mutually exclusive, ganti lewat mainTabs).
// resultView = halaman terpisah, dibuka dari formView (setelah generate) atau historyView (klik item),
// tombol back-nya kembali ke tab asal.

const TAB_VIEWS = {
  formView: els.formView,
  historyView: els.historyView,
  settingsView: els.settingsView,
};

let resultOrigin = "formView";

function setView(name) {
  const isResult = name === "resultView";
  els.mainTabs.classList.toggle("hidden", isResult);
  els.resultView.classList.toggle("hidden", !isResult);

  for (const [key, el] of Object.entries(TAB_VIEWS)) {
    el.classList.toggle("hidden", isResult || key !== name);
  }

  if (!isResult) {
    for (const tab of els.mainTabs.querySelectorAll(".tab")) {
      tab.classList.toggle("active", tab.dataset.view === name);
    }
    if (name === "historyView") renderHistoryList();
  }
}

els.mainTabs.addEventListener("click", (e) => {
  const btn = e.target.closest(".tab");
  if (!btn) return;
  setView(btn.dataset.view);
});

els.resultBackBtn.addEventListener("click", () => setView(resultOrigin));

// ---------- Settings ----------

function loadSettings() {
  chrome.storage.local.get(DEFAULTS, (cfg) => {
    els.apiUrl.value = cfg.apiUrl;
    els.apiKey.value = cfg.apiKey;
    els.apiModel.value = cfg.apiModel;
    if (!cfg.apiKey) {
      setView("settingsView");
    }
  });
}

function saveSettings() {
  const cfg = {
    apiUrl: els.apiUrl.value.trim() || DEFAULTS.apiUrl,
    apiKey: els.apiKey.value.trim(),
    apiModel: els.apiModel.value.trim() || DEFAULTS.apiModel,
  };
  chrome.storage.local.set(cfg, () => {
    setView("formView");
    setStatus("Pengaturan disimpan.");
  });
}

els.saveSettingsBtn.addEventListener("click", saveSettings);
els.cancelSettingsBtn.addEventListener("click", () => setView("formView"));

// ---------- History ----------

const HISTORY_KEY = "generateHistory";
const HISTORY_MAX = 30;

function getHistory() {
  return new Promise((resolve) =>
    chrome.storage.local.get({ [HISTORY_KEY]: [] }, (cfg) =>
      resolve(cfg[HISTORY_KEY])
    )
  );
}

async function saveHistoryEntry(entry) {
  const history = await getHistory();
  history.unshift(entry);
  if (history.length > HISTORY_MAX) history.length = HISTORY_MAX;
  await new Promise((resolve) =>
    chrome.storage.local.set({ [HISTORY_KEY]: history }, resolve)
  );
}

async function deleteHistoryEntry(id) {
  const history = await getHistory();
  const next = history.filter((h) => h.id !== id);
  await new Promise((resolve) =>
    chrome.storage.local.set({ [HISTORY_KEY]: next }, resolve)
  );
  await renderHistoryList();
}

function formatTimestamp(ts) {
  const d = new Date(ts);
  return d.toLocaleString("id-ID", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

async function renderHistoryList() {
  const history = await getHistory();
  els.historyCount.textContent = `Riwayat Generate (${history.length}/${HISTORY_MAX})`;
  els.historyList.innerHTML = "";

  if (history.length === 0) {
    const empty = document.createElement("div");
    empty.className = "history-empty";
    empty.textContent = "Belum ada riwayat generate.";
    els.historyList.appendChild(empty);
    return;
  }

  for (const entry of history) {
    const item = document.createElement("div");
    item.className = "history-item";

    const title = document.createElement("div");
    title.className = "title";
    title.textContent = entry.articleTitle || "(tanpa judul)";

    const meta = document.createElement("div");
    meta.className = "meta";

    const metaText = document.createElement("span");
    metaText.textContent = `${entry.format === "carousel" ? "Carousel" : "Reels/TikTok"} · ${formatTimestamp(entry.createdAt)}`;

    const deleteBtn = document.createElement("button");
    deleteBtn.className = "ghost small";
    deleteBtn.textContent = "Hapus";
    deleteBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      deleteHistoryEntry(entry.id);
    });

    meta.appendChild(metaText);
    meta.appendChild(deleteBtn);

    item.appendChild(title);
    item.appendChild(meta);

    item.addEventListener("click", () => {
      showResult(entry.format, entry.sections, "historyView");
    });

    els.historyList.appendChild(item);
  }
}

els.clearHistoryBtn.addEventListener("click", async () => {
  await new Promise((resolve) =>
    chrome.storage.local.set({ [HISTORY_KEY]: [] }, resolve)
  );
  renderHistoryList();
});

// ---------- Format tabs ----------

let currentFormat = "reels";

els.formatTabs.addEventListener("click", (e) => {
  const btn = e.target.closest(".tab");
  if (!btn) return;
  currentFormat = btn.dataset.format;
  for (const tab of els.formatTabs.querySelectorAll(".tab")) {
    tab.classList.toggle("active", tab === btn);
  }
});

// ---------- Status helper ----------

function setStatus(msg, isError = false) {
  els.status.textContent = msg;
  els.status.classList.remove("hidden");
  els.status.style.color = isError ? "#c0392b" : "#666";
}
function clearStatus() {
  els.status.classList.add("hidden");
  els.status.textContent = "";
}

// ---------- Prompt templates ----------

const BASE_RULES = `
Kamu adalah engineer berpengalaman yang membuat konten untuk audiens developer Indonesia di Instagram/TikTok/LinkedIn.
Karakter tulisan: tenang, tajam, berani menyampaikan opini tidak populer, tidak menggurui, storytelling, insight di atas informasi, cara berpikir di atas tutorial.

Aturan bahasa:
- Bahasa Indonesia natural, register aku-kamu (bukan gue-lo, bukan formal kaku).
- Paragraf pendek, 1-2 kalimat per paragraf.
- Hindari bullet point berlebihan dan kalimat patah-patah.
- Prioritaskan insight dan opini kuat yang tetap masuk akal & bisa dipertanggungjawabkan berdasarkan isi artikel.

Kamu akan menerima judul dan isi artikel. Gunakan HANYA fakta/data yang relevan dari artikel untuk memperkuat argumen, jangan mengarang data.

WAJIB: keluarkan jawaban HANYA dalam format section dengan penanda persis seperti berikut (tanpa markdown tambahan, tanpa penjelasan lain):
`;

const REELS_TEMPLATE = `${BASE_RULES}
[JUDUL]
(4-8 kata, memancing penasaran, jangan generik/tutorial-sounding)

[HOOK]
(1 kalimat, menciptakan konflik/ketidaksetujuan/rasa penasaran tinggi, bikin orang berhenti scroll)

[RELATE]
(1-2 paragraf pendek, gambarkan keresahan nyata developer/tech worker terkait topik ini)

[SHIFT]
(1-2 paragraf, bongkar asumsi umum, kasih sudut pandang baru berdasarkan isi artikel, ini bagian inti)

[CLOSING]
(1-2 paragraf, kesimpulan tajam dan quotable)

[CTA]
(ajakan follow yang spesifik & relevan dengan isi konten, bukan CTA generik)

[CAPTION]
(caption pendek untuk post)

(persis 5 hashtag dipisah spasi, campuran dari: #DeveloperIndonesia #AIForDeveloper #CareerDeveloper #ProgrammerIndonesia #TechMindset, sesuaikan dengan topik)
`;

const CAROUSEL_TEMPLATE = `${BASE_RULES}
Khusus format carousel: setiap section [SLIDE ...] WAJIB diawali baris "Judul: " diikuti judul singkat slide tersebut (3-6 kata, spesifik ke isi slide, bukan generik), baru isi paragrafnya di baris berikutnya.

[JUDUL]
(4-8 kata, memancing penasaran)

[SLIDE 1 - HOOK]
Judul: (judul singkat slide ini)
(1 paragraf pendek, 1-2 kalimat, menciptakan konflik/penasaran tinggi)

[SLIDE 2 - RELATE]
Judul: (judul singkat slide ini)
(1-3 paragraf pendek, keresahan nyata developer terkait topik)

[SLIDE 3 - SHIFT]
Judul: (judul singkat slide ini)
(1-3 paragraf, bongkar asumsi umum, sudut pandang baru dari isi artikel)

[SLIDE 4 - SHIFT LANJUTAN]
Judul: (judul singkat slide ini)
(lanjutan insight, boleh berisi data/fakta dari artikel sebagai bukti)

[SLIDE 5 - CLOSING]
Judul: (judul singkat slide ini)
(kesimpulan tajam dan quotable)

[SLIDE 6 - CTA]
Judul: (judul singkat slide ini)
(ajakan follow yang spesifik & relevan dengan isi konten)

[CAPTION]
(caption pendek untuk post)

(persis 5 hashtag dipisah spasi, campuran dari: #DeveloperIndonesia #AIForDeveloper #CareerDeveloper #ProgrammerIndonesia #TechMindset, sesuaikan dengan topik)
`;

function buildMessages(format, article) {
  const template = format === "carousel" ? CAROUSEL_TEMPLATE : REELS_TEMPLATE;
  const userContent = `JUDUL ARTIKEL:
${article.title}

URL:
${article.url}

ISI ARTIKEL:
${article.text}`;
  return [
    { role: "system", content: template },
    { role: "user", content: userContent },
  ];
}

// ---------- Article extraction ----------

async function extractArticleFromActiveTab() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab || !tab.id) throw new Error("Tidak ada tab aktif.");

  const [{ result }] = await chrome.scripting.executeScript({
    target: { tabId: tab.id },
    files: ["content.js"],
  });

  if (!result || !result.text || result.text.length < 100) {
    throw new Error("Gagal membaca isi artikel dari halaman ini.");
  }
  return result;
}

// ---------- API call ----------

async function callModel(messages) {
  const cfg = await new Promise((resolve) =>
    chrome.storage.local.get(DEFAULTS, resolve)
  );
  if (!cfg.apiKey) {
    throw new Error("API key belum diisi. Buka pengaturan (⚙️) dulu.");
  }

  const res = await fetch(cfg.apiUrl, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${cfg.apiKey}`,
    },
    body: JSON.stringify({
      model: cfg.apiModel,
      messages,
      temperature: 0.8,
      stream: false,
    }),
  });

  const rawText = await res.text();

  if (!res.ok) {
    throw new Error(`API error ${res.status}: ${rawText.slice(0, 200)}`);
  }

  const data = parseApiResponse(rawText);
  const content = data?.choices?.[0]?.message?.content;
  if (!content) throw new Error("Response API kosong / format tidak sesuai.");
  return content;
}

function parseApiResponse(rawText) {
  const trimmed = rawText.trim();
  if (!trimmed.startsWith("data:")) {
    return JSON.parse(trimmed);
  }

  // Fallback: server balas SSE stream walau stream:false diminta.
  let merged = null;
  for (const line of trimmed.split("\n")) {
    const m = line.match(/^data:\s*(.+)$/);
    if (!m || m[1].trim() === "[DONE]") continue;
    const chunk = JSON.parse(m[1]);
    const delta = chunk?.choices?.[0]?.delta?.content;
    if (delta) {
      if (!merged) merged = { choices: [{ message: { content: "" } }] };
      merged.choices[0].message.content += delta;
    } else if (chunk?.choices?.[0]?.message) {
      merged = chunk;
    }
  }
  if (!merged) throw new Error("Gagal parsing response streaming dari API.");
  return merged;
}

// ---------- Parsing & rendering ----------

function parseSections(raw) {
  const lines = raw.split("\n");
  const sections = [];
  let current = null;

  const headerRe = /^\s*\[([^\]]+)\]\s*$/;

  for (const line of lines) {
    const m = line.match(headerRe);
    if (m) {
      if (current) sections.push(current);
      current = { label: m[1].trim(), content: "" };
    } else if (current) {
      current.content += line + "\n";
    }
  }
  if (current) sections.push(current);

  const judulRe = /^\s*Judul:\s*(.+)$/i;

  return sections
    .map((s) => {
      let content = s.content.trim();
      let slideTitle = "";
      const lines = content.split("\n");
      const m = lines[0]?.match(judulRe);
      if (m) {
        slideTitle = m[1].trim();
        content = lines.slice(1).join("\n").trim();
      }
      return { label: s.label, slideTitle, content };
    })
    .filter((s) => s.content.length > 0);
}

function renderSections(sections) {
  els.sections.innerHTML = "";
  for (const s of sections) {
    const card = document.createElement("div");
    card.className = "section-card";

    const labelRow = document.createElement("div");
    labelRow.className = "label";

    const labelText = document.createElement("span");
    labelText.textContent = s.label;

    const copyText = s.slideTitle ? `${s.slideTitle}\n${s.content}` : s.content;

    const copyBtn = document.createElement("button");
    copyBtn.className = "ghost small";
    copyBtn.textContent = "Copy";
    copyBtn.addEventListener("click", () => {
      navigator.clipboard.writeText(copyText);
      copyBtn.textContent = "Disalin!";
      setTimeout(() => (copyBtn.textContent = "Copy"), 1200);
    });

    labelRow.appendChild(labelText);
    labelRow.appendChild(copyBtn);

    card.appendChild(labelRow);

    if (s.slideTitle) {
      const titleEl = document.createElement("div");
      titleEl.className = "slide-title";
      titleEl.textContent = s.slideTitle;
      card.appendChild(titleEl);
    }

    const pre = document.createElement("pre");
    pre.textContent = s.content;
    card.appendChild(pre);

    els.sections.appendChild(card);
  }
}

function getAllText(sections) {
  return sections
    .map((s) => {
      const body = s.slideTitle ? `${s.slideTitle}\n${s.content}` : s.content;
      return `[${s.label}]\n${body}`;
    })
    .join("\n\n");
}

function showResult(format, sections, origin) {
  resultOrigin = origin;
  els.resultTitle.textContent =
    format === "carousel" ? "Hasil · Carousel" : "Hasil · Reels/TikTok";
  renderSections(sections);
  els.copyAllBtn.onclick = () => {
    navigator.clipboard.writeText(getAllText(sections));
    els.copyAllBtn.textContent = "Disalin!";
    setTimeout(() => (els.copyAllBtn.textContent = "Copy Semua"), 1200);
  };
  setView("resultView");
}

// ---------- Generate flow ----------

els.generateBtn.addEventListener("click", async () => {
  clearStatus();
  els.generateBtn.disabled = true;
  els.generateBtn.textContent = "Generating...";
  const format = currentFormat;

  try {
    setStatus("Membaca artikel dari halaman...");
    const article = await extractArticleFromActiveTab();

    setStatus("Generate konten (bisa 10-30 detik)...");
    const messages = buildMessages(format, article);
    const raw = await callModel(messages);

    const sections = parseSections(raw);
    if (sections.length === 0) {
      throw new Error("Tidak bisa parsing hasil. Coba generate ulang.");
    }

    showResult(format, sections, "formView");
    await saveHistoryEntry({
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      format,
      articleTitle: article.title,
      articleUrl: article.url,
      sections,
      createdAt: Date.now(),
    });

    clearStatus();
  } catch (err) {
    setStatus(err.message || String(err), true);
  } finally {
    els.generateBtn.disabled = false;
    els.generateBtn.textContent = "Generate Artikel Ini";
  }
});

// ---------- Init ----------

loadSettings();
