/* NeuroLearn — study groups data layer.
   Same API on two backends:
   • cloud (claude.ai): shared documents  groups/<gid>, groups/<gid>/members|requests|messages/<id>
   • device: localStorage, shared by the accounts on this browser (live across tabs)
   Every value read here was written by another student: views must escape it before display. */
(function () {
  const NL = window.NL;
  const rid = (n = 10) => { const a = new Uint8Array(n); crypto.getRandomValues(a); return Array.from(a, (x) => "abcdefghijklmnopqrstuvwxyz0123456789"[x % 36]).join(""); };
  const clean = (o) => JSON.parse(JSON.stringify(o));
  const MAX_MESSAGES = 200;
  /** the signed-in Firebase user (own website) — lets the security rules know whose member card it is */
  const myUid = () => (NL.fb && NL.fb.user ? NL.fb.user.uid : undefined);

  // ---------------- cloud backend
  function cloudBackend() {
    const db = NL.cloud.db;
    const g = (gid) => db.doc("groups/" + gid);
    const sub = (gid, name) => g(gid).collection(name);
    const rows = (snap) => snap.docs.map((d) => ({ id: d.id, ...d.data() }));
    return {
      kind: "cloud",
      watchDirectory(cb, onErr) {
        return db.collection("groups").orderBy("created", "desc").limit(300).onSnapshot((s) => cb(rows(s), s.metadata.fromCache), onErr);
      },
      watchGroup(gid, cb, onErr) {
        const st = { group: null, members: [], requests: [], messages: [], loaded: 0 };
        const emit = () => cb({ ...st });
        const u = [
          g(gid).onSnapshot((s) => { st.group = s.exists ? { id: s.id, ...s.data() } : null; st.loaded |= 1; emit(); }, onErr),
          sub(gid, "members").onSnapshot((s) => { st.members = rows(s); st.loaded |= 2; emit(); }, onErr),
          sub(gid, "requests").onSnapshot((s) => { st.requests = rows(s); emit(); }, onErr),
          sub(gid, "messages").orderBy("at", "desc").limit(MAX_MESSAGES).onSnapshot((s) => { st.messages = rows(s).reverse(); st.loaded |= 4; emit(); }, onErr),
        ];
        return () => u.forEach((f) => f());
      },
      async getGroup(gid) { const s = await g(gid).get(); return s.exists ? { id: s.id, ...s.data() } : null; },
      async getMember(gid, mid) { const s = await sub(gid, "members").doc(mid).get(); return s.exists ? s.data() : null; },
      async getRequest(gid, mid) { const s = await sub(gid, "requests").doc(mid).get(); return s.exists ? s.data() : null; },
      async createGroup(meta, owner) {
        const gid = "g" + rid(11);
        await g(gid).set(clean({ ...meta, owner: owner.id, ownerName: owner.name, created: Date.now(), count: 1 }));
        await sub(gid, "members").doc(owner.id).set(clean({ ...owner, role: "owner", joined: Date.now(), _u: myUid() }));
        return gid;
      },
      updateGroup(gid, patch) { return g(gid).update(clean(patch)); },
      async deleteGroup(gid) {
        for (const name of ["members", "requests", "messages"]) { const s = await sub(gid, name).get(); for (const d of s.docs) await sub(gid, name).doc(d.id).delete(); }
        await g(gid).delete();
      },
      requestJoin(gid, req) { return sub(gid, "requests").doc(req.id).set(clean({ ...req, status: "pending", at: Date.now() })); },
      cancelRequest(gid, mid) { return sub(gid, "requests").doc(mid).delete(); },
      async decide(gid, req, accept, count) {
        if (accept) {
          await sub(gid, "members").doc(req.id).set(clean({ id: req.id, name: req.name, color: req.color, field: req.field || "", level: req.level || "", role: "member", joined: Date.now(), _u: req._by }));
          await g(gid).update({ count: count + 1 });
          await sub(gid, "requests").doc(req.id).delete();
        } else await sub(gid, "requests").doc(req.id).update({ status: "refused", decided: Date.now() });
      },
      async joinOpen(gid, member, count) { await sub(gid, "members").doc(member.id).set(clean({ ...member, role: "member", joined: Date.now(), _u: myUid() })); await g(gid).update({ count: count + 1 }); },
      async removeMember(gid, mid, count) { await sub(gid, "members").doc(mid).delete(); await g(gid).update({ count: Math.max(1, count - 1) }); },
      updateMember(gid, mid, patch) { return sub(gid, "members").doc(mid).update(clean(patch)); },
      async post(gid, msg, current) {
        await sub(gid, "messages").doc("m" + Date.now().toString(36) + rid(4)).set(clean({ ...msg, at: Date.now() }));
        if (current && current.length >= MAX_MESSAGES) sub(gid, "messages").doc(current[0].id).delete().catch(() => {});
      },
      deleteMessage(gid, id) { return sub(gid, "messages").doc(id).delete(); },
      async countRequests(gid) { const s = await sub(gid, "requests").where("status", "==", "pending").get(); return s.size; },
    };
  }

  // ---------------- device backend
  function localBackend() {
    const KEY = "neurolearn.groups";
    const read = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; } };
    const listeners = new Set();
    const write = (fn) => { const d = read(); fn(d); localStorage.setItem(KEY, JSON.stringify(d)); setTimeout(() => listeners.forEach((l) => l()), 0); };
    window.addEventListener("storage", (e) => { if (e.key === KEY) listeners.forEach((l) => l()); });
    const listen = (f) => { listeners.add(f); f(); return () => listeners.delete(f); };
    const vals = (o) => Object.entries(o || {}).map(([id, v]) => ({ id, ...v }));
    const meta = (x) => { const { members, requests, messages, ...m } = x; return m; };
    return {
      kind: "local",
      watchDirectory(cb) { return listen(() => cb(vals(read()).map(meta).sort((a, b) => b.created - a.created), false)); },
      watchGroup(gid, cb) {
        return listen(() => { const x = read()[gid]; cb(x ? { group: { id: gid, ...meta(x) }, members: vals(x.members), requests: vals(x.requests), messages: (x.messages || []).slice(-MAX_MESSAGES), loaded: 7 } : { group: null, members: [], requests: [], messages: [], loaded: 7 }); });
      },
      async getGroup(gid) { const x = read()[gid]; return x ? { id: gid, ...meta(x) } : null; },
      async getMember(gid, mid) { return read()[gid]?.members?.[mid] || null; },
      async getRequest(gid, mid) { return read()[gid]?.requests?.[mid] || null; },
      async createGroup(m, owner) { const gid = "g" + rid(11); write((d) => (d[gid] = { ...clean(m), owner: owner.id, ownerName: owner.name, created: Date.now(), count: 1, members: { [owner.id]: { ...owner, role: "owner", joined: Date.now() } }, requests: {}, messages: [] })); return gid; },
      async updateGroup(gid, patch) { write((d) => d[gid] && Object.assign(d[gid], clean(patch))); },
      async deleteGroup(gid) { write((d) => delete d[gid]); },
      async requestJoin(gid, req) { write((d) => d[gid] && (d[gid].requests[req.id] = { ...clean(req), status: "pending", at: Date.now() })); },
      async cancelRequest(gid, mid) { write((d) => d[gid] && delete d[gid].requests[mid]); },
      async decide(gid, req, accept) {
        write((d) => { const x = d[gid]; if (!x) return;
          if (accept) { x.members[req.id] = { id: req.id, name: req.name, color: req.color, field: req.field || "", level: req.level || "", role: "member", joined: Date.now() }; delete x.requests[req.id]; x.count = Object.keys(x.members).length; }
          else if (x.requests[req.id]) Object.assign(x.requests[req.id], { status: "refused", decided: Date.now() }); });
      },
      async joinOpen(gid, member) { write((d) => { const x = d[gid]; if (!x) return; x.members[member.id] = { ...clean(member), role: "member", joined: Date.now() }; x.count = Object.keys(x.members).length; }); },
      async removeMember(gid, mid) { write((d) => { const x = d[gid]; if (!x) return; delete x.members[mid]; x.count = Object.keys(x.members).length; }); },
      async updateMember(gid, mid, patch) { write((d) => { const m = d[gid]?.members?.[mid]; if (m) Object.assign(m, clean(patch)); }); },
      async post(gid, msg) { write((d) => { const x = d[gid]; if (!x) return; x.messages.push({ id: "m" + Date.now().toString(36) + rid(4), ...clean(msg), at: Date.now() }); if (x.messages.length > MAX_MESSAGES) x.messages.splice(0, x.messages.length - MAX_MESSAGES); }); },
      async deleteMessage(gid, id) { write((d) => { const x = d[gid]; if (x) x.messages = x.messages.filter((m) => m.id !== id); }); },
      async countRequests(gid) { return Object.values(read()[gid]?.requests || {}).filter((r) => r.status === "pending").length; },
    };
  }

  let cached = null;
  NL.groups = {
    backend() {
      const kind = NL.account?.current?.mode === "cloud" ? "cloud" : "local";
      if (!cached || cached.kind !== kind) cached = kind === "cloud" ? cloudBackend() : localBackend();
      return cached;
    },
    /** what other students see about me (chosen by me in my profile) */
    me() {
      const p = NL.store.state.profile;
      return { id: p.memberId, name: p.name || "Student", color: p.color || "#8b7bff", field: p.field || "", level: p.level || "" };
    },
    /** my public study stats, shown on group leaderboards */
    myStats() {
      const st = NL.store.state;
      const answers = Object.values(st.mastery).reduce((a, m) => a + (m.attempts || 0), 0);
      return { minutes7: NL.store.weekMinutes(), mastery: Math.round(NL.store.overall() * 100), streak: NL.store.streak(), answers, statsAt: Date.now() };
    },
    /** pending join requests across the groups I own (sidebar badge) */
    requests: 0,
    async checkInbox() {
      const be = NL.groups.backend(); let n = 0;
      for (const g of (NL.store.state.groups || []).filter((x) => x.status === "owner")) { try { n += await be.countRequests(g.gid); } catch (e) { /* offline */ } }
      const before = NL.groups.requests; NL.groups.requests = n;
      if (n && n > before) NL.toast(`${n} student${n > 1 ? "s want" : " wants"} to join your group${n > 1 ? "s" : ""}`, "info", 5000);
      NL.refresh && NL.refresh();
      if (NL.groups.checkPending) NL.groups.checkPending();
    },
    /** my local record of a group: { gid, name, status: owner|member|pending|refused } */
    mine(gid) { return (NL.store.state.groups || []).find((x) => x.gid === gid); },
    setMine(gid, patch) {
      const list = NL.store.state.groups || (NL.store.state.groups = []);
      let x = list.find((y) => y.gid === gid);
      if (!patch) { NL.store.state.groups = list.filter((y) => y.gid !== gid); }
      else if (x) Object.assign(x, patch); else list.push({ gid, ...patch });
      NL.store.commit();
    },
  };
})();

/* Friend challenges ("duels"): one quiz, a 6-character code, everyone who has the code plays the same
   questions against the clock. cloud: duels/<CODE> + duels/<CODE>/results/<memberId>; device: localStorage. */
(function () {
  const NL = window.NL;
  const ALPHA = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const code = () => { const a = new Uint8Array(6); crypto.getRandomValues(a); return Array.from(a, (x) => ALPHA[x % ALPHA.length]).join(""); };
  const clean = (o) => JSON.parse(JSON.stringify(o));

  function cloudBackend() {
    const db = NL.cloud.db, d = (c) => db.doc("duels/" + c), res = (c) => d(c).collection("results");
    return {
      kind: "cloud",
      async create(meta) {
        let c = code(); for (let i = 0; i < 4 && (await d(c).get()).exists; i++) c = code();
        await d(c).set(clean({ ...meta, code: c, created: Date.now() })); return c;
      },
      async get(c) { const s = await d(c).get(); return s.exists ? s.data() : null; },
      watch(c, cb, onErr) {
        const st = { duel: undefined, results: [] }, emit = () => st.duel !== undefined && cb({ ...st });
        const u1 = d(c).onSnapshot((s) => { if (s.metadata.fromCache && !s.exists) return; st.duel = s.exists ? s.data() : null; emit(); }, onErr);
        const u2 = res(c).onSnapshot((s) => { st.results = s.docs.map((x) => ({ id: x.id, ...x.data() })); emit(); }, onErr);
        return () => { u1(); u2(); };
      },
      submit(c, r) { return res(c).doc(r.id).set(clean({ ...r, at: Date.now() })); },
    };
  }
  function localBackend() {
    const KEY = "neurolearn.duels", ls = new Set();
    const read = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; } };
    const write = (fn) => { const x = read(); fn(x); localStorage.setItem(KEY, JSON.stringify(x)); setTimeout(() => ls.forEach((f) => f()), 0); };
    window.addEventListener("storage", (e) => { if (e.key === KEY) ls.forEach((f) => f()); });
    return {
      kind: "local",
      async create(meta) { let c = code(); while (read()[c]) c = code(); write((x) => (x[c] = { ...clean(meta), code: c, created: Date.now(), results: {} })); return c; },
      async get(c) { const x = read()[c]; if (!x) return null; const { results, ...m } = x; return m; },
      watch(c, cb) { const f = () => { const x = read()[c]; if (!x) return cb({ duel: null, results: [] }); const { results, ...m } = x; cb({ duel: m, results: Object.entries(results || {}).map(([id, v]) => ({ id, ...v })) }); }; ls.add(f); f(); return () => ls.delete(f); },
      async submit(c, r) { write((x) => { if (x[c]) x[c].results[r.id] = { ...clean(r), at: Date.now() }; }); },
    };
  }
  let cached = null;
  NL.duels = {
    backend() {
      const kind = NL.account?.current?.mode === "cloud" ? "cloud" : "local";
      if (!cached || cached.kind !== kind) cached = kind === "cloud" ? cloudBackend() : localBackend();
      return cached;
    },
    valid: (c) => /^[A-Z2-9]{6}$/.test(c || ""),
    /** remember a challenge in my account (for "My challenges" and rivals) */
    remember(c, patch) {
      const list = NL.store.state.duels || (NL.store.state.duels = []);
      let x = list.find((y) => y.code === c);
      if (x) Object.assign(x, patch); else list.unshift({ code: c, at: Date.now(), ...patch });
      if (list.length > 100) list.length = 100;
      NL.store.commit();
    },
  };
})();
