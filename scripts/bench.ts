import "fake-indexeddb/auto";
import { writeFileSync } from "node:fs";
import { analyze, empty, type Data } from "../src/engine";
import { read, write } from "../src/store";
const d = empty(),
	id = crypto.randomUUID();
d.quizzes.push({
	id,
	title: "Benchmark",
	topic: "Arithmetic",
	difficulty: "Easy",
	questions: Array.from({ length: 10 }, (_, i) => ({
		kind: "Blank",
		prompt: `What is ${i} plus one? ___`,
		answer: String(i + 1),
		why: "Adding one gives the next integer.",
		options: [],
	})),
});
function append(d: Data) {
	d.attempts.push({
		at: Date.now(),
		id: crypto.randomUUID(),
		review: false,
		answers: Array.from({ length: 10 }, (_, i) => ({
			ref: `${id}:${i}`,
			value: String(i + 1),
		})),
	});
}
async function measure(fn: () => unknown) {
	const samples = [];
	for (let i = 0; i < 31; i++) {
		const start = performance.now();
		await fn();
		samples.push(performance.now() - start);
	}
	samples.sort((a, b) => a - b);
	return [samples[15], samples[29]].map((x) => Number(x.toFixed(3)));
}
const rows = [];
for (const n of [10, 100, 1000]) {
	while (d.attempts.length < n) append(d);
	await write(() => {}, d);
	const replay = await measure(() => analyze(d));
	const get = await measure(read);
	const put = await measure(() => write(() => {}, d));
	rows.push({ attempts: n, replay, get, put });
}
await write(() => {}, { ...d, attempts: [] });
for (let i = 0; i < 100; i++) await write(append);
if (analyze(await read()).xp !== 10000) throw Error("Incorrect reward total");
console.table(rows);
writeFileSync("docs/engine.json", JSON.stringify(rows));
