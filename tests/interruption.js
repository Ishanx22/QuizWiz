import { chromium } from "playwright";
import { resolve } from "node:path";
import assert from "node:assert/strict";
const dir = resolve(process.env.QUIZWIZ_DIST || "dist");
const c = await chromium.launchPersistentContext("", {
	channel: "chromium",
	headless: true,
	args: [`--disable-extensions-except=${dir}`, `--load-extension=${dir}`],
});
try {
	const worker =
		c.serviceWorkers()[0] || (await c.waitForEvent("serviceworker"));
	const popup = c.pages()[0];
	popup.setDefaultTimeout(6500);
	await popup.goto(worker.url().replace("background.js", "popup.html"));
	await popup
		.locator("textarea")
		.fill(
			"The Moon reflects light from the sun and orbits Earth approximately once every month.",
		);
	await popup.getByLabel("Session key").fill("invalid-test-value");
	const generate = () =>
		popup.getByRole("button", { name: /Generate quiz/ }).click();
	if (process.env.QUIZWIZ_NEGATIVE === "1") {
		await generate();
		await popup.getByText(/Check your key/).waitFor({ timeout: 25000 });
		console.log("Real Gemini endpoint rejected invalid test input");
	}
	await worker.evaluate(() => {
		globalThis.fetch = () =>
			new Promise(() => {
				globalThis.started = true;
			});
	});
	await generate();
	await popup.waitForFunction(() =>
		chrome.storage.session.get("pending").then((x) => !!x.pending),
	);
	for (
		let i = 0;
		i < 50 && !(await worker.evaluate(() => globalThis.started));
		i++
	)
		await popup.waitForTimeout(50);
	assert.ok(await worker.evaluate(() => globalThis.started));
	await popup.screenshot({
		path: ".playwright/loading.png",
		clip: { x: 0, y: 0, width: 394, height: 600 },
	});
	const cd = await c.newCDPSession(popup);
	await cd.send("ServiceWorker.enable");
	await cd.send("ServiceWorker.stopAllWorkers");
	await popup.getByText(/Interrupted/).waitFor();
	await popup.getByRole("button", { name: /Generate quiz/ }).waitFor();
	const result = await popup.evaluate(() =>
		chrome.runtime.sendMessage({ type: "cancel", id: crypto.randomUUID() }),
	);
	assert.deepEqual(result, { ok: true });
	const next =
		c.serviceWorkers()[0] ||
		(await c.waitForEvent("serviceworker", { timeout: 5000 }));
	await next.evaluate(() => {
		globalThis.fetch = async () => new Response(null, { status: 429 });
	});
	await generate();
	await popup.getByText(/quota reached/).waitFor();
	await next.evaluate(() => {
		globalThis.fetch = async () => {
			throw new TypeError("network");
		};
	});
	await generate();
	await popup.getByText(/Gemini unavailable/).waitFor();
	console.log(
		"In-flight stop, popup recovery, worker restart, quota and network handling passed",
	);
} finally {
	await c.close();
}
