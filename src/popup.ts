import {
	config,
	type Reply,
	type Request,
	empty,
	analyze,
	recommend,
} from "./engine";
import { read } from "./store";
import {
	theme,
	root,
	error,
	btn,
	el,
	row,
	stack,
	label,
	note,
	select,
	wiz,
	brand,
} from "./ui";
const send = (m: Request): Promise<Reply> => chrome.runtime.sendMessage(m);
async function init() {
	const d = await read().catch(() => empty());
	theme(d.theme);
	const p = d.prefs,
		t = analyze(d).topics[0];
	const count = select(
			Array.from({ length: 8 }, (_, i) => String(i + 3)),
			String(p.count),
		),
		difficulty = select(["Easy", "Medium", "Hard"], p.difficulty),
		format = select(["Mixed", "Choice", "Boolean", "Blank"], p.format),
		mode = select(["Untimed", "30s each"], p.timed ? "30s each" : "Untimed");
	const source = select(["Article", "Selection", "Paste"], "Article"),
		text = el("textarea"),
		key = el("input");
	text.maxLength = 8000;
	text.placeholder = "Paste at least 60 characters";
	key.type = "password";
	key.autocomplete = "off";
	const session = await chrome.storage.session.get(["key", "pending"]);
	key.placeholder = session.key
		? "Key saved for this session"
		: "Free-tier Gemini key";
	const clear = btn(
		"Forget",
		async () => {
			await chrome.storage.session.remove("key");
			key.value = "";
			key.placeholder = "Free-tier Gemini key";
		},
		"link",
	);
	const dashboard = (hash = "") =>
		chrome.tabs.create({ url: chrome.runtime.getURL("dashboard.html") + hash });
	if (session.pending) {
		const saved = d.quizzes.find((q) => q.id === session.pending);
		if (saved)
			root.append(
				btn("Open saved quiz →", () => dashboard(`#${saved.id}`), "primary"),
			);
		else
			root.append(
				note(
					"Last generation is pending or was interrupted. Check Library before retrying.",
				),
			);
	}
	const mascot = wiz("prepare");
	let captureNumber = 0;
	text.oninput = () => {
		captureNumber++;
	};
	const preview = btn("Preview text", async () => {
		if (source.value === "Paste") {
			text.focus();
			return;
		}
		text.value = "";
		try {
			const captureId = ++captureNumber;
			const [tab] = await chrome.tabs.query({
				active: true,
				currentWindow: true,
			});
			if (!tab.id) throw Error();
			const [capture] = await chrome.scripting.executeScript({
				target: { tabId: tab.id },
				files: ["content.js"],
			});
			if (captureNumber !== captureId) return;
			if (!capture?.result) throw Error();
			const result = capture.result as { article: string; selection: string };
			text.value =
				source.value === "Article" ? result.article : result.selection;
			if (!text.value)
				error("No text found. Select a passage or paste it here.");
		} catch {
			error("Chrome protects this page. Paste a passage here instead.");
		}
	});
	source.onchange = () => {
		captureNumber++;
		error();
		text.value = "";
		preview.hidden = source.value === "Paste";
	};
	let active = "",
		cancelled = false;
	const cancel = btn("Cancel", async () => {
		cancelled = true;
		if (active) await send({ type: "cancel", id: active });
	});
	cancel.hidden = true;
	const create = btn(
		"Generate quiz  ✦",
		async () => {
			if (active) return;
			if (text.value.trim().length < 60)
				return error("Preview or paste at least 60 characters first.");
			const settings = config.parse({
				count: Number(count.value),
				difficulty: difficulty.value,
				format: format.value,
				timed: mode.value !== "Untimed",
			});
			active = crypto.randomUUID();
			cancelled = false;
			const controls = [
				source,
				text,
				key,
				clear,
				preview,
				mode,
				count,
				format,
				difficulty,
			];
			for (const field of controls) field.disabled = true;
			cancel.hidden = false;
			create.disabled = true;
			create.textContent = "Writing questions…";
			mascot.src = "think.svg";
			mascot.className = "wiz think";
			try {
				const excerpt = text.value;
				await chrome.storage.session.set({ pending: active });
				if (key.value.trim())
					await chrome.storage.session.set({ key: key.value.trim() });
				if (cancelled) return error("Cancelled");
				const result = await send({
					type: "generate",
					source: excerpt,
					config: settings,
					id: active,
				});

				if (result.ok) await dashboard(`#${active}`);
				else error(result.error);
			} catch {
				if ((await read()).quizzes.some((q) => q.id === active))
					await dashboard(`#${active}`);
				else error("Interrupted. Check Library before retrying.");
			} finally {
				await chrome.storage.session.remove("pending").catch(() => {});
				active = "";
				for (const field of controls) field.disabled = false;
				cancel.hidden = true;
				create.disabled = false;
				create.textContent = "Generate quiz  ✦";
				mascot.src = "prepare.svg";
				mascot.className = "wiz prepare";
			}
		},
		"primary",
	);
	const panel = el("button", "link", "Side panel");
	panel.onclick = () =>
		chrome.windows
			.getCurrent()
			.then((w) =>
				chrome.sidePanel.open({
					windowId: w.id ?? chrome.windows.WINDOW_ID_CURRENT,
				}),
			)
			.catch(() => error("Use the Dashboard instead."));
	root.append(
		row(
			brand(),
			panel,
			btn("Dashboard ↗", () => dashboard(), "link"),
		),
		el(
			"section",
			"hero",
			stack(
				el("h1", "", "Quiz this page"),
				note("Choose a passage to practice."),
			),
			mascot,
		),
		row(label("Source", source), preview),
		label("Text sent to Gemini · up to 8,000 characters", text),
		row(
			label("Questions", count),
			label("Difficulty", difficulty),
			label("Format", format),
		),
		row(label("Practice", mode), label("Session key", key), clear),
		note(
			"Online generation sends this text and quiz instructions to Google. Free-tier inputs may train models. Avoid private text. Saved quizzes work offline.",
		),
		row(create, cancel),
	);
	if (t)
		root.append(
			btn(
				`Try ${recommend(t.n, t.pct)} for ${t.name} · ${t.pct}% correct`,
				() => {
					difficulty.value = recommend(t.n, t.pct);
				},
				"link",
			),
		);
}
init().catch(() => error("Could not load settings. Reopen QuizWiz."));
