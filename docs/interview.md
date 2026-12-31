# QuizWiz engineering interview guide

## Chrome and asynchronous behavior

1. **Why run generation in a worker?** The worker owns provider access, checks messages and can commit a valid result even if the popup disappears. Chrome can stop it, so the database remains authoritative.
2. **What grants access to a page?** A toolbar invocation gives temporary activeTab access. Preview calls scripting.executeScript for the active tab. The extension installs no permanent site listener.
3. **Why use an extension page for practice?** The page isolates the UI from site styles and untrusted DOM scripts. It also survives navigation away from the source article.
4. **Why return true from the message listener?** The handler resolves asynchronously. Returning literal true keeps the response channel open for sendResponse.
5. **How is a forged request rejected?** The worker checks the sender extension ID and exact popup URL, then validates the discriminant, UUID, payload bounds and config.
6. **What happens if Chrome stops the worker?** The UI checks for a quiz with the request UUID. A prior commit is reusable. Without one the user can retry using the preview.
7. **What prevents two generation requests racing?** The popup guards its active ID and the worker allows one running job. The database checks the ID again inside the write transaction.
8. **Can cancellation retract the prompt?** No. AbortController stops further local work where possible. The provider may already have received it.
9. **Why measure timed practice against a deadline?** Browser timers can be throttled. The countdown and submit handler both compare wall time against the same deadline.
10. **Why offer a paste path?** Chrome protects some URLs and a page may expose no readable text. Paste lets the user choose the source without requesting broader permissions.

## Persistence and learning

11. **Why IndexedDB?** It supports structured values and serialized readwrite transactions across extension contexts. This permits an atomic read, modification and commit.
12. **Why store the key separately?** Chrome session storage has a shorter lifetime and stays out of study exports. Anyone controlling trusted extension code can still retrieve it.
13. **How can schedules survive restart without a schedule table?** The engine replays attempts in timestamp order. The quiz UUID and question ordinal identify a card.
14. **What would break ordinal references?** Editing question order in an existing quiz would reassign answers. Quizzes are immutable in the UI. Editable quizzes should use stable per-question IDs.
15. **How do migrations avoid silently losing data?** Strictly parse version 1, add defaults and validate the version 2 structure. Reject unknown schemas. Write a migrated record only on successful mutation.
16. **What protects a restore operation?** Size limits, structural validation, unique identifiers, reference integrity and a confirmation precede transactional replacement.
17. **How does reward idempotency work?** Each session gets a UUID before finishing. Retry looks for that UUID before appending. XP is a reduction over unique attempts.
18. **What is the cost of replay?** Sorting A attempts costs O(A log A). Scoring R answers costs O(R). Ordering Q reviewed cards adds O(Q log Q).
19. **How would you scale the snapshot?** Measure transaction cost first, then separate quizzes and attempts by key, index deadlines and maintain rebuildable checkpoints.
20. **How do you avoid rewarding premature recall with long intervals?** Correct early repetition leaves an existing successful schedule intact. Incorrect recall still resets it.
21. **Why can a missed card appear in two views?** Mistakes represents unresolved errors. Due is a time-based queue. A missed question can be studied immediately or when its deadline passes.
22. **How is difficulty selected for new topics?** Fewer than three answers gives Medium. Later thresholds use rounded percentage correct, making the suggestion reproducible.
23. **Why track UTC days?** UTC creates stable boundaries across travel and daylight-saving changes. Local midnight would be more intuitive for a single location.
24. **How does Took effort affect future review?** A correct answer then has quality 4, which leaves ease unchanged. Quality 5 increases ease by 0.1.
25. **Where can mastery mislead a learner?** Repeated questions and inconsistent AI topic labels can inflate or fragment a topic's score. The interface shows counts with percentages.

## Providers, quality and operations

26. **Why validate a structured Gemini result twice?** The provider constrains shape. Local validation also enforces cross-field rules such as an answer belonging to four distinct choices.
27. **What makes a question a duplicate?** Normalize Unicode, whitespace, case and terminal punctuation before comparing prompts within a quiz. A paraphrase can pass.
28. **How does the extension contain prompt injection?** It separates instructions from reading data, gives the model no executable tools, validates output and renders text nodes. Incorrect educational claims remain possible.
29. **Why stop immediately on 429?** A quota response is unlikely to improve within the short worker budget. The UI offers offline practice and avoids another quota-consuming request.
30. **How would you replace Gemini?** Implement the Provider function, translate the next service's output to the common schema and review its host grant, CSP and privacy disclosure. The scheduler is independent.
31. **What does the browser test actually verify?** It loads an unpacked build, swaps worker fetch for a fixture, submits a mixed quiz, restarts the browser, checks offline state and exercises backup and timer flows.
32. **Why maintain both synthetic and real storage benchmarks?** The simulated benchmark includes schema work. Browser measurements isolate IndexedDB transactions. Neither alone predicts user-visible latency.
33. **Why is a sampled animation interval insufficient to claim smoothness?** Headless scheduling, compositor work and physical display refresh differ. Device traces and reduced-motion testing are needed for stronger claims.
34. **How do you protect release contents?** The build permits specific filenames and bundler outputs, rejects recognizable Gemini keys, includes runtime notices and creates a fresh ZIP. CI uses the locked dependency tree.

## Browser reliability follow-ups

35. **How do you test the toolbar permission instead of just navigating to popup.html?** Trigger the default action against a Chromium tab target through the browser debugging session. Attach to the resulting popup, invoke Preview and compare the returned clip to the page selection. A direct visit to the extension URL alone does not grant activeTab.
36. **How do you verify worker interruption without relying on a timeout?** Suspend the test fetch, wait for its start and issue ServiceWorker.stopAllWorkers from the test session. Assert that the popup recovers, a new message succeeds and later provider errors are reported.
37. **Why report the dashboard P95 with the median?** The typical navigation hides cold starts and outliers. Reporting both shows the slower tail while the raw samples make the result reproducible.
38. **What failure can Enter cause during answer feedback?** A handler can move focus to Next and let the same keystroke activate it. Prevent the default action before submitting, then assert the intermediate feedback state in Chromium.
