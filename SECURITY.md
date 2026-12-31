# Security and privacy review

The only network origin permitted for extension requests is generativelanguage.googleapis.com. The host grant supports the worker's Gemini request. activeTab and scripting enable user-initiated preview. storage supports a [session-scoped key](https://developer.chrome.com/docs/extensions/reference/api/storage). sidePanel opens the study UI. The extension requests no persistent access to arbitrary sites.

| Threat | Control | Remaining risk |
| --- | --- | --- |
| Hostile webpage or model output | Isolated extraction, separate instructions and reference text, strict schemas, DOM text nodes, local-only scripts, no model tools | A passage can still bias a question or lead to an inaccurate explanation |
| Credential leakage | User-owned key in trusted session storage, header authentication, no redirects, no key in backups or logs | A compromised profile or debugging access can read it |
| Forged messages | Sender identity, exact popup URL, strict request schema, source and count caps | Trusted extension code remains privileged |
| Corrupt imports | Size gate, strict nested validation, unique IDs, reference checks and explicit replacement confirmation | Large files can still stall the UI. A valid file can contain false study data |
| Concurrent writes | UUID deduplication and atomic IndexedDB updates | Unfinished practice lives only in the current view |
| Dependency risk | Lockfile, npm audit and bundled local code | An audit cannot rule out unknown vulnerabilities |

Use a Gemini-only restricted key on a project without billing. Revoke exposed keys in Google AI Studio. Removing a key from source cannot invalidate copies in Git history. Review [Google's terms](https://ai.google.dev/gemini-api/terms) and the [privacy policy](docs/privacy.html). Local storage and downloaded backups are unencrypted. Avoid sensitive material.

Report security issues privately to the repository maintainer. Provide a minimal synthetic reproduction and Chrome version. Exclude API keys, backup contents and private text.
