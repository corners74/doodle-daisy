(() => {
  "use strict";

  // ---------- Drawing exercises ----------
  const EXERCISES = [
    { title: "Continuous line", text: "Keep your pen on the paper the whole time. Don't lift it until the flower is finished." },
    { title: "Other hand", text: "Draw with your non-dominant hand. Wobbly lines are the whole point." },
    { title: "Hidden drawing", text: "Poke your pen through a piece of paper so it covers your drawing hand. Draw without seeing your work." },
    { title: "Blind contour", text: "Look only at the photo, never at your page, while you slowly trace the flower's edges." },
    { title: "Negative space", text: "Don't draw the flower. Draw the shapes around it, the gaps between petals, leaves and stem." },
    { title: "Upside down", text: "Tap Flip under the photo to turn it upside down, then draw exactly what you see. Your brain stops guessing." },
    { title: "Memory", text: "Study the photo for 30 seconds. Then cover it up and draw it from memory." },
    { title: "Speed rounds", text: "Draw the flower in two minutes. Then again in one minute. Then once more in 30 seconds." },
    { title: "Ten lines", text: "Draw the whole flower in ten strokes or fewer. Make every line count." },
    { title: "Shapes only", text: "Build the flower using only circles, triangles and ovals." },
    { title: "Dots or dashes", text: "Build the flower from dots or short dashes, without any long lines." },
    { title: "Zoom in", text: "Pick one small detail, like a petal edge or the centre, and make it fill the whole page." },
    { title: "Shadows only", text: "Skip the outlines. Block in just the darkest areas you can see." },
    { title: "One colour", text: "Use a single pen for everything. Make lighter and darker tones by pressing softer or harder, or by layering." },
    { title: "Unlikely tool", text: "Draw with something unexpected: a stick dipped in ink, a cotton bud, or a fat marker." },
  ];

  const STORE_KEY = "doodle-daisy";
  const RECENT_MAX = 100;   // avoid repeating recent flowers
  const UNDO_MS = 6000;

  const $ = (id) => document.getElementById(id);
  const img = $("photo"), wrap = $("photoWrap"), statusEl = $("status"), credit = $("credit");
  const flipBtn = $("flipBtn"), actions = $("actions"), exercise = $("exercise");
  const exTitle = $("exTitle"), exText = $("exText");
  const toast = $("toast"), dayLabel = $("dayLabel");

  let flowers = [];
  let flipped = false;
  let exIndex = -1;
  let undoInfo = null, undoTimer = null;
  let state = loadState();

  // ---------- Remembering things on this phone ----------
  function loadState() {
    try {
      const s = JSON.parse(localStorage.getItem(STORE_KEY));
      if (s && typeof s === "object") {
        return {
          day: typeof s.day === "string" ? s.day : "",
          photo: s.photo && s.photo.id ? s.photo : null,
          hidden: Array.isArray(s.hidden) ? s.hidden : [],
          recent: Array.isArray(s.recent) ? s.recent : [],
        };
      }
    } catch (e) { /* storage unavailable or broken — start fresh */ }
    return { day: "", photo: null, hidden: [], recent: [] };
  }
  function saveState() {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(state)); } catch (e) { /* ignore */ }
  }

  function todayKey() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  }

  // ---------- Choosing a flower ----------
  function pickNew(excludeId) {
    const hidden = new Set(state.hidden);
    const recent = new Set(state.recent);
    const ok = (f) => !hidden.has(f.id) && f.id !== excludeId;
    let pool = flowers.filter((f) => ok(f) && !recent.has(f.id));
    if (!pool.length) pool = flowers.filter(ok);
    if (!pool.length) return null;
    const p = pool[Math.floor(Math.random() * pool.length)];
    state.photo = p;
    state.day = todayKey();
    state.recent = [p.id, ...state.recent.filter((id) => id !== p.id)].slice(0, RECENT_MAX);
    saveState();
    return p;
  }

  function ensureToday() {
    const stillGood = state.photo && state.day === todayKey() && !state.hidden.includes(state.photo.id);
    if (!stillGood && flowers.length) pickNew(); // offline with no list: keep the last flower
    showDate();
    render();
  }

  // ---------- Showing it ----------
  function showStatus(msg) {
    statusEl.textContent = msg;
    statusEl.hidden = false;
    wrap.classList.remove("ready");
  }

  function setFlip(on) {
    flipped = on;
    img.classList.toggle("flipped", on);
    flipBtn.setAttribute("aria-pressed", String(on));
    flipBtn.querySelector("span").textContent = on ? "Flip back" : "Flip";
  }

  function render() {
    const p = state.photo;
    setFlip(false);
    credit.replaceChildren();
    if (!p) {
      img.removeAttribute("src");
      showStatus(flowers.length
        ? "You've hidden every flower! New ones arrive each week. 🌸"
        : "Your first flowers are on their way. 🌸 Check back once the weekly flower fetch has run.");
      return;
    }
    statusEl.hidden = true;
    img.classList.remove("loaded");
    wrap.classList.remove("ready");
    wrap.style.background = p.color || "";
    img.width = p.w;
    img.height = p.h;
    img.alt = p.alt ? p.alt : "Today's flower photo";
    img.src = p.src;

    const by = document.createElement("a");
    by.href = p.photographer_url; by.target = "_blank"; by.rel = "noopener";
    by.textContent = p.photographer;
    const px = document.createElement("a");
    px.href = p.url; px.target = "_blank"; px.rel = "noopener";
    px.textContent = "Unsplash";
    credit.append("Photo by ", by, " on ", px);
  }

  img.addEventListener("load", () => {
    img.classList.add("loaded");
    wrap.classList.add("ready");
    wrap.style.background = "";
  });
  img.addEventListener("error", () => {
    if (!img.getAttribute("src")) return;
    img.removeAttribute("src");
    showStatus("This photo didn't load. Check your internet connection, or tap \"Another flower\".");
  });
  window.addEventListener("online", () => { if (state.photo && !img.getAttribute("src")) render(); });

  // ---------- Buttons ----------
  $("anotherBtn").addEventListener("click", () => {
    hideToast();
    if (!flowers.length) return;
    pickNew(state.photo && state.photo.id);
    render();
  });

  $("neverBtn").addEventListener("click", () => {
    if (!state.photo) return;
    const prev = state.photo;
    state.hidden.push(prev.id);
    pickNew(prev.id);
    if (!flowers.length) { state.photo = null; saveState(); }
    render();
    undoInfo = prev;
    toast.hidden = false;
    clearTimeout(undoTimer);
    undoTimer = setTimeout(hideToast, UNDO_MS);
  });

  $("undoBtn").addEventListener("click", () => {
    if (!undoInfo) return;
    state.hidden = state.hidden.filter((id) => id !== undoInfo.id);
    state.photo = undoInfo;
    state.day = todayKey();
    saveState();
    render();
    hideToast();
  });

  function hideToast() {
    clearTimeout(undoTimer);
    toast.hidden = true;
    undoInfo = null;
  }

  flipBtn.addEventListener("click", () => setFlip(!flipped));

  function showExercise() {
    let i;
    do { i = Math.floor(Math.random() * EXERCISES.length); } while (i === exIndex);
    exIndex = i;
    const ex = EXERCISES[i];
    exTitle.textContent = ex.title;
    exText.textContent = ex.text;
    actions.hidden = true;
    exercise.hidden = false;
    document.body.classList.add("ex-open");
  }
  $("stuckBtn").addEventListener("click", showExercise);
  $("exNext").addEventListener("click", showExercise);
  $("exClose").addEventListener("click", () => {
    exercise.hidden = true;
    actions.hidden = false;
    document.body.classList.remove("ex-open");
  });

  // A new day starts at midnight even if the app stayed open
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden && state.day !== todayKey()) ensureToday();
  });

  function showDate() {
    dayLabel.textContent = new Date().toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long" });
  }
  showDate();

  // ---------- Start ----------
  async function start() {
    if (state.photo) render(); // show straight away while the list loads
    try {
      const res = await fetch("flowers.json", { cache: "no-cache" });
      const data = await res.json();
      flowers = Array.isArray(data.photos) ? data.photos : [];
    } catch (e) {
      flowers = [];
    }
    const alreadyShowing = state.photo && state.day === todayKey() && img.getAttribute("src");
    if (!alreadyShowing) ensureToday();
  }
  start();

  if ("serviceWorker" in navigator) {
    window.addEventListener("load", () => navigator.serviceWorker.register("sw.js").catch(() => {}));
  }
})();
