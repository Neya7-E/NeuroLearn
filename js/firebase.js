/* NeuroLearn — Firebase backend, used when NeuroLearn runs on its own website (outside claude.ai):
   • Authentication: real accounts (email + password, Google), password reset by email
   • Firestore: exposed through the same small API the claude.ai store offers (doc / collection /
     onSnapshot / orderBy / where …), so accounts, study groups and challenges work unchanged
   • Gemini (Firebase AI Logic): free AI for students without a Claude API key
   The SDK is only loaded here, never inside claude.ai. */
(function () {
  const NL = window.NL;
  const CFG = window.NL_FIREBASE;
  const onClaude = !!(window.claude && typeof window.claude.use === "function")
    || /(^|\.)(claude\.ai|claudeusercontent\.com|anthropic\.com)$/.test(location.hostname);
  const fb = {
    // (localStorage "neurolearn.nofb" turns Firebase off — used by the automated tests)
    enabled: !!(CFG && CFG.config && CFG.config.apiKey) && !onClaude && !localStorage.getItem("neurolearn.nofb") && !/[?&]nofb\b/.test(location.search),
    ready: false, user: null, app: null, auth: null, fs: null, db: null, m: null,
    geminiReady: false, geminiError: null,
  };
  NL.fb = fb;
  if (!fb.enabled) return;

  const url = (m) => `https://www.gstatic.com/firebasejs/${CFG.sdk}/firebase-${m}.js`;
  let loading = null;

  /* Firestore can't store an array directly inside another array: wrap such inner arrays on write
     and unwrap them on read, so any app state can be saved as is. */
  const enc = (v) => Array.isArray(v) ? v.map((x) => (Array.isArray(x) ? { __arr: enc(x) } : enc(x)))
    : v && typeof v === "object" ? Object.fromEntries(Object.entries(v).filter(([, x]) => x !== undefined).map(([k, x]) => [k, enc(x)])) : v;
  const dec = (v) => Array.isArray(v) ? v.map(dec)
    : v && typeof v === "object" ? (Object.keys(v).length === 1 && "__arr" in v ? dec(v.__arr) : Object.fromEntries(Object.entries(v).map(([k, x]) => [k, dec(x)]))) : v;

  /** The claude.ai-style store API on top of Firestore */
  function makeDb(F, fs) {
    const uid = () => (fb.user ? fb.user.uid : null);
    const wrapDoc = (s) => ({ id: s.id, exists: s.exists(), data: () => (s.exists() ? dec(s.data()) : undefined), metadata: s.metadata });
    const wrapQuery = (s) => ({ docs: s.docs.map(wrapDoc), size: s.size, empty: s.empty, metadata: s.metadata });
    const docRef = (ref) => ({
      id: ref.id,
      get: async () => wrapDoc(await F.getDoc(ref)),
      // every write records who made it (_by) — the security rules check it
      set: (data) => F.setDoc(ref, { ...enc(data), _by: uid() }),
      update: (patch) => F.updateDoc(ref, enc(patch)),
      delete: () => F.deleteDoc(ref),
      onSnapshot: (cb, onErr) => F.onSnapshot(ref, { includeMetadataChanges: true }, (s) => cb(wrapDoc(s)), onErr),
      collection: (name) => collRef(F.collection(ref, name)),
    });
    function query(base, cons) {
      const q = () => (cons.length ? F.query(base, ...cons) : base);
      return {
        orderBy: (f, dir) => query(base, cons.concat(F.orderBy(f, dir || "asc"))),
        limit: (n) => query(base, cons.concat(F.limit(n))),
        where: (f, op, v) => query(base, cons.concat(F.where(f, op, v))),
        get: async () => wrapQuery(await F.getDocs(q())),
        // metadata changes too: the app waits for the server's answer (fromCache: false), which may
        // carry no data change after a cached first answer
        onSnapshot: (cb, onErr) => F.onSnapshot(q(), { includeMetadataChanges: true }, (s) => cb(wrapQuery(s)), onErr),
      };
    }
    function collRef(ref) { return { ...query(ref, []), doc: (id) => docRef(F.doc(ref, id)) }; }
    return {
      doc: (path) => docRef(F.doc(fs, path)),
      collection: (path) => collRef(F.collection(fs, path)),
    };
  }

  /** Load the SDK and resolve once the signed-in user (or none) is known. */
  fb.load = function () {
    if (loading) return loading;
    loading = (async () => {
      const [A, Au, F] = await Promise.all([import(url("app")), import(url("auth")), import(url("firestore"))]);
      fb.app = A.initializeApp(CFG.config);
      fb.auth = Au.getAuth(fb.app);
      fb.fs = F.initializeFirestore(fb.app, { ignoreUndefinedProperties: true });
      fb.db = makeDb(F, fb.fs);
      fb.m = { ...Au };
      try { fb.auth.useDeviceLanguage(); } catch (e) { /* optional */ }
      await new Promise((res) => { const off = Au.onAuthStateChanged(fb.auth, (u) => { fb.user = u; off(); res(); }); });
      Au.onAuthStateChanged(fb.auth, (u) => (fb.user = u));
      fb.ready = true;
      fb.initGemini();
      return fb;
    })();
    return loading;
  };

  // ---------------- accounts
  const AUTH_ERRORS = {
    "auth/email-already-in-use": "An account with this email already exists — sign in instead.",
    "auth/invalid-email": "Enter a valid email address.",
    "auth/weak-password": "Choose a stronger password (at least 8 characters).",
    "auth/invalid-credential": "Incorrect email or password.",
    "auth/wrong-password": "Incorrect email or password.",
    "auth/user-not-found": "Incorrect email or password.",
    "auth/too-many-requests": "Too many attempts. Wait a few minutes and try again.",
    "auth/network-request-failed": "No connection. Check your internet and try again.",
    "auth/popup-closed-by-user": "The Google window was closed before signing in.",
    "auth/popup-blocked": "Your browser blocked the Google window. Allow pop-ups for this site and try again.",
    "auth/requires-recent-login": "For your security, sign out and sign in again, then retry.",
    "auth/user-disabled": "This account has been disabled.",
  };
  fb.err = (e) => new Error(AUTH_ERRORS[e && e.code] || (e && e.message) || "Something went wrong.");
  const call = async (f) => {
    if (!fb.ready) { try { await fb.load(); } catch (e) { throw new Error("Can't reach NeuroLearn's servers. Check your connection and try again."); } }
    try { return await f(); } catch (e) { throw fb.err(e); }
  };

  fb.signUp = (email, pw, name) => call(async () => {
    const c = await fb.m.createUserWithEmailAndPassword(fb.auth, email, pw);
    if (name) await fb.m.updateProfile(c.user, { displayName: name });
    fb.user = c.user; return c.user;
  });
  fb.signIn = (email, pw) => call(async () => { const c = await fb.m.signInWithEmailAndPassword(fb.auth, email, pw); fb.user = c.user; return c.user; });
  fb.google = () => call(async () => { const c = await fb.m.signInWithPopup(fb.auth, new fb.m.GoogleAuthProvider()); fb.user = c.user; return c.user; });
  fb.reset = (email) => call(() => fb.m.sendPasswordResetEmail(fb.auth, email));
  fb.signOut = () => fb.auth && fb.m.signOut(fb.auth).catch(() => {});
  fb.isPassword = () => !!fb.user && fb.user.providerData.some((p) => p.providerId === "password");
  fb.changePassword = (oldPw, newPw) => call(async () => {
    const cred = fb.m.EmailAuthProvider.credential(fb.user.email, oldPw);
    await fb.m.reauthenticateWithCredential(fb.user, cred);
    await fb.m.updatePassword(fb.user, newPw);
  });
  fb.deleteUser = () => call(() => fb.m.deleteUser(fb.user));
  /** for NL.cloud: the same shape as claude.ai's user capability */
  fb.userApi = () => ({ id: async () => fb.user && fb.user.uid, me: async () => fb.user && { name: fb.user.displayName || "", email: fb.user.email || "" } });

  // ---------------- Gemini (Firebase AI Logic) — needs App Check on a real website
  let G = null;
  fb.initGemini = async function () {
    if (fb.geminiReady || G) return;
    const local = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
    const debugToken = local ? localStorage.getItem("neurolearn.appcheck.debug") : null;
    if (!CFG.appCheckSiteKey && !debugToken) { fb.geminiError = "not_configured"; return; }
    try {
      const [AC, AI] = await Promise.all([import(url("app-check")), import(url("ai"))]);
      if (debugToken) self.FIREBASE_APPCHECK_DEBUG_TOKEN = debugToken; // local testing only
      const Provider = CFG.appCheckProvider === "enterprise" ? AC.ReCaptchaEnterpriseProvider : AC.ReCaptchaV3Provider;
      AC.initializeAppCheck(fb.app, { provider: new Provider(CFG.appCheckSiteKey || "6Lc_debug_only_000000000000000000000000"), isTokenAutoRefreshEnabled: true });
      const ai = AI.getAI(fb.app, { backend: new AI.GoogleAIBackend() });
      G = { AI, ai };
      fb.geminiReady = true; fb.geminiError = null;
      NL.refresh && NL.refresh();
    } catch (e) { fb.geminiError = String(e && e.message || e); }
  };

  const toParts = (content) => {
    if (typeof content === "string") return [{ text: content }];
    return content.map((b) => b.type === "image" ? { inlineData: { data: b.source.data, mimeType: b.source.media_type } } : { text: b.text || "" });
  };
  function geminiError(e) {
    const s = String((e && e.message) || e);
    if (/429|quota|RESOURCE_EXHAUSTED|Timeout has expired/i.test(s)) return Object.assign(new Error("The free AI is busy right now (many students at once). Try again in a minute, or add your own Claude key in Settings."), { quota: true });
    if (/403|PERMISSION_DENIED|app.?check/i.test(s)) return Object.assign(new Error("The free AI isn't activated on this site yet (App Check)."), { appcheck: true });
    if (/SAFETY|blocked/i.test(s)) return new Error("The AI declined this request. Try rephrasing it as a study question.");
    return new Error("The AI couldn't answer right now: " + s.slice(0, 160));
  }
  /** Gemini with the same inputs as Claude: system + messages [{role, content}], live text via onText */
  // several free models, each with its own daily limit: when one is used up, the next one answers
  const MODELS = CFG.geminiModels || [CFG.geminiModel];
  const spent = new Set();
  fb.gemini = async function (opts) {
    if (!G) throw new Error("The free AI isn't available here.");
    let last;
    for (const m of MODELS) {
      if (spent.has(m)) continue;
      try { return await geminiOnce(m, opts); }
      catch (e) { last = e; if (e.quota && !e.started) { spent.add(m); continue; } throw e; }
    }
    throw last || geminiError("quota");
  };
  async function geminiOnce(modelId, { system, messages, onText, json = false, maxTokens = 8192 }) {
    let started = false;
    try {
      const model = G.AI.getGenerativeModel(G.ai, {
        model: modelId,
        systemInstruction: system || undefined,
        generationConfig: { maxOutputTokens: maxTokens, ...(json ? { responseMimeType: "application/json" } : {}) },
      }, { timeout: 45000 });
      const msgs = messages.filter((m) => m.content && (typeof m.content !== "string" || m.content.trim()));
      const history = msgs.slice(0, -1).map((m) => ({ role: m.role === "assistant" ? "model" : "user", parts: toParts(m.content) }));
      if (history.length && history[0].role === "model") history.unshift({ role: "user", parts: [{ text: "Hello." }] });
      const last = msgs[msgs.length - 1];
      const chat = model.startChat({ history });
      const r = await chat.sendMessageStream(toParts(last.content));
      let full = "";
      for await (const chunk of r.stream) { const d = chunk.text(); if (d) { started = true; full += d; onText && onText(d, full); } }
      return full;
    } catch (e) {
      const err = geminiError(e);
      err.started = started;
      // App Check not set up: stop using Gemini for this visit (the app falls back to offline mode)
      if (err.appcheck) { fb.geminiReady = false; fb.geminiError = "appcheck"; NL.refresh && NL.refresh(); }
      throw err;
    }
  }
})();
