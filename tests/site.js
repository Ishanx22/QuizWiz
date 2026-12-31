import { chromium } from "playwright";
import assert from "node:assert/strict";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { mkdir } from "node:fs/promises";
await mkdir(".playwright", { recursive: true });
const browser = await chromium.launch({ channel: "chromium" });
try {
	for (const width of [1280, 375, 320]) {
		const p = await browser.newPage({ viewport: { width, height: 900 } });
		p.setDefaultTimeout(8000);
		const failures = [];
		p.on("response", (r) => {
			if (r.status() >= 400) failures.push(r.url());
		});
		p.on("pageerror", (e) => failures.push(e.message));
		await p.goto(
			process.env.QUIZWIZ_SITE ||
				pathToFileURL(resolve("docs/index.html")).href,
		);
		const click = (name) =>
			p.getByRole("button", { name, exact: true }).click();
		await p.screenshot({
			path: `.playwright/site-${width}.png`,
			fullPage: true,
		});
		assert.equal(
			await p.evaluate(() => document.documentElement.scrollWidth),
			width,
		);
		await click("Lightning");
		assert.match(
			await p.locator("#feedback").innerText(),
			/Reflected sunlight/,
		);
		await click("Next question");
		await click("True");
		assert.match(await p.locator("#feedback").innerText(), /Correct/);
		await click("Next question");
		await p.getByLabel("Missing word").fill("earth");
		await p.keyboard.press("Enter");
		await click("See results");
		await p.getByText(/2 of 3 correct/).waitFor();
		assert.equal(await p.locator("#xp").innerText(), "+22 XP");
		assert.match(await p.locator("#feedback").innerText(), /Medium/);
		await p
			.locator("#practice")
			.screenshot({ path: `.playwright/end-${width}.png` });
		await click("Play again");
		assert.equal(await p.locator("#xp").innerText(), "+0 XP");
		assert.ok(
			await p.evaluate(() =>
				[...document.images].every((i) => i.naturalWidth > 0),
			),
		);
		await p.getByText("Privacy", { exact: true }).click();
		await p.getByText("Privacy policy", { exact: true }).waitFor();
		assert.deepEqual(failures, []);
		console.log("Interactive demo and privacy navigation passed", width);
		await p.close();
	}
} finally {
	await browser.close();
}
