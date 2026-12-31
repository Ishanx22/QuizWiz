import {
	type Attempt,
	type Data,
	analyze,
	correct,
	empty,
	normalize,
	recommend,
	restore,
} from "./engine";
import { read, write } from "./store";
import {
	theme as applyTheme,
	bar,
	brand,
	btn,
	el,
	error,
	label,
	note,
	root,
	row,
	select,
	stack,
	wiz,
} from "./ui";
let data = empty(),
	stats = analyze(data),
	page = "Today",
	timer: number | undefined,
	playing = false;
const h = (text: string) => el("h2", "", text);
const tag = (s: string) => el("span", "tag", s);
const card = (...items: (string | Node)[]) => el("section", "card", ...items);
const headline = (s: string) => el("h1", "", s);
const pages = ["Today", "Library", "Review", "Progress", "Settings"];
function load(d: Data) {
	data = d;
	stats = analyze(d);
	applyTheme(d.theme);
}
async function go(name: string) {
	clearInterval(timer);
	playing = false;
	error();
	try {
		load(await read());
	} catch {
		error("Local data unreadable. Restore a backup in Settings.");
		name = "Settings";
	}
	page = name;
	const nav = el(
		"nav",
		"row",
		...pages.map((p) => btn(p, () => go(p), page === p ? "active" : "")),
	);
	root.replaceChildren(
		el(
			"header",
			"row",
			brand(),
			nav,
			tag(`Lv ${stats.level} · ${stats.xp} XP`),
		),
	);
	if (name === "Today") home();
	if (name === "Library" || name === "Review") library();
	if (name === "Progress") progress();
	if (name === "Settings") settings();
	window.scrollTo(0, 0);
}
const refs = (id: string) =>
	[...stats.cards.keys()].filter((r) => r.startsWith(`${id}:`));
const demo: Data["quizzes"][number] = {
	id: "fa323777-0880-4834-a88b-f186d38a8f91",
	topic: "Astronomy",
	title: "A tour of the Moon",
	difficulty: "Easy",
	questions: [
		{
			kind: "Choice",
			prompt: "What makes the Moon shine?",
			options: [
				"Reflected sunlight",
				"A burning core",
				"Lightning",
				"Starlight alone",
			],
			answer: "Reflected sunlight",
			why: "Sunlight bounces off the lunar surface and reaches our eyes.",
		},
		{
			kind: "Boolean",
			prompt: "The Moon rotates on its axis.",
			options: ["True", "False"],
			answer: "True",
			why: "It rotates once per orbit, keeping the same face toward Earth.",
		},
		{
			kind: "Blank",
			prompt: "A lunar eclipse occurs when the Moon enters the shadow of ___.",
			options: [],
			answer: "Earth",
			why: "Earth blocks direct sunlight when it passes between the Sun and Moon.",
		},
	],
};
function home() {
	const { daily, streak, due, weak, topics, upcoming } = stats,
		t = topics[0],
		latest = data.quizzes.at(-1);
	const start = btn(
		due.length
			? "Start daily review →"
			: latest
				? "Practice latest →"
				: "Try a sample quiz →",
		async () => {
			if (due.length) return play(due, true);
			if (!latest)
				load(
					await write((d) => {
						if (!d.quizzes.some((q) => q.id === demo.id)) d.quizzes.push(demo);
					}),
				);
			play(refs(latest?.id ?? demo.id));
		},
		"primary",
	);
	root.append(
		el(
			"section",
			"hero",
			stack(
				tag("DAILY PRACTICE"),
				headline(due.length ? "Time to recall." : "Ready to learn?"),
				el(
					"p",
					"",
					due.length
						? `${due.length} questions are due. Practice up to 20 at a time.`
						: latest
							? latest.title
							: "Start with the Moon, or make a quiz from any article using the toolbar.",
				),
				start,
			),
			wiz(streak ? "streak" : "hello"),
		),
		el(
			"div",
			"grid",
			card(
				row(h("Daily goal"), tag(`${daily} / ${data.goal}`)),
				bar(daily, data.goal),
				note(
					`${streak} day streak · Longest ${stats.longest} · Goals reset at 00:00 UTC`,
				),
			),
			card(
				row(h("Next level"), tag(`${100 - (stats.xp % 100)} XP left`)),
				bar(stats.xp % 100),
				note(
					`${stats.total} answered · ${stats.hits} correct · Best quiz ${stats.best}%`,
				),
			),
		),
		h("Your study plan"),
		card(
			row(
				stack(
					h(`${weak.length} to revisit`),
					note(
						upcoming.length
							? `Next scheduled review · ${new Date(upcoming[0][1].due).toLocaleString()}`
							: "Missed questions and bookmarks live in Review.",
					),
				),
				btn("Review →", () => go("Review")),
			),
		),
	);
	if (t) {
		const level = recommend(t.n, t.pct);
		const pool = [...stats.cards]
			.filter(([, q]) => normalize(q.topic) === normalize(t.name))
			.map(([r]) => r);
		const priority = new Set([...due, ...weak]);
		const preferred = new Set(
			data.quizzes.filter((q) => q.difficulty === level).map((q) => q.id),
		);
		const matches = (r: string) => Number(preferred.has(r.split(":")[0]));
		const ordered = pool.sort(
			(a, b) =>
				Number(priority.has(b)) - Number(priority.has(a)) ||
				matches(b) - matches(a),
		);
		root.append(
			card(
				row(
					stack(
						h(t.name),
						note(
							`Lowest mastery · ${t.hits}/${t.n} correct. Choose ${level} next time you generate.`,
						),
					),
					btn("Practice topic", () => play(ordered, true)),
				),
			),
		);
	}
}
function library() {
	const review = page === "Review",
		search = el("input"),
		filter = select(
			review
				? ["Due", "Mistakes", "Bookmarked", "Upcoming"]
				: ["All", "Easy", "Medium", "Hard"],
			review ? "Due" : "All",
		);
	search.placeholder = "Search title, topic or question";
	search.type = "search";
	const list = stack();
	root.append(
		headline(page),
		row(label("Search", search), label("Filter", filter)),
		list,
	);
	function update() {
		list.replaceChildren();
		const match = (s: string) => normalize(s).includes(normalize(search.value));
		if (review) {
			const ids = (
				filter.value === "Due"
					? stats.due
					: filter.value === "Mistakes"
						? stats.weak
						: filter.value === "Bookmarked"
							? data.stars
							: stats.upcoming.map(([r]) => r)
			).filter((r) => {
				const q = stats.cards.get(r);
				return q && match([q.title, q.topic, q.prompt].join(" "));
			});
			if (ids.length)
				list.append(
					btn(
						`Practice ${Math.min(20, ids.length)} questions →`,
						() => play(ids, true),
						"primary",
					),
				);
			for (const r of ids) {
				const q = stats.cards.get(r);
				if (!q) continue;
				const next = stats.upcoming.find(([id]) => r === id);
				list.append(
					card(
						row(tag(q.topic), bookmark(r, update)),
						h(q.prompt),
						note(
							next ? `Due ${new Date(next[1].due).toLocaleString()}` : q.title,
						),
						btn("Practice", () => play([r], true)),
					),
				);
			}
		} else
			for (const q of data.quizzes.slice().reverse()) {
				if (
					(filter.value !== "All" && filter.value !== q.difficulty) ||
					!match(
						[q.title, q.topic, ...q.questions.map((x) => x.prompt)].join(" "),
					)
				)
					continue;
				list.append(
					card(
						row(
							tag(q.topic),
							note(`${q.difficulty} · ${q.questions.length} questions`),
						),
						h(q.title),
						row(
							btn("Practice", () => play(refs(q.id)), "primary"),
							btn("Timed · 30s each", () => play(refs(q.id), false, true)),
						),
					),
				);
			}
		if (!list.childElementCount)
			list.append(
				el(
					"section",
					"card empty",
					wiz("hello"),
					stack(
						h("Nothing here yet"),
						note(
							review
								? "Try another filter or study a saved quiz."
								: "Open QuizWiz on an article or try the sample on Today.",
						),
					),
				),
			);
	}
	search.oninput = filter.onchange = update;
	update();
}
function bookmark(ref: string, after?: () => void) {
	const title = () =>
		data.stars.includes(ref) ? "★ Bookmarked" : "☆ Bookmark";
	const button = btn(
		title(),
		async () => {
			load(
				await write((d) => {
					d.stars = data.stars.includes(ref)
						? d.stars.filter((x) => x !== ref)
						: [...new Set([...d.stars, ref])];
				}),
			);
			button.textContent = title();
			after?.();
		},
		"link",
	);
	return button;
}
function progress() {
	const { history, total, hits, topics, best, longest } = stats;
	root.append(
		headline("Progress"),
		card(
			h(
				`${total ? Math.round((hits * 100) / total) : 0}% accuracy · ${total} answered`,
			),
			note(`Best score ${best}% · Longest streak ${longest} days`),
			h("Last 10 sessions · oldest first"),
			el(
				"div",
				"trend",
				...history.slice(-10).map((a) => stack(bar(a.pct), note(`${a.pct}%`))),
			),
		),
		h("Achievements"),
		row(
			...[
				[total > 0, "First steps"],
				[best === 100, "Perfect recall"],
				[longest >= 3, "Three-day spark"],
				[history.some((a) => a.review), "Second look"],
				[total >= 100, "Century"],
			].map(([earned, name]) => tag((earned ? "✦ " : "Locked · ") + name)),
		),
		h("Topic mastery"),
	);
	for (const t of topics)
		root.append(
			card(
				row(h(t.name), tag(`${t.hits}/${t.n} · ${t.pct}%`)),
				bar(t.pct),
				note(`Recommended difficulty · ${recommend(t.n, t.pct)}`),
			),
		);
	root.append(h("Attempt history"));
	if (!history.length)
		root.append(note("Finish a quiz to see your results here."));
	for (const a of history.slice().reverse()) {
		const details = el(
			"details",
			"card",
			el(
				"summary",
				"",
				`${a.review ? "Review" : stats.cards.get(a.answers[0].ref)?.title} · ${a.score}/${a.answers.length} · +${a.xp} XP · ${new Date(a.at).toLocaleString()}`,
			),
		);
		details.ontoggle = () => {
			if (details.open && details.children.length === 1)
				details.append(results(a));
		};
		root.append(details);
	}
}
function results(a: Attempt) {
	const box = stack();
	for (const x of a.answers) {
		const q = stats.cards.get(x.ref);
		if (q)
			box.append(
				card(
					row(
						tag(correct(q, x.value) ? "Correct" : "Revisit"),
						bookmark(x.ref),
					),
					h(q.prompt),
					note(`You answered · ${x.value || "Timed out"}`),
					el("strong", "", `Answer · ${q.answer}`),
					note(q.why),
				),
			);
	}
	return box;
}
function settings() {
	const theme = select(["system", "light", "dark"], data.theme),
		goal = el("input"),
		file = el("input");
	goal.type = "number";
	goal.min = "1";
	goal.max = "100";
	goal.value = String(data.goal);
	file.type = "file";
	file.accept = ".json";
	const status = el("p");
	status.role = "status";
	root.append(
		headline("Settings"),
		card(
			row(label("Theme", theme), label("Daily questions", goal)),
			btn("Save preferences", async () => {
				if (!goal.value || !goal.reportValidity()) return;
				load(
					await write((d) => {
						d.theme = theme.value as Data["theme"];
						d.goal = Number(goal.value);
					}),
				);
				status.textContent = "Preferences saved";
			}),
			status,
		),
		card(
			h("Local backups"),
			note(
				"Includes quizzes, answers and preferences. Keep this file private. Import replaces this library.",
			),
			btn("Export JSON", async () => {
				const a = el("a");
				a.href = URL.createObjectURL(
					new Blob([JSON.stringify(await read())], {
						type: "application/json",
					}),
				);
				a.download = "quizwiz.json";
				a.click();
				setTimeout(() => URL.revokeObjectURL(a.href), 1000);
			}),
			label("Choose backup", file),
			btn("Import backup", async () => {
				const f = file.files?.[0];
				if (!f || f.size > 25000000)
					return error("Select a JSON backup under 25 MB.");
				let d: Data;
				try {
					d = restore(JSON.parse(await f.text()));
				} catch {
					return error("Invalid backup. No data changed.");
				}
				if (
					confirm(
						`Replace your library with ${d.quizzes.length} quizzes and ${d.attempts.length} attempts?`,
					)
				) {
					await write(() => {}, d);
					await go("Today");
				}
			}),
			btn("Forget Gemini key", async () => {
				await chrome.storage.session.remove("key");
				status.textContent = "Session key removed";
			}),
		),
	);
}
function play(all: string[], review = false, timed = false) {
	if (!all.length) return go("Library");
	playing = true;
	const ids = all.slice(0, 20),
		answers: Attempt["answers"] = [],
		id = crypto.randomUUID();
	let saving = false;
	async function finish() {
		if (saving) return;
		saving = true;
		try {
			const attempt = { id, answers, review, at: Date.now() };
			load(
				await write((d) => {
					if (!d.attempts.some((a) => a.id === id)) d.attempts.push(attempt);
				}),
			);
			const a = stats.history.find((a) => a.id === id);
			if (!a) throw Error();
			playing = false;
			root.replaceChildren(
				el(
					"section",
					"hero reward",
					stack(
						tag(`+${a.xp} XP · Level ${stats.level}`),
						headline(`${a.score} / ${answers.length} correct`),
						btn("Back to Today", () => go("Today"), "primary"),
					),
					wiz(review ? "revision" : "finish"),
				),
				results(a),
			);
			window.scrollTo(0, 0);
		} catch {
			saving = false;
			error("Could not save progress. Retry Finish.");
		}
	}
	function show() {
		const i = answers.length,
			ref = ids[i],
			q = stats.cards.get(ref);
		if (!q) return go("Library");
		const clock = tag(timed ? "30s" : q.kind),
			form = stack(),
			feedback = stack();
		feedback.role = "status";
		const deadline = Date.now() + 30000;
		let locked = false;
		const next = btn(
			i + 1 === ids.length ? "Finish" : "Next →",
			() => (i + 1 === ids.length ? finish() : show()),
			"primary",
		);
		const submit = (value: string) => {
			if (locked || !playing) return;
			locked = true;
			clearInterval(timer);
			if (timed && Date.now() >= deadline) value = "";
			const response: Attempt["answers"][number] = { ref, value };
			answers.push(response);
			const ok = correct(q, value);
			for (const b of form.querySelectorAll<
				HTMLButtonElement | HTMLInputElement
			>("button,input"))
				b.disabled = true;
			for (const [idx, option] of [
				...form.querySelectorAll(".option"),
			].entries()) {
				if (correct(q, q.options[idx])) option.classList.add("hit");
				else if (q.options[idx] === value) option.classList.add("miss");
			}
			feedback.replaceChildren(
				el(
					"section",
					`reaction ${ok ? "right" : "wrong"}`,
					wiz(ok ? "cheer" : "encourage"),
					stack(
						h(ok ? "Exactly right!" : value ? "Keep practicing" : "Time’s up"),
						el("strong", "", `Answer · ${q.answer}`),
						el("p", "", q.why),
					),
				),
				next,
			);
			if (ok) {
				const effort = btn(
					"Took effort",
					() => {
						response.effort = response.effort === "hard" ? "easy" : "hard";
						effort.setAttribute(
							"aria-pressed",
							String(response.effort === "hard"),
						);
						effort.textContent =
							response.effort === "hard" ? "✓ Took effort" : "Took effort";
					},
					"link",
				);
				effort.setAttribute("aria-pressed", "false");
				feedback.insertBefore(effort, next);
			}
			next.focus();
		};
		for (const [index, opt] of q.options.entries())
			form.append(btn(`${index + 1}   ${opt}`, () => submit(opt), "option"));
		if (!q.options.length) {
			const input = el("input");
			input.maxLength = 200;
			const check = btn(
				"Check answer",
				() => {
					if (input.value.trim()) submit(input.value);
				},
				"primary",
			);
			input.onkeydown = (e) => {
				if (e.key === "Enter" && !e.repeat) {
					e.preventDefault();
					check.click();
				}
			};
			form.append(label("Missing word", input), check);
		}
		const exit = btn(
			"Exit",
			() => {
				if (!saving && confirm("Leave without saving this attempt?"))
					return go("Today");
			},
			"link",
		);
		root.replaceChildren(
			el(
				"section",
				"study",
				row(brand(), exit),
				row(tag(`${i + 1} of ${ids.length}`), bookmark(ref), clock),
				bar(i + 1, ids.length),
				card(note(q.topic), headline(q.prompt), form),
				feedback,
			),
		);
		window.scrollTo(0, 0);
		const focus = form.querySelector("input,button") as HTMLElement;
		focus.focus();
		if (timed)
			timer = window.setInterval(() => {
				clock.textContent = `${Math.max(0, Math.ceil((deadline - Date.now()) / 1000))}s`;
				if (Date.now() >= deadline) submit("");
			}, 200);
	}
	show();
}
document.addEventListener("keydown", (e) => {
	if (e.repeat && e.key === "Enter") {
		e.preventDefault();
		return;
	}
	if (
		e.target instanceof HTMLInputElement ||
		e.altKey ||
		e.ctrlKey ||
		e.metaKey ||
		e.repeat
	)
		return;
	if (playing && /^[1-4]$/.test(e.key))
		document
			.querySelectorAll<HTMLButtonElement>(".option")
			[Number(e.key) - 1]?.click();
	if (!playing && e.key === "/") {
		e.preventDefault();
		document.querySelector("input")?.focus();
	}
});
async function init() {
	await go("Today");
	const id = location.hash.slice(1);
	if (id && refs(id).length) {
		history.replaceState(null, "", location.pathname);
		play(refs(id), false, data.prefs.timed);
	}
}
init();
