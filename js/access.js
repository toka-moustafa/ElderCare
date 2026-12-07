// js/access.js
(function () {
  const KEY = "elderCareAccess";
  const SIZES = ["normal", "large", "xlarge"];
  const root = document.documentElement;

  const t = key => (window.ElderCareI18n ? window.ElderCareI18n.t(key) : key);
  const lang = () => (window.ElderCareI18n ? window.ElderCareI18n.lang : "en");

  function role() {
    try {
      return String(JSON.parse(localStorage.getItem("currentUser"))?.accountType || "").toLowerCase();
    } catch (e) { return ""; }
  }

  function load() {
    try {
      const saved = JSON.parse(localStorage.getItem(KEY));
      if (saved && SIZES.includes(saved.size)) return saved;
    } catch (e) {}
    const seniorPage = document.body && document.body.hasAttribute("data-senior-page");
    return { size: role() === "senior" && !seniorPage ? "large" : "normal", contrast: false };
  }

  let prefs = load();

  function persist() {
    try { localStorage.setItem(KEY, JSON.stringify(prefs)); } catch (e) {}
  }

  function apply() {
    root.setAttribute("data-text-size", prefs.size);
    root.setAttribute("data-contrast", prefs.contrast ? "high" : "normal");
  }

  apply();

  /* ---------- رسالة صغيرة ---------- */
  function notice(key) {
    let box = document.getElementById("a11yNotice");

    if (!box) {
      box = document.createElement("div");
      box.id = "a11yNotice";
      box.className = "a11y-notice";
      box.setAttribute("role", "status");
      document.body.appendChild(box);
    }

    box.textContent = t(key);
    box.classList.add("show");
    clearTimeout(notice.timer);
    notice.timer = setTimeout(() => box.classList.remove("show"), 6000);
  }

  /* ---------- الصوت ---------- */
  const synth = "speechSynthesis" in window ? window.speechSynthesis : null;
  let voices = [];

  function loadVoices() { if (synth) voices = synth.getVoices(); }

  if (synth) {
    loadVoices();
    if (synth.addEventListener) synth.addEventListener("voiceschanged", loadVoices);
  }

  function pickVoice() {
    const wanted = lang() === "ar" ? "ar" : "en";
    const list = voices.filter(v => v.lang.toLowerCase().startsWith(wanted));
    return list.find(v => v.lang.toLowerCase() === "ar-eg") || list[0] || null;
  }

  function hasVoice() { return Boolean(synth && pickVoice()); }

  function stop() {
    if (synth) synth.cancel();
    document.querySelectorAll(".speaking").forEach(node => node.classList.remove("speaking"));
  }

  function speak(text, button) {
    return new Promise(resolve => {
      if (!synth || !text) return resolve(false);

      synth.cancel();

      const utterance = new SpeechSynthesisUtterance(text);
      const voice = pickVoice();

      if (voice) utterance.voice = voice;
      utterance.lang = voice ? voice.lang : (lang() === "ar" ? "ar-EG" : "en-US");
      utterance.rate = 0.85;

      const finish = () => {
        if (button) button.classList.remove("speaking");
        resolve(true);
      };

      utterance.onend = finish;
      utterance.onerror = finish;

      if (button) button.classList.add("speaking");
      synth.speak(utterance);
    });
  }

  // أي زرار عليه data-speak (مفتاح ترجمة) أو data-speak-text (نص جاهز)
  document.addEventListener("click", function (event) {
    const button = event.target.closest("[data-speak], [data-speak-text]");
    if (!button) return;

    event.preventDefault();

    if (!synth) return notice("a11y.noSpeech");
    if (!hasVoice()) notice("a11y.noVoice");

    const text = button.dataset.speakText || t(button.dataset.speak);
    speak(text, button);
  });

  function readPage() {
    if (!synth) return notice("a11y.noSpeech");
    if (!hasVoice()) notice("a11y.noVoice");

    const nodes = Array.from(document.querySelectorAll("h1, h2, .speak-me"))
      .filter(node => node.offsetParent !== null);

    const text = nodes
      .map(node => node.innerText.trim())
      .filter(Boolean)
      .slice(0, 25)
      .join(". ");

    speak(text);
  }

  /* ---------- القائمة ---------- */
  let fab = null;
  let panel = null;

  function make(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function option(icon, label, pressed, onClick) {
    const button = make("button", "a11y-btn");
    button.type = "button";
    if (pressed !== null) button.setAttribute("aria-pressed", String(pressed));
    button.append(make("span", "big", icon), make("span", "", label));
    button.addEventListener("click", onClick);
    return button;
  }

  function renderPanel() {
    if (!panel) return;

    fab.setAttribute("aria-label", t("a11y.open"));
    panel.replaceChildren();

    panel.appendChild(make("div", "a11y-title", t("a11y.size")));

    const sizeRow = make("div", "a11y-row");

    SIZES.forEach(function (size, index) {
      const button = make("button", "a11y-btn");
      button.type = "button";
      button.setAttribute("aria-pressed", String(prefs.size === size));
      button.setAttribute("aria-label", t("a11y.size." + size));

      const glyph = make("span", "big", "A");
      glyph.style.fontSize = (16 + index * 8) + "px";
      button.appendChild(glyph);

      button.addEventListener("click", function () {
        prefs.size = size;
        persist();
        apply();
        renderPanel();
      });

      sizeRow.appendChild(button);
    });

    panel.appendChild(sizeRow);

    const row = make("div", "a11y-row");

    row.append(
      option("◐", t("a11y.contrast"), prefs.contrast, function () {
        prefs.contrast = !prefs.contrast;
        persist();
        apply();
        renderPanel();
      }),
      option("🔊", t("a11y.read"), null, function () {
        if (synth && synth.speaking) stop(); else readPage();
      })
    );

    panel.appendChild(row);
  }

  function closePanel() {
    if (!panel) return;
    panel.classList.remove("open");
    fab.setAttribute("aria-expanded", "false");
  }

  function buildPanel() {
    if (fab) return;

    fab = make("button", "a11y-fab", "Aa");
    fab.type = "button";
    fab.setAttribute("aria-expanded", "false");

    panel = make("div", "a11y-panel");
    panel.setAttribute("role", "dialog");

    fab.addEventListener("click", function () {
      const open = panel.classList.toggle("open");
      fab.setAttribute("aria-expanded", String(open));
    });

    document.addEventListener("click", function (event) {
      if (panel.classList.contains("open") && !panel.contains(event.target) && event.target !== fab) {
        closePanel();
      }
    });

    document.addEventListener("keydown", function (event) {
      if (event.key === "Escape") closePanel();
    });

    document.body.append(fab, panel);
    renderPanel();
  }

  window.ElderCareAccess = { speak, stop, hasVoice, notice };

  function init() {
    buildPanel();
    document.addEventListener("languagechange", renderPanel);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();