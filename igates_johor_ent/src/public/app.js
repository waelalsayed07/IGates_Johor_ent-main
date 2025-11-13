// ====== ELEMENTS ======
const loadingDiv = document.getElementById("loading");
const stream = document.getElementById("stream");
const langSelect = document.getElementById("langSelect");
const title = document.getElementById("title");
const streamTitle = document.getElementById("streamTitle");
const langLabel = document.getElementById("langLabel");
const wsBadge = document.getElementById("wsBadge");
document.getElementById("year").textContent = new Date().getFullYear();

// ====== LOCALIZATION ======
const i18n = {
  en: {
    title: "Decision Dashboard",
    streamTitle: "Live Decisions",
    loading: "⏳ Waiting for data...",
    langLabel: "Language",
    badge: {
      connecting: "Connecting…",
      connected: "Connected",
      disconnected: "Disconnected",
    },
    fields: {
      plateNumber: "Plate Number",
      plateCode: "Plate Code",
      decision: "Decision",
      receivedAt: "Received At",
    },
    dir: "ltr",
  },
  ar: {
    title: "لوحة القرارات",
    streamTitle: "القرارات المباشرة",
    loading: "⏳ في انتظار البيانات...",
    langLabel: "اللغة",
    badge: {
      connecting: "جاري الاتصال…",
      connected: "متصل",
      disconnected: "غير متصل",
    },
    fields: {
      plateNumber: "رقم اللوحة",
      plateCode: "رمز اللوحة",
      decision: "القرار",
      receivedAt: "وقت الاستلام",
    },
    dir: "rtl",
  },
};

// ====== LANGUAGE / DIRECTION ======
const savedLang = localStorage.getItem("decision-ui-lang") || "en";
langSelect.value = savedLang;

function applyLang(l) {
  const t = i18n[l] || i18n.en;
  document.documentElement.lang = l;
  document.documentElement.dir = t.dir;
  title.textContent = t.title;
  streamTitle.textContent = t.streamTitle;
  langLabel.textContent = t.langLabel;
  loadingDiv.textContent = t.loading;

  if (t.dir === "rtl") {
    document.body.classList.add("text-right");
  } else {
    document.body.classList.remove("text-right");
  }
}
applyLang(savedLang);

langSelect.addEventListener("change", () => {
  const l = langSelect.value;
  localStorage.setItem("decision-ui-lang", l);
  applyLang(l);
});

// ====== FETCH CONFIG FROM SERVER ======
fetch("/config")
  .then(res => res.json())
  .then(cfg => {
    const WS_URL = cfg.wsUrl+'/decision-ui';
    initSocket(WS_URL);
  })
  .catch(err => {
    console.error("Failed to load config:", err);
    loadingDiv.textContent = "❌ Could not load configuration";
  });

// ====== SOCKET.IO INIT ======
function initSocket(WS_URL) {
  const socket = io(WS_URL, { transports: ["websocket", "polling"] });

  wsBadge.textContent = i18n[langSelect.value].badge.connecting;
  wsBadge.className = "text-xs px-2 py-1 rounded bg-yellow-100 text-yellow-800";

  socket.on("connect", () => {
    console.log('websocket connected')
    wsBadge.textContent = i18n[langSelect.value].badge.connected;
    wsBadge.className = "text-xs px-2 py-1 rounded bg-green-100 text-green-800";
  });

  socket.on("disconnect", () => {
    console.log('websocket disconnected')
    wsBadge.textContent = i18n[langSelect.value].badge.disconnected;
    wsBadge.className = "text-xs px-2 py-1 rounded bg-red-100 text-red-800";
  });

  socket.on("decision-response", (data) => {
    // Hide loading
    loadingDiv.style.display = "none";

    // Override previous message
    stream.innerHTML = "";
    const card = createCard(data);
    stream.appendChild(card);
  });
}

// ====== DECISION COLORS ======
function decisionColors(decision) {
  if (decision === "PERMITS") return {
    ring: "ring-emerald-200",
    bg: "bg-emerald-50",
    border: "border-emerald-300",
    chip: "bg-emerald-100 text-emerald-800",
  };
  if (decision === "NO_PERMITS") return {
    ring: "ring-rose-200",
    bg: "bg-rose-50",
    border: "border-rose-300",
    chip: "bg-rose-100 text-rose-800",
  };
  return {
    ring: "ring-sky-200",
    bg: "bg-sky-50",
    border: "border-sky-300",
    chip: "bg-sky-100 text-sky-800",
  };
}

// ====== CREATE CARD ======
function createCard(data) {
  const l = langSelect.value;
  const t = i18n[l];
  const { plateNumber = "", plateCode = "", decision = "UNKNOWN" } = data || {};
  const colors = decisionColors(decision);

  const card = document.createElement("article");
  card.className = [
    "relative rounded-xl border shadow-sm p-4 ring-1 transition duration-300",
    colors.border,
    colors.bg,
    colors.ring,
  ].join(" ");

  // Header
  const top = document.createElement("div");
  top.className = "flex items-center justify-between gap-3";
  const chip = document.createElement("span");
  chip.className = ["text-xs px-2 py-1 rounded-full font-medium", colors.chip].join(" ");
  chip.textContent = (decision == 'PENDING_PROCCESS') ?
    ((l == 'ar') ? 'جاري التحقق' : 'Verify') :
    ((l == 'ar') ? 'لا يوجد تصريح' : 'No Permits');
  const ts = document.createElement("span");
  ts.className = "text-xs text-slate-500";
  ts.textContent = `${t.fields.receivedAt}: ${new Date().toLocaleString(l == 'ar' ? 'ar' : undefined)}`;
  top.appendChild(chip);
  top.appendChild(ts);

  // Info
  const list = document.createElement("dl");
  list.className = "mt-3 grid grid-cols-1 gap-1 text-sm";
  const row = (label, value) => {
    const wrap = document.createElement("div");
    wrap.className = "flex items-center gap-2";
    const dt = document.createElement("dt");
    dt.className = "font-semibold text-slate-700";
    dt.textContent = label + ":";
    const dd = document.createElement("dd");
    dd.className = "text-slate-800";
    dd.textContent = value ?? "";
    wrap.appendChild(dt);
    wrap.appendChild(dd);
    return wrap;
  };
  list.appendChild(row(t.fields.plateNumber, plateNumber));
  list.appendChild(row(t.fields.plateCode, plateCode));
  list.appendChild(row(t.fields.decision, chip.textContent));

  card.appendChild(top);
  card.appendChild(list);

  // Entrance animation
  card.style.opacity = 0;
  card.style.transform = "translateY(-6px)";
  requestAnimationFrame(() => {
    card.style.transition = "all 260ms ease-out";
    card.style.opacity = 1;
    card.style.transform = "translateY(0)";
  });

  return card;
}

// ====== INITIAL STATE ======
loadingDiv.style.display = "block";
stream.innerHTML = "";
