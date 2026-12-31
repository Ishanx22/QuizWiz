# QuizWiz

[![QuizWiz CI](https://github.com/Ishanx22/QuizWiz/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/Ishanx22/QuizWiz/actions/workflows/ci.yml)

**[Try the live demo](https://ishanx22.github.io/QuizWiz/) · [Download QuizWiz.zip](https://github.com/Ishanx22/QuizWiz/releases/latest/download/QuizWiz.zip) · [Release notes](https://github.com/Ishanx22/QuizWiz/releases/latest)**

**Turn a reading session into a study routine.** QuizWiz is a local-first Chrome extension that generates quizzes from selected text and articles. Answer a question, read the explanation and revisit it when your review interval expires.

The web demo uses three prewritten questions and local scoring. It needs no account or API key. The installable extension adds article capture, Gemini generation and a persistent library.

![QuizWiz demo with a sample photosynthesis quiz](docs/quizwiz.gif)

[Dashboard](docs/dashboard.png) · [Popup](docs/popup.png) · [Dark mode](docs/dark.png) · [Privacy](https://ishanx22.github.io/QuizWiz/privacy.html)

## Try it in Chrome

1. [Download the extension](https://github.com/Ishanx22/QuizWiz/releases/latest/download/QuizWiz.zip) and extract the ZIP.
2. Open `chrome://extensions` in Chrome 116 or later, enable Developer mode, click **Load unpacked** and select the extracted folder containing **manifest.json**.
3. Open QuizWiz → Dashboard → Try a sample quiz. The astronomy sample, saved quizzes and every review work offline. Side panel opens the same study space next to your reading.
4. For online generation, use your own [Gemini API key](https://aistudio.google.com/apikey) from a project without billing. Check [free-tier availability](https://ai.google.dev/gemini-api/docs/pricing) in your region. No developer key is included.
5. On an article choose Article or Selection, click Preview text and edit the excerpt. Paste works on protected pages. Select 3–10 questions, format, difficulty and timing. Enter the key and keep the popup open while generating. If it closes, check Library for a saved result.

**Privacy matters.** Free-tier excerpts may be used by Google to improve products. Avoid private text. Generation can make mistakes. Verify answers against your source.

## Practice loop

- Mix four-choice, true/false and missing-word prompts. Choose untimed practice or 30 seconds per question. Press 1–4 to answer, Enter to check a word or activate a focused button, and / to focus search in Library or Review.
- Mark an answer **Took effort**, bookmark it or revisit your latest mistakes. Today suggests a topic and difficulty from actual attempts. Daily review prioritizes overdue questions.
- Track session accuracy, topic mastery, streaks and XP. Set a daily goal, change the theme or export a JSON backup in Settings. Import replaces your current library after confirmation.

## Architecture

```mermaid
flowchart LR
  Page[Active tab] -->|one-shot capture| Popup
  Popup -->|typed request| Worker[MV3 service worker]
  Worker -->|validated JSON| Provider[Gemini adapter]
  Provider -->|HTTPS| Google[Gemini]
  Worker --> DB[(IndexedDB)]
  Popup --> Session[(Chrome session storage)]
  Worker --> Session
  DB <--> Dashboard[Dashboard / side panel]
  Dashboard --> Engine[Scoring and scheduling]
  Engine --> Dashboard
```

Strict TypeScript separates provider I/O, validation, persistence and the learning rules. A single IndexedDB transaction serializes each edit. Attempt IDs make repeated submissions idempotent. Replaying the activity log reconstructs scores, goals and schedules without a backend.

The popup sends a typed generation request. The worker checks the sender and request UUID, validates the model response and commits it before replying. On interruption, the popup checks for that UUID in IndexedDB. A missing result requires an explicit retry so page text never needs to be stored for retransmission.

Reviews use an SM-2 variation. Successful recalls schedule one day, then six days, then intervals scaled by ease. A miss resets the interval to one day. Early successful replays preserve the pending interval. After three answers, topic accuracy below 60% suggests Easy and at least 85% suggests Hard.

**Trade-offs** include a single-device library and snapshot costs that grow with history. The key lives in Chrome session storage. Only an explicit preview reads the page. Generated text is rendered through DOM text nodes.

## Local verification

On an Apple M4, the engine replayed 10,000 recorded answers in **4.29 ms median / 4.88 ms P95** across 31 runs. The release ZIP is 132,192 bytes. See [measurements and limitations](docs/testing.md) for browser timings and datasets.

**Stack** · Manifest V3, strict TypeScript, IndexedDB, Zod, esbuild, Node test runner, Playwright and GitHub Actions.

For development use Node.js 22.20+, npm and the system `zip` command on macOS or Linux. Run `npm ci`, then `npm run build` and load the generated `dist` directory.


`npm run check` runs Biome, TypeScript, the production build and Node tests. Run `npx playwright install chromium` and `npm run e2e` for the extension lifecycle. Run `npm run bench` for local measurements. The browser suite injects a synthetic provider response and captures the screenshots above.

[Engineering and algorithms](docs/engineering.md) · [Performance and testing](docs/testing.md) · [Security](SECURITY.md) · [Release assets](docs/store.md) · [Technical Q&A](docs/interview.md)
