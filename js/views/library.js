/* Smart Library — upload, organise, search, and turn documents into learning materials. */
(function () {
  const NL = window.NL;
  const { t, icon, esc, store, data: D } = NL;

  const EXT_COLORS = { pdf: "#fb7185", docx: "#60a5fa", doc: "#60a5fa", pptx: "#fb923c", txt: "#a6abc8", md: "#2dd4bf", img: "#f472b6", csv: "#34d399" };
  const TEXT_EXT = ["txt", "md", "csv", "json", "html", "htm", "xml", "java", "py", "js", "sql", "c", "cpp", "tex"];

  // ---------- extraction (lazy-load parsers only when needed)
  const loadScript = (src) => new Promise((res, rej) => { const s = document.createElement("script"); s.src = src; s.onload = res; s.onerror = () => rej(new Error("Couldn't load a file parser — are you online?")); document.head.appendChild(s); });
  async function extractPdf(buf) {
    const pdfjs = await import("https://cdn.jsdelivr.net/npm/pdfjs-dist@4.4.168/build/pdf.min.mjs");
    pdfjs.GlobalWorkerOptions.workerSrc = "https://cdn.jsdelivr.net/npm/pdfjs-dist@4.4.168/build/pdf.worker.min.mjs";
    const doc = await pdfjs.getDocument({ data: buf }).promise;
    let out = "";
    for (let p = 1; p <= doc.numPages; p++) {
      const page = await doc.getPage(p); const tc = await page.getTextContent();
      out += tc.items.map((i) => i.str + (i.hasEOL ? "\n" : " ")).join("") + "\n\n";
    }
    return out;
  }
  async function extractDocx(buf) {
    if (!window.mammoth) await loadScript("https://cdn.jsdelivr.net/npm/mammoth@1.8.0/mammoth.browser.min.js");
    return (await window.mammoth.extractRawText({ arrayBuffer: buf })).value;
  }
  async function extractPptx(buf) {
    if (!window.JSZip) await loadScript("https://cdn.jsdelivr.net/npm/jszip@3.10.1/dist/jszip.min.js");
    const zip = await window.JSZip.loadAsync(buf);
    const slides = Object.keys(zip.files).filter((f) => /^ppt\/slides\/slide\d+\.xml$/.test(f)).sort((a, b) => +a.match(/\d+/)[0] - +b.match(/\d+/)[0]);
    let out = "";
    for (const f of slides) {
      const xml = await zip.file(f).async("string");
      out += `Slide ${f.match(/\d+/)[0]}\n` + [...xml.matchAll(/<a:t>([^<]*)<\/a:t>/g)].map((m) => m[1]).join(" ") + "\n\n";
    }
    return out;
  }
  function imageToJpeg(file) {
    return new Promise((res, rej) => {
      const img = new Image(); img.onload = () => {
        const k = Math.min(1, 1600 / Math.max(img.width, img.height));
        const c = document.createElement("canvas"); c.width = img.width * k; c.height = img.height * k;
        c.getContext("2d").drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(img.src);
        res(c.toDataURL("image/jpeg", 0.85));
      }; img.onerror = rej; img.src = URL.createObjectURL(file);
    });
  }
  function detectSubject(text) {
    const tl = text.toLowerCase(); let best = null, bs = 0;
    D.subjects.forEach((sub) => {
      let sc = 0;
      D.conceptsOf(sub.id).forEach((c) => { sc += (tl.split(c.name.toLowerCase().split(" ")[0]).length - 1) * 2; c.points.forEach((p) => p[1].split("|").forEach((k) => { if (k.length > 3 && tl.includes(k)) sc++; })); });
      if (sc > bs) { bs = sc; best = sub.id; }
    });
    return bs >= 3 ? best : null;
  }
  async function ingest(file) {
    const ext = (file.name.split(".").pop() || "").toLowerCase();
    const doc = { id: NL.uid(), name: file.name, ext, size: file.size, added: Date.now(), text: "", gen: {} };
    if (file.type.startsWith("image/")) { doc.ext = "img"; doc.image = await imageToJpeg(file); }
    else if (ext === "pdf") doc.text = await extractPdf(await file.arrayBuffer());
    else if (ext === "docx") doc.text = await extractDocx(await file.arrayBuffer());
    else if (ext === "pptx") doc.text = await extractPptx(await file.arrayBuffer());
    else if (TEXT_EXT.includes(ext) || file.type.startsWith("text/")) doc.text = await file.text();
    else throw new Error(`${file.name}: unsupported format (.${ext})`);
    doc.text = doc.text.replace(/\u0000/g, "").slice(0, 600000);
    doc.sid = detectSubject(doc.text);
    await NL.docs.put(doc);
    return doc;
  }

  // ---------- mind map
  function mindmapSvg(center, branches) {
    const W = 820, H = 480, cx = W / 2, cy = H / 2;
    const box = (x, y, label, cls) => { const w = Math.min(190, label.length * 7.2 + 24); return `<g class="mm-node ${cls}"><rect x="${x - w / 2}" y="${y - 15}" width="${w}" height="30" rx="10"/><text x="${x}" y="${y}" text-anchor="middle" dominant-baseline="central">${esc(label.length > 26 ? label.slice(0, 25) + "…" : label)}</text></g>`; };
    let lines = "", nodes = "";
    branches.forEach((b, i) => {
      const a = (i / branches.length) * Math.PI * 2 - Math.PI / 2;
      const bx = cx + Math.cos(a) * 230, by = cy + Math.sin(a) * 150;
      lines += `<path class="mm-line" d="M${cx} ${cy} Q ${(cx + bx) / 2} ${by} ${bx} ${by}"/>`;
      (b.children || []).slice(0, 3).forEach((ch, j, arr) => {
        const spread = (j - (arr.length - 1) / 2) * 0.32;
        const kx = cx + Math.cos(a + spread) * 360, ky = cy + Math.sin(a + spread) * 205;
        const x = Math.max(70, Math.min(W - 70, kx)), y = Math.max(18, Math.min(H - 18, ky));
        lines += `<path class="mm-line" d="M${bx} ${by} L${x} ${y}" stroke-dasharray="3 4"/>`;
        nodes += box(x, y, ch, "");
      });
      nodes += box(bx, by, b.label, "");
    });
    nodes += box(cx, cy, center, "mm-root");
    return `<svg viewBox="0 0 ${W} ${H}">${lines}${nodes}</svg>`;
  }
  function offlineMindmap(doc) {
    const kw = NL.ai.keywords(doc.text, 24), ss = NL.ai.summarize(doc.text, 40).concat(doc.text.split(/[.!?]\s/).slice(0, 300));
    const branches = kw.slice(0, 6).map((k) => {
      const co = {};
      ss.filter((s) => s.toLowerCase().includes(k)).forEach((s) => NL.ai.words(s).forEach((w) => { if (w !== k && kw.includes(w)) co[w] = (co[w] || 0) + 1; }));
      return { label: k, children: Object.entries(co).sort((a, b) => b[1] - a[1]).slice(0, 2).map((e) => e[0]) };
    });
    return { center: doc.name.replace(/\.[^.]+$/, "").slice(0, 24), branches };
  }

  // ---------- schemas for Claude structured outputs
  const SCHEMA = {
    cards: { type: "object", additionalProperties: false, required: ["cards"], properties: { cards: { type: "array", items: { type: "object", additionalProperties: false, required: ["front", "back"], properties: { front: { type: "string" }, back: { type: "string" } } } } } },
    quiz: { type: "object", additionalProperties: false, required: ["questions"], properties: { questions: { type: "array", items: { type: "object", additionalProperties: false, required: ["q", "options", "answer", "explanation"], properties: { q: { type: "string" }, options: { type: "array", items: { type: "string" } }, answer: { type: "integer" }, explanation: { type: "string" } } } } } },
    mind: { type: "object", additionalProperties: false, required: ["center", "branches"], properties: { center: { type: "string" }, branches: { type: "array", items: { type: "object", additionalProperties: false, required: ["label", "children"], properties: { label: { type: "string" }, children: { type: "array", items: { type: "string" } } } } } } },
  };
  const sys = "You turn a student's course material into study materials. Be accurate to the source; do not invent facts. " + "Write in the same language as the source material.";
  const src = (doc) => `Source document “${doc.name}”:\n\n${doc.text.slice(0, 120000)}`;

  async function generate(doc, kind, onText) {
    const online = NL.ai.online() && doc.text;
    if (kind === "summary") {
      if (online) return { md: await NL.ai.stream({ system: sys, effort: "low", messages: [{ role: "user", content: src(doc) + "\n\nWrite a revision sheet in Markdown: a 2-sentence overview, then '#### Key ideas' (5-8 bullets), '#### Key terms' (term — definition bullets), and '#### Check yourself' (3 questions)." }], onText }), ai: true };
      const sents = NL.ai.summarize(doc.text, 7), kw = NL.ai.keywords(doc.text, 10);
      return { md: "#### Key ideas\n" + sents.map((s) => "- " + s).join("\n") + "\n\n#### Key terms\n" + kw.map((k) => "`" + k + "`").join(" · "), ai: false };
    }
    if (kind === "cards") {
      if (online) return { items: (await NL.ai.json({ system: sys, schema: SCHEMA.cards, prompt: src(doc) + "\n\nCreate 10 high-quality active-recall flashcards (question on front, concise answer on back)." })).cards, ai: true };
      return { items: NL.ai.makeCards(doc.text, 10), ai: false };
    }
    if (kind === "quiz") {
      if (online) return { items: (await NL.ai.json({ system: sys, schema: SCHEMA.quiz, prompt: src(doc) + "\n\nCreate 6 multiple-choice questions with exactly 4 options each; 'answer' is the 0-based index of the correct option. Mix recall and understanding." })).questions.map((x) => ({ q: x.q, o: x.options.slice(0, 4), a: x.answer, e: x.explanation })), ai: true };
      return { items: NL.ai.makeQuiz(doc.text, 6), ai: false };
    }
    if (kind === "mind") {
      if (online) return { map: await NL.ai.json({ system: sys, schema: SCHEMA.mind, prompt: src(doc) + "\n\nBuild a mind map: a short center label (≤ 3 words), 5-7 branches (≤ 3 words each), each with 2-3 short children (≤ 3 words)." }), ai: true };
      return { map: offlineMindmap(doc), ai: false };
    }
  }

  NL.views.library = {
    title: "Smart Library", icon: "book", desc: "Upload PDF, Word, PowerPoint, images and notes",
    render(root, params) {
      let docs = [], sel = params.d || null, tab = "read", filter = "", sfilter = "";

      root.innerHTML = `
      <div class="page-head"><div><div class="eyebrow">${icon("book", 14)} ${t("Learning Center")}</div><h1>${t("Smart Library")}</h1>
        <p>Upload PDF, Word, PowerPoint, text and photos of handwritten notes. NeuroLearn indexes them for the tutor and turns them into summaries, flashcards, quizzes and mind maps.</p></div>
        <label class="btn primary">${icon("upload", 16)} ${t("Upload files")}<input type="file" id="file" multiple hidden accept=".pdf,.docx,.pptx,.txt,.md,.csv,.json,.html,.java,.py,.js,.sql,image/*"/></label></div>
      <div class="drop" id="drop"><div class="ico">${icon("upload", 26)}</div><b>Drop files here</b><div class="muted" style="font-size:13px;margin-top:4px">PDF · DOCX · PPTX · TXT/MD · images (handwritten notes) — stored privately on this device</div></div>
      <div class="row" style="margin:20px 0 14px">
        <div style="position:relative;flex:1;min-width:220px"><input class="input" id="filter" placeholder="Search inside your documents…"/></div>
        <div class="chips" id="sfilter"><button class="chip on" data-s="">All</button>${D.subjects.map((x) => `<button class="chip" data-s="${x.id}"><i class="sw" style="background:${x.color}"></i>${x.name}</button>`).join("")}</div>
      </div>
      <div class="doc-grid" id="grid"></div>
      <div id="detail" style="margin-top:18px"></div>`;

      const grid = root.querySelector("#grid"), detail = root.querySelector("#detail");

      async function load() { docs = (await NL.docs.all()).slice().sort((a, b) => b.added - a.added); draw(); }
      function draw() {
        const f = filter.toLowerCase();
        const list = docs.filter((d) => (!sfilter || d.sid === sfilter) && (!f || d.name.toLowerCase().includes(f) || (d.text || "").toLowerCase().includes(f)));
        grid.innerHTML = list.length ? list.map((d) => {
          const i = f ? (d.text || "").toLowerCase().indexOf(f) : -1;
          const snip = i >= 0 ? `<div class="faint" style="font-size:12px">…${esc(d.text.slice(Math.max(0, i - 40), i))}<mark>${esc(d.text.substr(i, f.length))}</mark>${esc(d.text.slice(i + f.length, i + 70))}…</div>` : "";
          return `<div class="doc ${sel === d.id ? "sel" : ""}" data-id="${d.id}">
            <div class="row between"><span class="ext" style="background:${EXT_COLORS[d.ext] || "#8b7bff"}">${d.ext === "img" ? icon("image", 18) : esc(d.ext.toUpperCase().slice(0, 4))}</span>${d.sid ? `<span class="tag">${D.subject(d.sid).name}</span>` : ""}</div>
            <b>${esc(d.name)}</b>${snip}
            <small>${(d.size / 1024).toFixed(0)} KB · ${d.text ? d.text.split(/\s+/).length.toLocaleString() + " words" : d.image ? "image" : "—"} · ${new Date(d.added).toLocaleDateString()}</small></div>`;
        }).join("") : `<div class="empty" style="grid-column:1/-1">${icon("file", 34)}<div>${docs.length ? "No documents match." : "Your library is empty. Upload your first course file — or try the sample below."}</div>
          ${docs.length ? "" : `<button class="btn ghost" id="sample" style="margin-top:14px">${icon("sparkles", 15)} Add a sample lesson</button>`}</div>`;
        drawDetail();
      }

      function drawDetail() {
        const d = docs.find((x) => x.id === sel);
        if (!d) { detail.innerHTML = ""; return; }
        const tabs = [["read", "Read", "file"], ["summary", "Summary", "file"], ["cards", "Flashcards", "cards"], ["quiz", "Quiz", "exam"], ["mind", "Mind map", "mindmap"]];
        detail.innerHTML = `<div class="card glow">
          <div class="card-head"><span class="ext" style="width:36px;height:36px;border-radius:10px;display:grid;place-items:center;font-size:10px;font-weight:800;color:#0b0c18;background:${EXT_COLORS[d.ext] || "#8b7bff"}">${esc(d.ext.toUpperCase().slice(0, 4))}</span>
            <div><h3>${esc(d.name)}</h3><span class="sub">Automatic learning materials ${NL.ai.online() ? "· powered by Claude" : "· offline engine"}</span></div>
            <div class="right">
              <select class="select" id="dsub" style="width:auto;padding-block:6px"><option value="">No subject</option>${D.subjects.map((x) => `<option value="${x.id}" ${d.sid === x.id ? "selected" : ""}>${x.name}</option>`).join("")}</select>
              <a class="btn sm ghost" href="#/tutor?q=${encodeURIComponent("Help me study my document “" + d.name + "”: what are the most important ideas?")}">${icon("chat", 14)} ${t("Ask the tutor")}</a>
              <button class="icon-btn" id="del" title="${t("Delete")}">${icon("trash", 16)}</button></div></div>
          <div class="seg" id="tabs" style="margin-bottom:14px">${tabs.map((x) => `<button data-t="${x[0]}" class="${tab === x[0] ? "on" : ""}">${t(x[1])}</button>`).join("")}</div>
          <div id="tab-body"></div></div>`;
        drawTab(d);
        detail.scrollIntoView({ behavior: "smooth", block: "nearest" });
      }

      function drawTab(d) {
        const body = detail.querySelector("#tab-body");
        if (tab === "read") {
          if (d.image) {
            body.innerHTML = `<div class="grid g-2"><img src="${d.image}" alt="" style="width:100%;border-radius:14px;border:1px solid var(--border)"/>
              <div>${d.text ? `<div class="reader">${esc(d.text)}</div>` : `<div class="callout">${icon("sparkles")}<div>Photo of handwritten or printed notes? ${NL.ai.online() ? "Transcribe it with Claude to make it searchable and usable by the tutor." : "Connect Claude in Settings to transcribe it into searchable text."}</div></div>`}
              ${NL.ai.online() ? `<button class="btn primary" id="ocr" style="margin-top:12px">${icon("sparkles", 15)} ${d.text ? "Re-transcribe" : "Transcribe with AI"}</button>` : ""}</div></div>`;
            body.querySelector("#ocr")?.addEventListener("click", async (e) => {
              e.target.disabled = true; e.target.textContent = "Transcribing…";
              try {
                d.text = await NL.ai.stream({ system: "You transcribe student notes accurately, preserving structure with Markdown. Output only the transcription.", effort: "low",
                  messages: [{ role: "user", content: [{ type: "image", source: { type: "base64", media_type: "image/jpeg", data: d.image.split(",")[1] } }, { type: "text", text: "Transcribe these notes." }] }] });
                d.sid = detectSubject(d.text); await NL.docs.put(d); NL.toast("Notes transcribed", "success"); load();
              } catch (err) { NL.toast(err.message, "danger"); e.target.disabled = false; }
            });
            return;
          }
          body.innerHTML = `<div class="reader">${esc(d.text.slice(0, 60000))}${d.text.length > 60000 ? "\n\n…" : ""}</div>`;
          return;
        }
        if (!d.text) { body.innerHTML = `<div class="empty small">This document has no text yet.</div>`; return; }
        const cached = d.gen && d.gen[tab];
        body.innerHTML = `<div class="row"><button class="btn primary" id="gen">${icon("sparkles", 15)} ${cached ? "Regenerate" : t("Generate")}</button>
          ${tab === "summary" && cached ? `<button class="btn ghost" id="speak">${icon("volume", 15)} Listen</button>` : ""}
          ${tab === "cards" && cached ? `<button class="btn ok" id="addcards">${icon("plus", 15)} Add ${cached.items.length} cards to ${t("Memory Engine")}</button>` : ""}
          <span class="faint" style="font-size:12px">${cached ? (cached.ai ? "Generated by Claude" : "Generated offline (extractive)") : ""}</span></div><div class="gen-out" id="out"></div>`;
        const out = body.querySelector("#out");
        if (cached) showGen(out, cached);
        body.querySelector("#gen").addEventListener("click", async (e) => {
          const btn = e.currentTarget; btn.disabled = true; btn.innerHTML = `<span class="typing"><i></i><i></i><i></i></span> Generating`;
          try {
            const res = await generate(d, tab, (_, full) => (out.innerHTML = `<div class="prose">${NL.md(full)}</div>`));
            d.gen = d.gen || {}; d.gen[tab] = res; await NL.docs.put(d);
            drawTab(d);
          } catch (err) { NL.toast(err.message, "danger"); btn.disabled = false; btn.textContent = t("Generate"); }
        });
        body.querySelector("#speak")?.addEventListener("click", () => {
          speechSynthesis.cancel();
          const u = new SpeechSynthesisUtterance(cached.md.replace(/[#`*>-]/g, " "));
          const l = NL.store.state.settings.tutorLang; if (l !== "auto") u.lang = { en: "en-US", fr: "fr-FR", ar: "ar-SA" }[l];
          speechSynthesis.speak(u); NL.toast("Playing audio explanation");
        });
        body.querySelector("#addcards")?.addEventListener("click", () => {
          const cid = d.sid ? store.nextToLearn(d.sid).id : D.concepts[0].id;
          cached.items.forEach((c) => store.state.cards.push({ id: NL.uid(), cid, front: c.front, back: c.back, step: 0, due: NL.date.today(), reps: 0, lapses: 0, src: d.name }));
          store.commit(); NL.toast(`${cached.items.length} cards added — review them now in the ${t("Memory Engine")}`, "success");
        });
      }

      function showGen(out, g) {
        if (tab === "summary") out.innerHTML = `<div class="prose">${NL.md(g.md)}</div>`;
        if (tab === "cards") out.innerHTML = g.items.length ? `<div class="flash-grid">${g.items.map((c) => `<div class="mini-card"><b>${esc(c.front)}</b><span class="muted">${esc(c.back)}</span></div>`).join("")}</div>` : `<div class="empty small">Not enough text to build cards.</div>`;
        if (tab === "mind") out.innerHTML = `<div class="mindmap">${mindmapSvg(g.map.center, g.map.branches)}</div>`;
        if (tab === "quiz") {
          out.innerHTML = g.items.map((q, qi) => `<div class="practice-q" data-q="${qi}"><b>${qi + 1}. ${esc(q.q)}</b>${q.o.map((o, i) => `<button class="opt" data-i="${i}"><span class="k">${"ABCD"[i]}</span>${esc(o)}</button>`).join("")}<div class="exp muted" style="font-size:13px;margin-top:8px"></div></div>`).join("") || `<div class="empty small">Not enough text to build a quiz.</div>`;
          out.addEventListener("click", (e) => {
            const b = e.target.closest(".opt"); if (!b) return; const box = b.closest("[data-q]"); if (box.dataset.done) return;
            const q = g.items[+box.dataset.q]; box.dataset.done = 1;
            box.querySelectorAll(".opt").forEach((x, i) => { if (i === q.a) x.classList.add("right"); else if (x === b) x.classList.add("wrong"); });
            box.querySelector(".exp").textContent = q.e || "";
          });
        }
      }

      async function handleFiles(files) {
        for (const f of files) {
          NL.toast("Reading " + f.name + "…");
          try { const d = await ingest(f); sel = d.id; tab = "read"; NL.toast(`${f.name} added${d.sid ? " · " + D.subject(d.sid).name : ""}`, "success"); }
          catch (e) { NL.toast(e.message, "danger", 5000); }
        }
        load();
      }

      root.querySelector("#file").addEventListener("change", (e) => { handleFiles([...e.target.files]); e.target.value = ""; });
      const drop = root.querySelector("#drop");
      drop.addEventListener("click", () => root.querySelector("#file").click());
      ["dragenter", "dragover"].forEach((ev) => drop.addEventListener(ev, (e) => { e.preventDefault(); drop.classList.add("over"); }));
      ["dragleave", "drop"].forEach((ev) => drop.addEventListener(ev, (e) => { e.preventDefault(); drop.classList.remove("over"); }));
      drop.addEventListener("drop", (e) => handleFiles([...e.dataTransfer.files]));
      root.querySelector("#filter").addEventListener("input", NL.debounce((e) => { filter = e.target.value.trim(); draw(); }, 150));
      root.querySelector("#sfilter").addEventListener("click", (e) => { const b = e.target.closest("[data-s]"); if (!b) return; sfilter = b.dataset.s; root.querySelectorAll("#sfilter .chip").forEach((x) => x.classList.toggle("on", x === b)); draw(); });
      grid.addEventListener("click", async (e) => {
        if (e.target.closest("#sample")) {
          const text = "TCP and UDP are the two main transport layer protocols of the Internet.\n\nTCP is a connection-oriented protocol. It establishes a connection with a three-way handshake: the client sends SYN, the server replies SYN-ACK, and the client confirms with ACK. TCP guarantees reliable, ordered delivery by numbering segments, acknowledging them and retransmitting lost data. Flow control prevents a fast sender from overwhelming a slow receiver, and congestion control reduces the sending rate when the network is overloaded. Web browsing (HTTP), email (SMTP) and file transfer (FTP) use TCP.\n\nUDP is a connectionless protocol. It sends independent datagrams without a handshake and without acknowledgements, so delivery is not guaranteed and packets may arrive out of order. The UDP header is only 8 bytes, which makes it lightweight and fast. Real-time applications such as video calls, online games and live streaming use UDP because a late packet is useless: it is better to skip it than to wait for a retransmission. DNS queries also use UDP because they are small and a lost query can simply be repeated.\n\nPorts identify applications on a host. A socket is the combination of an IP address and a port number. Well-known ports include 80 for HTTP, 443 for HTTPS, 53 for DNS and 25 for SMTP.";
          const d = { id: NL.uid(), name: "Networking — TCP vs UDP (sample).md", ext: "md", size: text.length, added: Date.now(), text, sid: "net", gen: {} };
          await NL.docs.put(d); sel = d.id; load(); return;
        }
        const c = e.target.closest(".doc"); if (!c) return; sel = c.dataset.id; tab = "read"; draw();
      });
      detail.addEventListener("click", async (e) => {
        const tb = e.target.closest("#tabs [data-t]");
        if (tb) { tab = tb.dataset.t; detail.querySelectorAll("#tabs button").forEach((x) => x.classList.toggle("on", x === tb)); drawTab(docs.find((x) => x.id === sel)); }
        if (e.target.closest("#del")) {
          const d = docs.find((x) => x.id === sel);
          if (await NL.confirm("Delete document?", `“${esc(d.name)}” and its generated materials will be removed from this device.`)) { await NL.docs.remove(sel); sel = null; load(); }
        }
      });
      detail.addEventListener("change", async (e) => { if (e.target.id === "dsub") { const d = docs.find((x) => x.id === sel); d.sid = e.target.value || null; await NL.docs.put(d); load(); } });
      load();
      return () => speechSynthesis.cancel();
    },
  };
})();
