import { message, type Reply } from "./engine";
import { Feedback, gemini, generate } from "./provider";
import { write, read } from "./store";
const jobs = new Map<string, AbortController>();
export async function dispatch(input: unknown, url?: string): Promise<Reply> {
	const parsed = message.safeParse(input);
	if (!parsed.success || url !== chrome.runtime.getURL("popup.html"))
		return { ok: false, error: "Invalid request" };
	const m = parsed.data;
	if (m.type === "cancel") {
		jobs.get(m.id)?.abort();
		return { ok: true };
	}
	if (jobs.size) return { ok: false, error: "Generation already in progress." };
	const controller = new AbortController();
	jobs.set(m.id, controller);
	try {
		if ((await read()).quizzes.some((q) => q.id === m.id)) return { ok: true };
		const { key } = await chrome.storage.session.get("key");
		if (typeof key !== "string" || !key)
			throw new Feedback("Enter your free-tier Gemini key.");
		const quiz = await generate(
			gemini(key),
			m.source,
			m.config,
			controller.signal,
		);
		await write((d) => {
			controller.signal.throwIfAborted();
			if (!d.quizzes.some((q) => q.id === m.id))
				d.quizzes.push({ ...quiz, id: m.id, difficulty: m.config.difficulty });
			d.prefs = m.config;
		});
		return { ok: true };
	} catch (e) {
		return {
			ok: false,
			error: controller.signal.aborted
				? "Cancelled"
				: e instanceof Feedback
					? e.message
					: "Could not save. Check local storage.",
		};
	} finally {
		jobs.delete(m.id);
	}
}
chrome.runtime.onMessage.addListener((msg, sender, reply) => {
	if (sender.id !== chrome.runtime.id) return false;
	dispatch(msg, sender.url).then(reply);
	return true;
});
