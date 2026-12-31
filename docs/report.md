# QuizWiz release notes

[Try the sample](https://ishanx22.github.io/QuizWiz/) · [Download the extension](https://github.com/Ishanx22/QuizWiz/releases/latest/download/QuizWiz.zip) · [Source](https://github.com/Ishanx22/QuizWiz)

## Install

Extract QuizWiz.zip. In Chrome 116 or later open chrome://extensions, enable Developer mode and select Load unpacked. Choose the folder containing manifest.json. Open QuizWiz → Dashboard → Try a sample quiz. Keep the folder in place while the extension is installed.

## Included

- Select an excerpt or preview an article. Edit the source and set a count, difficulty, question format and timer.
- Study in the native side panel or full dashboard, see explanations, bookmark questions and practice offline.
- Track XP, streaks and accuracy from finished sessions. Schedule reviews using the SM-2 variation and see recommendations based on topic accuracy.
- Export and restore a local library. Use a custom daily goal, dark theme or system motion preference.
- Meet Pip through eight original animated poses.

## Quality and limitations

The [verification notes](testing.md) document real Chromium tests, mocked inference, the live error-path test and local measurements. Correctness of generated educational content requires review. Successful live generation still requires an owner-provided Gemini key and available free quota. Free-tier prompts may be used by Google for model improvement.

Keep the popup open while generating. After an interruption check Library before retrying. Practice is committed at Finish. Closing the practice page earlier discards that attempt. The extension uses a local snapshot and does not sync across devices. Import replaces local learning data and has a 25 MB cap. Backups are unencrypted.

[Privacy policy](https://ishanx22.github.io/QuizWiz/privacy.html) · [Engineering guide](https://github.com/Ishanx22/QuizWiz/blob/main/docs/engineering.md)
