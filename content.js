// Injected only when the learner requests a preview. No persistent listeners.
(() => {
	if (!/^https?:$/.test(location.protocol)) return null;
	const reading =
		document.querySelector("article") ||
		document.querySelector("main") ||
		document.body;
	const clip = (text) => text.trim().replace(/\s+/g, " ").slice(0, 8000);
	return {
		selection: clip(window.getSelection()?.toString() || ""),
		article: clip(reading.innerText || ""),
	};
})();
