/* NeuroLearn — shell: navigation, router, theme, language, smart search, onboarding, PWA. */
(function () {
  const NL = window.NL;
  const { t, icon, esc, store } = NL;
  const V = NL.views;

  const NAV = [
    { items: ["dashboard"] },
    { group: "Learning Center", items: ["tutor", "library", "universe", "reverse"] },
    { group: "Organization Center", items: ["planner", "focus"] },
    { group: "Assessment Center", items: ["exams", "memory", "twin", "mistakes"] },
    { group: "Collaboration Center", items: ["groups", "challenges"] },
  ];

  const $ = (s) => document.querySelector(s);
  let cleanup = null;
  let current = null;

  function badge(name) {
    if (name === "memory") { const n = store.dueCards().length; return n ? `<span class="badge">${n}</span>` : ""; }
    if (name === "mistakes") { const n = store.state.mistakes.filter((m) => !m.resolved).length; return n ? `<span class="badge soft">${n}</span>` : ""; }
    if (name === "groups") { const n = NL.groups.requests; return n ? `<span class="badge">${n}</span>` : ""; }
    return "";
  }

  function renderNav() {
    $("#nav").innerHTML = NAV.map((g) => {
      return `<div class="nav-group">${g.group ? `<div class="nav-label">${t(g.group)}</div>` : ""}
        ${g.items.map((n) => `<a class="nav-item ${current === n ? "active" : ""}" href="#/${n}">${icon(V[n].icon)}<span>${t(V[n].title)}</span>${badge(n)}</a>`).join("")}</div>`;
    }).join("");
    const p = store.state.profile, acc = NL.account.current || {};
    $("#sidebar-foot").innerHTML = `
      <a class="nav-item ${current === "settings" ? "active" : ""}" href="#/settings">${icon("settings")}<span>${t("Settings")}</span></a>
      <div class="me ${current === "account" ? "active" : ""}"><a class="me-link" href="#/account" title="${t("My account")}">${NL.avatar(p, 34)}
        <div><b>${esc(p.name || "Student")}</b><small>${acc.mode === "cloud" ? "Claude account" : acc.username ? "@" + esc(acc.username) : NL.pct(store.overall())}</small></div></a>
        <button class="icon-btn sm" id="signout" title="Sign out" aria-label="Sign out">${icon("logout", 16)}</button></div>`;
    $("#signout").onclick = () => NL.account.signOut();
  }

  function renderTopbar() {
    $("#menu-btn").innerHTML = icon("menu");
    $("#search-btn").innerHTML = `${icon("search", 16)}<span>${t("Search everything…")}</span><kbd>Ctrl K</kbd>`;
    const on = NL.ai.online();
    $("#ai-pill").className = "pill " + (on ? "pill-on" : "pill-off");
    $("#ai-pill").innerHTML = on ? `<i class="dot"></i>${t("AI connected")}` : `${icon("wifiOff", 14)}${t("Offline mode")}`;
    $("#ai-pill").title = NL.ai.backend() === "claude" ? "Claude, built into claude.ai" : on ? "Claude (" + store.state.settings.model + ")" : "Add a Claude API key in Settings for full AI features";
    $("#lang-switch").innerHTML = NL.languages.map((l) => `<button class="${store.state.profile.lang === l.id ? "on" : ""}" data-lang="${l.id}">${l.id.toUpperCase()}</button>`).join("");
    $("#theme-btn").innerHTML = icon(store.state.profile.theme === "dark" ? "sun" : "moon");
    NL.fun.paint();
  }

  function applyPrefs() {
    const p = store.state.profile;
    document.documentElement.dataset.theme = p.theme;
    document.documentElement.lang = p.lang;
    document.documentElement.dir = p.lang === "ar" ? "rtl" : "ltr";
    NL.fun.applyAccent(p.accent);
    document.querySelector('meta[name="theme-color"]').content = p.theme === "dark" ? "#0a0b14" : "#f6f7fb";
    try { localStorage.setItem("neurolearn.prefs", JSON.stringify({ lang: p.lang, theme: p.theme, accent: p.accent || "violet" })); } catch (e) { /* ignore */ }
  }

  function parseHash() {
    const h = location.hash.replace(/^#\/?/, "");
    const [name, qs] = h.split("?");
    const params = Object.fromEntries(new URLSearchParams(qs || ""));
    return { name: V[name] ? name : "dashboard", params };
  }

  function route() {
    if (!NL.account.current) return;
    const { name, params } = parseHash();
    if (cleanup) { try { cleanup(); } catch (e) { console.error(e); } cleanup = null; }
    current = name;
    const view = $("#view");
    view.className = "view view-" + name;
    view.innerHTML = "";
    document.body.classList.remove("nav-open");
    renderNav();
    const res = V[name].render(view, params);
    cleanup = typeof res === "function" ? res : null;
    view.classList.add("enter");
    requestAnimationFrame(() => view.classList.remove("enter"));
    document.title = t(V[name].title) + " · NeuroLearn";
    view.scrollTop = 0; window.scrollTo(0, 0);
  }
  NL.go = (path) => { if (location.hash === "#/" + path) route(); else location.hash = "#/" + path; };
  NL.refresh = () => { if (NL.account.current) { renderNav(); renderTopbar(); } };
  NL.rerender = () => { if (NL.account.current) { applyPrefs(); renderTopbar(); route(); } };

  // ---------- Smart Search (command palette)
  async function openSearch() {
    const docs = await NL.docs.all().catch(() => []);
    NL.modal({
      title: icon("search") + " Smart Search",
      wide: true,
      body: `<input class="input big" id="ss-q" placeholder="${t("Search everything…")}" autocomplete="off"/><div class="ss-results" id="ss-r"></div>`,
      onMount(w, close) {
        const q = w.querySelector("#ss-q"), r = w.querySelector("#ss-r");
        const views = Object.keys(V).map((k) => ({ kind: "Page", title: t(V[k].title), sub: V[k].desc || "", go: k, ic: V[k].icon }));
        const run = () => {
          const s = q.value.trim().toLowerCase();
          let items = [];
          if (!s) items = views.slice(0, 8);
          else {
            items = items.concat(views.filter((v) => (v.title + v.sub).toLowerCase().includes(s)));
            NL.data.concepts.forEach((c) => { if ((c.name + " " + c.lesson).toLowerCase().includes(s)) items.push({ kind: NL.data.subject(c.s).name, title: c.name, sub: c.lesson.slice(0, 110) + "…", go: "universe?c=" + c.id, ic: "orbit" }); });
            docs.forEach((d) => {
              const i = (d.text || "").toLowerCase().indexOf(s);
              if (i >= 0 || d.name.toLowerCase().includes(s)) items.push({ kind: "Document", title: d.name, sub: i >= 0 ? "…" + d.text.slice(Math.max(0, i - 50), i + 90) + "…" : d.type, go: "library?d=" + d.id, ic: "file" });
            });
            store.state.mistakes.forEach((m) => { if (m.q.toLowerCase().includes(s)) items.push({ kind: "Mistake", title: m.q, sub: "Correct: " + m.correct, go: "mistakes", ic: "mistake" }); });
            NL.data.questions.forEach((x) => { if (x.q.toLowerCase().includes(s)) items.push({ kind: "Question bank", title: x.q, sub: NL.data.concept(x.c).name, go: "universe?c=" + x.c, ic: "exam" }); });
          }
          items = items.slice(0, 30);
          r.innerHTML = items.length ? items.map((it, i) => `<button class="ss-item ${i === 0 ? "sel" : ""}" data-go="${esc(it.go)}">${icon(it.ic)}<div><b>${hl(it.title, s)}</b><small>${hl(it.sub, s)}</small></div><span class="tag">${esc(it.kind)}</span></button>`).join("")
            : `<div class="empty small">No results for “${esc(s)}”.</div>`;
        };
        const hl = (txt, s) => { const e = esc(txt); if (!s) return e; const i = e.toLowerCase().indexOf(esc(s)); return i < 0 ? e : e.slice(0, i) + "<mark>" + e.slice(i, i + esc(s).length) + "</mark>" + e.slice(i + esc(s).length); };
        q.addEventListener("input", NL.debounce(run, 80));
        q.addEventListener("keydown", (e) => {
          const items = [...r.querySelectorAll(".ss-item")]; let i = items.findIndex((x) => x.classList.contains("sel"));
          if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); items[i]?.classList.remove("sel"); i = (i + (e.key === "ArrowDown" ? 1 : -1) + items.length) % items.length; items[i]?.classList.add("sel"); items[i]?.scrollIntoView({ block: "nearest" }); }
          if (e.key === "Enter" && items[i]) { close(); NL.go(items[i].dataset.go); }
        });
        r.addEventListener("click", (e) => { const b = e.target.closest(".ss-item"); if (b) { close(); NL.go(b.dataset.go); } });
        run(); setTimeout(() => q.focus(), 50);
      },
    });
  }

  // (onboarding is now the account sign-up screen — see account.js)
  function unusedOnboard() {
    NL.modal({
      title: "Welcome to NeuroLearn ✦",
      body: `<p class="muted">Your intelligent study workspace: a tutor, a digital twin of your knowledge, a universe of concepts, a smart planner, exam simulator and memory engine — together.</p>
        <label class="field"><span>What should we call you?</span><input class="input" id="ob-name" placeholder="Your first name" maxlength="30"/></label>
        <label class="field"><span>${t("Language")}</span><div class="seg" id="ob-lang">${NL.languages.map((l) => `<button data-l="${l.id}" class="${l.id === store.state.profile.lang ? "on" : ""}">${l.label}</button>`).join("")}</div></label>
        <div class="callout">${icon("radar")}<div>Your <b>Learning Twin starts empty</b>: no invented scores. It learns your real level from your answers, so begin with a short diagnostic, add your exams and upload your course files.</div></div>`,
      actions: [{ label: "Start learning " + icon("arrow", 16), kind: "primary", onClick: (w) => {
        store.state.profile.name = w.querySelector("#ob-name").value.trim() || "Student";
        store.state.profile.onboarded = true; store.commit(); NL.rerender();
      } }],
      onMount(w) {
        w.querySelector("#ob-lang").addEventListener("click", (e) => { const b = e.target.closest("button"); if (!b) return; store.state.profile.lang = b.dataset.l; w.querySelectorAll("#ob-lang button").forEach((x) => x.classList.toggle("on", x === b)); store.commit(); applyPrefs(); });
        setTimeout(() => w.querySelector("#ob-name").focus(), 60);
      },
    });
  }

  // ---------- events
  document.addEventListener("click", (e) => {
    const lb = e.target.closest("[data-lang]");
    if (lb && lb.closest("#lang-switch") && NL.account.current) { store.state.profile.lang = lb.dataset.lang; store.commit(); NL.rerender(); }
  });
  $("#theme-btn").addEventListener("click", () => { if (!NL.account.current) return; store.state.profile.theme = store.state.profile.theme === "dark" ? "light" : "dark"; store.commit(); applyPrefs(); renderTopbar(); });
  $("#search-btn").addEventListener("click", openSearch);
  $("#menu-btn").addEventListener("click", () => document.body.classList.toggle("nav-open"));
  document.addEventListener("keydown", (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k" && NL.account.current) { e.preventDefault(); if (!document.querySelector(".modal-wrap")) openSearch(); }
  });
  window.addEventListener("hashchange", route);
  window.addEventListener("online", renderTopbar);
  window.addEventListener("offline", renderTopbar);
  store.subscribe(NL.debounce(renderNav, 50));

  // ---------- enter / leave the signed-in app
  NL.enterApp = () => {
    if (!store.state.planner.tasks.length && store.state.planner.exams.length) { NL.planner.generatePlan(); store.commit(); }
    applyPrefs();
    renderTopbar();
    const h = location.hash.replace(/^#\/?/, "");
    if (!h || !V[h.split("?")[0]]) history.replaceState(null, "", "#/dashboard");
    NL.fun.sync(); store.save();
    route();
    setTimeout(() => NL.groups.checkInbox(), 1500);
  };
  NL.leaveApp = () => {
    if (cleanup) { try { cleanup(); } catch (e) { console.error(e); } cleanup = null; }
    current = null; $("#view").innerHTML = ""; NL.groups.requests = 0;
    document.querySelectorAll(".modal-wrap").forEach((m) => m.remove());
  };
  window.addEventListener("pagehide", () => store.flush());
  setInterval(() => { if (NL.account.current && document.visibilityState === "visible") NL.groups.checkInbox(); }, 90000);

  NL.account.boot();

  if ("serviceWorker" in navigator && location.protocol.startsWith("http")) {
    navigator.serviceWorker.register("sw.js").catch(() => {});
  }
})();
