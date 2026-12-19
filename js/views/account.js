/* Account — profile (shown to study groups), stats, security, sign out, delete account. */
(function () {
  const NL = window.NL;
  const { t, icon, esc, store, data: D } = NL;

  NL.views.account = {
    title: "My account", icon: "users", desc: "Profile, major & level, password, sign out",
    render(root) {
      const s = store.state, p = s.profile, acc = NL.account.current || {}, cloud = acc.mode === "cloud";
      const fbAcc = cloud && NL.cloud.isFirebase, claudeAcc = cloud && !fbAcc;
      const pwLogin = !cloud || (fbAcc && NL.fb.isPassword());
      const answers = Object.values(s.mastery).reduce((a, m) => a + (m.attempts || 0), 0);
      const totalMin = Object.values(s.activity).reduce((a, b) => a + b, 0);
      const lvl = (NL.studyLevels.find((x) => x[0] === p.level) || [, ""])[1];
      const since = p.created ? new Date(p.created).toLocaleDateString(p.lang, { month: "long", year: "numeric" }) : "";
      const sync = () => !cloud ? `${icon("lock", 13)} Saved on this device` : NL.cloud.status === "error" ? `<span style="color:var(--bad)">${icon("mistake", 13)} Not synced — check your connection</span>` : NL.cloud.status === "saving" ? `${icon("reset", 13)} Syncing…` : `${icon("check", 13)} ${fbAcc ? "Synced with your NeuroLearn account" : "Synced with your Claude account"}${NL.cloud.lastSaved ? " · " + NL.cloud.lastSaved.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : ""}`;

      root.innerHTML = `
      <section class="card hero acct-hero">
        <div class="row" style="gap:22px;flex-wrap:wrap">
          <div id="av">${NL.avatar(p, 92)}</div>
          <div class="grow" style="min-width:240px">
            <div class="eyebrow">${icon("users", 14)} ${t("My account")}</div>
            <h1 style="margin:2px 0 6px">${esc(p.name || "Student")}</h1>
            <div class="row" style="gap:6px;flex-wrap:wrap">
              ${acc.username ? `<span class="tag">@${esc(acc.username)}</span>` : ""}${p.email ? `<span class="tag">${icon("chat", 11)} ${esc(p.email)}</span>` : ""}
              ${p.field ? `<span class="tag">${esc(p.field)}</span>` : ""}${lvl ? `<span class="tag">${esc(lvl)}</span>` : ""}
              <span class="tag ${cloud ? "mastered" : ""}">${fbAcc ? "Online account" : cloud ? "Claude account" : "Device account"}</span>
            </div>
            <small class="faint" style="display:block;margin-top:8px" id="sync">${sync()}${since ? " · member since " + since : ""}</small>
          </div>
          <div class="row"><button class="btn ghost" id="out">${icon("arrow", 15)} Sign out</button></div>
        </div>
      </section>

      <section class="grid g-4" style="margin-top:18px">
        <div class="card stat"><div class="ico">${icon("target", 22)}</div><div><b>${answers}</b><small>Answers recorded</small></div></div>
        <div class="card stat"><div class="ico c2">${icon("radar", 22)}</div><div><b>${store.assessedCount()}/${D.concepts.length}</b><small>Concepts practised</small></div></div>
        <div class="card stat"><div class="ico c4">${icon("clock", 22)}</div><div><b>${Math.round(totalMin / 6) / 10}h</b><small>Total study time</small></div></div>
        <div class="card stat"><div class="ico c3">${icon("flame", 22)}</div><div><b>${store.streak()}</b><small>${t("Day streak")}</small></div></div>
      </section>

      <section class="card" style="margin-top:18px">
        <div class="card-head">${icon("sparkles")}<h3>Badges</h3><span class="sub">${Object.keys(NL.fun.state().badges || {}).length}/${NL.fun.BADGES.length} unlocked · level ${NL.fun.levelOf(NL.fun.state().xp).level} · ${NL.fun.state().xp} XP</span></div>
        <div class="badges">${NL.fun.BADGES.map((b) => { const got = NL.fun.state().badges?.[b.id]; return `<div class="badge-tile ${got ? "got" : ""}" title="${esc(b.desc)}"><span class="bico">${icon(got ? b.ic : "lock", 22)}</span><b>${b.name}</b><small>${got ? "Unlocked " + got : b.desc}</small></div>`; }).join("")}</div>
      </section>

      <section class="grid g-2" style="margin-top:18px">
        <form class="card" id="prof">
          <div class="card-head">${icon("users")}<h3>Profile</h3><span class="sub">visible to your study groups</span></div>
          <div class="grid g-2" style="gap:12px">
            <label class="field"><span>Full name</span><input class="input" name="name" maxlength="40" value="${esc(p.name || "")}" required/></label>
            <label class="field"><span>${claudeAcc ? "Claude email" : "Email"}</span><input class="input" type="email" name="email" maxlength="80" value="${esc(fbAcc ? NL.fb.user?.email || p.email || "" : p.email || "")}" placeholder="you@example.com" ${fbAcc ? "readonly" : ""}/></label>
            ${cloud ? "" : `<label class="field"><span>Username</span><input class="input" name="username" maxlength="24" value="${esc(acc.username || "")}"/></label>`}
            <label class="field"><span>Major / field of study</span><input class="input" name="field" list="afields" maxlength="60" value="${esc(p.field || "")}" placeholder="Computer Science"/><datalist id="afields">${NL.studyFields.map((f) => `<option value="${esc(f)}">`).join("")}</datalist></label>
            <label class="field"><span>Level</span><select class="select" name="level"><option value="">Not set</option>${NL.studyLevels.map(([v, l]) => `<option value="${v}" ${p.level === v ? "selected" : ""}>${l}</option>`).join("")}</select></label>
            <label class="field"><span>Daily study goal</span><select class="select" name="goal">${[1, 2, 3, 4, 5, 6].map((h) => `<option value="${h}" ${(p.goal || s.planner.hoursPerDay) === h ? "selected" : ""}>${h} hour${h > 1 ? "s" : ""} a day</option>`).join("")}</select></label>
            <div class="field"><span>Avatar colour</span><div class="swatches" id="sw">${NL.avatarColors.map((c) => `<button type="button" data-c="${c}" class="${(p.color || NL.avatarColors[0]) === c ? "on" : ""}" style="background:${c}"></button>`).join("")}</div></div>
          </div>
          <label class="field"><span>About me (optional)</span><textarea class="input" name="bio" rows="2" maxlength="200" placeholder="What are you working towards?">${esc(p.bio || "")}</textarea></label>
          <div class="row between"><small class="faint">Groups use your major and level to suggest who to study with.</small><button class="btn primary" type="submit">${icon("check", 15)} ${t("Save")}</button></div>
        </form>

        <div class="stack" style="gap:18px">
          ${fbAcc && !pwLogin ? `<div class="card"><div class="card-head">${icon("sparkles")}<h3>Sign-in & sync</h3></div>
            <p class="muted" style="font-size:13px">You sign in with your Google account (${esc(NL.fb.user?.email || "")}) — no NeuroLearn password. Your progress is saved privately in your online account and follows you to every device.</p></div>`
          : claudeAcc ? `<div class="card"><div class="card-head">${icon("sparkles")}<h3>Sign-in & sync</h3></div>
            <p class="muted" style="font-size:13px">You sign in with the Claude account you use on claude.ai — no separate password. Your progress, flashcards, plans and documents up to 240 KB are saved privately for you and follow you to every device.</p></div>`
          : `<form class="card" id="pwf"><div class="card-head">${icon("lock")}<h3>Password</h3></div>
            <label class="field"><span>Current password</span><input class="input" type="password" name="old" autocomplete="current-password"/></label>
            <div class="grid g-2" style="gap:12px"><label class="field"><span>New password</span><input class="input" type="password" name="pw" autocomplete="new-password" placeholder="8+ characters"/></label>
            <label class="field"><span>Confirm</span><input class="input" type="password" name="pw2" autocomplete="new-password"/></label></div>
            <div class="row between"><small class="faint">${fbAcc ? "Managed securely by Firebase Authentication." : "Stored as a salted PBKDF2 hash — never sent anywhere."}</small><button class="btn ghost" type="submit">${icon("check", 15)} Change password</button></div></form>`}
          <div class="card">
            <div class="card-head">${icon("users")}<h3>Study groups</h3><div class="right"><a class="btn sm ghost" href="#/groups">${icon("arrow", 14)} Open</a></div></div>
            <div class="list">${(s.groups || []).length ? s.groups.map((g) => `<a class="li" href="#/groups?g=${encodeURIComponent(g.gid)}"><span class="ico">${icon("users")}</span><div class="grow"><b>${esc(g.name || "Group")}</b><small>${{ owner: "Owner", member: "Member", pending: "Request pending", refused: "Not accepted" }[g.status] || ""}</small></div>${icon("chev", 16)}</a>`).join("") : `<div class="empty small">You haven't joined a group yet.</div>`}</div>
          </div>
          <div class="card">
            <div class="card-head">${icon("trash")}<h3 style="color:var(--bad)">Delete account</h3></div>
            <p class="muted" style="font-size:13px">Permanently deletes your profile, progress, flashcards, chats and library${fbAcc ? " from your online account" : cloud ? " from your Claude account" : " from this device"}. Export a backup first from ${`<a href="#/settings" style="text-decoration:underline">Settings</a>`} if you might want it later.</p>
            <button class="btn danger" id="del" style="margin-top:12px">${icon("trash", 15)} Delete my account</button>
          </div>
        </div>
      </section>`;

      const $ = (q) => root.querySelector(q);
      let color = p.color || NL.avatarColors[0];
      $("#sw").onclick = (e) => { const b = e.target.closest("[data-c]"); if (!b) return; color = b.dataset.c; root.querySelectorAll("#sw button").forEach((x) => x.classList.toggle("on", x === b)); $("#av").innerHTML = NL.avatar({ ...p, color }, 92); };
      $("#prof").onsubmit = (e) => {
        e.preventDefault(); const f = e.target;
        const name = f.name.value.trim(); if (name.length < 2) return NL.toast("Please enter your name", "info");
        const email = f.email.value.trim().toLowerCase();
        if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return NL.toast("Enter a valid email address", "danger");
        try {
          if (f.username && f.username.value.trim().toLowerCase() !== acc.username) NL.account.rename(f.username.value);
          if (!cloud && email && NL.account.registry.all().some((a) => a.id !== acc.id && (a.email || "").toLowerCase() === email)) throw new Error("Another account on this device uses this email");
        } catch (err) { return NL.toast(err.message, "danger"); }
        if (!cloud) NL.account.registry.update(acc.id, { email });
        p.email = email;
        Object.assign(p, { name, field: f.field.value.trim().slice(0, 60), level: f.level.value, goal: +f.goal.value, bio: f.bio.value.trim().slice(0, 200), color });
        s.planner.hoursPerDay = +f.goal.value;
        store.commit();
        if (!cloud) NL.account.registry.update(acc.id, { name, color });
        NL.refresh(); NL.toast("Profile saved", "success"); NL.views.account.render(root);
      };
      $("#pwf")?.addEventListener("submit", async (e) => {
        e.preventDefault(); const f = e.target;
        if (f.pw.value !== f.pw2.value) return NL.toast("The new passwords don't match", "danger");
        try { await NL.account.changePassword(f.old.value, f.pw.value); f.reset(); NL.toast("Password changed", "success"); }
        catch (err) { NL.toast(err.message, "danger"); }
      });
      $("#out").onclick = () => NL.account.signOut();
      $("#del").onclick = async () => {
        if (!(await NL.confirm("Delete your account?", "Your profile, progress, flashcards, chats and documents will be permanently deleted. This can't be undone.", "Delete account"))) return;
        NL.account.deleteAccount();
      };
      const onSync = () => { const el = root.querySelector("#sync"); if (el) el.innerHTML = sync() + (since ? " · member since " + since : ""); };
      NL.onSyncStatus = onSync;
      return () => { if (NL.onSyncStatus === onSync) NL.onSyncStatus = null; };
    },
  };
})();
