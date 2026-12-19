# NeuroLearn — the intelligent student workspace

An all-in-one study app built from the *StudyVerse* concept: learning, organisation, revision,
practice and assessment in one place, centred on a **Digital Learning Twin** of the student.

## Run it

**Windows:** double-click `start.bat`. **Any OS:** `python start.py`.
Then open http://localhost:8765 (the launcher opens it for you).

No install or build step is needed. It's plain HTML, CSS and JavaScript.
You can also install it as an app (PWA): in Chrome or Edge, click the install icon in the address bar.
After the first visit, it works offline.

## What's inside

| Center | Module | What it does |
|---|---|---|
| — | **Dashboard** | Greeting, mastery ring, streak, cards due, today's plan, next best actions, activity heatmap |
| Learning | **AI Tutor** | Chat in 6 learning modes (Learn, Revision, Practice, Exam, Oral, Discovery); answers in AR / FR / EN; grounded in your library (retrieval) and adapted to your Twin |
| Learning | **Smart Library** | Upload PDF, DOCX, PPTX, TXT/MD and images; full-text search; generates summaries (with audio), flashcards, quizzes and mind maps; transcribes handwritten notes (AI) |
| Learning | **Knowledge Universe** | 3D galaxy of 35 concepts across 5 subjects; prerequisite links; coloured by mastery; click a star for its lesson and practice |
| Learning | **Reverse Learning** | Teach "Sami", an AI classmate, who asks probing questions and checks which key ideas you covered (Feynman technique) |
| Organization | **Smart Planner** | 14-day schedule from exams × difficulty × time available × Twin gaps; reschedule unfinished tasks; Procrastination Assistant |
| Organization | **Focus Room** | Pomodoro timer that runs across pages, generated ambient sounds (rain, ocean, wind, brown noise), zen fullscreen, break reminders |
| Assessment | **Exam Simulator** | Timed exams by subject and level (question bank, or fresh AI-written exams), full correction, error analysis, recommendations |
| Assessment | **Memory Engine** | Spaced repetition on a 1, 2, 4, 7, 14, 30 day ladder, adjusted by Again / Hard / Good / Easy |
| Assessment | **Learning Twin** | Radar of subjects, strengths and gaps, concept heat map, progress trend, recommended next concept |
| Assessment | **Mistake Notebook** | Every wrong answer collected; retry until resolved; "why was I wrong?" goes to the tutor |
| — | **Smart Search** (Ctrl K) | Searches pages, concepts, your documents, the question bank and your mistakes |
| — | **Settings** | Language (EN / FR / AR with RTL), dark/light theme, Claude connection, export / import / delete all data |

The **Collaboration Center** (study groups, shared notes) is shown as phase 2 in the sidebar, as the roadmap suggests.

## AI (optional)

Everything works **offline** with a built-in engine: lesson retrieval, extractive summaries, flashcards, quizzes,
mind maps, and keyword-coverage checks for Reverse Learning.
To unlock the full experience, add an **Anthropic API key** in *Settings* (create one at console.anthropic.com).
NeuroLearn calls Claude (default `claude-opus-5-5`; Sonnet 5.5 and Haiku 5.5 are also selectable)
directly from the browser through the official Anthropic TypeScript SDK, with streaming and structured outputs.
It also turns on server-side refusal fallback (`fallbacks: "default"`).

The key is stored only in this browser's localStorage and is sent only to `api.anthropic.com`.
Don't save it on a shared computer.

## Accounts

* **Create account / Sign in** screen on first open. Every student has their own account and their own data.
* **Claude account** (when opened on claude.ai): the account is linked to the person's Claude sign-in, saved privately
  under `data/users/<id>/` and synced across their devices. No password. The API key is never synced.
* **Device account**: name, username and password (salted PBKDF2-SHA-256, 150 000 iterations). Data stays in this browser.
  Several students can have accounts on the same device. Used automatically when a visitor can't save to claude.ai.
* Progress saved before accounts existed is detected and offered for import into the new account (nothing is deleted).
* *My account*: profile (name, major, level, goal, avatar), stats, password change, sign out, delete account.

## Study groups

* Any student can create a group with a description, a **major** and a **level**; "For you" lists the groups that
  match your own major and level. Groups are open (join instantly) or approval-based: the owner **accepts or refuses**
  each request.
* Inside a group: live chat, a weekly leaderboard (focus time, mastery, streak, answers), and quiz challenges taken
  by every member; challenge answers also feed each member's Learning Twin and Mistake Notebook.
* On claude.ai groups are shared between people who can save to the page (Contributor/Editor access). With device
  accounts they're shared by the accounts on that browser.

## Challenges with friends

* Create a quiz battle (subject, difficulty, 5/10/15 questions, 10–30 s per question) and get a 6-character code.
  Friends join with the code (or from a group chat card) and play the same questions against the clock.
* Points: 100 per right answer + up to 100 for speed + 25 streak bonus from the 3rd right answer in a row.
  Live leaderboard, answer review, head-to-head records with each rival. Answers train each player's Learning Twin.

## Motivation & colours

* XP and levels (from real activity), 3 daily quests, 18 badges, confetti and a level-up banner.
* 8 colour themes (Aurora, Ocean, Sunset, Forest, Blossom, Gold, Mint, Midnight) chosen at sign-up or in Settings,
  plus dark/light mode.
* Sign-in page: email or username + password, "Continue with Claude" on claude.ai. Sign-up asks for the Claude email
  (pre-filled when claude.ai provides it).

## Data & privacy

* Progress, plans, cards and chats are kept in `localStorage`. Documents are kept in IndexedDB. Everything stays on this device.
* *Settings → Export* downloads a full JSON backup (without the API key). *Delete all data* wipes everything.
* There is **no demo or invented data**. A new student starts with an empty Learning Twin: every concept is
  "Not started" until you answer questions about it (diagnostic, exams, practice, flashcards, teach-back).
  The memory deck introduces at most 20 new cards a day. *Settings → Reset progress* clears your progress.

## Project structure

```
index.html            app shell
css/app.css           design system (dark/light, RTL, responsive)
js/data.js            curriculum: 5 subjects, 35 concepts, 70 questions
js/store.js           state, persistence, Digital Learning Twin model, spaced repetition
js/core.js            icons, i18n, IndexedDB, toasts, modals, SVG charts, markdown
js/ai.js              Claude integration, retrieval (BM25-lite), offline text tools
js/app.js             router, navigation, Smart Search, onboarding, PWA registration
js/views/*.js         one file per module
sw.js, manifest.webmanifest, icons/   offline support / installable app
start.py, start.bat   local launcher
```

To add a subject, add it to `subjects`, `concepts` and the question list in `js/data.js`.
Every module (Universe, Twin, Planner, Exams, Memory Engine, Tutor) picks it up automatically.

*"Don't just teach students what to learn. Teach them how to learn."*
