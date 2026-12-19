/* NeuroLearn — AI layer.
 * Online: Claude via the official Anthropic TypeScript SDK (loaded as an ES module in the browser).
 * Offline: retrieval over the curriculum + the student's library, and extractive text tools. */
(function () {
  const NL = (window.NL = window.NL || {});
  const S = () => NL.store.state;

  // ---------------- text utilities
  const STOP = new Set("a an the and or but if then of to in on at by for with from as is are was were be been being it its this that these those there their they them he she we you i your our not no do does did done can could will would should may might must have has had into than so such which who whom what when where why how also more most other some any each all both very just about over under after before between through during while only own same too out up down off again further once here because without using used uses make makes like simply rather instead even still another every le la les de des du un une et en est pour par sur dans que qui ce cette avec plus".split(" "));
  const words = (t) => (t.toLowerCase().match(/[\p{L}\p{N}][\p{L}\p{N}'\-]*/gu) || []);
  const sentences = (t) => (t.replace(/\s+/g, " ").match(/[^.!?؟]+[.!?؟]+|[^.!?؟]+$/g) || []).map((s) => s.trim()).filter((s) => s.length > 25);

  function keywords(text, n = 12) {
    const f = {};
    words(text).forEach((w) => { if (w.length > 3 && !STOP.has(w) && !/^\d+$/.test(w)) f[w] = (f[w] || 0) + 1; });
    return Object.entries(f).sort((a, b) => b[1] - a[1]).slice(0, n).map((e) => e[0]);
  }
  function summarize(text, n = 6) {
    const ss = sentences(text).slice(0, 400);
    if (!ss.length) return [];
    const kw = keywords(text, 40); const weight = {}; kw.forEach((k, i) => (weight[k] = 40 - i));
    const scored = ss.map((s, i) => {
      const ws = words(s); const sc = ws.reduce((a, w) => a + (weight[w] || 0), 0) / Math.sqrt(ws.length + 1);
      return { s, i, sc: sc * (i < 3 ? 1.25 : 1) };
    });
    return scored.sort((a, b) => b.sc - a.sc).slice(0, n).sort((a, b) => a.i - b.i).map((x) => x.s);
  }
  function makeCards(text, n = 8) {
    const out = [];
    const defRe = /^(.{3,60}?)\s+(?:is|are|refers to|means|est|sont|désigne)\s+(.{12,})$/i;
    for (const s of sentences(text)) {
      const m = s.match(defRe);
      if (m && m[1].split(" ").length <= 7) out.push({ front: "What is " + m[1].replace(/^(the|a|an)\s+/i, "") + "?", back: s });
      if (out.length >= n) break;
    }
    if (out.length < n) {
      const kw = keywords(text, 30);
      for (const s of summarize(text, n * 2)) {
        if (out.length >= n) break;
        const k = kw.find((k) => new RegExp("\\b" + k.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "\\b", "i").test(s));
        if (k && !out.some((c) => c.back === s)) out.push({ front: s.replace(new RegExp("\\b" + k + "\\b", "i"), "_____"), back: k + " — " + s });
      }
    }
    return out;
  }
  function makeQuiz(text, n = 5) {
    const kw = keywords(text, 30); const res = [];
    for (const s of summarize(text, 14)) {
      if (res.length >= n) break;
      const k = kw.find((k) => new RegExp("\\b" + k + "\\b", "i").test(s));
      if (!k) continue;
      const distract = kw.filter((x) => x !== k).sort(() => Math.random() - 0.5).slice(0, 3);
      if (distract.length < 3) continue;
      const o = [k, ...distract].sort(() => Math.random() - 0.5);
      res.push({ q: s.replace(new RegExp("\\b" + k + "\\b", "ig"), "_____"), o, a: o.indexOf(k), e: s });
    }
    return res;
  }

  // ---------------- retrieval (BM25-lite over library chunks + curriculum)
  function chunk(text, size = 700) {
    const out = []; let cur = "";
    for (const p of text.split(/\n{2,}|(?<=[.!?])\s+/)) {
      if ((cur + " " + p).length > size && cur) { out.push(cur.trim()); cur = ""; }
      cur += " " + p;
    }
    if (cur.trim()) out.push(cur.trim());
    return out;
  }
  async function retrieve(query, k = 4) {
    const qw = [...new Set(words(query).filter((w) => !STOP.has(w) && w.length > 2))];
    if (!qw.length) return [];
    const pool = [];
    NL.data.concepts.forEach((c) => pool.push({ src: "Lesson · " + c.name, text: c.name + ". " + c.lesson, cid: c.id }));
    try { (await NL.docs.all()).forEach((d) => d.text && chunk(d.text).forEach((t) => pool.push({ src: d.name, text: t, doc: d.id }))); } catch (e) { /* no IDB */ }
    const N = pool.length, df = {};
    qw.forEach((w) => (df[w] = pool.filter((p) => p.text.toLowerCase().includes(w)).length));
    const scored = pool.map((p) => {
      const tl = p.text.toLowerCase(); let sc = 0;
      qw.forEach((w) => {
        const tf = tl.split(w).length - 1;
        if (tf) sc += Math.log(1 + (N - df[w] + 0.5) / (df[w] + 0.5)) * ((tf * 2.2) / (tf + 1.2));
      });
      return { ...p, sc };
    }).filter((p) => p.sc > 0);
    return scored.sort((a, b) => b.sc - a.sc).slice(0, k);
  }

  // ---------------- Claude built into claude.ai ("sample" capability): no API key needed
  function foldSystem(system, messages) {
    // sample() is memoryless and has no system field: put the instructions in the latest user turn
    const msgs = messages.map((m) => ({ role: m.role, content: m.content }));
    for (let i = msgs.length - 1; i >= 0; i--) if (msgs[i].role === "user") { msgs[i].content = `<instructions>\n${system}\n</instructions>\n\n${msgs[i].content}`; break; }
    return msgs;
  }
  function sampleError(e) {
    if (e && e.code === "not_granted") return new Error("Claude access wasn't allowed for this page. Allow it when asked to use the AI features.");
    if (e && e.code === "rate_limited") return new Error("Claude's usage limit is reached for now — please try again a bit later.");
    return new Error((e && e.message) || "Claude couldn't answer right now.");
  }
  async function viaSample({ system, messages, onText, effort }) {
    const images = [];
    const flat = messages.map((m) => {
      if (typeof m.content === "string") return { role: m.role, content: m.content };
      m.content.filter((b) => b.type === "image").forEach((b) => {
        const bin = atob(b.source.data), arr = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
        images.push(new Blob([arr], { type: b.source.media_type }));
      });
      return { role: m.role, content: m.content.filter((b) => b.type === "text").map((b) => b.text).join("\n") };
    });
    const opts = { cache: false, modelTier: effort === "low" ? "quick" : "default" };
    if (onText) opts.onText = ({ text, delta }) => onText(delta || "", text);
    if (images.length) {
      const lim = await ai.sample.limits?.().catch(() => null);
      if (!lim || !lim.images) throw new Error("Reading images isn't available here.");
      opts.images = images;
    }
    try {
      const r = await ai.sample(foldSystem(system, flat), opts);
      return r.text + (r.truncated ? "\n\n…(answer truncated)" : "");
    } catch (e) { throw sampleError(e); }
  }

  // ---------------- Claude via your own API key
  let sdkPromise = null;
  const loadSdk = () => (sdkPromise = sdkPromise || import("https://esm.sh/@anthropic-ai/sdk"));

  const ai = {
    words, keywords, summarize, makeCards, makeQuiz, retrieve, chunk,
    sample: null, // Claude built into claude.ai (when NeuroLearn runs as a Claude artifact)
    /** which engine answers: "claude" (built in, no key), "key" (your Anthropic API key) or "offline" */
    backend() {
      if (ai.sample) return "claude";
      if (S().settings.apiKey && navigator.onLine) return "key";
      if (NL.fb && NL.fb.geminiReady && navigator.onLine) return "gemini"; // free AI on NeuroLearn's own website
      return "offline";
    },
    online() { return ai.backend() !== "offline"; },
    async client() {
      const mod = await loadSdk();
      const Anthropic = mod.default;
      return { Anthropic, client: new Anthropic({ apiKey: S().settings.apiKey, dangerouslyAllowBrowser: true }) };
    },
    /** Stream a reply. Returns full text. onText(delta, full) for live UI. */
    async stream({ system, messages, onText, effort = "medium", maxTokens = 16000, json = null }) {
      if (ai.backend() === "claude") return viaSample({ system, messages, onText, effort });
      if (ai.backend() === "gemini") {
        const sys = json ? (system || "") + "\n\nAnswer with JSON only (no Markdown fences), matching this JSON Schema:\n" + JSON.stringify(json) : system;
        return NL.fb.gemini({ system: sys, messages, onText, json: !!json, maxTokens: Math.min(maxTokens, 8192) });
      }
      const { Anthropic, client } = await ai.client();
      const params = {
        model: S().settings.model || "claude-opus-5-5",
        max_tokens: maxTokens,
        system,
        messages,
        output_config: json ? { effort, format: { type: "json_schema", schema: json } } : { effort },
        // Server-side refusal fallback: if a safety classifier declines, the API retries on a fallback model.
        betas: ["server-side-fallback-2026-07-01"],
        fallbacks: "default",
      };
      let full = "";
      try {
        const stream = client.beta.messages.stream(params);
        stream.on("text", (d) => { full += d; onText && onText(d, full); });
        const msg = await stream.finalMessage();
        if (msg.stop_reason === "refusal") throw new Error("Claude declined this request. Try rephrasing it as a study question.");
        if (msg.stop_reason === "max_tokens") full += "\n\n…(answer truncated)";
        return full || msg.content.filter((b) => b.type === "text").map((b) => b.text).join("");
      } catch (e) {
        throw ai.friendlyError(e, Anthropic);
      }
    },
    friendlyError(e, Anthropic) {
      if (Anthropic) {
        if (e instanceof Anthropic.AuthenticationError) return new Error("Your API key was rejected. Check it in Settings.");
        if (e instanceof Anthropic.PermissionDeniedError) return new Error("This API key doesn't have access to the selected model.");
        if (e instanceof Anthropic.RateLimitError) return new Error("Rate limit reached — wait a moment and try again.");
        if (e instanceof Anthropic.APIConnectionError) return new Error("Couldn't reach the Claude API. Check your connection.");
        if (e instanceof Anthropic.APIError) return new Error("Claude API error: " + (e.message || e.status));
      }
      return e instanceof Error ? e : new Error(String(e));
    },
    async json({ system, prompt, schema, effort = "low" }) {
      if (ai.backend() === "claude") {
        const input = foldSystem(system + "\n\nAnswer with JSON only, matching this JSON Schema:\n" + JSON.stringify(schema), [{ role: "user", content: prompt }]);
        try { return await ai.sample.json(input, { modelTier: effort === "low" ? "quick" : "default" }); }
        catch (e) { throw sampleError(e); }
      }
      const text = await ai.stream({ system, messages: [{ role: "user", content: prompt }], json: schema, effort, maxTokens: 8000 });
      try { return JSON.parse(text); } catch { const m = text.match(/\{[\s\S]*\}/); if (m) return JSON.parse(m[0]); throw new Error("Couldn't read the AI's structured answer."); }
    },
    async test() {
      return ai.stream({ system: "Reply with one short friendly sentence.", messages: [{ role: "user", content: "Say hello to a student who just connected NeuroLearn to Claude." }], effort: "low", maxTokens: 300 });
    },

    // -------- tutor prompts
    langInstruction() {
      const l = S().settings.tutorLang;
      if (l === "ar") return "Always answer in Modern Standard Arabic (technical terms may also be given in English in parentheses).";
      if (l === "fr") return "Always answer in French.";
      if (l === "en") return "Always answer in English.";
      return "Answer in the language the student writes in (Arabic, French or English).";
    },
    modeInstruction(mode) {
      return {
        learn: "MODE: Learn — the student is meeting this topic for the first time. Build intuition first, then the formal idea, then one worked example, then one short exercise. Check understanding with a question at the end.",
        revision: "MODE: Revision — the student studied this before. Give a crisp recap (key points as bullets), common mistakes, and 3 quick self-test questions with answers hidden behind a 'Answers:' line at the end.",
        practice: "MODE: Practice — give one exercise at a time, wait for the student's attempt, then correct it precisely and give the next exercise slightly harder or easier based on their answer.",
        exam: "MODE: Exam — act as an examiner. Ask one exam-style question at a time with no hints. After the student answers, grade it out of 10 with a short justification, then ask the next question.",
        oral: "MODE: Oral — help the student practise speaking or presenting. Keep turns short and conversational, ask follow-up questions, and give feedback on clarity, structure and vocabulary.",
        discovery: "MODE: Discovery — never give the final answer directly. Guide with progressive hints (Hint 1 small nudge → Hint 2 more specific → Hint 3 almost the answer), only advancing when the student asks or is stuck.",
      }[mode] || "";
    },
    tutorSystem(mode, context) {
      return [
        "You are NeuroLearn's AI Personal Tutor, a patient, encouraging teacher for a university student.",
        "Explain at the student's level using their Digital Learning Twin below: go slower and more concrete on weak concepts, faster on strong ones.",
        "Prefer short paragraphs, concrete examples and code or math where useful (use Markdown; fenced code blocks for code). Keep answers focused: under ~350 words unless asked for more.",
        "Teach how to learn, not just what: when helpful, suggest a study technique (active recall, spaced repetition, teaching it back).",
        "Mastery numbers are estimates, never judgments of ability — never shame the student.",
        ai.langInstruction(),
        ai.modeInstruction(mode),
        "",
        "## Digital Learning Twin",
        NL.store.twinSummary(),
        context ? "\n## Relevant excerpts from the student's library and lessons (cite the source name when you use them)\n" + context : "",
      ].join("\n");
    },

    // -------- offline tutor: grounded in lessons + library
    async offlineAnswer(q, mode) {
      const hits = await retrieve(q, 3);
      const concept = hits.find((h) => h.cid) && NL.data.concept(hits.find((h) => h.cid).cid);
      if (!hits.length) {
        return "I couldn't find this in your lessons or library yet.\n\n**Try:**\n- Upload your course notes in the **Smart Library** — I'll search them.\n- Open the **Knowledge Universe** to browse topics.\n- Add a Claude API key in **Settings** to unlock full AI explanations.";
      }
      const m = concept ? NL.store.mastery(concept.id) : null;
      let out = "";
      if (concept) {
        out += `### ${concept.name}\n`;
        if (mode === "discovery") {
          const pts = concept.points;
          out += `Let's work it out together. **Hint 1:** think about *${pts[0][0]}*.\n\nAsk again for the next hint, or try to explain it in your own words in **Reverse Learning**.`;
          return out;
        }
        out += concept.lesson + "\n\n";
        out += "**Key points to remember**\n" + concept.points.map((p) => "- " + p[0]).join("\n") + "\n";
        const q1 = NL.data.questionsOf(concept.id)[0];
        if (q1) out += `\n**Quick check:** ${q1.q}\n` + q1.o.map((o, i) => `${i + 1}. ${o}`).join("\n") + `\n\n*Answer: ${q1.o[q1.a]} — ${q1.e}*\n`;
        if (m != null) out += `\n*Your twin estimates ${Math.round(m * 100)}% mastery here${m < 0.5 ? " — a short practice exam on this concept would help." : "."}*`;
      }
      const docs = hits.filter((h) => h.doc).slice(0, 2);
      if (docs.length) out += "\n\n**From your library**\n" + docs.map((d) => `> ${d.text.slice(0, 280)}… — *${d.src}*`).join("\n\n");
      return out;
    },
  };

  NL.ai = ai;

  // When NeuroLearn runs inside claude.ai, light up the built-in Claude as soon as the platform offers it.
  const bootAt = Date.now();
  try {
    window.claude?.use?.("sample").then((s) => {
      if (!s) return;
      ai.sample = s;
      // re-render once if it arrives right after load, so pages show the AI as connected
      if (Date.now() - bootAt < 8000 && NL.rerender && !document.querySelector(".modal-wrap")) NL.rerender(); else NL.refresh && NL.refresh();
    }).catch(() => {});
  } catch (e) { /* not running inside claude.ai */ }
})();
