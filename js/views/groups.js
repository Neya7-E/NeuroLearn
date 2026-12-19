/* Study Groups — Collaboration Center.
   Discover groups matching your major & level, request to join (owners accept or refuse),
   then chat, compare progress on a leaderboard and challenge each other with quizzes.
   Everything here comes from other students: always escaped before display. */
(function () {
  const NL = window.NL;
  const { t, icon, esc, store, data: D } = NL;
  const G = () => NL.groups;

  const levelName = (v) => (v === "any" ? "Any level" : (NL.studyLevels.find((x) => x[0] === v) || [, ""])[1] || "");
  const safeColor = (c) => (/^#[0-9a-f]{6}$/i.test(c || "") ? c : "#8b7bff");
  const ago = (ts) => { const s = (Date.now() - ts) / 1000; if (s < 60) return "just now"; if (s < 3600) return Math.floor(s / 60) + " min ago"; if (s < 86400) return Math.floor(s / 3600) + " h ago"; return new Date(ts).toLocaleDateString(); };
  const norm = (s) => (s || "").toLowerCase().trim();

  /** how well a group fits me: level first, then major */
  function match(gr) {
    const p = store.state.profile; let s = 0;
    if (gr.level === "any" || !gr.level) s += 1; else if (gr.level === p.level) s += 3;
    const a = norm(gr.field), b = norm(p.field);
    if (!a) s += 1; else if (b && (a.includes(b) || b.includes(a))) s += 3;
    return s;
  }
  const isForMe = (gr) => { const p = store.state.profile; return (gr.level === p.level || gr.level === "any" || !gr.level) && (!gr.field || !p.field || norm(gr.field).includes(norm(p.field)) || norm(p.field).includes(norm(gr.field))); };

  function statusTag(gid) {
    const m = G().mine(gid); if (!m) return "";
    return { owner: `<span class="tag mastered">Owner</span>`, member: `<span class="tag mastered">Member</span>`, pending: `<span class="tag learning">Request pending</span>`, refused: `<span class="tag revise">Not accepted</span>` }[m.status] || "";
  }

  function groupCard(gr) {
    const sub = D.subject(gr.sid);
    return `<a class="card link group-card" href="#/groups?g=${encodeURIComponent(gr.id)}">
      <div class="row" style="gap:12px;align-items:flex-start">
        <span class="group-badge" style="background:${safeColor(gr.color)}">${icon("users", 20)}</span>
        <div class="grow" style="min-width:0"><b class="group-name">${esc(gr.name)}</b>
          <small class="faint">${esc(gr.field || "All majors")} · ${esc(levelName(gr.level) || "Any level")}</small></div>
        ${statusTag(gr.id)}
      </div>
      <p class="muted group-desc">${esc(gr.desc || "")}</p>
      <div class="row between faint" style="font-size:12px">
        <span>${icon("users", 13)} ${Math.max(1, +gr.count || 1)} member${(+gr.count || 1) > 1 ? "s" : ""}${sub ? ` · <i class="sw" style="background:${sub.color}"></i> ${sub.name}` : ""}</span>
        <span>${gr.open ? `${icon("globe", 13)} Open` : `${icon("lock", 13)} Approval`}</span>
      </div></a>`;
  }

  // ---------------- home: directory
  function renderHome(root, params) {
    const p = store.state.profile;
    let tab = params.tab || "foryou", q = "", lvl = "", all = [], loaded = false;
    const local = G().backend().kind === "local";
    root.innerHTML = `
      <div class="page-head"><div><div class="eyebrow">${icon("users", 14)} ${t("Collaboration Center")}</div><h1>Study <span class="grad-text">groups</span></h1>
        <p>Find classmates at your level, request to join, then chat, compare progress and challenge each other with quizzes.</p></div>
        <div class="row"><button class="btn primary" id="new">${icon("plus", 16)} Create a group</button></div></div>
      ${!p.field ? `<div class="callout" style="margin-bottom:16px">${icon("bulb")}<div>Add your <b>major and level</b> to your profile so we can suggest the right groups. <a href="#/account" style="text-decoration:underline">Edit profile</a></div></div>` : ""}
      <div class="row between" style="margin-bottom:16px;flex-wrap:wrap;gap:10px">
        <div class="seg" id="tabs"><button data-t="foryou">For you</button><button data-t="all">All groups</button><button data-t="mine">My groups</button></div>
        <div class="row" style="gap:8px"><input class="input" id="q" placeholder="Search by name or major…" style="width:230px"/>
          <select class="select" id="lvl" style="width:180px"><option value="">All levels</option>${NL.studyLevels.map(([v, l]) => `<option value="${v}">${l}</option>`).join("")}</select></div>
      </div>
      <div id="list" class="grid g-3"><div class="empty small" style="grid-column:1/-1"><span class="spinner"></span><div>Loading groups…</div></div></div>
      <div class="callout" style="margin-top:18px">${icon("lock")}<div>${local
        ? "You're using a <b>device account</b>: groups are shared by the NeuroLearn accounts in this browser. Students on other devices can join when everyone uses a Claude-linked account on claude.ai."
        : "Groups and their chats can be seen by NeuroLearn students using this app. Don't share passwords or private information in a group."}</div></div>`;
    const list = root.querySelector("#list");
    const draw = () => {
      if (!loaded) return;
      root.querySelectorAll("#tabs button").forEach((b) => b.classList.toggle("on", b.dataset.t === tab));
      let rows = all.slice();
      if (tab === "foryou") rows = rows.filter(isForMe).sort((a, b) => match(b) - match(a) || (b.count || 0) - (a.count || 0));
      if (tab === "mine") rows = rows.filter((g) => G().mine(g.id));
      if (lvl) rows = rows.filter((g) => g.level === lvl || g.level === "any");
      if (q) rows = rows.filter((g) => norm(g.name + " " + g.field + " " + g.desc).includes(norm(q)));
      list.innerHTML = rows.length ? rows.map(groupCard).join("") : `<div class="empty" style="grid-column:1/-1">${icon("users", 34)}
        <div><b>${tab === "mine" ? "You haven't joined a group yet" : tab === "foryou" ? "No groups at your level yet" : "No groups found"}</b></div>
        <p class="muted" style="max-width:420px;margin:6px auto 14px">${tab === "foryou" ? `Be the first: create a group for <b>${esc(p.field || "your major")} · ${esc(levelName(p.level) || "your level")}</b> — classmates will see it here.` : "Try another filter, or create your own group."}</p>
        <button class="btn primary" data-new>${icon("plus", 15)} Create a group</button></div>`;
    };
    root.querySelector("#tabs").onclick = (e) => { const b = e.target.closest("[data-t]"); if (b) { tab = b.dataset.t; draw(); } };
    root.querySelector("#q").oninput = NL.debounce((e) => { q = e.target.value; draw(); }, 120);
    root.querySelector("#lvl").onchange = (e) => { lvl = e.target.value; draw(); };
    const onClick = (e) => { if (e.target.closest("#new,[data-new]")) createGroup(); };
    root.addEventListener("click", onClick);
    const timer = setTimeout(() => { if (!loaded) list.innerHTML = `<div class="empty small" style="grid-column:1/-1">${icon("wifiOff", 26)}<div>Groups can't be reached right now. Check your connection — this page will update by itself.</div></div>`; }, 10000);
    const unsub = G().backend().watchDirectory((rows) => {
      clearTimeout(timer); loaded = true; all = rows.filter((g) => g && g.name);
      // keep my own records in step (group deleted → forget it)
      (store.state.groups || []).forEach((m) => { if (!all.some((g) => g.id === m.gid) && rows.length) G().setMine(m.gid, null); });
      draw();
    }, () => { clearTimeout(timer); list.innerHTML = `<div class="empty small" style="grid-column:1/-1">Couldn't load groups.</div>`; });
    refreshPending();
    return () => { clearTimeout(timer); unsub && unsub(); root.removeEventListener("click", onClick); };
  }

  /** check whether pending requests were accepted or refused while I was away */
  async function refreshPending() {
    const be = G().backend(), me = G().me();
    for (const m of (store.state.groups || []).filter((x) => x.status === "pending")) {
      try {
        if (await be.getMember(m.gid, me.id)) { G().setMine(m.gid, { status: "member" }); NL.toast(`You've been accepted into “${m.name}” ✦`, "success", 5000); continue; }
        const r = await be.getRequest(m.gid, me.id);
        if (r && r.status === "refused") G().setMine(m.gid, { status: "refused" });
      } catch (e) { /* offline */ }
    }
  }

  function groupForm(gr = {}) {
    const p = store.state.profile;
    return `<label class="field"><span>Group name</span><input class="input" name="name" maxlength="60" value="${esc(gr.name || "")}" placeholder="e.g. Networks L2 — exam prep" required/></label>
      <label class="field"><span>Description — who is it for, what do you work on?</span><textarea class="input" name="desc" rows="3" maxlength="400" placeholder="We revise TCP/IP every Tuesday evening and share past exams…">${esc(gr.desc || "")}</textarea></label>
      <div class="grid g-2" style="gap:12px">
        <label class="field"><span>Major</span><input class="input" name="field" list="gfields" maxlength="60" value="${esc(gr.field ?? p.field ?? "")}" placeholder="Computer Science"/><datalist id="gfields">${NL.studyFields.map((f) => `<option value="${esc(f)}">`).join("")}</datalist></label>
        <label class="field"><span>Level</span><select class="select" name="level"><option value="any">Any level</option>${NL.studyLevels.map(([v, l]) => `<option value="${v}" ${(gr.level ?? p.level) === v ? "selected" : ""}>${l}</option>`).join("")}</select></label>
      </div>
      <div class="grid g-2" style="gap:12px">
        <label class="field"><span>Subject focus</span><select class="select" name="sid"><option value="">Several subjects</option>${D.subjects.map((s) => `<option value="${s.id}" ${gr.sid === s.id ? "selected" : ""}>${s.name}</option>`).join("")}</select></label>
        <label class="field"><span>Who can join?</span><select class="select" name="open"><option value="0" ${!gr.open ? "selected" : ""}>I approve each request</option><option value="1" ${gr.open ? "selected" : ""}>Anyone — join instantly</option></select></label>
      </div>
      <div class="field"><span>Colour</span><div class="swatches" id="gsw">${NL.avatarColors.map((c) => `<button type="button" data-c="${c}" class="${(gr.color || NL.avatarColors[1]) === c ? "on" : ""}" style="background:${c}"></button>`).join("")}</div></div>`;
  }
  function readForm(w) {
    const f = (n) => w.querySelector(`[name=${n}]`).value.trim();
    const name = f("name"); if (name.length < 3) { NL.toast("Give your group a name (3+ characters)", "info"); return null; }
    return { name: name.slice(0, 60), desc: f("desc").slice(0, 400), field: f("field").slice(0, 60), level: f("level"), sid: f("sid") || null, open: f("open") === "1", color: w.querySelector("#gsw .on")?.dataset.c || NL.avatarColors[1] };
  }
  const bindSwatches = (w) => w.querySelector("#gsw").addEventListener("click", (e) => { const b = e.target.closest("[data-c]"); if (b) w.querySelectorAll("#gsw button").forEach((x) => x.classList.toggle("on", x === b)); });

  function createGroup() {
    NL.modal({
      title: icon("users") + " Create a study group", wide: true, body: groupForm(),
      onMount: bindSwatches,
      actions: [{ label: t("Cancel") }, { label: "Create group", kind: "primary", onClick: (w) => {
        const meta = readForm(w); if (!meta) return false;
        (async () => {
          try {
            const me = { ...G().me(), ...G().myStats() };
            const gid = await G().backend().createGroup(meta, me);
            G().setMine(gid, { name: meta.name, status: "owner" }); NL.fun.event("group");
            NL.toast("Group created ✦", "success"); NL.go("groups?g=" + gid);
          } catch (e) { NL.toast("Couldn't create the group: " + (e.message || e.code || "try again"), "danger"); }
        })();
      } }],
    });
  }

  // ---------------- group page
  function renderGroup(root, gid) {
    const be = G().backend(), me = G().me();
    let st = null, tab = "chat", unsub = null, synced = false;
    root.innerHTML = `<div class="empty"><span class="spinner"></span><div>Opening group…</div></div>`;
    const timer = setTimeout(() => { if (!st) root.innerHTML = `<div class="empty">${icon("wifiOff", 30)}<div>This group can't be reached right now.</div><a class="btn ghost" href="#/groups" style="margin-top:12px">${icon("arrow", 15)} All groups</a></div>`; }, 10000);

    const role = () => { const m = st.members.find((x) => x.id === me.id); return m ? m.role || "member" : null; };
    const myReq = () => st.requests.find((r) => r.id === me.id);

    function syncMine() {
      const r = role(), mine = G().mine(gid);
      if (r && (!mine || mine.status === "pending" || mine.status === "refused")) { if (mine?.status === "pending") NL.toast(`You've been accepted into “${st.group.name}” ✦`, "success", 5000); G().setMine(gid, { name: st.group.name, status: r === "owner" ? "owner" : "member" }); if (mine?.status === "pending") NL.fun.event("group"); }
      else if (!r && mine && (mine.status === "member" || mine.status === "owner")) G().setMine(gid, null); // removed from the group
      else if (!r && myReq()?.status === "refused" && mine?.status !== "refused") G().setMine(gid, { name: st.group.name, status: "refused" });
      // publish my latest name / colour / stats on the leaderboard (only when something changed)
      if (r && !synced) {
        synced = true;
        const cur = st.members.find((x) => x.id === me.id), next = { ...me, ...G().myStats() };
        if (["name", "color", "field", "level", "minutes7", "mastery", "streak", "answers"].some((k) => cur[k] !== next[k])) be.updateMember(gid, me.id, next).catch(() => {});
      }
    }

    function header() {
      const gr = st.group, r = role(), reqs = st.requests.filter((x) => x.status === "pending").length;
      const tabsList = r ? [["chat", "chat", "Chat"], ["board", "flame", "Leaderboard"], ["chal", "target", "Challenges"], ["members", "users", "Members" + (r === "owner" && reqs ? ` <span class="badge">${reqs}</span>` : "")], ["about", "settings", "About"]] : [];
      return `<a class="btn sm ghost back" href="#/groups" style="margin-bottom:12px">${icon("arrow", 14)} All groups</a>
        <section class="card hero group-hero" style="--gc:${safeColor(gr.color)}">
          <div class="row" style="gap:16px;align-items:flex-start;flex-wrap:wrap">
            <span class="group-badge lg" style="background:${safeColor(gr.color)}">${icon("users", 28)}</span>
            <div class="grow" style="min-width:240px">
              <h1 style="margin:0 0 4px">${esc(gr.name)}</h1>
              <div class="row" style="gap:6px;flex-wrap:wrap;margin-bottom:8px"><span class="tag">${esc(gr.field || "All majors")}</span><span class="tag">${esc(levelName(gr.level) || "Any level")}</span>${D.subject(gr.sid) ? `<span class="tag"><i class="sw" style="background:${D.subject(gr.sid).color}"></i> ${D.subject(gr.sid).name}</span>` : ""}<span class="tag">${gr.open ? "Open group" : "Approval required"}</span></div>
              <p class="muted" style="max-width:720px">${esc(gr.desc || "")}</p>
              <small class="faint">${icon("users", 12)} ${st.members.length} member${st.members.length === 1 ? "" : "s"} · created by ${esc(gr.ownerName || "a student")} · ${ago(gr.created || Date.now())}</small>
            </div>
            <div id="cta">${cta()}</div>
          </div>
          ${tabsList.length ? `<div class="seg" id="gtabs" style="margin-top:18px">${tabsList.map(([k, ic, l]) => `<button data-t="${k}" class="${tab === k ? "on" : ""}">${icon(ic, 14)} ${l}</button>`).join("")}</div>` : ""}
        </section>`;
    }

    function cta() {
      const r = role(), q = myReq();
      if (r === "owner") return `<span class="tag mastered">${icon("check", 12)} You own this group</span>`;
      if (r) return `<span class="tag mastered">${icon("check", 12)} Member</span>`;
      if (q && q.status === "pending") return `<div class="stack" style="gap:6px;align-items:flex-end"><span class="tag learning">Request sent — waiting for approval</span><button class="btn sm ghost" data-act="cancel">Cancel request</button></div>`;
      if (q && q.status === "refused") return `<div class="stack" style="gap:6px;align-items:flex-end"><span class="tag revise">Your request wasn't accepted</span><button class="btn sm ghost" data-act="request">Ask again</button></div>`;
      return st.group.open ? `<button class="btn primary" data-act="join">${icon("plus", 15)} Join group</button>` : `<button class="btn primary" data-act="request">${icon("send", 15)} Request to join</button>`;
    }

    function body() {
      const r = role();
      if (!r) {
        return `<section class="grid g-2" style="margin-top:18px">
          <div class="card"><div class="card-head">${icon("users")}<h3>Members</h3></div><div class="member-cloud">${st.members.slice(0, 24).map((m) => `<span title="${esc(m.name)}">${NL.avatar(m, 34)}</span>`).join("")}</div>
            <p class="muted" style="font-size:13px;margin-top:10px">Join to see the chat, the leaderboard and the group's quiz challenges.</p></div>
          <div class="card"><div class="card-head">${icon("bulb")}<h3>Is this group for you?</h3></div>
            <div class="list">${[["Major", st.group.field || "All majors", store.state.profile.field], ["Level", levelName(st.group.level) || "Any level", levelName(store.state.profile.level)]].map(([k, v, mine]) => `<div class="li"><div class="grow"><b>${k}</b><small>Group: ${esc(v)} · You: ${esc(mine || "not set")}</small></div></div>`).join("")}</div></div>
        </section>`;
      }
      if (tab === "chat") return `<section class="card chat-card" style="margin-top:18px"><div class="gmsgs" id="msgs">${msgs()}</div>
        <form class="composer" id="send"><input class="input" id="txt" maxlength="1000" placeholder="Message ${esc(st.group.name)}…" autocomplete="off"/><button class="btn primary" type="submit">${icon("send", 16)}</button></form></section>`;
      if (tab === "board") return board();
      if (tab === "chal") return challenges();
      if (tab === "members") return members();
      return about();
    }

    function msgs() {
      if (!st.messages.length) return `<div class="empty small">${icon("chat", 28)}<div>No messages yet — say hello 👋</div></div>`;
      const owner = role() === "owner";
      return st.messages.map((m) => {
        if (m.kind === "result") return "";
        if (m.kind === "duel" && NL.duels.valid(m.code)) { const who2 = st.members.find((x) => x.id === m.by) || { name: m.name, color: m.color }; return `<div class="gmsg ${m.by === me.id ? "me" : ""}">${NL.avatar(who2, 30)}<div class="gb"><a class="chal duel-card" href="#/challenges?c=${m.code}"><div class="row" style="gap:10px"><span class="ico">${icon("zap")}</span><div class="grow"><b>${esc(m.title || "Challenge")}</b><small class="faint">${+m.count || 10} questions · code ${m.code}</small></div><span class="btn sm primary">Play</span></div></a><small class="faint">${esc(who2.name || "Student")} · ${ago(m.at)}</small></div></div>`; }
        if (m.kind === "system") return `<div class="gsys">${icon("users", 12)} ${esc(m.text || "")} · ${ago(m.at)}</div>`;
        const mine = m.by === me.id, who = st.members.find((x) => x.id === m.by) || { name: m.name, color: m.color };
        const del = mine || owner ? `<button class="icon-btn sm" data-del="${esc(m.id)}" title="Delete">${icon("trash", 12)}</button>` : "";
        if (m.kind === "challenge") return `<div class="gmsg ${mine ? "me" : ""}">${NL.avatar(who, 30)}<div class="gb">${chalCard(m)}<small class="faint">${esc(who.name || "Student")} · ${ago(m.at)} ${del}</small></div></div>`;
        return `<div class="gmsg ${mine ? "me" : ""}">${NL.avatar(who, 30)}<div class="gb"><div class="bubble">${esc(m.text || "").replace(/\n/g, "<br/>")}</div><small class="faint">${esc(who.name || "Student")} · ${ago(m.at)} ${del}</small></div></div>`;
      }).join("");
    }

    const validQs = (m) => (Array.isArray(m.qids) ? m.qids : []).map((id) => D.questions.find((q) => q.id === id)).filter(Boolean).slice(0, 10);
    const resultsOf = (m) => st.messages.filter((x) => x.kind === "result" && x.ref === m.id);
    function chalCard(m) {
      const qs = validQs(m), res = resultsOf(m), mineRes = res.find((x) => x.by === me.id), sub = D.subject(m.sid);
      return `<div class="chal">
        <div class="row" style="gap:10px"><span class="ico">${icon("target")}</span><div class="grow"><b>${esc(m.title || "Quiz challenge")}</b><small class="faint">${sub ? sub.name + " · " : ""}${qs.length} questions</small></div>
        ${mineRes ? `<span class="tag mastered">${+mineRes.score}/${+mineRes.total}</span>` : `<button class="btn sm primary" data-take="${esc(m.id)}">Take it</button>`}</div>
        ${res.length ? `<div class="chal-res">${res.sort((a, b) => b.score - a.score || a.at - b.at).slice(0, 6).map((x, i) => `<span>${i === 0 ? "🏆" : ""} ${esc(x.name || "Student")} <b>${+x.score}/${+x.total}</b></span>`).join("")}</div>` : ""}</div>`;
    }

    function board() {
      const rows = st.members.slice().sort((a, b) => (b.minutes7 || 0) - (a.minutes7 || 0) || (b.mastery || 0) - (a.mastery || 0));
      return `<section class="card" style="margin-top:18px"><div class="card-head">${icon("flame")}<h3>This week's leaderboard</h3><span class="sub">focus minutes, mastery and streaks members have shared</span></div>
        <div class="board">${rows.map((m, i) => `<div class="board-row ${m.id === me.id ? "me" : ""}"><span class="rank">${i < 3 ? ["🥇", "🥈", "🥉"][i] : i + 1}</span>${NL.avatar(m, 34)}<div class="grow"><b>${esc(m.name || "Student")}${m.id === me.id ? " (you)" : ""}</b><small class="faint">${esc(m.field || "")}${m.level ? " · " + esc(levelName(m.level)) : ""}</small></div>
          <div class="bstat"><b>${Math.round((+m.minutes7 || 0) / 6) / 10}h</b><small>this week</small></div><div class="bstat"><b>${+m.mastery || 0}%</b><small>mastery</small></div><div class="bstat"><b>${+m.streak || 0}</b><small>day streak</small></div><div class="bstat"><b>${+m.answers || 0}</b><small>answers</small></div></div>`).join("")}</div>
        <p class="faint" style="font-size:12px;margin-top:12px">Your numbers update each time you open the group.</p></section>`;
    }

    function challenges() {
      const list = st.messages.filter((m) => m.kind === "challenge").reverse();
      return `<section class="card" style="margin-top:18px"><div class="card-head">${icon("target")}<h3>Quiz challenges</h3><div class="right"><button class="btn sm primary" data-act="newchal">${icon("plus", 14)} New challenge</button></div></div>
        <p class="muted" style="font-size:13px;margin-bottom:12px">Pick a subject; everyone answers the same questions. Results show up for the whole group, and every answer also updates your own Learning Twin.</p>
        <div class="stack">${list.length ? list.map(chalCard).join("") : `<div class="empty small">${icon("target", 28)}<div>No challenges yet — start one!</div></div>`}</div></section>`;
    }

    function members() {
      const owner = role() === "owner", reqs = st.requests.filter((r) => r.status === "pending");
      return `<section class="grid g-2" style="margin-top:18px">
        ${owner ? `<div class="card"><div class="card-head">${icon("users")}<h3>Join requests</h3><span class="sub">${reqs.length}</span></div>
          <div class="list">${reqs.length ? reqs.map((r) => `<div class="li" style="align-items:flex-start">${NL.avatar(r, 36)}<div class="grow"><b>${esc(r.name || "Student")}</b><small>${esc(r.field || "Major not set")} · ${esc(levelName(r.level) || "Level not set")} · ${ago(r.at || Date.now())}</small>${r.msg ? `<p class="muted" style="font-size:13px;margin-top:4px">“${esc(r.msg)}”</p>` : ""}</div>
            <div class="row" style="gap:6px"><button class="btn sm primary" data-accept="${esc(r.id)}">${icon("check", 13)} Accept</button><button class="btn sm ghost" data-refuse="${esc(r.id)}">${icon("x", 13)} Refuse</button></div></div>`).join("") : `<div class="empty small">No pending requests.</div>`}</div></div>` : ""}
        <div class="card ${owner ? "" : "span-2"}"><div class="card-head">${icon("users")}<h3>Members</h3><span class="sub">${st.members.length}</span></div>
          <div class="list">${st.members.slice().sort((a, b) => (a.role === "owner" ? -1 : 0) - (b.role === "owner" ? -1 : 0)).map((m) => `<div class="li">${NL.avatar(m, 34)}<div class="grow"><b>${esc(m.name || "Student")}${m.id === me.id ? " (you)" : ""}</b><small>${esc(m.field || "")}${m.level ? " · " + esc(levelName(m.level)) : ""} · joined ${ago(m.joined || Date.now())}</small></div>
            ${m.role === "owner" ? `<span class="tag mastered">Owner</span>` : owner ? `<button class="btn sm ghost" data-kick="${esc(m.id)}">Remove</button>` : ""}</div>`).join("")}</div></div>
      </section>`;
    }

    function about() {
      const owner = role() === "owner";
      if (owner) return `<section class="card" style="margin-top:18px"><div class="card-head">${icon("settings")}<h3>Group settings</h3></div><div id="gform">${groupForm(st.group)}</div>
        <div class="row between" style="margin-top:8px"><button class="btn danger" data-act="delete">${icon("trash", 15)} Delete group</button><button class="btn primary" data-act="save">${icon("check", 15)} Save changes</button></div></section>`;
      return `<section class="card" style="margin-top:18px"><div class="card-head">${icon("settings")}<h3>Membership</h3></div>
        <p class="muted" style="font-size:13px">You can leave at any time. Your own progress stays in your account.</p>
        <button class="btn danger" data-act="leave" style="margin-top:12px">${icon("x", 15)} Leave group</button></section>`;
    }

    function draw(full) {
      if (!st.group) { root.innerHTML = `<div class="empty">${icon("users", 32)}<div><b>This group no longer exists.</b></div><a class="btn ghost" href="#/groups" style="margin-top:12px">${icon("arrow", 15)} All groups</a></div>`; G().mine(gid) && G().setMine(gid, null); return; }
      syncMine();
      const focused = document.activeElement && root.contains(document.activeElement) && /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName);
      if (!full && root.querySelector("#ghead")) {
        // live update without disturbing what's being typed
        root.querySelector("#ghead").innerHTML = header();
        if (tab === "chat" && root.querySelector("#msgs")) { const box = root.querySelector("#msgs"), atEnd = box.scrollHeight - box.scrollTop - box.clientHeight < 80; box.innerHTML = msgs(); if (atEnd) box.scrollTop = box.scrollHeight; return; }
        if (tab === "about" && focused) return;
      }
      root.innerHTML = `<div id="ghead">${header()}</div><div id="gbody">${body()}</div>`;
      if (tab === "about" && root.querySelector("#gsw")) bindSwatches(root);
      const box = root.querySelector("#msgs"); if (box) box.scrollTop = box.scrollHeight;
    }
    const redrawBody = () => { root.querySelector("#gbody").innerHTML = body(); if (tab === "about" && root.querySelector("#gsw")) bindSwatches(root); const box = root.querySelector("#msgs"); if (box) { box.scrollTop = box.scrollHeight; root.querySelector("#txt")?.focus(); } };

    const act = async (fn, ok) => { try { await fn(); ok && NL.toast(ok, "success"); } catch (e) { NL.toast("Couldn't save: " + (e.message || e.code || "try again"), "danger"); } };

    const onClick = async (e) => {
      const tb = e.target.closest("#gtabs [data-t]"); if (tb) { tab = tb.dataset.t; root.querySelectorAll("#gtabs button").forEach((x) => x.classList.toggle("on", x === tb)); redrawBody(); return; }
      const a = e.target.closest("[data-act]"), k = a?.dataset.act;
      if (k === "join") return act(async () => { await be.joinOpen(gid, { ...me, ...G().myStats() }, st.members.length); G().setMine(gid, { name: st.group.name, status: "member" }); NL.fun.event("group"); await be.post(gid, { kind: "system", by: me.id, name: me.name, color: me.color, text: `${me.name} joined the group` }, st.messages); }, "Welcome to the group ✦");
      if (k === "request") return askToJoin();
      if (k === "cancel") return act(async () => { await be.cancelRequest(gid, me.id); G().setMine(gid, null); }, "Request cancelled");
      if (k === "newchal") return newChallenge();
      if (k === "leave") { if (await NL.confirm("Leave this group?", "You can ask to join again later.", "Leave")) act(async () => { await be.removeMember(gid, me.id, st.members.length); G().setMine(gid, null); NL.go("groups"); }, "You left the group"); return; }
      if (k === "delete") { if (await NL.confirm("Delete this group?", "The chat, challenges and member list are deleted for everyone. This can't be undone.")) act(async () => { await be.deleteGroup(gid); G().setMine(gid, null); NL.go("groups"); }, "Group deleted"); return; }
      if (k === "save") { const meta = readForm(root.querySelector("#gform")); if (meta) act(async () => { await be.updateGroup(gid, meta); G().setMine(gid, { name: meta.name }); }, "Group updated"); return; }
      const ac = e.target.closest("[data-accept]"), rf = e.target.closest("[data-refuse]"), kick = e.target.closest("[data-kick]"), del = e.target.closest("[data-del]"), take = e.target.closest("[data-take]");
      if (ac) { const r = st.requests.find((x) => x.id === ac.dataset.accept); if (r) act(async () => { await be.decide(gid, r, true, st.members.length); await be.post(gid, { kind: "system", by: me.id, name: me.name, color: me.color, text: `${r.name} joined the group` }, st.messages); }, `${r.name} is now a member`); }
      if (rf) { const r = st.requests.find((x) => x.id === rf.dataset.refuse); if (r) act(() => be.decide(gid, r, false, st.members.length), "Request refused"); }
      if (kick) { const m = st.members.find((x) => x.id === kick.dataset.kick); if (m && await NL.confirm(`Remove ${m.name}?`, "They can ask to join again later.", "Remove")) act(() => be.removeMember(gid, m.id, st.members.length), "Member removed"); }
      if (del) { const m = st.messages.find((x) => x.id === del.dataset.del); if (m) act(async () => { await be.deleteMessage(gid, m.id); for (const r of resultsOf(m)) await be.deleteMessage(gid, r.id); }); }
      if (take) { const m = st.messages.find((x) => x.id === take.dataset.take); if (m) takeChallenge(m); }
    };
    const onSubmit = (e) => {
      if (e.target.id !== "send") return; e.preventDefault();
      const inp = root.querySelector("#txt"), text = inp.value.trim(); if (!text) return;
      inp.value = "";
      act(() => be.post(gid, { kind: "msg", by: me.id, name: me.name, color: me.color, text: text.slice(0, 1000) }, st.messages));
    };
    root.addEventListener("click", onClick);
    root.addEventListener("submit", onSubmit);

    function askToJoin() {
      NL.modal({
        title: icon("send") + " Request to join", body: `<p class="muted">The group owner will see your name, major and level, and can accept or refuse your request.</p>
          <div class="li" style="margin:12px 0">${NL.avatar(me, 36)}<div class="grow"><b>${esc(me.name)}</b><small>${esc(me.field || "Major not set")} · ${esc(levelName(me.level) || "Level not set")}</small></div></div>
          <label class="field"><span>Message to the owner (optional)</span><textarea class="input" id="rmsg" rows="3" maxlength="300" placeholder="Hi! I'm in L2 too and preparing the networks exam…"></textarea></label>`,
        actions: [{ label: t("Cancel") }, { label: "Send request", kind: "primary", onClick: (w) => act(async () => { await be.requestJoin(gid, { ...me, msg: w.querySelector("#rmsg").value.trim().slice(0, 300) }); G().setMine(gid, { name: st.group.name, status: "pending" }); }, "Request sent — you'll be notified when the owner answers") }],
      });
    }

    function newChallenge() {
      NL.modal({
        title: icon("target") + " New quiz challenge", body: `<label class="field"><span>Subject</span><select class="select" id="csid">${D.subjects.map((s) => `<option value="${s.id}" ${s.id === st.group.sid ? "selected" : ""}>${s.name}</option>`).join("")}</select></label>
          <label class="field"><span>Questions</span><div class="seg" id="ccount"><button data-n="5" class="on">5</button><button data-n="8">8</button><button data-n="10">10</button></div></label>
          <label class="field"><span>Title (optional)</span><input class="input" id="ctitle" maxlength="80" placeholder="Friday warm-up"/></label>`,
        onMount: (w) => w.querySelector("#ccount").addEventListener("click", (e) => { const b = e.target.closest("[data-n]"); if (b) w.querySelectorAll("#ccount button").forEach((x) => x.classList.toggle("on", x === b)); }),
        actions: [{ label: t("Cancel") }, { label: "Post challenge", kind: "primary", onClick: (w) => {
          const sid = w.querySelector("#csid").value, n = +w.querySelector("#ccount .on").dataset.n;
          const pool = D.questions.filter((q) => D.concept(q.c)?.s === sid).sort(() => Math.random() - 0.5).slice(0, n);
          const title = w.querySelector("#ctitle").value.trim().slice(0, 80) || `${D.subject(sid).name} challenge`;
          act(() => be.post(gid, { kind: "challenge", by: me.id, name: me.name, color: me.color, title, sid, qids: pool.map((q) => q.id) }, st.messages), "Challenge posted");
        } }],
      });
    }

    function takeChallenge(m) {
      const qs = validQs(m); if (!qs.length) return NL.toast("This challenge has no valid questions", "info");
      NL.modal({
        title: icon("target") + " " + esc(m.title || "Quiz challenge"), wide: true,
        body: `<div class="stack" id="cq">${qs.map((q, i) => `<div class="practice-q" data-i="${i}"><b>${i + 1}. ${esc(q.q)}</b><div class="opts">${q.o.map((o, j) => `<label class="opt-row"><input type="radio" name="q${i}" value="${j}"/> ${esc(o)}</label>`).join("")}</div></div>`).join("")}</div>`,
        actions: [{ label: t("Cancel") }, { label: "Submit answers", kind: "primary", onClick: (w) => {
          let score = 0;
          qs.forEach((q, i) => {
            const pick = w.querySelector(`input[name=q${i}]:checked`), v = pick ? +pick.value : -1, ok = v === q.a;
            if (ok) score++; else NL.addMistake(q, v, "Group challenge");
            store.record(q.c, ok, 0.25);
          });
          store.logMinutes(Math.max(1, Math.round(qs.length * 0.8))); store.commit();
          act(() => be.post(gid, { kind: "result", ref: m.id, by: me.id, name: me.name, color: me.color, score, total: qs.length }, st.messages));
          NL.modal({ title: score === qs.length ? "Perfect score 🏆" : "Challenge done", body: `<p style="font-size:42px;font-weight:800;text-align:center" class="grad-text">${score}/${qs.length}</p>
            <div class="stack">${qs.map((q, i) => { const pick = w.querySelector(`input[name=q${i}]:checked`), v = pick ? +pick.value : -1; return `<div class="li"><span class="tag ${v === q.a ? "mastered" : "revise"}">${v === q.a ? "✓" : "✗"}</span><div class="grow"><b>${esc(q.q)}</b><small>${esc(q.o[q.a])} — ${esc(q.e)}</small></div></div>`; }).join("")}</div>
            <p class="muted" style="font-size:13px;margin-top:10px">Your answers updated your Learning Twin; mistakes went to your Mistake Notebook.</p>`, actions: [{ label: "Close", kind: "primary" }] });
        } }],
      });
    }

    unsub = be.watchGroup(gid, (next) => {
      if ((next.loaded & 3) !== 3) return;
      clearTimeout(timer);
      const first = !st; st = next; draw(first);
    }, () => { clearTimeout(timer); if (!st) root.innerHTML = `<div class="empty">Couldn't open this group.</div>`; });
    return () => { clearTimeout(timer); unsub && unsub(); root.removeEventListener("click", onClick); root.removeEventListener("submit", onSubmit); };
  }

  NL.groups.checkPending = refreshPending;

  NL.views.groups = {
    title: "Study groups", icon: "users", desc: "Find classmates at your level, chat and challenge each other",
    render(root, params) {
      if (params.g && /^[a-z0-9]{4,40}$/i.test(params.g)) return renderGroup(root, params.g);
      return renderHome(root, params);
    },
  };
})();
