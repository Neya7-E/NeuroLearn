/* NeuroLearn — cloud backend (claude.ai): each signed-in person's account is saved privately
   under data/users/<their id>/, synced across their devices. Study-group rooms live under
   rooms/<code>/…; the parent document is never created, so a room can only be reached with its code. */
(function () {
  const NL = window.NL;
  const MAX_DOC = 240 * 1024; // stay under the 256 KiB document cap

  const withTimeout = (p, ms) => Promise.race([p, new Promise((res) => setTimeout(() => res(null), ms))]);
  const size = (o) => new Blob([JSON.stringify(o)]).size;

  /** How the state is split into documents (each well under the size cap). */
  const SECTIONS = {
    profile: (s) => ({ profile: s.profile }),
    settings: (s) => ({ settings: { ...s.settings, apiKey: "" } }), // the API key never leaves the device
    twin: (s) => ({ mastery: s.mastery, history: s.history }),
    cards: (s) => ({ cards: s.cards, newSeen: s.newSeen || null }),
    exams: (s) => ({ exams: s.exams.slice(-60) }),
    mistakes: (s) => ({ mistakes: s.mistakes }),
    chats: (s) => ({ chats: s.chats }),
    plan: (s) => ({ planner: s.planner, focus: s.focus, activity: s.activity, groups: s.groups || [] }),
    fun: (s) => ({ fun: s.fun || null, duels: (s.duels || []).slice(0, 100) }),
  };

  function fit(name, body) {
    // keep the most recent items when a growing list gets too big for one document
    const listKey = { chats: "chats", mistakes: "mistakes", exams: "exams" }[name];
    if (!listKey) return body;
    let b = body;
    // chats and exams grow at the end, mistakes at the start: drop the oldest
    const newestFirst = listKey === "mistakes";
    while (size(b) > MAX_DOC && b[listKey].length > 1) { const l = b[listKey], k = Math.ceil(l.length * 0.8); b = { ...b, [listKey]: newestFirst ? l.slice(0, k) : l.slice(-k) }; }
    return b;
  }

  const cloud = {
    db: null, user: null, uid: null, ready: false,
    status: "idle", lastSaved: null, error: null,
    _last: {}, _busy: {}, _dirty: {}, _unsub: null, _libUnsub: null,

    /** Resolve db + user on claude.ai. Returns true when per-person storage is available. */
    async init() {
      if (cloud.ready) return true;
      if (NL.fb && NL.fb.enabled) {
        // own website: the account is the Firebase user that is signed in
        if (!NL.fb.ready || !NL.fb.user) return false;
        Object.assign(cloud, { db: NL.fb.db, user: NL.fb.userApi(), uid: NL.fb.user.uid, provider: "firebase", ready: true });
        cloud.me = { name: NL.fb.user.displayName || "", email: NL.fb.user.email || "" };
        return true;
      }
      if (!window.claude || typeof window.claude.use !== "function") return false;
      try {
        const res = await withTimeout(Promise.all([window.claude.use("db"), window.claude.use("user")]), 8000);
        if (!res) return false;
        const [db, user] = res;
        if (!db || !user) return false;
        const uid = await withTimeout(user.id(), 5000);
        if (!uid) return false;
        Object.assign(cloud, { db, user, uid, provider: "claude", ready: true });
        // name & email of the Claude account — only used to pre-fill the sign-up form (may be empty)
        try { const me = await withTimeout(user.me(), 3000); if (me) cloud.me = { name: me.name || "", email: me.email || "" }; } catch (e) { /* optional */ }
        return true;
      } catch (e) { return false; }
    },

    coll() { return cloud.db.collection("data/users/" + cloud.uid); },
    libColl() { return cloud.db.doc("data/users/" + cloud.uid + "/library").collection("docs"); },
    ownerKey() { return "cloud:" + cloud.uid; },

    /** Load this person's account. Resolves { exists, state } once the store has answered
        (never decides "no account" from a cached or timed-out read). */
    load() {
      return new Promise((resolve, reject) => {
        let first = true;
        const timer = setTimeout(() => { if (first) { first = false; reject(new Error("timeout")); } }, 12000);
        cloud._unsub = cloud.coll().onSnapshot((snap) => {
          const docs = {}; snap.docs.forEach((d) => (docs[d.id] = d.data()));
          if (first) {
            if (snap.metadata.fromCache) return; // wait for the store's own answer
            first = false; clearTimeout(timer);
            if (!docs.profile) return resolve({ exists: false });
            const state = {};
            Object.keys(SECTIONS).forEach((k) => { if (docs[k]) Object.assign(state, JSON.parse(JSON.stringify(docs[k]))); });
            Object.keys(SECTIONS).forEach((k) => { if (docs[k]) cloud._last[k] = JSON.stringify(docs[k]); });
            return resolve({ exists: true, state });
          }
          // later snapshots: changes saved from another device
          if (snap.metadata.hasPendingWrites) return;
          let changed = false;
          Object.keys(SECTIONS).forEach((k) => {
            if (!docs[k] || cloud._busy[k] || cloud._dirty[k]) return;
            const j = JSON.stringify(docs[k]);
            if (j !== cloud._last[k]) { cloud._last[k] = j; Object.assign(NL.store.state, JSON.parse(j)); changed = true; }
          });
          if (changed) { NL.store.state = NL.store.normalize(NL.store.state); cloud.onRemote && cloud.onRemote(); }
        }, (err) => { if (first) { first = false; clearTimeout(timer); reject(err); } else { cloud.error = err; cloud.setStatus("error"); } });
      });
    },

    setStatus(s) { cloud.status = s; if (s === "saved") cloud.lastSaved = new Date(); NL.onSyncStatus && NL.onSyncStatus(s); },

    /** Save changed sections, one write at a time per document. */
    save(state) {
      Object.keys(SECTIONS).forEach((k) => {
        const body = fit(k, SECTIONS[k](state));
        const j = JSON.stringify(body);
        if (j === cloud._last[k]) return;
        if (cloud._busy[k]) { cloud._dirty[k] = true; return; }
        cloud._write(k, body, j);
      });
    },
    async _write(k, body, j) {
      cloud._busy[k] = true; cloud._dirty[k] = false; cloud.setStatus("saving");
      try {
        if (size(body) > MAX_DOC) throw { code: "too_big" };
        await cloud.coll().doc(k).set(body);
        cloud._last[k] = j; cloud.setStatus("saved");
      } catch (e) {
        cloud.error = e; cloud.setStatus("error");
        if (e && e.code === "quota_exceeded") NL.toast("Cloud storage is full — export a backup and clear old chats.", "danger", 6000);
        else if (e && e.code === "too_big") NL.toast("Part of your data is too large to sync; it stays on this page until reload.", "danger", 6000);
      }
      cloud._busy[k] = false;
      if (cloud._dirty[k]) { const b = fit(k, SECTIONS[k](NL.store.state)); cloud._write(k, b, JSON.stringify(b)); }
    },

    /** First save of a new account — rejects if this person may not write (view-only access). */
    async create(state) {
      for (const k of Object.keys(SECTIONS)) {
        const body = fit(k, SECTIONS[k](state));
        await cloud.coll().doc(k).set(body);
        cloud._last[k] = JSON.stringify(body);
      }
      cloud.setStatus("saved");
    },

    async deleteAll() {
      for (const k of Object.keys(SECTIONS)) { try { await cloud.coll().doc(k).delete(); } catch (e) { /* keep going */ } }
      try { const lib = await cloud.libColl().get(); for (const d of lib.docs) await cloud.libColl().doc(d.id).delete(); } catch (e) { /* ignore */ }
      cloud._last = {};
    },

    stop() { if (cloud._unsub) cloud._unsub(); cloud._unsub = null; },
    /** forget the signed-in person (Firebase sign-out / switching accounts) */
    reset() { cloud.stop(); Object.assign(cloud, { ready: false, uid: null, user: null, db: null, me: null, _last: {}, _busy: {}, _dirty: {}, status: "idle" }); },
    /** "firebase" on NeuroLearn's own website, "claude" on claude.ai */
    get isFirebase() { return cloud.provider === "firebase"; },

    // ---------- library sync (documents ≤ 240 KB sync; bigger ones stay on this device)
    library: {
      async pull() {
        try {
          const snap = await cloud.libColl().get();
          const local = new Map((await NL.docs.all()).map((d) => [d.id, d]));
          for (const d of snap.docs) {
            const body = d.data(); if (!body || !body.doc) continue;
            const l = local.get(d.id);
            if (!l || (body.doc.updated || 0) > (l.updated || 0)) await NL.docs.put(JSON.parse(JSON.stringify(body.doc)), { silent: true });
          }
        } catch (e) { /* offline: local copies still work */ }
      },
      put(doc) {
        const body = { doc };
        if (size(body) > MAX_DOC) { const slim = { doc: { ...doc, data: undefined, text: (doc.text || "").slice(0, 150000), partial: true } }; if (size(slim) > MAX_DOC) return; return cloud.libColl().doc(doc.id).set(JSON.parse(JSON.stringify(slim))).catch(() => {}); }
        return cloud.libColl().doc(doc.id).set(JSON.parse(JSON.stringify(body))).catch(() => {});
      },
      remove(id) { return cloud.libColl().doc(id).delete().catch(() => {}); },
    },
  };

  /** Save backend for NL.store when signed in with a cloud account. */
  cloud.backend = {
    kind: "cloud",
    save(state) { cloud.save(state); try { localStorage.setItem("neurolearn.cloudkey." + cloud.uid, state.settings.apiKey || ""); } catch (e) { /* ignore */ } },
  };

  NL.cloud = cloud;
})();
