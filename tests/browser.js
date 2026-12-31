import { chromium } from "playwright";
import { resolve } from "node:path";
import { mkdir, mkdtemp, readFile, writeFile } from "node:fs/promises";
import assert from "node:assert/strict";
import sharp from "sharp";
import gifenc from "gifenc";
await mkdir(".playwright", { recursive: true });
const dir = resolve(process.env.QUIZWIZ_DIST || "dist"),
	profile = await mkdtemp(resolve(".playwright/profile-"));
const launch = () =>
	chromium.launchPersistentContext(profile, {
		channel: "chromium",
		headless: true,
		viewport: { width: 1280, height: 800 },
		args: [`--disable-extensions-except=${dir}`, `--load-extension=${dir}`],
	});
const worker = (c) =>
	c.serviceWorkers()[0] ?? c.waitForEvent("serviceworker", { timeout: 10000 });
const errors = [],
	frames = [],
	times = {};
let c = await launch();
const click = (p, name) => p.getByRole("button", { name, exact: true }).click();
const capture = async (p, name) => {
	await p.evaluate(() =>
		Promise.all([...document.images].map((i) => i.decode())),
	);
	await p.waitForTimeout(600);
	frames.push(await p.screenshot({ path: `docs/${name}.png` }));
};
try {
	const w = await worker(c),
		base = w.url().split("background.js")[0];
	console.log("Worker installed", c.browser()?.version());
	const fixture = await c.newPage();
	await fixture.route("https://reading.test/", (route) =>
		route.fulfill({
			contentType: "text/html",
			body: "<main>Outer<article>Solar power is renewable.</article></main>",
		}),
	);
	await fixture.goto("https://reading.test/");
	await fixture.locator("article").selectText();
	assert.deepEqual(
		await fixture.evaluate(await readFile("dist/content.js", "utf8")),
		{
			article: "Solar power is renewable.",
			selection: "Solar power is renewable.",
		},
	);
	await fixture.close();
	const popup = await c.newPage();
	popup.setDefaultTimeout(5000);
	for (const [name, locator] of [
		["dashboard", "header"],
		["popup", "textarea"],
	]) {
		const samples = [];
		for (let i = 0; i < 31; i++) {
			await popup.goto(`${base + name}.html`);
			await popup.locator(locator).waitFor();
			samples.push(await popup.evaluate(() => performance.now()));
		}
		times[name] = samples;
	}
	const source =
		"During photosynthesis, chlorophyll captures sunlight. Plants use carbon dioxide and water to make sugars and release oxygen.";
	await click(popup, "Preview text");
	await popup.getByText(/Chrome protects/).waitFor();
	await popup.getByLabel("Source").selectOption("Paste");

	await popup.getByRole("textbox").first().fill(source);
	await popup.getByLabel("Questions").selectOption("3");
	await popup.getByRole("textbox").first().blur();
	await popup.screenshot({
		path: "docs/popup.png",
		clip: {
			x: 0,
			y: 0,
			width: 394,
			height: Math.ceil(
				await popup.locator("body").evaluate((e) => e.offsetHeight),
			),
		},
	});
	await popup.getByLabel("Session key").fill("local-test-only");
	await w.evaluate(() => {
		globalThis.fetch = async (url, options) => {
			if (
				!url.includes("generateContent") ||
				options.headers["x-goog-api-key"] !== "local-test-only" ||
				!JSON.parse(options.body).contents[0].parts[0].text.includes(
					"chlorophyll",
				)
			)
				throw Error("Unexpected request");
			const quiz = {
				title: "How leaves turn light into sugar",
				topic: "Photosynthesis",
				questions: [
					{
						kind: "Choice",
						prompt: "Which pigment captures light for photosynthesis?",
						options: ["Chlorophyll", "Hemoglobin", "Melanin", "Keratin"],
						answer: "Chlorophyll",
						why: "Chlorophyll absorbs light energy that drives photosynthesis.",
					},
					{
						kind: "Boolean",
						prompt: "Plants use carbon dioxide to make sugars.",
						options: ["True", "False"],
						answer: "True",
						why: "Carbon dioxide provides the carbon atoms in these sugars.",
					},
					{
						kind: "Blank",
						prompt: "Photosynthesis releases ___ into the air.",
						options: [],
						answer: "oxygen",
						why: "Splitting water during photosynthesis releases oxygen.",
					},
				],
			};
			return Response.json({
				candidates: [{ content: { parts: [{ text: JSON.stringify(quiz) }] } }],
			});
		};
	});
	const opened = c.waitForEvent("page", { timeout: 7000 });
	await click(popup, "Generate quiz  ✦");
	const p = await opened.catch(async (e) => {
		console.log(await popup.locator("body").innerText());
		throw e;
	});
	p.on("pageerror", (e) => errors.push(e.message));
	p.setDefaultTimeout(5000);
	await p.locator(".option").first().waitFor();
	await capture(p, "question");
	await click(p, "☆ Bookmark");
	await p.keyboard.press("2");
	await p.locator(".miss").waitFor();
	await p.waitForTimeout(400);
	await p.screenshot({ path: ".playwright/miss.png" });
	await click(p, "Next →");
	await p.keyboard.press("1");
	await capture(p, "feedback");
	await click(p, "Next →");
	await p.getByLabel("Missing word").fill("Oxygen");
	await p.keyboard.press("Enter");
	await click(p, "Finish");
	await p.getByText("2 / 3 correct").waitFor();
	await capture(p, "results");
	await click(p, "Back to Today");
	await capture(p, "dashboard");
	await click(p, "Progress");
	await p.getByText(/67% accuracy/).waitFor();
	await capture(p, "progress");
	await c.close();
	c = await launch();
	await c.setOffline(true);
	const page = await c.newPage();
	page.setDefaultTimeout(6000);
	await page.goto(`${base}dashboard.html`);
	for (const name of ["Library", "Settings", "Review"]) {
		await click(page, name);
		await page.waitForTimeout(350);
		await page.screenshot({ path: `.playwright/${name}.png` });
	}
	await page.getByLabel("Filter").selectOption("Bookmarked");
	await page.getByText(/Which pigment/).waitFor();
	await page.getByLabel("Filter").selectOption("Mistakes");
	await click(page, "Practice");
	await page.keyboard.press("1");
	await click(page, "Finish");
	await page.getByText("1 / 1 correct").waitFor();
	await click(page, "Back to Today");
	await click(page, "Library");
	await click(page, "Practice");
	await page.locator(".option").first().waitFor();
	await page.reload();
	await page.getByText(/4 answered/).waitFor();
	await page.setViewportSize({ width: 350, height: 700 });
	assert.equal(
		await page.evaluate(() => document.documentElement.scrollWidth),
		350,
	);
	times.frames = await page.evaluate(async () => {
		const values = [];
		for (let i = 0; i < 61; i++)
			values.push(
				await new Promise((resolve) => requestAnimationFrame(resolve)),
			);
		return values.slice(1).map((t, i) => t - values[i]);
	});
	await page.setViewportSize({ width: 1280, height: 800 });
	await click(page, "Settings");
	const download = page.waitForEvent("download");
	await click(page, "Export JSON");
	const backup = await readFile(await (await download).path());
	assert.equal(JSON.parse(backup).attempts.length, 2);
	assert.ok(!backup.includes("local-test-only"));
	const upload = page.getByLabel("Choose backup");
	await upload.setInputFiles({
		name: "bad.json",
		mimeType: "application/json",
		buffer: Buffer.from("{}"),
	});
	await click(page, "Import backup");
	await page.getByText(/Invalid backup/).waitFor();
	await upload.setInputFiles({
		name: "backup.json",
		mimeType: "application/json",
		buffer: backup,
	});
	page.once("dialog", (dialog) => dialog.accept());
	await click(page, "Import backup");
	await page.getByText(/4 answered/).waitFor();
	await click(page, "Settings");
	times.indexedDB = await page.evaluate(async () => {
		const db = await new Promise((resolve) => {
			const req = indexedDB.open("quizwiz");
			req.onsuccess = () => resolve(req.result);
		});
		function operation(data) {
			return new Promise((resolve, reject) => {
				const tx = db.transaction("local", data ? "readwrite" : "readonly");
				const store = tx.objectStore("local");
				const request = data
					? store.put(data, "benchmark")
					: store.get("benchmark");
				tx.oncomplete = () => resolve(request.result);
				tx.onabort = () => reject(tx.error);
			});
		}
		const rows = [];
		for (const count of [10, 100, 1000]) {
			const data = Array.from({ length: count }, () => ({
				id: crypto.randomUUID(),
				at: Date.now(),
				review: false,
				answers: Array.from({ length: 10 }, (_, i) => ({
					ref: `${crypto.randomUUID()}:${i}`,
					value: "Mercury",
				})),
			}));
			const reads = [],
				writes = [];
			for (let i = 0; i < 31; i++) {
				const t = performance.now();
				await operation(data);
				const t2 = performance.now();
				const result = await operation();
				if (result.length !== count) throw Error("Lost writes");
				reads.push(performance.now() - t2);
				writes.push(t2 - t);
			}
			rows.push({
				count,
				read: reads.sort((a, b) => a - b)[15],
				readP95: reads[29],
				write: writes.sort((a, b) => a - b)[15],
				writeP95: writes[29],
			});
		}
		db.close();
		return rows;
	});
	await page.getByLabel("Theme").selectOption("dark");
	await click(page, "Save preferences");
	await page.getByText("Preferences saved").waitFor();
	await click(page, "Today");
	await page.waitForTimeout(450);
	await page.screenshot({ path: "docs/dark.png" });
	await click(page, "Library");
	await page.emulateMedia({ reducedMotion: "reduce" });
	await click(page, "Today");
	assert.equal(
		await page
			.locator(".wiz")
			.evaluate((e) => getComputedStyle(e).animationName),
		"none",
	);
	await page.clock.install();
	await page.clock.fastForward(86401000);
	await click(page, "Today");
	await page.getByText("Start daily review →").waitFor();
	await click(page, "Start daily review →");
	await page.getByText("1 of 3").waitFor();
	await page.reload();
	await click(page, "Library");
	await click(page, "Timed · 30s each");
	await page.clock.fastForward(31000);
	await page.getByText("Time’s up").waitFor();
	assert.deepEqual(errors, []);
	console.log(
		"Passed generation, scoring, browser restart, offline review, replay, reload and narrow layout",
		times,
	);
	await writeFile("docs/browser.json", JSON.stringify(times));
	const gif = gifenc.GIFEncoder();
	for (const frame of frames) {
		const rgba = await sharp(frame)
			.resize(704, 440)
			.ensureAlpha()
			.raw()
			.toBuffer();
		const palette = gifenc.quantize(rgba, 256);
		gif.writeFrame(gifenc.applyPalette(rgba, palette), 704, 440, {
			palette,
			delay: 1800,
		});
	}
	gif.finish();
	await writeFile("docs/quizwiz.gif", gif.bytes());
} finally {
	await c.close();
}
