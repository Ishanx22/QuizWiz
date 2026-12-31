import { build } from "esbuild";
import {
	mkdir,
	copyFile,
	readFile,
	writeFile,
	readdir,
	unlink,
	stat,
	rename,
} from "node:fs/promises";
import { execFileSync } from "node:child_process";
import sharp from "sharp";
import { draw, poses } from "./art.js";
await mkdir("dist", { recursive: true });
const licenses = await Promise.all(
	["idb", "zod"].map(
		async (name) =>
			`${name}\n${await readFile(`node_modules/${name}/LICENSE`, "utf8")}`,
	),
);
await writeFile("dist/NOTICES.txt", licenses.join("\n"));
const files = ["popup.html", "manifest.json", "content.js", "style.css"];
for (const f of files) await copyFile(f, `dist/${f}`);
await writeFile(
	"dist/dashboard.html",
	(await readFile("popup.html", "utf8"))
		.replace("popup.js", "dashboard.js")
		.replace('class="popup"', 'class="dashboard"'),
);
for (const [i, name] of poses.entries())
	await writeFile(`dist/${name}.svg`, draw(i));
for (const n of [16, 48, 128])
	await sharp(Buffer.from(draw(0)))
		.resize(n, n)
		.png()
		.toFile(`dist/${n}px.png`);
const result = await build({
	metafile: true,
	format: "esm",
	entryPoints: ["src/dashboard.ts", "src/background.ts", "src/popup.ts"],
	bundle: true,
	minify: true,
	target: "chrome116",
	outdir: "dist",
	splitting: true,
	legalComments: "none",
});
const outputs = Object.keys(result.metafile.outputs).map((p) => p.slice(5));
for (const old of await readdir("dist")) {
	if (/^chunk-[A-Z0-9]{8}\.js$/.test(old) && !outputs.includes(old))
		await unlink(`dist/${old}`);
}
const entries = (await readdir("dist")).filter(
	(f) => !f.startsWith("chunk-") || outputs.includes(f),
);
let size = 0;
for (const f of entries) {
	if (
		![
			...files,
			"NOTICES.txt",
			...outputs,
			"dashboard.html",
			"dashboard.js",
			"popup.js",
			"background.js",
			...poses.map((x) => `${x}.svg`),
			"16px.png",
			"48px.png",
			"128px.png",
		].includes(f)
	)
		throw Error(`Unexpected build file ${f}`);
	if (/AIza[\w-]{30}/.test(await readFile(`dist/${f}`, "utf8")))
		throw Error("Credential found");
	size += (await stat(`dist/${f}`)).size;
}
execFileSync("zip", ["-Xq", `../.quizwiz-${process.pid}.zip`, ...entries], {
	cwd: "dist",
});
await rename(`.quizwiz-${process.pid}.zip`, "QuizWiz.zip");
console.log(
	size,
	"unpacked bytes;",
	(await stat("QuizWiz.zip")).size,
	"ZIP bytes",
);
