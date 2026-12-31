import { z } from "zod";
export const normalize = (s: string) =>
	s.normalize("NFKC").trim().replace(/\s+/g, " ").toLowerCase();
const unique = (a: string[]) => new Set(a).size === a.length;
const line = (n: number) => z.string().trim().min(1).max(n);
const level = z.enum(["Easy", "Medium", "Hard"]);
const kind = z.enum(["Choice", "Boolean", "Blank"]);
export const config = z.strictObject({
	count: z.number().int().min(3).max(10),
	difficulty: level,
	format: z.union([kind, z.literal("Mixed")]),
	timed: z.boolean(),
});
export type Config = z.infer<typeof config>;
const id = z.string().uuid();
export const message = z.discriminatedUnion("type", [
	z.strictObject({
		type: z.literal("generate"),
		id,
		source: line(8000).min(60),
		config,
	}),
	z.strictObject({ type: z.literal("cancel"), id }),
]);
export type Request = z.infer<typeof message>;
export type Reply = { ok: true } | { ok: false; error: string };
export const raw = z.strictObject({
	title: line(120),
	topic: line(60),
	questions: z
		.array(
			z.strictObject({
				kind,
				prompt: line(500).min(5),
				options: z.array(line(200)).max(4),
				answer: line(200),
				why: line(700).min(10),
			}),
		)
		.min(3)
		.max(10),
});
export type Question = z.infer<typeof raw>["questions"][number];
const valid = raw.refine(
	(q) =>
		unique(
			q.questions.map((x) => normalize(x.prompt).replace(/[.?!]+$/, "")),
		) &&
		q.questions.every((x) => {
			const opts = x.options.map(normalize);
			if (x.kind === "Blank")
				return !opts.length && x.prompt.split("___").length === 2;
			return (
				unique(opts) &&
				opts.includes(normalize(x.answer)) &&
				(x.kind === "Boolean"
					? opts.length === 2 && opts.includes("true") && opts.includes("false")
					: opts.length === 4)
			);
		}),
);
export function generated(input: unknown, c: Config) {
	const quiz = raw.parse(input);
	for (const q of quiz.questions) {
		const label = /^option ([a-d])$/i.exec(q.answer);
		if (label && q.kind === "Choice" && !q.options.includes(q.answer))
			q.answer = q.options[label[1].toUpperCase().charCodeAt(0) - 65] || "";
	}
	if (
		quiz.questions.length !== c.count ||
		(c.format === "Mixed"
			? new Set(quiz.questions.map((q) => q.kind)).size !== 3
			: quiz.questions.some((q) => q.kind !== c.format))
	)
		throw Error("Wrong question mix");
	return valid.parse(quiz);
}
const quiz = valid.safeExtend({ id, difficulty: level });
const ref = z.string().regex(/^[\da-f-]{36}:[0-9]$/);
const attempt = z.strictObject({
	id,
	at: z.number().int().min(0).max(8640000000000000),
	review: z.boolean(),
	answers: z
		.array(
			z.strictObject({
				ref,
				value: z.string().max(200),
				effort: z.enum(["easy", "hard"]).optional(),
			}),
		)
		.min(1)
		.max(20),
});
export type Attempt = z.infer<typeof attempt>;
const archive = z.strictObject({
	version: z.literal(2),
	quizzes: z.array(quiz).max(2000),
	attempts: z.array(attempt).max(50000),
	stars: z.array(ref).max(20000),
	goal: z.number().int().min(1).max(100),
	theme: z.enum(["system", "light", "dark"]),
	prefs: config,
});
export type Data = z.infer<typeof archive>;
export const empty = (): Data => ({
	version: 2,
	quizzes: [],
	attempts: [],
	stars: [],
	goal: 10,
	theme: "system",
	prefs: { count: 5, format: "Mixed", difficulty: "Medium", timed: false },
});
export function catalog(d: Data) {
	return new Map<string, Question & { topic: string; title: string }>(
		d.quizzes.flatMap((q) =>
			q.questions.map(
				(x, i) =>
					[`${q.id}:${i}`, { ...x, topic: q.topic, title: q.title }] as const,
			),
		),
	);
}
export function restore(input: unknown) {
	const legacy =
		input &&
		typeof input === "object" &&
		"version" in input &&
		input.version === 1
			? z
					.strictObject({
						version: z.literal(1),
						quizzes: archive.shape.quizzes,
						attempts: archive.shape.attempts,
					})
					.safeParse(input)
			: null;
	const d = archive.parse(
		legacy?.success ? { ...empty(), ...legacy.data, version: 2 } : input,
	);
	const cards = catalog(d);
	if (
		!unique(d.quizzes.map((q) => q.id)) ||
		!unique(d.attempts.map((a) => a.id)) ||
		!unique(d.stars) ||
		d.stars.some((r) => !cards.has(r)) ||
		d.attempts.some(
			(a) =>
				a.at > Date.now() + 60000 ||
				!unique(a.answers.map((x) => x.ref)) ||
				a.answers.some((x) => !cards.has(x.ref)),
		)
	)
		throw Error("Invalid references");
	return d;
}
export const DAY = 86400000;
export type Schedule = {
	due: number;
	days: number;
	ease: number;
	run: number;
	misses: number;
};
export function schedule(
	prev: Schedule | undefined,
	quality: 2 | 4 | 5,
	now: number,
): Schedule {
	const run = quality < 3 ? 0 : (prev?.run ?? 0) + 1;
	const ease = Math.max(
		1.3,
		(prev?.ease ?? 2.5) + 0.1 - (5 - quality) * (0.08 + (5 - quality) * 0.02),
	);
	const days =
		run <= 1
			? 1
			: run === 2
				? 6
				: Math.min(365, Math.round((prev?.days ?? 1) * ease));
	return {
		run,
		ease,
		days,
		due: now + days * DAY,
		misses: (prev?.misses ?? 0) + Number(!run),
	};
}
export const correct = (q: Question, value: string) =>
	normalize(q.answer) === normalize(value);
export const recommend = (n: number, pct: number) =>
	n < 3 ? "Medium" : pct < 60 ? "Easy" : pct >= 85 ? "Hard" : "Medium";
export function analyze(d: Data, now = Date.now()) {
	const cards = catalog(d),
		reviews = new Map<string, Schedule>(),
		topics = new Map<string, { name: string; n: number; hits: number }>();
	const dates = new Set<number>(),
		today = Math.floor(now / DAY);
	let total = 0,
		hits = 0,
		daily = 0,
		best = 0,
		run = 0,
		longest = 0,
		last = -2;
	const history = d.attempts
		.slice()
		.sort((a, b) => a.at - b.at)
		.map((a) => {
			const day = Math.floor(a.at / DAY);
			dates.add(day);
			let score = 0;
			for (const { ref, value, effort } of a.answers) {
				const q = cards.get(ref);
				if (!q) throw Error("Missing question");
				const key = normalize(q.topic),
					t = topics.get(key) ?? { name: q.topic, n: 0, hits: 0 };
				const hit = correct(q, value);
				t.n++;
				total++;
				if (hit) {
					t.hits++;
					score++;
					hits++;
				}
				if (day === today) daily++;
				topics.set(key, t);
				// Early successful repeats should not inflate a future interval.
				const prior = reviews.get(ref);
				if (!hit || !prior?.run || prior.due <= a.at)
					reviews.set(
						ref,
						schedule(
							reviews.get(ref),
							hit ? (effort === "hard" ? 4 : 5) : 2,
							a.at,
						),
					);
			}
			const pct = Math.round((score * 100) / a.answers.length);
			best = Math.max(best, pct);
			return { ...a, pct, score, xp: a.answers.length * 2 + score * 8 };
		});
	for (const day of dates) {
		run = day === last + 1 ? run + 1 : 1;
		longest = Math.max(longest, run);
		last = day;
	}
	const xp = total * 2 + hits * 8;
	const ordered = [...reviews].sort(
		([, a], [, b]) => a.due - b.due || b.misses - a.misses,
	);
	return {
		cards,
		history,
		total,
		hits,
		daily,
		best,
		longest,
		streak: last >= today - 1 ? run : 0,
		xp,
		level: 1 + Math.floor(xp / 100),
		topics: [...topics.values()]
			.map((t) => ({ ...t, pct: Math.round((t.hits * 100) / t.n) }))
			.sort((a, b) => a.pct - b.pct),
		due: ordered.filter(([, s]) => s.due <= now).map(([r]) => r),
		weak: ordered.filter(([, s]) => !s.run).map(([r]) => r),
		upcoming: ordered.filter(([, s]) => s.due > now),
	};
}
