import sharp from "sharp";
import { draw } from "./art.js";
for (const [w, h] of [
	[440, 280],
	[1400, 560],
]) {
	const scale = w / 440;
	const graphic = `<svg width="${w}" height="${h}" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 440 ${h / scale}"><defs><linearGradient id="space"><stop stop-color="#342278"/><stop offset="1" stop-color="#7455e9"/></linearGradient></defs><rect width="440" height="280" fill="url(#space)"/><circle cx="354" cy="${h / scale / 2}" r="84" fill="#ffffff" opacity=".09"/><g transform="translate(24,${h / scale / 2})" font-family="sans-serif" fill="white"><text y="-28" font-size="36" font-weight="bold">QuizWiz</text><text y="6" font-size="19" fill="#ffdb79" font-weight="bold">Read. Recall. Repeat.</text><text y="35" font-size="14">Turn articles into quizzes.</text><text y="55" font-size="14">Practice offline.</text></g><g transform="translate(265,${h / scale / 2 - 78}) scale(.82)">${draw(3).replace(/^<svg[^>]+>|<\/svg>$/g, "")}</g></svg>`;
	await sharp(Buffer.from(graphic)).png().toFile(`docs/promo-${w}.png`);
}
