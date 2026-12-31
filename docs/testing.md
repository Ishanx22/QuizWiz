# Verification and measurement

## Reproduce

Use Node 22.20, npm ci and a system zip executable. Run npm run check for Biome, strict TypeScript, bundling and 15 Node tests. They cover validation, duplicate messages, transaction serialization, import integrity, migration defaults, reward and streak boundaries, scheduling, topic mastery, effort ratings, retries and untrusted prompts.

Install Chromium with npx playwright install chromium. Run npm run e2e in the repository root. The suite uses isolated profiles and overwrites the local measurement and screenshot files. Keep private browsing data out of those profiles.

| Suite | Verified behavior |
| --- | --- |
| tests/native.js | Triggers the actual toolbar action on an HTTPS fixture, exercises activeTab and both capture modes, opens the native side panel and generates two saved quizzes with mocked responses. The fixture includes a hostile instruction and markup. |
| tests/interruption.js | Stops the worker during an outstanding request via Chromium DevTools, observes the interruption message, restarts messaging and simulates quota and network failures. |
| tests/browser.js | Exercises mixed practice, right and wrong feedback, keyboard submission, history, bookmarks, restart, offline review, saved replay, backup replacement, invalid imports, dark theme, narrow layout, reduced motion, a simulated day change and timer expiry. |
| tests/site.js | Completes the sample and resets XP at 320, 375 and 1280 pixels. Checks images, page errors, overflow and privacy navigation. Accepts a QUIZWIZ_SITE URL. |

The test profiles use an extension debugging flag for automated toolbar invocation. The packaged extension needs no debugging flag. CI uses public Ubuntu runners and synthetic quiz content. It audits dependencies and scans the checked-out release tree and ZIP using checksum-verified Gitleaks.

## Online checks and limits

The optional command QUIZWIZ_NASA=1 node tests/native.js captured an 8,000-character article and a 145-character selection on [NASA Moon Facts](https://science.nasa.gov/moon/facts/) and opened the side panel. No NASA content was sent to a provider. The optional QUIZWIZ_NEGATIVE=1 node tests/interruption.js exercised Gemini's real rejection path using an intentionally invalid value and synthetic text.

Successful generation tests use a replacement fetch in the isolated test worker. No live valid-key result, model quality, real quota exhaustion or provider latency is claimed. The controls reduce the impact of malicious content but cannot guarantee that a model will disregard every injected instruction. No screen reader or Chrome Web Store certification is implied.

## Local measurements

Apple M4, macOS 26.3.1 arm64, Node 22.20.0, npm 10.9.3, Playwright 1.66.1 and headless Chromium 161.0.8219.4. Production package built with npm run build. **521,231 bytes unpacked and 132,192 bytes zipped** across 22 files. ZIP compression and rasterization may differ across operating systems.

Each cell below is **median / P95 in milliseconds**. The engine and storage harnesses use 31 samples per dataset, sorted with nearest-rank P95 at index 29. All datasets are synthetic.

| Attempts × 10 answers | Engine replay | Simulated read | Simulated replacement | Chromium read | Chromium write |
| --- | ---: | ---: | ---: | ---: | ---: |
| 10 | 0.091 / 0.656 | 0.371 / 1.343 | 0.446 / 0.929 | 0.1 / 0.3 | 0.2 / 0.3 |
| 100 | 0.451 / 0.666 | 1.353 / 1.703 | 1.775 / 2.672 | 0.4 / 0.7 | 0.5 / 1.9 |
| 1,000 | 4.294 / 4.882 | 12.443 / 13.997 | 16.882 / 19.972 | 2.6 / 4.5 | 5.8 / 10.7 |

[Node results](engine.json) come from npm run bench. Replay computes grading, sorting, XP, topics and scheduling for ten repeatedly answered cards. Simulated storage includes application validation and fake-indexeddb in memory. A separate loop committed 100 sequential ten-answer attempts and verified exactly 10,000 XP. [Browser results](browser.json) measure raw IndexedDB transactions through completion on a separate key with synthetic answer arrays. Those timings exclude validation and UI work.

| Browser measurement | Samples | Median | P95 |
| --- | ---: | ---: | ---: |
| Popup document | 31 | 40.2 ms | 64.8 ms |
| Dashboard document | 31 | 36.6 ms | 155.0 ms |
| Animation frame interval | 60 | 16.7 ms | 16.7 ms |

The browser navigates a tab repeatedly to each extension document and reads performance.now after Playwright observes a visible textarea or header with an empty library. Measurements include automation overhead and exclude toolbar creation. The first dashboard navigation and a slower outlier are retained. Frame sampling records successive requestAnimationFrame timestamps on a 350 × 700 dashboard with Pip visible. The median uses the midpoint for even samples. This measures headless cadence, with no GPU isolation or inference about physical device frame rates. No production traffic was sampled.
