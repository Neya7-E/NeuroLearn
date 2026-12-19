/* Knowledge Universe — an interactive 3D galaxy of connected concepts, coloured by mastery. */
(function () {
  const NL = window.NL;
  const { t, icon, esc, store, data: D } = NL;
  const COLORS = { mastered: "#34d399", learning: "#fbbf24", revise: "#fb7185", new: "#8f95c2" };

  function layout() {
    const nodes = [], R = 225;
    const hubs = D.subjects.map((s, i) => {
      const a = (i / D.subjects.length) * Math.PI * 2;
      return { hub: true, s: s.id, a, x: Math.sin(a) * R, y: (i % 2 ? -1 : 1) * 55, z: Math.cos(a) * R };
    });
    hubs.forEach((h) => {
      const cs = D.conceptsOf(h.s), n = cs.length;
      cs.forEach((c, k) => {
        // fibonacci sphere around the hub
        const yk = 1 - ((k + 0.5) / n) * 2, rk = Math.sqrt(1 - yk * yk), th = k * 2.39996 + h.a;
        const r = 78;
        nodes.push({ id: c.id, c, s: h.s, x: h.x + Math.cos(th) * rk * r, y: h.y + yk * r * 0.85, z: h.z + Math.sin(th) * rk * r });
      });
    });
    const core = { core: true, x: 0, y: 0, z: 0 };
    return { nodes, hubs, core };
  }

  NL.views.universe = {
    title: "Knowledge Universe", icon: "orbit", desc: "Interactive 3D map of concepts and how they connect",
    render(root, params) {
      const L = layout();
      const byId = {}; L.nodes.forEach((n) => (byId[n.id] = n));
      const edges = []; L.nodes.forEach((n) => n.c.req.forEach((r) => byId[r] && edges.push([byId[r], n])));
      let sel = params.c && byId[params.c] ? params.c : null;
      let filter = sel ? byId[sel].s : "";
      let rotY = 0.4, rotX = -0.18, targetY = null, zoom = 1, targetZoom = 1, hover = null, drag = null, raf = 0, idle = true;

      root.innerHTML = `
      <div class="page-head" style="margin-bottom:16px"><div><div class="eyebrow">${icon("orbit", 14)} ${t("Learning Center")}</div><h1>${t("Knowledge Universe")}</h1>
        <p>Every star is a concept; lines are prerequisites. Colours come from your Digital Learning Twin. Drag to rotate, scroll to zoom, click a star to open its lesson and exercises.</p></div></div>
      <div class="universe">
        <div class="space" id="space">
          <canvas id="cv"></canvas>
          <div class="space-ui"><div class="chips" id="flt"><button class="chip ${!filter ? "on" : ""}" data-s="">All subjects</button>${D.subjects.map((s) => `<button class="chip ${filter === s.id ? "on" : ""}" data-s="${s.id}"><i class="sw" style="background:${s.color}"></i>${s.name}</button>`).join("")}</div></div>
          <div class="legend"><span><i class="sw" style="background:${COLORS.mastered}"></i>${t("Mastered")}</span><span><i class="sw" style="background:${COLORS.learning}"></i>${t("Learning")}</span><span><i class="sw" style="background:${COLORS.revise}"></i>${t("Needs revision")}</span><span><i class="sw" style="background:${COLORS.new}"></i>${t("Not started")}</span></div>
          <div class="hint-ui">drag · scroll · click</div>
          <div class="tooltip" id="tip"></div>
        </div>
        <aside class="card concept-panel" id="panel"></aside>
      </div>`;

      const space = root.querySelector("#space"), cv = root.querySelector("#cv"), ctx = cv.getContext("2d"), tip = root.querySelector("#tip"), panel = root.querySelector("#panel");
      let W = 0, H = 0, dpr = 1;
      const stars = Array.from({ length: 260 }, () => ({ x: Math.random(), y: Math.random(), r: Math.random() * 1.3 + 0.2, p: Math.random() * 6 }));
      const resize = () => { dpr = Math.min(2, window.devicePixelRatio || 1); W = space.clientWidth; H = space.clientHeight; cv.width = W * dpr; cv.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); };
      const ro = new ResizeObserver(resize); ro.observe(space); resize();

      function project(p) {
        const cy = Math.cos(rotY), sy = Math.sin(rotY), cx = Math.cos(rotX), sx = Math.sin(rotX);
        let x = p.x * cy + p.z * sy, z = -p.x * sy + p.z * cy, y = p.y;
        const y2 = y * cx - z * sx; z = y * sx + z * cx;
        const f = 780, sc = (f / (f + z)) * zoom * Math.min(W * 1.15, H) / 820;
        return { X: W / 2 + x * sc, Y: H / 2 + y2 * sc, z, sc };
      }
      function focusSubject(sid) {
        if (!sid) { targetY = null; targetZoom = 1; return; }
        const h = L.hubs.find((x) => x.s === sid);
        let tY = Math.PI - h.a;
        while (tY - rotY > Math.PI) tY -= 2 * Math.PI; while (rotY - tY > Math.PI) tY += 2 * Math.PI;
        targetY = tY; targetZoom = 1.35;
      }

      function frame(time) {
        raf = requestAnimationFrame(frame);
        if (targetY != null) { rotY += (targetY - rotY) * 0.06; if (Math.abs(targetY - rotY) < 0.001) targetY = null; }
        else if (!drag && !hover && idle) rotY += 0.0012;
        zoom += (targetZoom - zoom) * 0.08;
        ctx.clearRect(0, 0, W, H);
        // stars
        stars.forEach((s) => { ctx.globalAlpha = 0.35 + 0.35 * Math.sin(time / 900 + s.p); ctx.fillStyle = "#cdd3ff"; ctx.beginPath(); ctx.arc(((s.x * W + rotY * 18) % W + W) % W, s.y * H, s.r, 0, 7); ctx.fill(); });
        ctx.globalAlpha = 1;
        const P = new Map();
        L.nodes.forEach((n) => P.set(n, project(n)));
        L.hubs.forEach((h) => P.set(h, project(h)));
        const core = project(L.core);
        const dim = (s) => (filter && s !== filter ? 0.14 : 1);

        // core links
        L.hubs.forEach((h) => { const p = P.get(h); const g = ctx.createLinearGradient(core.X, core.Y, p.X, p.Y); g.addColorStop(0, "rgba(139,123,255,.35)"); g.addColorStop(1, "rgba(139,123,255,0)"); ctx.strokeStyle = g; ctx.globalAlpha = dim(h.s); ctx.lineWidth = 1; ctx.setLineDash([2, 6]); ctx.beginPath(); ctx.moveTo(core.X, core.Y); ctx.lineTo(p.X, p.Y); ctx.stroke(); });
        ctx.setLineDash([]);
        // hub → concept spokes
        L.nodes.forEach((n) => { const a = P.get(n), h = P.get(L.hubs.find((x) => x.s === n.s)); ctx.globalAlpha = 0.08 * dim(n.s); ctx.strokeStyle = D.subject(n.s).color; ctx.beginPath(); ctx.moveTo(h.X, h.Y); ctx.lineTo(a.X, a.Y); ctx.stroke(); });
        // prerequisite edges
        edges.forEach(([a, b]) => {
          const pa = P.get(a), pb = P.get(b), hot = sel === a.id || sel === b.id || hover === a || hover === b;
          ctx.globalAlpha = (hot ? 0.9 : 0.32) * dim(a.s) * Math.max(0.35, Math.min(1, (pa.sc + pb.sc) / 2));
          ctx.strokeStyle = hot ? "#c4b8ff" : D.subject(a.s).color; ctx.lineWidth = hot ? 2 : 1.1;
          ctx.beginPath(); ctx.moveTo(pa.X, pa.Y); ctx.lineTo(pb.X, pb.Y); ctx.stroke();
        });
        // core
        ctx.globalAlpha = 1;
        let g = ctx.createRadialGradient(core.X, core.Y, 0, core.X, core.Y, 46 * core.sc);
        g.addColorStop(0, "rgba(167,139,250,.95)"); g.addColorStop(0.35, "rgba(99,102,241,.45)"); g.addColorStop(1, "rgba(34,211,238,0)");
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(core.X, core.Y, 46 * core.sc, 0, 7); ctx.fill();
        ctx.fillStyle = "#fff"; ctx.font = `700 ${11 * Math.max(.8, core.sc)}px Inter, sans-serif`; ctx.textAlign = "center"; ctx.fillText("YOU · TWIN", core.X, core.Y + 4);

        // draw hubs + nodes depth-sorted
        const items = [...L.hubs, ...L.nodes].sort((a, b) => P.get(b).z - P.get(a).z);
        items.forEach((n) => {
          const p = P.get(n), al = dim(n.s) * Math.max(0.3, Math.min(1, 0.4 + p.sc * 0.6));
          ctx.globalAlpha = al;
          if (n.hub) {
            const col = D.subject(n.s).color, r = 30 * p.sc;
            const hg = ctx.createRadialGradient(p.X, p.Y, 0, p.X, p.Y, r * 2.4); hg.addColorStop(0, col + "55"); hg.addColorStop(1, col + "00");
            ctx.fillStyle = hg; ctx.beginPath(); ctx.arc(p.X, p.Y, r * 2.4, 0, 7); ctx.fill();
            ctx.fillStyle = "#fff"; ctx.font = `800 ${Math.max(11, 13 * p.sc)}px Inter, sans-serif`; ctx.textAlign = "center";
            ctx.fillText(D.subject(n.s).name.toUpperCase(), p.X, p.Y - r * 1.2);
            ctx.font = `600 ${Math.max(10, 11 * p.sc)}px Inter, sans-serif`; ctx.fillStyle = col; if (store.assessedCount(n.s)) ctx.fillText(NL.pct(store.subjectMastery(n.s)), p.X, p.Y - r * 1.2 + 15 * p.sc);
            return;
          }
          const m = store.mastery(n.id), col = COLORS[store.status(m)], r = (m ? 5 + m * 5 : 5.5) * p.sc;
          const pulse = n.id === sel ? 1 + 0.15 * Math.sin(time / 250) : 1;
          const ng = ctx.createRadialGradient(p.X, p.Y, 0, p.X, p.Y, r * 4 * pulse); ng.addColorStop(0, col + "aa"); ng.addColorStop(1, col + "00");
          ctx.fillStyle = ng; ctx.beginPath(); ctx.arc(p.X, p.Y, r * 4 * pulse, 0, 7); ctx.fill();
          ctx.fillStyle = col; ctx.beginPath(); ctx.arc(p.X, p.Y, r, 0, 7); ctx.fill();
          ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(p.X - r * .3, p.Y - r * .3, r * .35, 0, 7); ctx.fill();
          if (n.id === sel || n === hover) { ctx.strokeStyle = "#fff"; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(p.X, p.Y, r + 6, 0, 7); ctx.stroke(); }
          if (p.sc > 1.0 || n.id === sel || n === hover || (filter && n.s === filter)) {
            ctx.font = `600 ${Math.max(10.5, 11.5 * p.sc)}px Inter, sans-serif`; ctx.textAlign = "center";
            ctx.fillStyle = "rgba(230,232,255,.92)"; ctx.fillText(n.c.name, p.X, p.Y + r + 15);
          }
          n._p = p; n._r = r;
        });
        ctx.globalAlpha = 1;
      }
      raf = requestAnimationFrame(frame);

      function pick(e) {
        const b = cv.getBoundingClientRect(), x = e.clientX - b.left, y = e.clientY - b.top;
        let best = null, bd = 1e9;
        L.nodes.forEach((n) => { if (!n._p || (filter && n.s !== filter)) return; const d = Math.hypot(n._p.X - x, n._p.Y - y); if (d < n._r + 10 && d < bd) { bd = d; best = n; } });
        return { n: best, x, y };
      }
      const onDown = (e) => { drag = { x: e.clientX, y: e.clientY, rx: rotX, ry: rotY, moved: false }; cv.setPointerCapture(e.pointerId); cv.classList.add("dragging"); targetY = null; };
      const onMove = (e) => {
        if (drag) {
          const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
          if (Math.abs(dx) + Math.abs(dy) > 3) drag.moved = true;
          rotY = drag.ry + dx * 0.006; rotX = Math.max(-1.1, Math.min(1.1, drag.rx + dy * 0.004));
          return;
        }
        const { n, x, y } = pick(e); hover = n;
        if (n) { const m = store.mastery(n.id); tip.innerHTML = `<b>${esc(n.c.name)}</b><small>${D.subject(n.s).name} · ${m ? NL.pct(m) + " · " : ""}${NL.statusLabel(store.status(m))}</small>`; tip.style.left = x + "px"; tip.style.top = y + "px"; tip.classList.add("show"); cv.style.cursor = "pointer"; }
        else { tip.classList.remove("show"); cv.style.cursor = ""; }
      };
      const onUp = (e) => {
        cv.classList.remove("dragging");
        if (drag && !drag.moved) { const { n } = pick(e); if (n) select(n.id); }
        drag = null;
      };
      const onWheel = (e) => { e.preventDefault(); targetZoom = Math.max(0.55, Math.min(2.6, targetZoom * (e.deltaY > 0 ? 0.9 : 1.1))); };
      cv.addEventListener("pointerdown", onDown); cv.addEventListener("pointermove", onMove); cv.addEventListener("pointerup", onUp);
      cv.addEventListener("pointerleave", () => { hover = null; tip.classList.remove("show"); });
      cv.addEventListener("wheel", onWheel, { passive: false });

      root.querySelector("#flt").addEventListener("click", (e) => {
        const b = e.target.closest("[data-s]"); if (!b) return;
        filter = b.dataset.s; root.querySelectorAll("#flt .chip").forEach((x) => x.classList.toggle("on", x === b));
        focusSubject(filter); if (!filter) { sel = null; } drawPanel();
      });

      function select(id) { sel = id; filter = byId[id].s; root.querySelectorAll("#flt .chip").forEach((x) => x.classList.toggle("on", x.dataset.s === filter)); focusSubject(filter); drawPanel(); history.replaceState(null, "", "#/universe?c=" + id); }

      let qi = 0;
      function drawPanel() {
        if (!sel) {
          const counts = { mastered: 0, learning: 0, revise: 0, new: 0 };
          D.concepts.forEach((c) => counts[store.status(store.mastery(c.id))]++);
          const list = filter ? D.conceptsOf(filter) : D.concepts;
          panel.innerHTML = `<div class="card-head">${icon("orbit")}<h3>${filter ? D.subject(filter).name : "Your universe"}</h3></div>
            <div class="grid g-2" style="gap:8px;margin-bottom:16px">${Object.entries(counts).map(([k, v]) => `<div class="hcell ${k}" style="flex-direction:column;cursor:default"><b style="font-size:22px">${v}</b><span>${NL.statusLabel(k)}</span></div>`).join("")}</div>
            <p class="muted" style="font-size:13px;margin-bottom:14px">At the centre is <b>you</b> — the Digital Learning Twin. Every module sends it evidence, and the universe recolours itself as you learn.</p>
            <div class="faint" style="font-size:12px;font-weight:600;margin-bottom:8px">${filter ? "Concepts in this subject" : store.assessedCount() ? "Needs attention" : "Start anywhere — every concept is waiting"}</div>
            <div class="list">${list.map((c) => ({ c, m: store.mastery(c.id) })).sort((a, b) => a.m - b.m).slice(0, filter ? 20 : 7).map(({ c, m }) => `<div class="li" style="cursor:pointer" data-c="${c.id}"><span class="sw" style="background:${COLORS[store.status(m)]}"></span><div class="grow"><b>${esc(c.name)}</b><small>${D.subject(c.s).name}</small></div><span class="tag ${store.status(m)}">${m ? NL.pct(m) : NL.statusLabel("new")}</span></div>`).join("")}</div>`;
          return;
        }
        const c = D.concept(sel), m = store.mastery(c.id), st = store.status(m), sub = D.subject(c.s);
        const unlocks = D.concepts.filter((x) => x.req.includes(c.id));
        const qs = NL.data.questionsOf(c.id);
        panel.innerHTML = `
          <div class="row between"><span class="tag" style="color:${sub.color}">${sub.name}</span><button class="icon-btn" id="close" style="width:30px;height:30px">${icon("x", 14)}</button></div>
          <h2>${esc(c.name)}</h2>
          <div class="row" style="margin:6px 0 14px"><span class="tag ${st}">${NL.statusLabel(st)}</span><span class="faint" style="font-size:12px">${store.state.mastery[c.id]?.attempts || 0} attempts recorded</span></div>
          <div class="meter ${st === "mastered" ? "ok" : st === "learning" ? "warn" : "bad"}" style="height:10px"><i style="width:${m * 100}%"></i></div>
          <div class="row between faint" style="font-size:12px;margin-top:5px"><span>Estimated mastery</span><b style="color:var(--text)">${st === "new" ? "not assessed yet — answer the practice below" : NL.pct(m)}</b></div>
          <div class="divider"></div>
          <div class="prose" style="font-size:14px">${NL.md(c.lesson)}</div>
          ${c.req.length ? `<div class="faint" style="font-size:12px;font-weight:600;margin:14px 0 6px">Builds on</div><div class="prereq">${c.req.map((r) => `<button class="chip" data-c="${r}"><i class="sw" style="background:${COLORS[store.status(store.mastery(r))]}"></i>${esc(D.concept(r).name)}</button>`).join("")}</div>` : ""}
          ${unlocks.length ? `<div class="faint" style="font-size:12px;font-weight:600;margin:14px 0 6px">Unlocks</div><div class="prereq">${unlocks.map((r) => `<button class="chip" data-c="${r.id}">${esc(r.name)} ${icon("arrow", 12)}</button>`).join("")}</div>` : ""}
          <div class="row" style="margin-top:16px">
            <a class="btn primary sm" href="#/tutor?c=${c.id}">${icon("chat", 14)} ${t("Explain")}</a>
            <a class="btn ghost sm" href="#/reverse?c=${c.id}">${icon("reverse", 14)} ${t("Teach it back")}</a>
            <a class="btn ghost sm" href="#/exams?c=${c.id}">${icon("exam", 14)} ${t("Exam")}</a>
          </div>
          <div class="divider"></div>
          <div class="card-head" style="margin-bottom:4px">${icon("target")}<h3>Quick practice</h3><span class="right faint" style="font-size:12px">${qs.length ? (qi % qs.length) + 1 + " / " + qs.length : ""}</span></div>
          <div id="pq"></div>`;
        drawQ();
      }
      function drawQ() {
        const qs = NL.data.questionsOf(sel), box = panel.querySelector("#pq");
        if (!qs.length) { box.innerHTML = `<div class="empty small">No questions yet.</div>`; return; }
        const q = qs[qi % qs.length];
        box.innerHTML = `<div class="practice-q"><b>${esc(q.q)}</b>${q.o.map((o, i) => `<button class="opt" data-i="${i}"><span class="k">${"ABCD"[i]}</span>${esc(o)}</button>`).join("")}<div id="pexp"></div></div>`;
        box.onclick = (e) => {
          const b = e.target.closest(".opt"); if (!b || box.dataset.done) return;
          box.dataset.done = 1;
          const i = +b.dataset.i, ok = i === q.a;
          box.querySelectorAll(".opt").forEach((x, k) => { if (k === q.a) x.classList.add("right"); else if (x === b) x.classList.add("wrong"); });
          store.record(q.c, ok, 0.25);
          if (!ok) NL.addMistake(q, i, "Knowledge Universe");
          store.commit();
          box.querySelector("#pexp").innerHTML = `<p class="muted" style="font-size:13px;margin-top:10px">${ok ? "✅ Correct! " : "❌ Not quite. "}${esc(q.e)}</p><button class="btn sm ghost" id="nextq" style="margin-top:10px">${t("Next")} ${icon("arrow", 13)}</button>`;
          box.querySelector("#nextq").onclick = () => { qi++; delete box.dataset.done; drawPanel(); };
        };
      }
      panel.addEventListener("click", (e) => {
        if (e.target.closest("#close")) { sel = null; history.replaceState(null, "", "#/universe"); drawPanel(); return; }
        const c = e.target.closest("[data-c]"); if (c) { qi = 0; select(c.dataset.c); }
      });

      if (sel) focusSubject(filter);
      drawPanel();
      return () => { cancelAnimationFrame(raf); ro.disconnect(); };
    },
  };
})();
