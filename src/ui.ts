export const root = document.querySelector("#app") as HTMLElement;
export const error = (s = "") => {
	const p = document.getElementById("error");
	if (p) p.textContent = s;
};
type Child = Node | string;
export function el<K extends keyof HTMLElementTagNameMap>(
	tag: K,
	cls = "",
	...children: Child[]
) {
	const node = document.createElement(tag);
	node.className = cls;
	node.append(...children);
	return node;
}
export function btn(label: string, act: () => unknown, cls = "") {
	const b = el("button", cls, label);
	b.onclick = () => {
		error();
		Promise.resolve()
			.then(act)
			.catch(() =>
				error("Could not complete that action. Check storage and try again."),
			);
	};
	return b;
}
export const row = (...c: Child[]) => el("div", "row", ...c);
export const stack = (...c: Child[]) => el("div", "stack", ...c);
export const note = (s: string) => el("p", "muted", s);
export const label = (s: string, c: Child) => el("label", "stack", s, c);
export function select(list: string[], value: string) {
	const s = el("select");
	for (const item of list) s.add(new Option(item, item, false, item === value));
	return s;
}
export function bar(n: number, max = 100) {
	const p = el("progress");
	p.max = max;
	p.value = n;
	p.setAttribute("aria-label", `${n} of ${max}`);
	return p;
}
export function wiz(state = "hello") {
	const pic = el("img", `wiz ${state}`);
	pic.src = `${state}.svg`;
	pic.alt = "";
	return pic;
}
export const brand = () =>
	el("strong", "brand", el("span", "logo", "✦"), " QuizWiz");
const system = matchMedia("(prefers-color-scheme: dark)");
export function theme(value: string) {
	const update = () => {
		document.body.dataset.theme =
			value === "system" ? (system.matches ? "dark" : "light") : value;
	};
	system.onchange = update;
	update();
}
