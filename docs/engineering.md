# Engineering guide

## Message flow

```mermaid
sequenceDiagram
  actor Learner
  participant Popup
  participant Tab as Isolated script
  participant Worker
  participant Gemini
  participant DB as IndexedDB
  Learner->>Popup: Preview
  Popup->>Tab: executeScript on active tab
  Tab-->>Popup: Selection and article clips
  Learner->>Popup: Edit and generate
  Popup->>Worker: generate(id, source, config)
  Worker->>DB: Already committed?
  alt Saved ID
    Worker-->>Popup: ok
  else New ID
    Worker->>Gemini: Structured request
    opt Cancel
      Popup->>Worker: cancel(id)
      Worker->>Worker: AbortController.abort()
    end
    Gemini-->>Worker: Candidate or failure
    alt Valid and active
      Worker->>DB: Commit quiz and preferences
      Worker-->>Popup: ok
    else Invalid or cancelled
      Worker-->>Popup: Safe error
    end
  end
```

```mermaid
sequenceDiagram
  participant UI as Dashboard or panel
  participant DB as IndexedDB
  participant Model as Learning engine
  UI->>DB: Read snapshot
  DB-->>UI: Versioned data
  UI->>Model: Replay attempts
  Model-->>UI: Due queue and metrics
  UI->>UI: Lock each answer and show explanation
  UI->>DB: Finish with stable attempt UUID
  DB->>DB: Validate and append once in readwrite transaction
  DB-->>UI: Committed snapshot
  UI->>Model: Recompute totals
```

## Boundaries and recovery

- [activeTab](https://developer.chrome.com/docs/extensions/develop/concepts/activeTab) grants temporary access. Preview executes content.js once in the main frame. Article, main and body are tried in that order. Only one clip is used. A missing selection stays empty.
- [Chrome messaging](https://developer.chrome.com/docs/extensions/develop/concepts/messaging) uses an asynchronous reply with literal true. The listener checks extension identity and exact popup URL. A discriminated union rejects malformed messages before provider I/O.
- One generation runs at a time. The worker reads a session key, sends structured JSON with an 11-second timeout per try and retries a transient or malformed result once after 450 ms. HTTP 429 and other 4xx responses stop immediately. The time budget accounts for [worker lifecycle limits](https://developer.chrome.com/docs/extensions/develop/concepts/service-workers/lifecycle).
- A saved UUID resolves a repeated request without a second insert. Session storage records an in-flight ID to help a reopened popup find a committed result. An interrupted request before commit requires user retry. This avoids retaining or automatically resending source text. Abort cannot undo a completed commit. Closing a practice view before Finish discards the unfinished attempt.
- The [side panel](https://developer.chrome.com/docs/extensions/reference/api/sidePanel) shares the dashboard entry point. The toolbar opens new generated quizzes in a tab. Navigate to Library to reopen one beside a page. Views reread on navigation. Multiple views serialize edits but do not live-sync.
- The provider interface accepts text, settings and an AbortSignal. The Gemini adapter uses [REST generation settings](https://generativelanguage.googleapis.com/$discovery/rest?version=v1beta) and a JSON schema. Local Zod checks enforce bounds, exact count, normalized prompt uniqueness, distinct options, valid answers, blank markers, explanations and the requested format mix. Normalization uses Unicode NFKC, whitespace folding and lowercase. Factual quality and semantic duplicates still need human judgment.

## Learning rules

The engine sorts attempts by completion time and folds each answer into a map keyed by quiz UUID and ordinal. The attempt log persists schedules implicitly. Replaying with the same data and clock gives the same result across restarts.

**SM-2 variation.** Start ease at 2.5. Assign quality 2 for a miss or timeout, 4 for a correct response marked Took effort and 5 otherwise. Update ease with the SM-2 rule below. A lapse resets consecutive successes to zero and schedules tomorrow. The first two successes schedule 1 and 6 days. Later intervals multiply the previous interval by the new ease, round to whole days and cap at 365. Each day is 86,400,000 ms after completion.

```text
delta = 5 - quality
ease = max(1.3, ease + 0.1 - delta × (0.08 + delta × 0.02))
```

An early successful replay of an already correct card leaves its schedule alone. A missed card can be relearned immediately. Review orders overdue items by earliest deadline, then more lifetime misses. Each session takes up to 20. Mistakes contains unresolved misses. Upcoming shows future deadlines.

**Personalization.** Group by normalized topic label. Mastery is rounded lifetime correct percentage including repeats. Choose the lowest mastery topic. Under three answers suggest Medium. Otherwise suggest Easy below 60%, Medium until 85% and Hard from 85%. Prioritize due and missed questions in that topic, then available quizzes matching the recommendation. The learner can override it. Labels generated with different synonyms can split topics. This is a transparent heuristic, with no claim of calibrated proficiency.

**Rewards.** A completed attempt earns 2 XP per answer slot plus 8 per correct answer. Level starts at 1 and rises every 100 XP. Best percentage includes review sessions. Daily counts use UTC dates. A streak lasts through the next day until midnight UTC. Repeated dates count once. The trend shows up to ten recent sessions. A UUID can earn rewards once, while deliberate new attempts earn new XP.

## Storage trade-offs

IndexedDB database quizwiz version 2 stores one validated snapshot in local/study. Schema 1 contains quizzes and attempts. The pure migration fills defaults on read and persists on the next successful write. An empty store gets defaults. Invalid records cause a recovery prompt. A validated replacement import can restore a damaged record.

A snapshot makes a single atomic transaction sufficient for a quiz, attempt or bookmark. Its cost grows with library size. Replay is O(A log A + R + Q log Q) for A attempts, R recorded answers and Q questions. Large histories would benefit from indexed records, checkpoints and paginated rendering. Limits are 2,000 quizzes, 50,000 attempts and 25 MB per imported file. Very large exports may exceed the import cap. Sync, shared credentials and server-side tracking would add operational and privacy costs outside this local workflow.
