// HaatSetu artisan app: welcome -> (sign in) -> home -> speak -> photos -> making -> kit -> price -> post (approve) -> passport.
(function () {
  const $ = (s, r = document) => r.querySelector(s);
  const N = window.HaatSetuNative;
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const rupee = (n) => "₹" + Math.round(n || 0).toLocaleString("en-IN");

  const ICON = {
    mic: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg>',
    stop: '<svg viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="6" width="12" height="12" rx="2"/></svg>',
    cam: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/></svg>',
    rupee: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 4h12M6 9h12M14 20 6 13h3a4.5 4.5 0 0 0 0-9"/></svg>',
    shield: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3 5 6v6c0 4.5 3 7.5 7 9 4-1.5 7-4.5 7-9V6z"/><path d="m9 12 2 2 4-4"/></svg>',
    back: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 5l-7 7 7 7"/></svg>',
    gear: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg>',
    plus: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>',
    tick: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="m5 12 5 5L20 7"/></svg>',
    sound: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 5 6 9H3v6h3l5 4z"/><path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13"/></svg>',
    send: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 2 11 13M22 2l-7 20-4-9-9-4z"/></svg>',
    spark: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5 18 18M6 18l2.5-2.5M15.5 8.5 18 6"/></svg>',
    share: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="m8.6 13.5 6.8 4M15.4 6.5l-6.8 4"/></svg>',
  };

  // ---------------------------------------------------------------- state
  const KEY = "hs.state.v1";
  let S = { lang: "hi", mode: "demo", user: null, products: null };
  try { Object.assign(S, JSON.parse(localStorage.getItem(KEY) || "{}")); } catch (e) { /* first run */ }
  if (!S.products) S.products = DEMO.seedProducts();
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* storage full: keep in memory */ } };
  const t = (k) => (I18N[S.lang] && I18N[S.lang][k]) || I18N.en[k] || k;
  const live = () => S.mode === "live";

  // Read-aloud. Android WebView has no speechSynthesis, so the APK speaks through the native
  // bridge (TextToSpeech); a desktop browser uses speechSynthesis. No engine, no button.
  const Voice = {
    available: () => !!(N && N.speak) || "speechSynthesis" in window,
    say(text) {
      const lang = (I18N[S.lang] && I18N[S.lang]._speech) || "en-IN";
      if (N && N.speak) { N.speak(text, lang); return; }
      if ("speechSynthesis" in window) {
        speechSynthesis.cancel();
        const u = new SpeechSynthesisUtterance(text); u.lang = lang; speechSynthesis.speak(u);
      }
    },
    stop() {
      if (N && N.stopSpeaking) N.stopSpeaking();
      if ("speechSynthesis" in window) speechSynthesis.cancel();
    },
  };
  const listen = (...lines) => Voice.available()
    ? `<button class="listen" type="button" data-say="${esc(lines.filter(Boolean).join(". "))}">${ICON.sound}<span>${t("listen")}</span></button>`
    : "";
  const langs = () => Object.keys(I18N).map((code) => ({ code, name: I18N[code]._name || code }));

  let draft = null;
  let history = [];
  let sampleIdx = 0;

  function toast(msg) {
    const el = $("#toast"); el.textContent = msg; el.classList.add("on");
    clearTimeout(toast.timer); toast.timer = setTimeout(() => el.classList.remove("on"), 2600);
  }

  function show(id, push = true) {
    const cur = document.querySelector(".view.on");
    if (push && cur && cur.id !== id) history.push(cur.id);
    Voice.stop();
    document.documentElement.lang = S.lang;
    document.querySelectorAll(".view").forEach((v) => v.classList.toggle("on", v.id === id));
    (RENDER[id] || (() => {}))();
    if (window.Motion) Motion.stagger(document.getElementById(id));
    window.scrollTo(0, 0);
  }

  window.hsBack = function () {
    if (rec) { stopRecording(true); return true; }
    const cur = document.querySelector(".view.on");
    if (!cur || cur.id === "home" || cur.id === "welcome") return false;
    if (cur.id === "passport") { history = []; show("home", false); return true; }
    const prev = history.pop();
    if (!prev) return false;
    show(prev, false);
    return true;
  };

  const bar = (title, extra = "") =>
    `<div class="bar"><button class="icon-btn" data-back aria-label="${t("back")}">${ICON.back}</button><h1>${esc(title)}</h1>${extra}</div>`;
  const modeBadge = () => live() ? `<span class="badge live dot">${t("live")}</span>` : `<span class="badge demo dot">${t("demo")}</span>`;
  // Each step is an icon AND a word, so the stepper can be followed without reading numbers.
  const STEP_ICONS = [ICON.mic, ICON.cam, ICON.spark, ICON.rupee, ICON.send];
  const stepOf = (n) => t("stepOf").replace("{n}", n).replace("{total}", 5);
  const stepHead = (n) => {
    const title = t("s" + n + "t"), sub = t("s" + n + "s");
    return `<ol class="stepper" aria-label="${esc(stepOf(n))}">
        ${[1, 2, 3, 4, 5].map((i) => `<li class="${i < n ? "done" : i === n ? "now" : ""}"${i === n ? ' aria-current="step"' : ""}><i>${i < n ? ICON.tick : STEP_ICONS[i - 1]}</i>${t("s" + i)}</li>`).join("")}
      </ol>
      <div class="step-head"><div>
        <p class="step-label">${esc(stepOf(n))}</p>
        <h2 class="step-title">${title}</h2><p class="step-sub">${sub}</p>
      </div>${listen(title, sub)}</div>`;
  };

  document.addEventListener("click", (e) => {
    if (e.target.closest("[data-back]")) window.hsBack();
    const say = e.target.closest("[data-say]");
    if (say) Voice.say(say.dataset.say);
  });

  // ---------------------------------------------------------------- views
  const RENDER = {};

  RENDER.welcome = function () {
    const points = [[ICON.mic, t("p1")], [ICON.cam, t("p2")], [ICON.rupee, t("p3")], [ICON.shield, t("p4")]];
    $("#welcome").innerHTML = `
      <div>
        <div class="welcome-head">
          <div class="brand"><img src="logo.svg" alt=""><b class="wordmark reveal">haatsetu</b></div>
          ${listen(t("line1"), t("line2"), t("line3"), ...points.map((p) => p[1]))}
        </div>
        ${Motion.mosaic(DEMO.showcase.bag.studio)}
        <h1 class="welcome-lines"><span>${t("line1")}</span><span>${t("line2")}</span><span>${t("line3")}</span></h1>
        <p class="welcome-tag">${t("forWho")}</p>
        <ul class="welcome-points">${points.map(([icon, text]) => `<li><i>${icon}</i>${text}</li>`).join("")}</ul>
        <div class="lang-switch" role="group" aria-label="${t("language")}">
          ${langs().map((l) => `<button type="button" data-lang="${l.code}" lang="${l.code}" class="${S.lang === l.code ? "on" : ""}" aria-pressed="${S.lang === l.code}">${esc(l.name)}</button>`).join("")}
        </div>
      </div>
      <div class="stack" style="margin-top:28px">
        <button class="btn accent big" id="go-demo">${ICON.mic} ${t("tryDemo")}</button>
        <button class="btn ghost" id="go-live">${t("signIn")}</button>
        <p class="welcome-note">${t("demoNote")}</p>
      </div>`;
    $("#welcome").querySelectorAll("[data-lang]").forEach((b) => b.onclick = () => { S.lang = b.dataset.lang; save(); show("welcome", false); });
    $("#go-demo").onclick = () => { S.mode = "demo"; S.user = null; save(); history = []; show("home", false); };
    $("#go-live").onclick = () => show("login");
  };

  RENDER.login = function () {
    $("#login").innerHTML = `${bar(t("signIn"), `<button class="icon-btn" id="login-gear">${ICON.gear}</button>`)}
      <div class="pad stack">
        <div id="login-srv"></div>
        <label class="field"><span>${t("phone")}</span><input class="input" id="phone" inputmode="numeric" maxlength="10" placeholder="98XXXXXXXX"></label>
        <button class="btn primary" id="send-otp">${t("sendOtp")}</button>
        <div id="otp-box" style="display:none" class="stack">
          <label class="field"><span>${t("otp")}</span><input class="input" id="otp" inputmode="numeric" maxlength="6" placeholder="••••••"></label>
          <div class="hint">${t("otpHint")}</div>
          <button class="btn accent" id="verify-otp">${t("verify")}</button>
        </div>
        <div class="error" id="login-err"></div>
      </div>`;
    $("#login-gear").onclick = () => show("settings");
    $("#login-srv").innerHTML = Api.server()
      ? `<div class="note ok small">API: ${esc(Api.server())}</div>`
      : `<div class="note bad small">${t("noServer")}</div>`;
    const err = (m) => { $("#login-err").textContent = m || ""; };
    $("#send-otp").onclick = async () => {
      const phone = $("#phone").value.replace(/\D/g, "");
      if (phone.length !== 10) return err(t("phone") + "?");
      if (!Api.server()) return err(t("noServer"));
      err(""); $("#send-otp").disabled = true; $("#send-otp").textContent = t("testing");
      try { await Api.requestOtp(phone); $("#otp-box").style.display = ""; $("#otp").focus(); }
      catch (e) { err(t("failed") + ": " + e.message); }
      finally { $("#send-otp").disabled = false; $("#send-otp").textContent = t("sendOtp"); }
    };
    $("#verify-otp").onclick = async () => {
      const phone = $("#phone").value.replace(/\D/g, ""), code = $("#otp").value.trim();
      $("#verify-otp").disabled = true;
      try {
        const tok = await Api.verifyOtp(phone, code);
        Api.setToken(tok.access_token);
        S.mode = "live"; S.user = { id: tok.user_id, name: tok.name, phone };
        save(); history = []; show("home", false);
      } catch (e) { err(e.message); }
      finally { $("#verify-otp").disabled = false; }
    };
  };

  RENDER.home = function () {
    const a = DEMO.artisan;
    const name = live() ? (S.user && S.user.name && S.user.name !== "New artisan" ? S.user.name : (S.lang === "hi" ? "कारीगर" : "Artisan")) : (S.lang === "hi" ? a.nameHi : a.name);
    const place = live() ? (S.user ? "+91 " + S.user.phone : "") : (S.lang === "hi" ? a.placeHi : a.place);
    const mine = S.products.filter((p) => live() ? p.live : !p.live);
    const earned = mine.reduce((n, p) => n + (p.sold || 0) * p.price, 0);
    const above = mine.length ? Math.round(100 * mine.filter((p) => p.price >= p.floor).length / mine.length) : 100;
    $("#home").innerHTML = `
      <div class="hero">
        <div class="hero-top">
          <div class="brand grow"><img src="logo.svg" alt=""><b class="wordmark">haatsetu</b></div>
          ${modeBadge()}
          <button class="icon-btn" id="home-gear" aria-label="${t("settings")}">${ICON.gear}</button>
        </div>
        <div class="hello">${t("namaste")}, ${esc(name)}</div>
        <div class="sub">${esc(place)}</div>
      </div>
      <div class="stats">
        <div class="stat"><b>${mine.length}</b><span>${t("listed")}</span></div>
        <div class="stat"><b>${rupee(earned)}</b><span>${t("earned")}</span></div>
        <div class="stat"><b>${above}%</b><span>${t("aboveFloor")}</span></div>
      </div>
      <div class="pad stack">
        <button class="btn accent big" id="new-product">${ICON.mic} ${t("newProduct")}</button>
        <h2>${t("myProducts")}</h2>
        <div id="plist" class="stack"></div>
      </div>`;
    $("#home-gear").onclick = () => show("settings");
    $("#new-product").onclick = startDraft;
    const list = $("#plist");
    if (!mine.length) { list.innerHTML = `<div class="card empty">${t("noProducts")}</div>`; return; }
    mine.sort((x, y) => y.created - x.created).forEach((p) => {
      const el = document.createElement("button");
      el.type = "button";
      el.className = "card product";
      const img = p.thumb || DEMO.cleanPhoto(p.kind);
      const title = S.lang === "hi" ? p.listing.title_hi : p.listing.title_en;
      el.innerHTML = `<img src="${img}" alt="">
        <div class="grow">
          <h3>${esc(title)}</h3>
          <div class="row between" style="margin-top:6px"><span class="price">${rupee(p.price)}</span>
          <span class="small muted">${p.sold ? p.sold + " " + t("sold") : ""}</span></div>
          <div class="chips" style="margin-top:6px">${(p.channels || []).map((c) => `<span class="chip on">${chLabel(c)}</span>`).join("")}</div>
        </div>`;
      el.onclick = () => { draft = productToDraft(p); show("passport"); };
      list.appendChild(el);
    });
  };


  // ---------------------------------------------------------------- step 1: speak
  let rec = null;

  function startDraft() {
    draft = {
      client_id: "c-" + Date.now().toString(36) + Math.random().toString(36).slice(2, 8),
      wav: null, recorded: false, secs: 0, sampleListing: null, photos: [], kit: null, making: false,
      listing: null, studio: null, hours: null, material_cost: null, pricing: null, price: null,
      channels: ["page", "whatsapp_status", "instagram"], posts: null, productId: null, passport: null, notes: [],
    };
    show("speak");
  }

  RENDER.speak = function () {
    const d = draft;
    const ready = !!(d.wav || d.sampleListing);
    $("#speak").innerHTML = `${bar(t("newProduct"), modeBadge())}${stepHead(1)}
      <div class="pad stack" id="speak-body"></div>
      <div class="foot"><button class="btn primary" id="speak-next" ${ready ? "" : "disabled"}>${t("next")}</button></div>`;
    $("#speak-next").onclick = () => show("photo");
    if (ready) return renderRecorded();
    $("#speak-body").innerHTML = `
      <div class="card"><ul class="prompt-list"><li>${t("say1")}</li><li>${t("say2")}</li><li>${t("say3")}</li><li>${t("say4")}</li></ul></div>
      <div class="mic-wrap">
        <button class="mic" id="mic" aria-label="${t("tapToSpeak")}">${ICON.mic}</button>
        <div class="mic-time" id="mic-time">${t("tapToSpeak")}</div>
        <p class="muted small" style="text-align:center;margin:6px 0 0">${t("howHeard")}</p>
        <div class="levels" id="levels">${"<i></i>".repeat(16)}</div>
      </div>
      <button class="btn link" id="use-sample">${t("sample")}</button>
      <div class="error" id="speak-err"></div>`;
    $("#mic").onclick = () => rec ? stopRecording(false) : startRecording();
    $("#use-sample").onclick = () => {
      draft.sampleListing = Object.assign({}, DEMO.listings[sampleIdx++ % DEMO.listings.length]);
      draft.wav = null; draft.recorded = false;
      RENDER.speak();
    };
  };

  async function startRecording() {
    const err = $("#speak-err");
    if (!Recorder.supported()) { err.textContent = t("micMissing"); return; }
    try {
      const bars = [...document.querySelectorAll("#levels i")];
      let k = 0;
      await Recorder.start((lv) => { const b = bars[k++ % bars.length]; if (b) b.style.height = (6 + lv * 34) + "px"; });
      rec = { t0: Date.now() };
      $("#mic").classList.add("rec"); $("#mic").innerHTML = ICON.stop;
      rec.timer = setInterval(() => {
        const s = Math.floor((Date.now() - rec.t0) / 1000);
        $("#mic-time").textContent = `0:${String(s).padStart(2, "0")} · ${t("tapToStop")}`;
        if (s >= 90) stopRecording(false);
      }, 250);
    } catch (e) {
      rec = null;
      err.textContent = t("micDenied");
    }
  }

  function stopRecording(cancel) {
    if (!rec) return;
    clearInterval(rec.timer);
    const secs = (Date.now() - rec.t0) / 1000;
    rec = null;
    const wav = Recorder.stop();
    if (cancel) return;
    if (secs < 1.5) { RENDER.speak(); return; }
    draft.wav = wav; draft.recorded = true; draft.secs = Math.round(secs); draft.sampleListing = null;
    draft.kit = null;                                   // a new voice note means a new kit
    RENDER.speak();
  }

  function renderRecorded() {
    const d = draft;
    const body = d.wav
      ? `<div class="row" style="gap:10px"><span class="tick-dot">${ICON.tick}</span><b>${t("recorded")}</b><span class="muted">0:${String(d.secs).padStart(2, "0")}</span></div>`
      : `<div class="small muted">${t("sampleUsed")}</div><div class="transcript">“${esc(d.sampleListing.transcript)}”</div>`;
    $("#speak-body").innerHTML = `
      <div class="card stack">${body}</div>
      <div class="note small">${t("nextPhotos")}</div>
      <button class="btn ghost" id="again">${ICON.mic} ${t("again")}</button>`;
    $("#again").onclick = () => { draft.wav = null; draft.sampleListing = null; draft.kit = null; RENDER.speak(); };
  }

  const kindOf = (cat) => ({ leather: "bag", painting: "painting", pottery: "pottery", bamboo_cane: "basket", food_products: "jar", forest_produce: "jar", agri_produce: "jar" }[cat] || "painting");

  // ---------------------------------------------------------------- step 2: photos (up to 3)
  RENDER.photo = function () {
    const d = draft;
    $("#photo").innerHTML = `${bar(t("newProduct"), modeBadge())}${stepHead(2)}
      <div class="pad stack">
        <div class="photo-grid">
          ${d.photos.map((p, i) => `<div class="photo-slot"><img src="${p}" alt=""><button class="photo-x" data-rm="${i}" aria-label="${t("remove")}">×</button></div>`).join("")}
          ${d.photos.length < 3 ? `<button class="photo-slot add" id="pick">${ICON.cam}<span>${t("addPhoto")}</span></button>` : ""}
        </div>
        <div class="small muted">${t("photosOf").replace("{n}", d.photos.length)}</div>
        ${d.photos.length < 3 ? `<button class="btn link" id="sample-photo">${t("samplePhoto")}</button>` : ""}
      </div>
      <div class="foot"><button class="btn primary" id="photo-next" ${d.photos.length ? "" : "disabled"}>${t("makeKit")}</button></div>`;
    const pick = $("#pick");
    if (pick) pick.onclick = () => { const f = $("#file"); f.value = ""; f.click(); };
    const sp = $("#sample-photo");
    if (sp) sp.onclick = () => addPhoto(DEMO.samplePhoto(kindOf((d.sampleListing || DEMO.listings[0]).category)));
    document.querySelectorAll("[data-rm]").forEach((b) => b.onclick = () => { d.photos.splice(Number(b.dataset.rm), 1); d.kit = null; RENDER.photo(); });
    $("#photo-next").onclick = () => { if (!d.kit) d.making = false; show("making"); };
  };

  async function addPhoto(src) {
    if (draft.photos.length >= 3) return;
    draft.photos.push(await Studio.shrink(src));
    draft.kit = null;
    RENDER.photo();
  }

  $("#file").addEventListener("change", (e) => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    const r = new FileReader();
    r.onload = () => addPhoto(r.result);
    r.readAsDataURL(file);
  });

  // ---------------------------------------------------------------- making (job progress)
  const STEP_LABEL = { listen: "stepListen", studio: "stepStudio", story: "stepStory", price: "stepPrice", reel: "stepReel", passport: "stepPassport" };

  RENDER.making = function () {
    $("#making").innerHTML = `${bar(t("newProduct"), modeBadge())}
      <div class="pad stack">
        <div class="busy" style="padding-top:8px">${Motion.orbit()}<h2 style="margin:6px 0 0">${t("making")}</h2><p class="muted" style="margin:0">${t("makingSub")}</p></div>
        <ol class="job-steps" id="job-steps"></ol>
        <div class="error" id="make-err"></div>
      </div>`;
    paintSteps(Kits.STEPS.map((key) => ({ key, state: "pending" })));
    if (draft.kit) { show("kit", false); return; }
    if (draft.making) return;
    draft.making = true;
    runKit();
  };

  function paintSteps(steps) {
    const el = $("#job-steps");
    if (!el) return;
    el.innerHTML = steps.map((s) => `<li class="${esc(s.state)}"><i>${s.state === "done" ? ICON.tick : ""}</i>${esc(STEP_LABEL[s.key] ? t(STEP_LABEL[s.key]) : s.key)}</li>`).join("");
  }

  async function runKit() {
    const d = draft;
    try {
      const kit = await Kits.make({
        live: live(), wav: d.wav, photos: d.photos, lang: S.lang, clientId: d.client_id,
        sampleListing: d.sampleListing || DEMO.listings[sampleIdx % DEMO.listings.length],
        maker: makerOf(), onSteps: paintSteps, onNote: (m) => d.notes.push(t("liveFailed") + " (" + m + ")"),
      });
      if (draft !== d) return;                          // she left and started another product
      d.kit = kit;
      d.listing = kit.listing;
      d.kind = kit.listing.kind || kindOf(kit.listing.category);
      d.studio = kit.images[0];
      d.lifestyle = kit.lifestyle || null;
      d.hours = kit.listing.estimated_hours || 8;
      d.material_cost = kit.listing.material_cost || 200;
      d.pricing = kit.pricing;
      d.productId = kit.productId;
      d.making = false;
      if ($("#making").classList.contains("on")) { history = history.filter((v) => v !== "making"); show("kit", false); }
    } catch (e) {
      d.making = false;
      const el = $("#make-err"); if (el) el.textContent = t("failed") + ": " + e.message;
    }
  }

  function makerOf() {
    const a = DEMO.artisan;
    if (live()) return { name: (S.user && S.user.name && S.user.name !== "New artisan") ? S.user.name : (S.lang === "hi" ? "कारीगर" : "the artisan"), place: "" };
    return { name: S.lang === "hi" ? a.nameHi : a.name, place: S.lang === "hi" ? a.placeHi : a.place };
  }

  // ---------------------------------------------------------------- step 3: the kit
  let kitLang = null, storyLang = null;
  const CH_NAME = { page: "chPage", whatsapp_status: "chWaStatus", whatsapp_chat: "chWaCatalog", instagram: "chInsta", facebook: "chFb", store: "chStore", ondc: "chOndc", wa: "chWa", b2b: "chB2b" };
  const chLabel = (c) => t(CH_NAME[c] || c);

  RENDER.kit = function () {
    const d = draft, k = d.kit, l = d.listing;
    kitLang = kitLang || (S.lang === "hi" ? "hi" : "en");
    storyLang = storyLang || kitLang;
    const stories = [["hi", "हिंदी"], ["en", "English"]].concat(k.story.local ? [["local", t("myLanguage")]] : []);
    const reel = k.reel || { shots: [] };
    $("#kit").innerHTML = `${bar(t("newProduct"), modeBadge())}${stepHead(3)}
      <div class="pad stack">
        ${k.source === "standin" && live() ? `<div class="note small">${t("standinNote")}</div>` : ""}
        ${d.notes.length && live() ? `<div class="note small">${esc(d.notes[d.notes.length - 1])}</div>` : ""}
        <div class="card stack">
          <div class="row between"><h3>${t("reel")}</h3><span class="chip">≤ 20 s</span></div>
          ${reel.url
            ? `<video class="reel" src="${esc(reel.url)}" controls playsinline poster="${esc(k.images[0])}"></video>`
            : `<div class="reel" id="reel">${k.images.map((src, i) => `<img src="${esc(src)}" alt="" class="${i === 0 ? "on" : ""}">`).join("")}
                 <div class="reel-text" id="reel-text">${esc((reel.shots[0] || {}).text || "")}</div></div>
               <div class="small muted">${t("reelPlan")}</div>`}
          ${reel.end ? `<div class="small"><b>${t("endCard")}:</b> ${esc(reel.end)}</div>` : ""}
        </div>
        <div class="compare" id="cmp">
          <img src="${esc(k.before[0])}" alt="">
          <img class="after" id="after" src="${esc(k.images[0])}" alt="">
          <div class="handle" id="handle"></div>
          <span class="tag l">${t("before")}</span><span class="tag r">${t("after")}</span>
          <input type="range" min="0" max="100" value="50" id="cmp-range" aria-label="${t("dragCompare")}">
        </div>
        ${d.lifestyle ? `<div class="card stack"><div class="row between"><h3>${t("modelShot")}</h3><span class="chip on">AI</span></div><img src="${esc(d.lifestyle)}" alt="" style="border-radius:12px;width:100%"></div>` : ""}
        <div class="card stack">
          <div class="row between"><h3>${t("story")}</h3>${listen(k.story[storyLang])}</div>
          <div class="tabs">${stories.map(([c, n]) => `<button data-sl="${c}" class="${storyLang === c ? "on" : ""}">${n}</button>`).join("")}</div>
          <p style="margin:0">${esc(k.story[storyLang] || "")}</p>
        </div>
        <div class="card stack"><h3>${t("captions")}</h3>
          ${Kits.CHANNELS.filter((c) => k.captions[c]).map((c) => `<div class="caption">
              <div class="row between"><b>${chLabel(c)}</b><button class="btn link small" data-copy="${c}">${t("copy")}</button></div>
              <div class="small">${esc(k.captions[c].text)}${k.captions[c].hashtags.length ? "<br><span class=\"muted\">" + esc(k.captions[c].hashtags.join(" ")) + "</span>" : ""}</div>
            </div>`).join("")}
        </div>
        <div class="card stack">
          <div class="tabs"><button data-rl="en" class="${kitLang === "en" ? "on" : ""}">English</button><button data-rl="hi" class="${kitLang === "hi" ? "on" : ""}">हिंदी</button></div>
          <label class="field"><span>${t("title")}</span><input class="input" id="r-title" value="${esc(l["title_" + kitLang])}"></label>
          <label class="field"><span>${t("desc")}</span><textarea class="input" id="r-desc">${esc(l["description_" + kitLang])}</textarea></label>
        </div>
      </div>
      <div class="foot"><button class="btn primary" id="kit-next">${t("next")}</button></div>`;
    $("#cmp-range").oninput = (e) => { const v = e.target.value; $("#after").style.clipPath = `inset(0 0 0 ${v}%)`; $("#handle").style.left = v + "%"; };
    $("#r-title").oninput = (e) => { l["title_" + kitLang] = e.target.value; };
    $("#r-desc").oninput = (e) => { l["description_" + kitLang] = e.target.value; };
    document.querySelectorAll("[data-rl]").forEach((b) => b.onclick = () => { kitLang = b.dataset.rl; RENDER.kit(); });
    document.querySelectorAll("[data-sl]").forEach((b) => b.onclick = () => { storyLang = b.dataset.sl; RENDER.kit(); });
    document.querySelectorAll("[data-copy]").forEach((b) => b.onclick = () => {
      const c = k.captions[b.dataset.copy];
      copyText([c.text, c.hashtags.join(" ")].filter(Boolean).join("\n"));
    });
    $("#kit-next").onclick = () => show("price");
    playReel(reel);
  };

  // Preview the reel plan: step through the shots with their on-screen text.
  let reelTimer;
  function playReel(reel) {
    clearInterval(reelTimer);
    const imgs = [...document.querySelectorAll("#reel img")];
    if (imgs.length < 1) return;
    let i = 0;
    reelTimer = setInterval(() => {
      if (!document.getElementById("reel")) return clearInterval(reelTimer);
      i = (i + 1) % imgs.length;
      imgs.forEach((im, j) => im.classList.toggle("on", j === i));
      const s = reel.shots[i]; const tx = $("#reel-text"); if (tx) tx.textContent = (s && s.text) || "";
    }, 2200);
  }

  function copyText(text) {
    const fail = () => toast(text.slice(0, 60));
    try { navigator.clipboard.writeText(text).then(() => toast(t("copied")), fail); }
    catch (e) { fail(); }
  }

  // ---------------------------------------------------------------- step 4: price
  RENDER.price = function () {
    $("#price").innerHTML = `${bar(t("newProduct"), modeBadge())}${stepHead(4)}
      <div class="pad stack">
        <div class="card stack">
          <label class="field"><span>${t("hours")}</span>
            <div class="num-row"><button data-d="-1">−</button><input class="input" id="hours" inputmode="decimal" value="${draft.hours}"><button data-d="1">+</button></div></label>
          <label class="field"><span>${t("materials")}</span><input class="input" id="mat" inputmode="numeric" value="${draft.material_cost}"></label>
        </div>
        <div class="card" id="floor-card"></div>
        <div class="card stack" id="band-card"></div>
      </div>
      <div class="foot"><button class="btn primary" id="price-next">${t("next")}</button></div>`;
    document.querySelectorAll("#price .num-row button").forEach((b) => b.onclick = () => {
      const h = $("#hours"); h.value = Math.max(0, (parseFloat(h.value) || 0) + Number(b.dataset.d)); recompute();
    });
    $("#hours").oninput = recompute;
    $("#mat").oninput = recompute;
    $("#price-next").onclick = () => { if (draft.price >= draft.pricing.floor) show("review"); };
    recompute(true);
  };

  let priceTimer;
  function recompute(first) {
    draft.hours = Math.max(0, parseFloat($("#hours").value) || 0);
    draft.material_cost = Math.max(0, parseInt($("#mat").value, 10) || 0);
    const local = DEMO.priceOf(draft.listing.category, draft.hours, draft.material_cost);
    applyPricing(local, first);
    if (live()) {
      clearTimeout(priceTimer);
      priceTimer = setTimeout(async () => {
        const l = draft.listing;
        try {
          const r = await Api.suggestPrice({
            category: l.category || "other", material: (l.materials || [])[0] || "unknown", technique: l.technique || "unknown",
            state_code: "unknown", hours_of_work: draft.hours, material_cost: draft.material_cost,
            title: l.title_en || "", description: l.description_en || "",
          });
          if ($("#price").classList.contains("on")) applyPricing(r, false);
        } catch (e) { /* keep the on-device floor; the rule is the same */ }
      }, first ? 0 : 600);
    }
  }

  function applyPricing(p, resetPick) {
    draft.pricing = p;
    if (resetPick || draft.price == null || draft.price < p.floor) draft.price = Math.max(p.p50, p.floor);
    const b = p.breakdown;
    $("#floor-card").innerHTML = `<h3 style="margin-bottom:8px">${t("floorTitle")}</h3>
      <table class="breakdown">
        <tr><td>${t("mat")}</td><td>${rupee(b.material_cost)}</td></tr>
        <tr><td>${t("labour")} (${b.hours} h × ${rupee(b.wage_per_hour)}${t("perHour")})</td><td>${rupee(b.labour_cost)}</td></tr>
        <tr><td>${t("overhead")}</td><td>${rupee(b.overhead)}</td></tr>
        <tr class="total"><td>${t("floor")}</td><td>${rupee(p.floor)}</td></tr>
      </table>`;
    renderBand();
  }

  function renderBand() {
    const p = draft.pricing;
    const lo = Math.min(p.p10, p.floor) * 0.8, hi = Math.max(p.p90, draft.price) * 1.1;
    const pos = (v) => Math.max(0, Math.min(100, (v - lo) / (hi - lo) * 100));
    const max = Math.max(p.p90 * 1.3, p.floor * 2);
    $("#band-card").innerHTML = `
      <div class="row between"><h3>${t("band")}</h3><span class="small muted">${p.model_used ? "LightGBM" : "rule + market"}</span></div>
      <div class="band">
        <div class="track"></div>
        <div class="range" style="left:${pos(p.p10)}%;right:${100 - pos(p.p90)}%"></div>
        <div class="floor" style="left:${pos(p.floor)}%"></div>
        <div class="pick" style="left:${pos(draft.price)}%"></div>
        <span class="lbl" style="left:${pos(p.p10)}%">P10 ${rupee(p.p10)}</span>
        <span class="lbl" style="left:${pos(p.p90)}%">P90 ${rupee(p.p90)}</span>
      </div>
      <div class="floor-key">${t("floor")} ${rupee(p.floor)}</div>
      <div class="small muted" style="margin-top:6px">${t("yourPrice")}</div>
      <div class="price-big" id="price-val">${rupee(draft.price)}</div>
      <input type="range" class="slider" id="price-slider" min="${Math.round(p.floor * 0.7 / 10) * 10}" max="${Math.round(max / 10) * 10}" step="10" value="${draft.price}">
      <div id="floor-warn"></div>`;
    $("#price-slider").oninput = (e) => {
      draft.price = Number(e.target.value);
      $("#price-val").textContent = rupee(draft.price);
      $("#band-card .pick").style.left = pos(draft.price) + "%";
      const below = draft.price < p.floor;
      $("#floor-warn").innerHTML = below ? `<div class="note bad small">${t("belowFloor")}</div>` : "";
      $("#price-next").disabled = below;
    };
  }

  // ---------------------------------------------------------------- step 5: where to post + approval
  const CH_STYLE = { page: ["#C2491A", "#fff", "HS"], whatsapp_status: ["#3F6B45", "#fff", "WS"], whatsapp_chat: ["#3F6B45", "#fff", "WA"], instagram: ["#C13584", "#fff", "IG"], facebook: ["#1877F2", "#fff", "FB"] };

  RENDER.review = function () {
    const d = draft;
    $("#review").innerHTML = `${bar(t("newProduct"), modeBadge())}${stepHead(5)}
      <div class="pad stack">
        <div class="card product"><img src="${esc(d.studio)}" alt=""><div class="grow"><h3>${esc(S.lang === "hi" ? d.listing.title_hi : d.listing.title_en)}</h3><div class="price">${rupee(d.price)}</div><div class="small muted">${t("floor")} ${rupee(d.pricing.floor)}</div></div></div>
        <div class="card"><h3 style="margin-bottom:4px">${t("channels")}</h3>
          ${Kits.CHANNELS.map((k) => { const [bg, fg, ab] = CH_STYLE[k]; return `<label class="channel"><i style="background:${bg};color:${fg}" aria-hidden="true">${ab}</i><span class="grow">${chLabel(k)}</span>
            <span class="switch"><input type="checkbox" data-ch="${k}" ${d.channels.includes(k) ? "checked" : ""}><span></span></span></label>`; }).join("")}
        </div>
        <div id="ask"></div>
        <div class="error" id="pub-err"></div>
      </div>
      <div class="foot"><button class="btn accent" id="publish" ${d.channels.length ? "" : "disabled"}>${ICON.send} ${t("postIt")}</button></div>`;
    document.querySelectorAll("[data-ch]").forEach((c) => c.onchange = () => {
      d.channels = [...document.querySelectorAll("[data-ch]:checked")].map((x) => x.dataset.ch);
      $("#publish").disabled = !d.channels.length;
      $("#ask").innerHTML = "";
    });
    $("#publish").onclick = askApproval;
  };

  // The approval gate: she sees exactly what goes where, and nothing leaves the phone until she taps Yes.
  function askApproval() {
    const d = draft;
    const q = t("askYes").replace("{n}", d.channels.length).replace("{price}", rupee(d.price));
    $("#ask").innerHTML = `<div class="card stack ask">
        <div class="row between"><h3 style="margin:0">${esc(q)}</h3>${listen(q, t("askYesSub"))}</div>
        <div class="chips">${d.channels.map((c) => `<span class="chip on">${chLabel(c)}</span>`).join("")}</div>
        <p class="small muted" style="margin:0">${t("askYesSub")}</p>
        <div class="row" style="gap:10px"><button class="btn accent grow" id="yes">${ICON.tick} ${t("yes")}</button><button class="btn ghost grow" id="no">${t("notNow")}</button></div>
      </div>`;
    $("#publish").disabled = true;
    $("#yes").onclick = publish;
    $("#no").onclick = () => { $("#ask").innerHTML = ""; $("#publish").disabled = false; };
    $("#ask").scrollIntoView({ behavior: "smooth", block: "center" });
  }

  async function publish() {
    const d = draft, kit = d.kit, l = d.listing;
    $("#ask").innerHTML = `<div class="busy"><div class="spinner"></div><p>${t("publishing")}</p></div>`;
    $("#pub-err").textContent = "";
    let posts;
    try {
      try { posts = await Kits.createPosts(kit, d.channels, d.price); }
      catch (e) { if (!Kits.notDeployed(e)) throw e; kit.source = "standin"; posts = await Kits.createPosts(kit, d.channels, d.price); }
      await Kits.approve(kit, posts, d.price, d.pricing.floor);
    } catch (e) {
      $("#ask").innerHTML = "";
      $("#publish").disabled = false;
      $("#pub-err").textContent = e.code === "below_floor" ? t("belowFloor") : t("failed") + ": " + e.message;
      return;
    }
    d.posts = posts;

    let passport = null;
    if (kit.passport) {
      const p = kit.passport;
      passport = { qr: p.qr_content || p.qr || p.url, signed: true, id: String(p.id || p.code || kit.id || "").slice(0, 8).toUpperCase(), key: p.public_key_hex };
    } else if (live()) {
      // Stand-in on a live server: today's product + passport endpoints sign it for real.
      try {
        await ensureProduct();
        await Api.updateProduct(d.productId, { status: "published", price: d.price, title_en: l.title_en, title_hi: l.title_hi, description_en: l.description_en, description_hi: l.description_hi });
        const pp = await Api.issuePassport(d.productId);
        passport = { qr: pp.qr_content, signed: true, id: String(d.productId).slice(0, 8).toUpperCase(), key: pp.public_key_hex };
      } catch (e) {
        d.notes.push(t("liveFailed") + " (" + e.message + ")");
      }
    } else {
      await new Promise((ok) => setTimeout(ok, 900));
    }
    d.passport = passport || await demoPassport();

    const thumb = await thumbOf(d.studio);
    S.products.push({
      id: d.productId || d.client_id, live: live() && !!(d.productId || kit.source === "api"), created: Date.now(), kind: d.kind,
      listing: l, hours: d.hours, material_cost: d.material_cost, price: d.price, floor: d.pricing.floor,
      channels: d.channels, status: "published", sold: 0, thumb, passport: d.passport, lifestyle: d.lifestyle || null,
      posts, captions: kit.captions, kitId: kit.id, kitSource: kit.source,
    });
    save();
    d.justPublished = true;
    history = [];
    show("passport", false);
  }

  // Live mode: the product row exists before its photo, so the enhanced image is attached to it.
  async function ensureProduct() {
    if (draft.productId) return draft.productId;
    const l = draft.listing;
    const p = await Api.saveProduct({
      client_id: draft.client_id, title_en: l.title_en, title_hi: l.title_hi,
      description_en: l.description_en, description_hi: l.description_hi,
      category: l.category, material: (l.materials || [])[0] || null, technique: l.technique || null,
      hours_of_work: draft.hours, material_cost: draft.material_cost, price: draft.price,
    });
    draft.productId = p.id;
    return p.id;
  }

  async function demoPassport() {
    const a = DEMO.artisan, l = draft.listing;
    const payload = { v: 1, a: a.id, c: l.technique, s: a.state, h: draft.hours, p: draft.client_id, t: new Date().toISOString().slice(0, 10) };
    const json = JSON.stringify(payload);
    let id = draft.client_id.slice(-8).toUpperCase();
    try {
      const h = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(json));
      id = [...new Uint8Array(h)].slice(0, 4).map((x) => x.toString(16).padStart(2, "0")).join("").toUpperCase();
    } catch (e) { /* no WebCrypto: keep the client id */ }
    const b64 = btoa(unescape(encodeURIComponent(json))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
    return { qr: "HAATSETU-PASSPORT-DEMO:" + b64, signed: false, id: "HS-" + a.state + "-" + id };
  }

  async function thumbOf(src) {
    try {
      const img = await Studio.load(src);
      const c = document.createElement("canvas"); c.width = c.height = 220;
      const s = Math.min(img.width, img.height);
      c.getContext("2d").drawImage(img, (img.width - s) / 2, (img.height - s) / 2, s, s, 0, 0, 220, 220);
      return c.toDataURL("image/jpeg", .8);
    } catch (e) { return src; }                       // a remote image without CORS: keep the URL
  }

  function productToDraft(p) {
    return {
      listing: p.listing, kind: p.kind, hours: p.hours, price: p.price, pricing: { floor: p.floor }, channels: p.channels,
      studio: p.thumb || DEMO.cleanPhoto(p.kind), passport: p.passport || null, client_id: p.id, live: p.live, lifestyle: p.lifestyle || null,
      posts: p.posts || null, kit: { id: p.kitId || null, source: p.kitSource || "standin", captions: p.captions || {} },
    };
  }

  // ---------------------------------------------------------------- passport
  RENDER.passport = async function () {
    const d = draft, l = d.listing, a = DEMO.artisan;
    if (!d.passport) d.passport = await demoPassport();
    const pp = d.passport;
    let qrSvg = "";
    try { const q = qrcode(0, "M"); q.addData(pp.qr); q.make(); qrSvg = q.createSvgTag({ cellSize: 4, margin: 0, scalable: true }); } catch (e) { qrSvg = ""; }
    const maker = live() && S.user ? (S.user.name || "Artisan") : (S.lang === "hi" ? a.nameHi : a.name);
    const region = live() ? "—" : (S.lang === "hi" ? a.placeHi : a.place);
    $("#passport").innerHTML = `${bar(t("passport"), listen(d.justPublished ? t("published") + ". " + t("publishedSub") : "", t("passportSub")))}
      <div class="pad stack">
        ${d.justPublished ? `<div class="success-head"><div class="tick">${ICON.tick}</div><h2 style="font-size:26px;margin:0">${t("published")}</h2><p class="muted" style="margin:4px 0 0">${t("publishedSub")}</p></div>` : ""}
        <div class="passport">
          <div class="row between"><b style="font-size:17px">${t("passport")}</b>
            <span class="seal ${pp.signed ? "signed" : ""}">${ICON.shield.replace("<svg", '<svg width="14" height="14"')} ${pp.signed ? t("signedLive") : t("signedDemo")}</span></div>
          <div class="small" style="color:rgba(255,250,240,.85);margin-top:4px">${t("passportSub")}</div>
          <div class="qr">${qrSvg}</div>
          <dl>
            <dt>${t("maker")}</dt><dd>${esc(maker)}</dd>
            <dt>${t("craft")}</dt><dd>${esc(l.technique)}</dd>
            <dt>${t("region")}</dt><dd>${esc(region)}</dd>
            <dt>${t("time")}</dt><dd>${esc(d.hours)} h</dd>
            <dt>${t("id")}</dt><dd>${esc(pp.id)}</dd>
          </dl>
        </div>
        ${pp.signed ? "" : `<div class="note small">${t("demoSignNote")}</div>`}
        <div class="card product"><img src="${esc(d.studio)}" alt=""><div class="grow"><h3>${esc(S.lang === "hi" ? l.title_hi : l.title_en)}</h3>
          <div class="price" style="margin-top:4px">${rupee(d.price)}</div>
          <div class="chips" style="margin-top:6px">${(d.channels || []).map((c) => `<span class="chip on">${chLabel(c)}</span>`).join("")}</div></div></div>
        ${d.lifestyle ? `<img src="${esc(d.lifestyle)}" alt="" style="border-radius:16px;width:100%">` : ""}
        ${(d.posts || []).length ? `<div class="card stack"><h3>${t("whereShared")}</h3>
          ${d.posts.map((p, i) => `<div class="channel"><span class="grow">${chLabel(p.channel)}</span>
            <span class="chip ${p.state === "published" ? "on" : ""}">${t("st_" + p.state)}</span>
            ${p.state === "approved" ? `<button class="btn primary small" data-sh="${i}">${ICON.share} ${t("shareNow")}</button>` : ""}</div>`).join("")}
        </div>` : ""}
        <button class="btn ghost" id="share">${ICON.share} ${t("share")}</button>
        <button class="btn ghost" id="go-home">${t("home")}</button>
      </div>`;
    $("#share").onclick = () => {
      const text = `${l.title_en}\n${l.title_hi}\n\n${l.description_en}\n\n${rupee(d.price)} · HaatSetu\n${t("passport")}: ${pp.id}`;
      if (N) N.share(text);
      else if (navigator.share) navigator.share({ text }).catch(() => {});
      else { navigator.clipboard && navigator.clipboard.writeText(text); toast(t("copied")); }
    };
    $("#go-home").onclick = () => { draft = null; history = []; show("home", false); };
    Motion.stagger($("#passport"));
    if (d.justPublished && !d.burstDone) { d.burstDone = true; Motion.burst($("#passport .pad") || $("#passport")); }
    document.querySelectorAll("[data-sh]").forEach((b) => b.onclick = async () => {
      const p = d.posts[Number(b.dataset.sh)];
      const cap = ((d.kit && d.kit.captions) || {})[p.channel] || { text: l.title_en, hashtags: [] };
      const pl = p.payload || {};
      const text = pl.text ? [pl.text, pl.link && !pl.text.includes(pl.link) ? pl.link : ""].filter(Boolean).join("\n")
        : [cap.text, cap.hashtags.join(" "), p.link || "", rupee(d.price) + " | HaatSetu"].filter(Boolean).join("\n");
      if (N && N.shareTo) N.shareTo(text, Kits.PACKAGE[p.channel] || "");
      else if (N) N.share(text);
      else if (navigator.share) navigator.share({ text }).catch(() => {});
      else copyText(text);
      await Kits.confirmShared(d.kit || { source: "standin" }, p);   // she came back from the share sheet
      const saved = S.products.find((x) => x.id === d.client_id || x.id === d.productId);
      if (saved) { saved.posts = d.posts; save(); }
      RENDER.passport();
    });
  };

  // ---------------------------------------------------------------- settings
  RENDER.settings = function () {
    $("#settings").innerHTML = `${bar(t("settings"))}
      <div class="pad stack">
        <div class="card stack">
          <label class="field"><span>${t("server")}</span><input class="input" id="srv" inputmode="url" autocapitalize="off" value="${esc(Api.server())}" placeholder="https://haatsetu-api.onrender.com"></label>
          <div class="hint">${t("serverHint")}</div>
          <div class="row"><button class="btn primary" id="srv-save">${t("save")}</button><button class="btn ghost" id="srv-test">${t("test")}</button></div>
          <div id="srv-msg"></div>
        </div>
        <div class="card stack">
          <div class="row between"><b>${t("language")}</b>
            <div class="tabs" style="min-width:200px" role="group" aria-label="${t("language")}">${langs().map((l) => `<button type="button" data-l="${l.code}" lang="${l.code}" class="${S.lang === l.code ? "on" : ""}" aria-pressed="${S.lang === l.code}">${esc(l.name)}</button>`).join("")}</div></div>
          <div class="row between"><b>${t("mode")}</b>${modeBadge()}</div>
        </div>
        <button class="btn ghost" id="reset">${t("reset")}</button>
        <button class="btn danger" id="signout">${t("signOut")}</button>
        <p class="small muted" style="text-align:center">HaatSetu 2.1</p>
      </div>`;
    const msg = (cls, m) => { $("#srv-msg").innerHTML = m ? `<div class="note ${cls} small">${esc(m)}</div>` : ""; };
    $("#srv-save").onclick = () => {
      const why = Api.setServer($("#srv").value);
      why ? msg("bad", why) : msg("ok", t("saved"));
    };
    $("#srv-test").onclick = async () => {
      const why = Api.setServer($("#srv").value);
      if (why) return msg("bad", why);
      msg("", t("testing"));
      try {
        const h = await Api.health();
        msg("ok", "OK · " + Object.entries(h || {}).map(([k, v]) => k + ": " + (typeof v === "object" ? JSON.stringify(v) : v)).join(" · "));
      } catch (e) { msg("bad", t("failed") + ": " + e.message); }
    };
    document.querySelectorAll("[data-l]").forEach((b) => b.onclick = () => { S.lang = b.dataset.l; save(); document.documentElement.lang = S.lang; RENDER.settings(); });
    $("#reset").onclick = () => { S.products = DEMO.seedProducts().concat(S.products.filter((p) => p.live)); save(); toast(t("saved")); };
    $("#signout").onclick = () => { Api.setToken(""); S.user = null; S.mode = "demo"; save(); history = []; show("welcome", false); };
  };

  // ---------------------------------------------------------------- start
  show(S.mode === "live" && Api.token() ? "home" : (S.started ? "home" : "welcome"), false);
  S.started = true; save();
})();
