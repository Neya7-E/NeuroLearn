/* Settings — profile, language, theme, Claude connection, privacy & data control. */
(function () {
  const NL = window.NL;
  const { t, icon, esc, store } = NL;

  NL.views.settings = {
    title: "Settings", icon: "settings", desc: "Profile, AI connection, privacy and data",
    render(root) {
      const s = store.state;
      root.innerHTML = `
      <div class="page-head"><div><div class="eyebrow">${icon("settings", 14)} NeuroLearn</div><h1>${t("Settings")}</h1><p>${NL.account.current?.mode === "cloud" ? "Your data is saved privately in your Claude account." : "Your data lives on this device."} You decide what's kept, exported or deleted.</p></div></div>
      <section class="grid g-2">
        <div class="card">
          <div class="card-head">${icon("settings")}<h3>Preferences</h3></div>
          <a class="set-row link" href="#/account" style="text-decoration:none"><div class="row" style="gap:12px">${NL.avatar(s.profile, 38)}<div><b>${esc(s.profile.name || "Student")}</b><small>Name, major, level, password → My account</small></div></div>${icon("chev", 16)}</a>
          <div class="set-row"><div><b>${t("Language")}</b><small>Interface language (Arabic uses right-to-left)</small></div><div class="seg" id="lang">${NL.languages.map((l) => `<button data-v="${l.id}" class="${s.profile.lang === l.id ? "on" : ""}">${l.label}</button>`).join("")}</div></div>
          <div class="set-row" style="display:block"><div style="margin-bottom:8px"><b>App colours</b><small>Choose the colours of your NeuroLearn</small></div>${NL.fun.accentPicker(s.profile.accent)}</div>
          <div class="set-row"><div><b>${t("Theme")}</b></div><div class="seg" id="theme"><button data-v="dark" class="${s.profile.theme === "dark" ? "on" : ""}">${icon("moon", 14)} ${t("Dark")}</button><button data-v="light" class="${s.profile.theme === "light" ? "on" : ""}">${icon("sun", 14)} ${t("Light")}</button></div></div>
          <div class="set-row"><div><b>Tutor answer language</b><small>Arabic, French or English</small></div>
            <select class="select" id="tlang" style="width:180px">${[["auto", "Same as my question"], ["en", "English"], ["fr", "Français"], ["ar", "العربية"]].map(([v, l]) => `<option value="${v}" ${s.settings.tutorLang === v ? "selected" : ""}>${l}</option>`).join("")}</select></div>
        </div>

        <div class="card glow">
          <div class="card-head">${icon("sparkles")}<h3>AI connection · Claude</h3><span class="right">${NL.ai.online() ? `<span class="pill pill-on"><i class="dot"></i>Connected</span>` : `<span class="pill pill-off">Offline engine</span>`}</span></div>
          ${NL.ai.backend() === "claude" ? `<div class="callout" style="margin:0 0 14px">${icon("check")}<div><b>Claude is built in here — no API key needed.</b> The tutor, AI-generated exams and materials, note transcription and Sami all run on Claude through your claude.ai account. The key below is only for running NeuroLearn on your own computer.</div></div>` : ""}
          ${NL.fb && NL.fb.enabled ? `<div class="callout ${NL.fb.geminiReady ? "" : "warn"}" style="margin:0 0 14px">${icon(NL.fb.geminiReady ? "check" : "bulb")}<div><b>${NL.fb.geminiReady ? "Free AI is on (Google Gemini)" : "Free AI isn't activated on this site yet"}</b><br/>Without a Claude key, the tutor and the AI features use Google Gemini for free. If you add your own Claude key below, Claude is used instead. Gemini's free service may use conversations to improve Google's products — don't share personal information with the tutor.</div></div>` : ""}
          <p class="muted" style="font-size:13px;margin-bottom:12px">Without a key NeuroLearn still works fully offline (lessons, library search, extractive summaries, flashcards, exams). Add a Claude API key to unlock the full tutor, AI-generated materials and exams, note transcription and Sami in Reverse Learning.</p>
          <label class="field"><span>Anthropic API key</span>
            <div class="key-input"><input class="input" id="key" type="password" placeholder="sk-ant-…" value="${esc(s.settings.apiKey)}" autocomplete="off"/><button class="icon-btn" id="eye" title="Show">${icon("search", 15)}</button></div></label>
          <label class="field"><span>Model</span><select class="select" id="model">
            ${[["claude-opus-5-5", "Claude Opus 5.5 — best quality (default)"], ["claude-sonnet-5-5", "Claude Sonnet 5.5 — faster, lower cost"], ["claude-haiku-5-5", "Claude Haiku 5.5 — fastest, cheapest"]].map(([v, l]) => `<option value="${v}" ${s.settings.model === v ? "selected" : ""}>${l}</option>`).join("")}</select></label>
          <div class="row"><button class="btn primary" id="savekey">${icon("check", 15)} ${t("Save")}</button><button class="btn ghost" id="test">${icon("zap", 15)} Test connection</button>${s.settings.apiKey ? `<button class="btn danger" id="rmkey">${t("Delete")} key</button>` : ""}</div>
          <div id="testout" style="margin-top:10px"></div>
          <div class="callout" style="margin-top:14px">${icon("lock")}<div>The key is stored only in this browser and is sent only to <b>api.anthropic.com</b>. Create one at console.anthropic.com → API keys. Treat it like a password: don't use this on a shared computer.</div></div>
        </div>

        <div class="card">
          <div class="card-head">${icon("lock")}<h3>${t("Privacy & data")}</h3></div>
          <div class="set-row"><div><b>${t("Export data")}</b><small>Everything, including your library, as one JSON file</small></div><button class="btn ghost" id="export">${icon("download", 15)} Export</button></div>
          <div class="set-row"><div><b>Import data</b><small>Restore from an export</small></div><label class="btn ghost">${icon("upload", 15)} Import<input type="file" id="import" accept=".json" hidden/></label></div>
          <div class="set-row"><div><b>Reset progress</b><small>Clear your twin, exams, mistakes, cards and plan. Documents and settings are kept.</small></div><button class="btn ghost" id="fresh">${icon("reset", 15)} Reset</button></div>
          <div class="set-row"><div><b style="color:var(--bad)">Delete account</b><small>Profile, progress, chats and documents — permanently</small></div><a class="btn danger" href="#/account">${icon("trash", 15)} Manage</a></div>
        </div>

        <div class="card">
          <div class="card-head">${icon("wifiOff")}<h3>${t("Offline mode & install")}</h3></div>
          <p class="muted" style="font-size:13px">NeuroLearn is a Progressive Web App: lessons, your library, flashcards, exams, the planner and the Focus Room keep working without internet — useful where connectivity is unreliable. Progress is saved locally and is always available.</p>
          <div class="list" style="margin-top:12px">
            <div class="li"><span class="ico">${icon("download")}</span><div class="grow"><b>Install as an app</b><small>In Chrome or Edge: the install icon in the address bar, or menu → “Install NeuroLearn”.</small></div></div>
            <div class="li"><span class="ico">${navigator.onLine ? icon("globe") : icon("wifiOff")}</span><div class="grow"><b>${navigator.onLine ? "Online" : "Offline right now"}</b><small>${"serviceWorker" in navigator && navigator.serviceWorker.controller ? "Offline cache active" : "Offline cache activates after the first load over http://localhost"}</small></div></div>
          </div>
          <div class="divider"></div>
          <p style="font-weight:700">“Don't just teach students what to learn. Teach them how to learn.”</p>
          <p class="muted" style="font-size:13px;margin-top:4px">لا تعلّم الطلاب ماذا يتعلمون فحسب، بل علّمهم كيف يتعلمون.</p>
        </div>
      </section>`;

      const $ = (q) => root.querySelector(q);
      $("#lang").onclick = (e) => { const b = e.target.closest("[data-v]"); if (b) { s.profile.lang = b.dataset.v; store.commit(); NL.rerender(); } };
      root.querySelector(".accent-picker").onclick = (e) => { const b = e.target.closest("[data-accent]"); if (!b) return; s.profile.accent = b.dataset.accent; store.commit(); NL.rerender(); NL.toast("Colours updated ✦", "success"); };
      $("#theme").onclick = (e) => { const b = e.target.closest("[data-v]"); if (b) { s.profile.theme = b.dataset.v; store.commit(); NL.rerender(); } };
      $("#tlang").onchange = (e) => { s.settings.tutorLang = e.target.value; store.commit(); };
      $("#eye").onclick = () => { const k = $("#key"); k.type = k.type === "password" ? "text" : "password"; };
      $("#model").onchange = (e) => { s.settings.model = e.target.value; store.commit(); NL.refresh(); };
      $("#savekey").onclick = () => { s.settings.apiKey = $("#key").value.trim(); store.commit(); NL.rerender(); NL.toast(s.settings.apiKey ? "API key saved on this device" : "API key removed", "success"); };
      $("#rmkey")?.addEventListener("click", () => { s.settings.apiKey = ""; store.commit(); NL.rerender(); });
      $("#test").onclick = async (e) => {
        const k = $("#key").value.trim(); if (!k) return NL.toast("Enter a key first", "info");
        s.settings.apiKey = k; store.commit();
        const out = $("#testout"); e.currentTarget.disabled = true; out.innerHTML = `<span class="typing"><i></i><i></i><i></i></span>`;
        try { const r = await NL.ai.test(); out.innerHTML = `<div class="callout">${icon("check")}<div><b>Connected.</b> ${esc(r)}</div></div>`; NL.refresh(); }
        catch (err) { out.innerHTML = `<div class="callout warn">${icon("mistake")}<div>${esc(err.message)}</div></div>`; }
        e.currentTarget.disabled = false;
      };
      $("#export").onclick = async () => {
        const blob = new Blob([JSON.stringify({ app: "NeuroLearn", version: 1, exported: new Date().toISOString(), state: { ...s, settings: { ...s.settings, apiKey: "" }, groups: [] }, docs: await NL.docs.all() }, null, 1)], { type: "application/json" });
        const filename = `neurolearn-backup-${NL.date.today()}.json`;
        const dl = await window.claude?.use?.("downloads").catch(() => null);
        if (dl) {
          try { await dl.save({ filename, data: blob }); NL.toast("Backup saved (your API key is not included)", "success"); }
          catch (err) { NL.toast("Download cancelled", "info"); }
          return;
        }
        const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = filename; a.click(); URL.revokeObjectURL(a.href);
        NL.toast("Backup downloaded (your API key is not included)", "success");
      };
      $("#import").onchange = async (e) => {
        try {
          const j = JSON.parse(await e.target.files[0].text());
          if (j.app !== "NeuroLearn" || !j.state) throw new Error("This isn't a NeuroLearn backup");
          if (!(await NL.confirm("Restore this backup?", "Your current progress in this account will be replaced by the backup. Your sign-in, groups and API key are kept.", "Restore"))) return;
          const cur = store.state, next = store.normalize(j.state);
          next.settings.apiKey = cur.settings.apiKey; next.groups = cur.groups;
          next.profile = { ...next.profile, memberId: cur.profile.memberId, created: cur.profile.created, onboarded: true };
          store.state = next;
          await NL.docs.clear(); for (const d of j.docs || []) { delete d.owner; await NL.docs.put(d); }
          store.commit(); NL.rerender(); NL.toast("Data restored", "success");
        } catch (err) { NL.toast(err.message, "danger"); }
      };
      const keepPrefs = (fn) => { const p = { ...s.profile }, st = { ...s.settings }; fn(); Object.assign(store.state.profile, p); Object.assign(store.state.settings, st); store.commit(); NL.rerender(); };
      $("#fresh").onclick = async () => { if (await NL.confirm("Reset progress?", "Your learning twin, exams, mistakes, flashcard progress and plan will be cleared. Your documents and settings are kept.", "Reset")) keepPrefs(() => store.reset()); };
    },
  };
})();
