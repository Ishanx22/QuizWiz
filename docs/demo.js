const questions = [
	[
		"What makes the Moon shine?",
		["Reflected sunlight", "A burning core", "Lightning", "Starlight alone"],
		"Reflected sunlight",
		"Sunlight bounces off the lunar surface and reaches our eyes.",
	],
	[
		"The Moon rotates on its axis.",
		["True", "False"],
		"True",
		"It rotates once per orbit, keeping the same face toward Earth.",
	],
	[
		"A lunar eclipse occurs when the Moon enters the shadow of ___.",
		[],
		"Earth",
		"Earth blocks direct sunlight when it passes between the Sun and Moon.",
	],
];
const get = (id) => document.getElementById(id);
const quiz = get("quiz"),
	feedback = get("feedback");
let index = 0,
	hits = 0,
	locked = false;
function element(tag, text) {
	const e = document.createElement(tag);
	e.textContent = text;
	return e;
}
function action(text, fn) {
	const b = element("button", text);
	b.onclick = fn;
	return b;
}
function mascot(name) {
	const img = document.createElement("img");
	img.src = name + ".svg";
	img.alt = "";
	return img;
}
function update(n) {
	document.querySelector("progress").value = n;
	get("xp").textContent = `+${n * 2 + hits * 8} XP`;
}
function answer(value) {
	if (locked || !value.trim()) return;
	locked = true;
	const [, , correct, why] = questions[index];
	const ok = value.trim().toLowerCase() === correct.toLowerCase();
	if (ok) hits++;
	update(index + 1);
	for (const b of quiz.querySelectorAll("button,input")) {
		b.disabled = true;
		if (b.textContent === correct) b.className = "right";
		else if (b.textContent === value) b.className = "wrong";
	}
	const next = action(index === 2 ? "See results" : "Next question", () => {
		index++;
		render(true);
	});
	feedback.replaceChildren(
		mascot(ok ? "cheer" : "encourage"),
		element("p", `${ok ? "Correct!" : "Answer · " + correct + "."} ${why}`),
		next,
	);
	next.focus({ preventScroll: true });
}
function render(focus = false) {
	locked = false;
	update(index);
	feedback.replaceChildren();
	if (index === 3) {
		const pct = Math.round((hits * 100) / 3);
		get("counter").textContent = "Round complete";
		quiz.replaceChildren(
			element("h3", `${hits} of 3 correct · ${pct}% accuracy`),
			element(
				"div",
				`Astronomy · ${3 - hits} to revisit · ${hits * 8 + 6}/100 XP toward level 2`,
			),
		);
		const again = action("Play again", () => {
			index = 0;
			hits = 0;
			render(true);
		});
		feedback.append(
			mascot("finish"),
			element(
				"p",
				`Your first review would be due tomorrow. At ${pct}% accuracy, QuizWiz recommends ${pct < 60 ? "Easy" : pct >= 85 ? "Hard" : "Medium"} for your next astronomy quiz.`,
			),
			again,
		);
		again.focus({ preventScroll: true });
		return;
	}
	const [prompt, options] = questions[index];
	get("counter").textContent = `Question ${index + 1} of 3`;
	quiz.replaceChildren(
		element("h3", prompt),
		...options.map((o) => action(o, () => answer(o))),
	);
	if (!options.length) {
		const input = document.createElement("input");
		input.placeholder = "Missing word";
		input.setAttribute("aria-label", "Missing word");
		input.onkeydown = (e) => {
			if (e.key === "Enter") {e.preventDefault(); answer(input.value);}
		};
		quiz.append(
			input,
			action("Check answer", () => {
				if (input.value.trim()) answer(input.value);
				else input.focus();
			}),
		);
	}
	if (focus) quiz.querySelector("button,input").focus({ preventScroll: true });
}
render();
