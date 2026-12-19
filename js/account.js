/* NeuroLearn — accounts: sign up, sign in, sessions, import of progress saved before accounts existed.
   Two kinds of account:
   • Claude account (on claude.ai): saved privately for the signed-in person and synced across devices.
   • Device account: saved in this browser; the password is hashed (PBKDF2-SHA-256) and never leaves the device. */
(function () {
  const NL = window.NL;
  const { esc, icon, store } = NL;
  const t = (s) => NL.t(s);

  const REG = "neurolearn.accounts";
  const SESSION = "neurolearn.session";
  const COLORS = ["#8b7bff", "#22d3ee", "#f472b6", "#34d399", "#fb923c", "#fbbf24", "#60a5fa", "#f87171"];
  const FIELDS = ["Computer Science", "Software Engineering", "Networks & Telecommunications", "Information Systems", "Mathematics", "Data Science", "Electrical Engineering", "Business & Management", "Languages", "Medicine", "Other"];
  const LEVELS = [["hs", "High school"], ["l1", "Bachelor · year 1"], ["l2", "Bachelor · year 2"], ["l3", "Bachelor · year 3"], ["m", "Master"], ["phd", "PhD"], ["other", "Other / self-learner"]];

  // ---------- helpers
  const b64e = (u8) => btoa(String.fromCharCode(...u8));
  const b64d = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
  const rid = (n = 12) => { const a = new Uint8Array(n); crypto.getRandomValues(a); return Array.from(a, (x) => "abcdefghijklmnopqrstuvwxyz0123456789"[x % 36]).join(""); };
  const initials = (name) => (name || "?").trim().split(/\s+/).slice(0, 2).map((w) => w[0]).join("").toUpperCase() || "?";
  NL.avatar = (p, size = 36) => `<span class="avatar" style="width:${size}px;height:${size}px;font-size:${Math.round(size * 0.4)}px;background:${/^#[0-9a-f]{6}$/i.test(p?.color || "") ? p.color : COLORS[0]}">${esc(initials(p?.name))}</span>`;
  NL.avatarColors = COLORS; NL.studyFields = FIELDS; NL.studyLevels = LEVELS;

  async function hashPw(pw, salt, iter = 150000) {
    if (!crypto.subtle) throw new Error("Secure connection required to protect passwords (open NeuroLearn over https or localhost).");
    const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(pw), "PBKDF2", false, ["deriveBits"]);
    const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: b64d(salt), iterations: iter }, key, 256);
    return b64e(new Uint8Array(bits));
  }
  const safeEq = (a, b) => { if (a.length !== b.length) return false; let r = 0; for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i); return r === 0; };
  function pwStrength(pw) {
    let s = 0; if (pw.length >= 8) s++; if (pw.length >= 12) s++; if (/[a-z]/.test(pw) && /[A-Z]/.test(pw)) s++; if (/\d/.test(pw)) s++; if (/[^a-zA-Z0-9]/.test(pw)) s++;
    return Math.min(4, s);
  }

  // ---------- device account registry
  const registry = {
    all() { try { return JSON.parse(localStorage.getItem(REG)) || []; } catch (e) { return []; } },
    save(list) { localStorage.setItem(REG, JSON.stringify(list)); },
    get(id) { return registry.all().find((a) => a.id === id); },
    update(id, patch) { const l = registry.all(); const a = l.find((x) => x.id === id); if (a) Object.assign(a, patch); registry.save(l); return a; },
    remove(id) { registry.save(registry.all().filter((a) => a.id !== id)); localStorage.removeItem("neurolearn.acct." + id); },
  };
  const localBackend = (id) => ({ kind: "local", save(state) { localStorage.setItem("neurolearn.acct." + id, JSON.stringify(state)); } });

  function session() { try { return JSON.parse(sessionStorage.getItem(SESSION) || localStorage.getItem(SESSION) || "null"); } catch (e) { return null; } }
  function setSession(s, remember) {
    sessionStorage.removeItem(SESSION); localStorage.removeItem(SESSION);
    if (s) (remember ? localStorage : sessionStorage).setItem(SESSION, JSON.stringify(s));
  }

  // ---------- legacy progress (saved before accounts)
  function legacyInfo() {
    if (localStorage.getItem("neurolearn.legacy.imported")) return null;
    const l = store.readLegacy(); if (!l) return null;
    const answers = Object.values(l.state.mastery || {}).reduce((a, m) => a + (m.attempts || 0), 0);
    return { ...l, answers, exams: (l.state.exams || []).length, name: l.state.profile?.name || "" };
  }

  /** NeuroLearn on its own website: real online accounts through Firebase */
  const FBM = () => !!(NL.fb && NL.fb.enabled);

  // ---------- the account in use
  const account = {
    current: null, // { mode, id, ... }
    registry, hashPw, pwStrength, COLORS,

    async open(mode, state, meta) {
      NL.docs.owner = mode === "cloud" ? NL.cloud.ownerKey() : meta.id;
      NL.docs.reset();
      NL.docs.sync = mode === "cloud" ? NL.cloud.library : null;
      if (mode === "cloud") {
        const key = localStorage.getItem("neurolearn.cloudkey." + NL.cloud.uid) || "";
        state.settings = Object.assign({}, state.settings, { apiKey: key });
        store.open(state, NL.cloud.backend);
        NL.cloud.onRemote = NL.debounce(() => { NL.toast("Synced changes from another device", "info"); NL.rerender(); }, 400);
        NL.cloud.library.pull().then(() => NL.docs.reset());
      } else {
        store.open(state, localBackend(meta.id));
        registry.update(meta.id, { lastLogin: Date.now(), name: store.state.profile.name, color: store.state.profile.color });
      }
      if (!store.state.profile.memberId) store.state.profile.memberId = rid(14);
      account.current = { mode, id: meta.id, username: meta.username || "" };
      store.flush();
      document.body.classList.remove("signed-out");
      document.getElementById("auth").hidden = true;
      NL.enterApp();
    },

    signOut() {
      store.flush();
      if (account.current?.mode === "cloud") {
        if (FBM()) { NL.cloud.reset(); NL.fb.signOut(); cloudState = "unknown"; cloudLoaded = null; }
        else { sessionStorage.setItem("neurolearn.cloud.out", "1"); NL.cloud.stop(); }
      }
      setSession(null);
      store.close(); account.current = null; NL.docs.owner = null; NL.docs.sync = null; NL.docs.reset();
      NL.leaveApp && NL.leaveApp();
      history.replaceState(null, "", location.pathname + location.search);
      showAuth("signin");
    },

    async changePassword(oldPw, newPw) {
      if (account.current?.mode === "cloud" && FBM()) {
        if (newPw.length < 8) throw new Error("Use at least 8 characters");
        return NL.fb.changePassword(oldPw, newPw);
      }
      const a = registry.get(account.current.id);
      if (a.pw) { const h = await hashPw(oldPw, a.pw.salt, a.pw.iter); if (!safeEq(h, a.pw.hash)) throw new Error("Current password is incorrect"); }
      if (newPw.length < 8) throw new Error("Use at least 8 characters");
      const salt = b64e(crypto.getRandomValues(new Uint8Array(16)));
      registry.update(a.id, { pw: { salt, iter: 150000, hash: await hashPw(newPw, salt) } });
    },

    async deleteAccount() {
      const cur = account.current; if (!cur) return;
      await NL.docs.clear();
      if (cur.mode === "cloud") {
        NL.cloud.stop(); await NL.cloud.deleteAll(); localStorage.removeItem("neurolearn.cloudkey." + NL.cloud.uid);
        if (FBM()) {
          try { await NL.fb.deleteUser(); }
          catch (e) { NL.toast("Your data was deleted. To also remove your sign-in, sign in again and delete the account once more.", "info", 8000); NL.fb.signOut(); }
          NL.cloud.reset(); cloudState = "unknown"; cloudLoaded = null;
        }
      }
      else registry.remove(cur.id);
      setSession(null); store.close(); account.current = null;
      NL.leaveApp && NL.leaveApp();
      showAuth(registry.all().length ? "signin" : "signup");
      NL.toast("Account deleted", "success");
    },

    rename(username) {
      if (account.current?.mode !== "local") return;
      const u = username.trim().toLowerCase();
      if (!/^[a-z0-9._-]{3,24}$/.test(u)) throw new Error("Username: 3–24 letters, digits, dot, dash or underscore");
      if (registry.all().some((a) => a.id !== account.current.id && a.username === u)) throw new Error("That username is taken on this device");
      registry.update(account.current.id, { username: u }); account.current.username = u;
    },
  };
  NL.account = account;

  // ---------- auth screen
  let cloudState = "unknown"; // unknown | none | exists | unavailable
  let cloudProfile = null;
  let fails = 0, lockUntil = 0;

  function brandPanel() {
    const feats = [["chat", "AI tutor in Arabic, French & English", "Built on Claude, grounded in your own course files"],
      ["radar", "Your Digital Learning Twin", "Mastery estimated from your real answers — nothing invented"],
      ["users", "Study groups", "Group chat, leaderboards and quiz challenges with classmates"],
      ["cards", "Memory engine & exam simulator", "Spaced repetition, timed exams, a mistake notebook"]];
    return `<section class="auth-brand">
      <div class="brand"><span class="logo" data-logo="44">${NL.fun.logo(44)}</span><span class="brand-text"><b class="wordmark">Neuro<span>Learn</span></b><small>intelligent student workspace</small></span></div>
      <div class="auth-hero">
        <h1>Learn smarter.<br/><span class="grad-text">Together.</span></h1>
        <p>One workspace for everything you study — and a model of what you know that improves every time you practise.</p>
        <div class="auth-feats">${feats.map(([ic, a, b]) => `<div class="auth-feat"><span class="ico">${icon(ic)}</span><div><b>${a}</b><small>${b}</small></div></div>`).join("")}</div>
      </div>
      <p class="auth-quote">“Don't just teach students what to learn. Teach them how to learn.”<br/><span dir="rtl">لا تعلّم الطلاب ماذا يتعلمون فحسب، بل علّمهم كيف يتعلمون.</span></p>
    </section>`;
  }

  function showAuth(tab) {
    const root = document.getElementById("auth");
    document.body.classList.add("signed-out");
    root.hidden = false;
    root.innerHTML = `<div class="auth">${brandPanel()}<section class="auth-panel"><div class="auth-card card" id="auth-card"></div>
      <div class="auth-foot"><div class="lang-switch" id="auth-lang">${NL.languages.map((l) => `<button data-l="${l.id}" class="${document.documentElement.lang === l.id ? "on" : ""}">${l.id.toUpperCase()}</button>`).join("")}</div>
      <button class="icon-btn" id="auth-theme" aria-label="Theme">${icon(document.documentElement.dataset.theme === "dark" ? "sun" : "moon")}</button></div></section></div>`;
    root.querySelector("#auth-lang").onclick = (e) => { const b = e.target.closest("[data-l]"); if (!b) return; setPrefs({ lang: b.dataset.l }); showAuth(tab); };
    root.querySelector("#auth-theme").onclick = () => { setPrefs({ theme: document.documentElement.dataset.theme === "dark" ? "light" : "dark" }); showAuth(tab); };
    if (tab === "loading") return renderLoading();
    tab === "signup" ? renderSignUp() : renderSignIn();
  }

  /** language/theme before sign-in (remembered on this device, copied into a new account) */
  function prefs() { try { return Object.assign({ lang: "en", theme: "dark", accent: "violet" }, JSON.parse(localStorage.getItem("neurolearn.prefs") || "{}")); } catch (e) { return { lang: "en", theme: "dark" }; } }
  function setPrefs(p) {
    const v = Object.assign(prefs(), p); localStorage.setItem("neurolearn.prefs", JSON.stringify(v));
    NL.fun.applyAccent(v.accent);
    document.documentElement.dataset.theme = v.theme; document.documentElement.lang = v.lang; document.documentElement.dir = v.lang === "ar" ? "rtl" : "ltr";
  }

  function renderLoading(msg = "Signing you in…") {
    document.getElementById("auth-card").innerHTML = `<div class="auth-loading"><span class="spinner"></span><b>${msg}</b><small>Looking for your NeuroLearn account</small></div>`;
  }

  const card = () => document.getElementById("auth-card");
  const tabs = (on) => `<div class="seg auth-tabs"><button data-tab="signin" class="${on === "signin" ? "on" : ""}">Sign in</button><button data-tab="signup" class="${on === "signup" ? "on" : ""}">Create account</button></div>`;
  const bindTabs = () => card().querySelector(".auth-tabs").onclick = (e) => { const b = e.target.closest("[data-tab]"); if (b) b.dataset.tab === "signup" ? renderSignUp() : renderSignIn(); };
  const errBox = (msg) => `<div class="callout warn auth-err">${icon("mistake")}<div>${esc(msg)}</div></div>`;

  const googleBtn = (label) => `<button class="btn block google-btn" id="google" type="button"><svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg> ${label}</button>`;

  /** after Firebase sign-in: open the account, or finish creating it */
  async function afterFb() {
    renderLoading();
    NL.cloud.reset();
    if (!(await NL.cloud.init())) return showAuth("signin");
    try {
      const r = await NL.cloud.load();
      if (r.exists) { cloudState = "exists"; cloudLoaded = r.state; cloudProfile = r.state.profile; return enterCloud(); }
      NL.cloud.stop();
      cloudState = "none"; renderSignUp("complete");
    } catch (e) {
      showAuth("signin");
      card().querySelector("#err").innerHTML = errBox(/permission/i.test(String(e && (e.code || e.message))) ? "The NeuroLearn database isn't ready yet (security rules). Please try again later." : "Couldn't load your account. Check your connection and try again.");
    }
  }
  function bindGoogle() {
    card().querySelector("#google")?.addEventListener("click", async (e) => {
      const b = e.currentTarget; b.disabled = true;
      try { await NL.fb.google(); await afterFb(); }
      catch (ex) { b.disabled = false; const box = card().querySelector("#err"); if (box) box.innerHTML = errBox(ex.message); }
    });
  }

  function renderSignIn(prefill) {
    const list = registry.all().sort((a, b) => (b.lastLogin || 0) - (a.lastLogin || 0));
    const claudeBtn = FBM() ? googleBtn("Continue with Google") : cloudState === "exists"
      ? `<button class="auth-acct cloud" id="cloud-go" type="button">${NL.avatar(cloudProfile, 42)}<div class="grow"><b>Continue as ${esc(cloudProfile?.name || "you")}</b><small>${icon("sparkles", 12)} Claude account${cloudProfile?.email ? " · " + esc(cloudProfile.email) : ""}</small></div>${icon("arrow", 18)}</button>`
      : cloudState === "none" ? `<button class="btn claude block" id="cloud-new" type="button">${icon("sparkles", 16)} Continue with Claude</button>` : "";
    card().innerHTML = `${tabs("signin")}
      <h2>Welcome back</h2><p class="muted">Sign in to pick up exactly where you left off.</p>
      ${claudeBtn}${claudeBtn ? `<div class="auth-or"><span>or sign in with email</span></div>` : ""}
      <form id="login" class="auth-form" novalidate>
        <label class="field"><span>Email or username</span><input class="input" name="ident" autocomplete="username" placeholder="you@example.com" value="${esc(prefill || "")}"/></label>
        <div class="field"><span class="row between"><span>Password</span><button type="button" class="linkish sm" id="forgot">Forgot password?</button></span>
          <div class="key-input"><input class="input" type="password" name="pw" autocomplete="current-password" placeholder="••••••••"/><button type="button" class="icon-btn" id="eye" title="Show">${icon("search", 15)}</button></div></div>
        <label class="check-row"><input type="checkbox" name="remember" checked/> Keep me signed in on this device</label>
        <div id="err"></div>
        <button class="btn primary block" type="submit">Sign in ${icon("arrow", 16)}</button>
      </form>
      ${list.length ? `<div class="auth-label" style="margin-top:20px">Accounts on this device</div><div class="auth-chips">${list.slice(0, 6).map((a) => `<button type="button" class="auth-chip" data-id="${esc(a.id)}">${NL.avatar(a, 26)}<span>${esc(a.name)}</span></button>`).join("")}</div>` : ""}
      <p class="auth-fine">New to NeuroLearn? <button type="button" class="linkish" id="to-up">Create a free account</button></p>`;
    bindTabs(); if (FBM()) bindGoogle();
    const f = card().querySelector("#login");
    card().querySelector("#to-up").onclick = () => renderSignUp();
    card().querySelector("#cloud-go")?.addEventListener("click", () => { sessionStorage.removeItem("neurolearn.cloud.out"); enterCloud(); });
    card().querySelector("#cloud-new")?.addEventListener("click", () => renderSignUp("cloud"));
    card().querySelectorAll(".auth-chip").forEach((b) => b.onclick = () => { const a = registry.get(b.dataset.id); f.ident.value = a.email || a.username; card().querySelectorAll(".auth-chip").forEach((x) => x.classList.toggle("on", x === b)); f.pw.focus(); });
    f.querySelector("#eye").onclick = () => { f.pw.type = f.pw.type === "password" ? "text" : "password"; };
    f.querySelector("#forgot").onclick = () => FBM() ? forgotOnline(f.ident.value.trim()) : NL.modal({ title: icon("lock") + " Forgot your password?", body: `<p class="muted">For your privacy, device-account passwords are protected on this device only and are never sent anywhere, so they can't be reset by email. If you exported a backup, create a new account and restore it from <b>Settings → Import</b>.</p><p class="muted" style="margin-top:10px">Tip: on claude.ai, choose <b>Continue with Claude</b> — no password to remember, and your progress syncs on all your devices.</p>`, actions: [{ label: "Got it", kind: "primary" }] });
    setTimeout(() => (f.ident.value ? f.pw : f.ident).focus(), 30);
    f.onsubmit = async (e) => {
      e.preventDefault();
      const err = f.querySelector("#err"); err.innerHTML = "";
      const id = f.ident.value.trim().toLowerCase();
      if (!id) { err.innerHTML = errBox("Enter your email or username."); return f.ident.focus(); }
      if (Date.now() < lockUntil) { err.innerHTML = errBox(`Too many attempts. Try again in ${Math.ceil((lockUntil - Date.now()) / 1000)} s.`); return; }
      const a = registry.all().find((x) => x.username === id || (x.email || "").toLowerCase() === id);
      const btn = f.querySelector("[type=submit]"); btn.disabled = true;
      if (!a && FBM()) {
        // an online account (the email isn't a device account on this browser)
        if (!id.includes("@")) { err.innerHTML = errBox("Sign in with your email address."); btn.disabled = false; return f.ident.focus(); }
        if (!f.pw.value) { err.innerHTML = errBox("Enter your password."); btn.disabled = false; return f.pw.focus(); }
        try { await NL.fb.signIn(id, f.pw.value); }
        catch (ex) { err.innerHTML = errBox(ex.message); btn.disabled = false; return f.pw.select(); }
        return afterFb();
      }
      try {
        let ok = !!a && !a.pw;
        if (a && a.pw) ok = safeEq(await hashPw(f.pw.value, a.pw.salt, a.pw.iter), a.pw.hash);
        if (!ok) {
          fails++; if (fails >= 5) { lockUntil = Date.now() + 30000; fails = 0; }
          err.innerHTML = errBox(a ? "Incorrect password." : "No account with this email or username on this device. Check the spelling, or create an account.");
          btn.disabled = false; (a ? f.pw : f.ident).select(); return;
        }
      } catch (ex) { err.innerHTML = errBox(ex.message); btn.disabled = false; return; }
      fails = 0;
      setSession({ mode: "local", id: a.id }, f.remember.checked);
      openLocal(a);
    };
  }

  function forgotOnline(email) {
    const m = NL.modal({
      title: icon("lock") + " Reset your password",
      body: `<p class="muted">Enter the email of your NeuroLearn account. We'll send you a link to choose a new password.</p>
        <label class="field" style="margin-top:12px"><span>Email</span><input class="input" type="email" id="rst" value="${esc(email.includes("@") ? email : "")}" placeholder="you@example.com"/></label>`,
      actions: [{ label: "Cancel" }, { label: "Send the link", kind: "primary", onClick: async () => {
        const v = (document.getElementById("rst")?.value || "").trim();
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v)) { NL.toast("Enter a valid email address", "danger"); return false; }
        try { await NL.fb.reset(v); NL.toast("If an account exists for this email, a reset link is on its way. Check your inbox (and spam).", "success", 7000); }
        catch (ex) { NL.toast(ex.message, "danger"); return false; }
      } }],
    });
    return m;
  }

  function openLocal(a) {
    let st = null;
    try { st = JSON.parse(localStorage.getItem("neurolearn.acct." + a.id) || "null"); } catch (e) { /* corrupt */ }
    if (!st) { st = store.seedState(); Object.assign(st.profile, { name: a.name, color: a.color, onboarded: true }); }
    account.open("local", st, a);
  }

  function renderSignUp(pref) {
    const p = prefs(), leg = legacyInfo();
    const fbm = FBM(), complete = fbm && pref === "complete" && !!NL.fb.user;
    const canCloud = fbm || cloudState === "none";
    const claudeMe = complete ? { name: NL.fb.user.displayName || "", email: NL.fb.user.email || "" } : NL.cloud.me || {};
    card().innerHTML = `${tabs("signup")}
      <h2>${complete ? "Finish your profile" : "Create your account"}</h2><p class="muted">${complete ? "One last step — tell classmates who you are." : "Free, private, and ready in under a minute."}</p>
      ${fbm && !complete ? `${googleBtn("Sign up with Google")}<div class="auth-or"><span>or with your email</span></div>` : ""}
      <form id="signup" class="auth-form" novalidate>
        ${canCloud && !complete ? `<div class="auth-label">Where should we keep your account?</div>
        <div class="auth-where" id="where">
          ${fbm ? `<button type="button" data-w="cloud" class="${pref !== "local" ? "on" : ""}"><b>${icon("globe", 15)} Online account</b><small>Synced on all your devices · groups with everyone</small></button>`
          : `<button type="button" data-w="cloud" class="${pref !== "local" ? "on" : ""}"><b>${icon("sparkles", 15)} My Claude account</b><small>Synced on all your devices · no password needed</small></button>`}
          <button type="button" data-w="local" class="${pref === "local" ? "on" : ""}"><b>${icon("lock", 15)} This device only</b><small>Username & password · works offline</small></button>
        </div>` : ""}
        <div class="grid g-2" style="gap:12px">
          <label class="field"><span>Full name</span><input class="input" name="name" maxlength="40" autocomplete="name" placeholder="e.g. Amina Benali" value="${esc(canCloud ? claudeMe.name || "" : "")}" required/></label>
          <label class="field"><span><span class="cloud-only">${fbm ? "Email" : "Your Claude email"}</span><span class="local-only">Email</span></span><input class="input" type="email" name="email" maxlength="80" autocomplete="email" placeholder="you@example.com" value="${esc(canCloud ? claudeMe.email || "" : "")}" ${complete ? "readonly" : ""} required/></label>
        </div>
        <label class="field local-only"><span>Username</span><input class="input" name="username" maxlength="24" autocomplete="username" placeholder="amina.b" required/></label>
        <div class="grid g-2 pw-only" style="gap:12px">
          <label class="field"><span>Password</span><input class="input" type="password" name="pw" autocomplete="new-password" placeholder="At least 8 characters" required/>
            <div class="pw-meter" id="meter"><i></i><i></i><i></i><i></i></div></label>
          <label class="field"><span>Confirm password</span><input class="input" type="password" name="pw2" autocomplete="new-password" required/></label>
        </div>
        <div class="grid g-2" style="gap:12px">
          <label class="field"><span>Field of study</span><input class="input" name="field" list="fields" placeholder="Computer Science"/><datalist id="fields">${FIELDS.map((f) => `<option value="${esc(f)}">`).join("")}</datalist></label>
          <label class="field"><span>Level</span><select class="select" name="level">${LEVELS.map(([v, l]) => `<option value="${v}" ${v === "l2" ? "selected" : ""}>${l}</option>`).join("")}</select></label>
        </div>
        <div class="grid g-2" style="gap:12px">
          <label class="field"><span>Daily study goal</span><select class="select" name="goal">${[1, 2, 3, 4, 5, 6].map((h) => `<option value="${h}" ${h === 2 ? "selected" : ""}>${h} hour${h > 1 ? "s" : ""} a day</option>`).join("")}</select></label>
          <div class="field"><span>Avatar colour</span><div class="swatches" id="sw">${COLORS.map((c, i) => `<button type="button" data-c="${c}" class="${i === 0 ? "on" : ""}" style="background:${c}" aria-label="Colour ${i + 1}"></button>`).join("")}</div></div>
        </div>
        <div class="field"><span>App colours — pick your vibe</span>${NL.fun.accentPicker(p.accent)}</div>
        ${leg ? `<label class="check-row callout" style="margin:4px 0 12px"><input type="checkbox" name="legacy" checked/> <span><b>Bring my existing progress</b><br/><small class="muted">We found progress saved on this device before accounts existed${leg.answers ? ` — ${leg.answers} answers` : ""}${leg.exams ? `, ${leg.exams} exams` : ""}. It will be moved into your new account.</small></span></label>` : ""}
        <label class="check-row local-only"><input type="checkbox" name="remember" checked/> Keep me signed in on this device</label>
        <div id="err"></div>
        <button class="btn primary block" type="submit">Create account ${icon("arrow", 16)}</button>
        <p class="faint auth-fine" id="fine"></p>
      </form>`;
    bindTabs(); if (fbm && !complete) bindGoogle();
    const f = card().querySelector("#signup");
    let where = canCloud && pref !== "local" ? "cloud" : "local", color = COLORS[0];
    const fine = () => {
      f.querySelectorAll(".local-only").forEach((x) => (x.style.display = where === "local" ? "" : "none"));
      f.querySelectorAll(".pw-only").forEach((x) => (x.style.display = where === "local" || (fbm && !complete) ? "" : "none"));
      f.querySelectorAll(".cloud-only").forEach((x) => (x.style.display = where === "cloud" ? "" : "none"));
      f.querySelector("#fine").textContent = where === "cloud" && fbm
        ? "Your account works on every device. Your progress is private to you — classmates only see what you share in study groups (name, major, level, group scores)."
        : where === "cloud"
        ? "Your account is linked to the Claude account you're signed in with. Your progress is private to you — other people using NeuroLearn can't see it."
        : "Your account and progress are stored in this browser only. Your password never leaves this device. Export a backup from Settings from time to time.";
    };
    fine();
    f.querySelector("#where")?.addEventListener("click", (e) => { const b = e.target.closest("[data-w]"); if (!b) return; where = b.dataset.w; f.querySelectorAll("#where button").forEach((x) => x.classList.toggle("on", x === b)); fine(); });
    f.querySelector(".accent-picker").onclick = (e) => { const b = e.target.closest("[data-accent]"); if (!b) return; setPrefs({ accent: b.dataset.accent }); f.querySelectorAll(".accent-picker button").forEach((x) => x.classList.toggle("on", x === b)); };
    f.querySelector("#sw").onclick = (e) => { const b = e.target.closest("[data-c]"); if (!b) return; color = b.dataset.c; f.querySelectorAll("#sw button").forEach((x) => x.classList.toggle("on", x === b)); };
    f.pw.oninput = () => { const s = pwStrength(f.pw.value); f.querySelectorAll("#meter i").forEach((x, i) => (x.className = i < s ? "s" + s : "")); };
    const slug = (v) => v.trim().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/\s+/g, ".").replace(/[^a-z0-9._-]/g, "").slice(0, 24);
    f.name.oninput = () => { if (!f.username.dataset.touched) f.username.value = slug(f.name.value); };
    f.email.oninput = () => { if (!f.username.dataset.touched && f.email.value.includes("@")) f.username.value = slug(f.email.value.split("@")[0]); };
    f.username.oninput = () => (f.username.dataset.touched = "1");
    setTimeout(() => f.name.focus(), 30);

    f.onsubmit = async (e) => {
      e.preventDefault();
      const err = f.querySelector("#err"), btn = f.querySelector("[type=submit]");
      const fail = (m, el) => { err.innerHTML = errBox(m); el?.focus(); };
      err.innerHTML = "";
      const name = f.name.value.trim();
      if (name.length < 2) return fail("Please enter your name.", f.name);
      const email = f.email.value.trim().toLowerCase();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return fail(where === "cloud" ? "Enter the email address of your Claude account." : "Enter a valid email address.", f.email);
      let username = "", pw = null;
      if (where === "cloud" && fbm && !complete) {
        if (f.pw.value.length < 8) return fail("Your password needs at least 8 characters.", f.pw);
        if (f.pw.value !== f.pw2.value) return fail("The two passwords don't match.", f.pw2);
      }
      if (where === "local") {
        username = f.username.value.trim().toLowerCase();
        if (!/^[a-z0-9._-]{3,24}$/.test(username)) return fail("Username: 3–24 characters — letters, digits, dot, dash or underscore.", f.username);
        if (registry.all().some((a) => a.username === username)) return fail("That username already exists on this device. Choose another or sign in.", f.username);
        if (registry.all().some((a) => (a.email || "").toLowerCase() === email)) return fail("An account with this email already exists on this device — sign in instead.", f.email);
        if (f.pw.value.length < 8) return fail("Your password needs at least 8 characters.", f.pw);
        if (f.pw.value !== f.pw2.value) return fail("The two passwords don't match.", f.pw2);
      }
      btn.disabled = true; btn.innerHTML = `<span class="spinner sm"></span> Creating your account…`;
      try {
        // starting state: imported progress or a fresh twin
        let st = store.seedState();
        const useLegacy = leg && f.legacy?.checked;
        if (useLegacy) st = store.normalize(JSON.parse(JSON.stringify(leg.state)));
        Object.assign(st.profile, {
          name, email, color, field: f.field.value.trim().slice(0, 60), level: f.level.value, goal: +f.goal.value,
          lang: prefs().lang, theme: prefs().theme, accent: prefs().accent, onboarded: true, created: Date.now(), memberId: rid(14),
        });
        st.planner.hoursPerDay = +f.goal.value;
        if (where === "local") {
          const salt = b64e(crypto.getRandomValues(new Uint8Array(16)));
          pw = { salt, iter: 150000, hash: await hashPw(f.pw.value, salt) };
          const a = { id: "u_" + rid(10), name, email, username, color, created: Date.now(), lastLogin: Date.now(), pw };
          registry.save(registry.all().concat(a));
          localStorage.setItem("neurolearn.acct." + a.id, JSON.stringify(st));
          if (useLegacy) { localStorage.setItem("neurolearn.legacy.imported", a.id); await NL.docs.claimLegacy(a.id); }
          setSession({ mode: "local", id: a.id }, f.remember.checked);
          await account.open("local", st, a);
        } else {
          if (fbm) {
            if (!complete && !(NL.fb.user && NL.fb.user.email === email)) {
              try { await NL.fb.signUp(email, f.pw.value, name); }
              catch (ex) { btn.disabled = false; btn.innerHTML = `Create account ${icon("arrow", 16)}`; return fail(ex.message, /email/i.test(ex.message) ? f.email : f.pw); }
            }
            NL.cloud.reset();
            if (!(await NL.cloud.init())) { btn.disabled = false; btn.innerHTML = `Create account ${icon("arrow", 16)}`; return fail("Couldn't reach the NeuroLearn servers. Check your connection and try again."); }
          }
          try { await NL.cloud.create(st); }
          catch (ex) {
            btn.disabled = false; btn.innerHTML = `Create account ${icon("arrow", 16)}`;
            const viewOnly = ex && (ex.code === "invalid_argument" || ex.code === "not_granted");
            where = "local"; f.querySelectorAll("#where button").forEach((x) => x.classList.toggle("on", x.dataset.w === "local")); fine();
            if (fbm) return fail(/permission/i.test(String(ex && (ex.code || ex.message))) ? "The NeuroLearn database isn't ready yet (security rules). Please try again later." : "Couldn't save your account. Check your connection and try again.");
            return fail(viewOnly ? "Your access to this NeuroLearn link is view-only, so it can't save a Claude-linked account. Create a device account instead — fill in a username and password above." : "Couldn't reach your Claude account right now. Try again, or create a device account.");
          }
          const owner = NL.cloud.ownerKey();
          if (useLegacy) { localStorage.setItem("neurolearn.legacy.imported", owner); await NL.docs.claimLegacy(owner); }
          sessionStorage.removeItem("neurolearn.cloud.out");
          cloudState = "exists"; cloudProfile = st.profile;
          await account.open("cloud", st, { id: owner });
          if (useLegacy) (await NL.docs.all()).forEach((d) => NL.cloud.library.put(d));
        }
        NL.toast(`Welcome to NeuroLearn, ${name.split(" ")[0]} ✦`, "success", 4000);
      } catch (ex) {
        btn.disabled = false; btn.innerHTML = `Create account ${icon("arrow", 16)}`;
        fail(ex.message || "Something went wrong.");
      }
    };
  }

  let cloudLoaded = null;
  async function enterCloud() {
    if (!cloudLoaded) return;
    await account.open("cloud", cloudLoaded, { id: NL.cloud.ownerKey() });
  }

  // ---------- boot
  account.boot = async function () {
    setPrefs({});
    const s = session();
    if (s && s.mode === "local") { const a = registry.get(s.id); if (a) return openLocal(a); setSession(null); }
    if (FBM()) {
      showAuth("loading");
      try {
        await Promise.race([NL.fb.load(), new Promise((_, rej) => setTimeout(() => rej(new Error("timeout")), 12000))]);
        if (NL.fb.user) return afterFb();
      } catch (e) { cloudState = "unavailable"; /* offline: device accounts still work */ }
      return showAuth(registry.all().length ? "signin" : "signup");
    }
    const onClaude = !!(window.claude && typeof window.claude.use === "function");
    if (onClaude) {
      showAuth("loading");
      if (await NL.cloud.init()) {
        try {
          const r = await NL.cloud.load();
          if (r.exists) {
            cloudState = "exists"; cloudLoaded = r.state; cloudProfile = r.state.profile;
            if (!sessionStorage.getItem("neurolearn.cloud.out")) return enterCloud();
          } else cloudState = "none";
        } catch (e) { cloudState = "unavailable"; }
      } else cloudState = "unavailable";
    }
    showAuth(registry.all().length || cloudState === "exists" ? "signin" : "signup");
  };
})();
