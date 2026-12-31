// Pip, a comet-tailed wizard. Each pose is a standalone local vector.
export const poses = [
	"hello",
	"prepare",
	"think",
	"cheer",
	"encourage",
	"finish",
	"streak",
	"revision",
];
export function draw(i) {
	const happy = [3, 5, 7].includes(i);
	const eyes = happy
		? '<path d="M79 105q7-13 14 0m16 0q7-13 14 0" stroke="#fff" stroke-width="5" fill="none" stroke-linecap="round"/>'
		: `<g fill="#fff" transform="translate(${i === 2 ? 6 : 0},${i === 2 ? -5 : 0})"><ellipse cx="86" cy="101" rx="5" ry="8"/><ellipse cx="116" cy="101" rx="5" ry="8"/></g>`;
	return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 190">
<defs><linearGradient id="coat" x2=".9" y2="1"><stop stop-color="#9684ff"/><stop offset="1" stop-color="#5634d4"/></linearGradient><path id="spark" d="M0 -15 Q2 -2 13 0Q2 2 0 15Q-2 2 -13 0Q-2 -2 0 -15" fill="#ffca53"/></defs>
<ellipse cx="100" cy="174" rx="50" ry="6" fill="#372187" opacity=".18"/>
<g transform="rotate(${[-5, 5, 9, -9, -7, 7, -4, 6][i]} 100 98)">
<path fill="url(#coat)" stroke="#352275" stroke-width="4" d="M70 103Q53 143 38 150Q58 178 112 157Q136 170 155 149Q139 138 130 103Z"/>
<ellipse cx="100" cy="94" rx="49" ry="40" fill="#261c55" stroke="#a99aff" stroke-width="7"/>
${eyes}<path d="M96 112q5 ${happy ? 12 : 6} 11 0" stroke="#ffb4b0" fill="none" stroke-width="3" stroke-linecap="round"/>
<path d="M68 110h6m54 0h6" stroke="#fb979b" stroke-width="5" stroke-linecap="round"/>
<path d="M35 92Q10 82 57 68Q93 1 146 16Q119 31 142 62Q207 68 167 81Q102 74 35 92Z" stroke="#352275" stroke-width="4" fill="url(#coat)"/>
<path d="M61 66Q103 53 139 59" stroke="#71e4ca" stroke-width="9" fill="none"/>
<use href="#spark" x="99" y="58"/><use href="#spark" x="146" y="16"/>
<path d="M64 123Q99 148 135 121L133 136Q95 157 65 135Z" fill="#54dbbc"/>
<use href="#spark" x="100" y="139"/>
<g transform="rotate(${[30, 0, 35, 50, -20, 48, 15, 45][i]} 55 134)"><ellipse cx="42" cy="123" rx="13" ry="17" fill="#b5a4ff" stroke="#352275" stroke-width="4"/></g>
<g transform="rotate(${[10, -32, -45, 0, 25, 18, 8, -25][i]} 153 126)"><path d="M151 149L169 96" stroke="#352275" stroke-width="7" stroke-linecap="round"/><use href="#spark" x="170" y="96"/><ellipse cx="153" cy="130" rx="13" ry="15" fill="#b5a4ff" stroke="#352275" stroke-width="4"/></g></g>
<use href="#spark" x="28" y="48"/><circle cx="16" cy="67" r="3" fill="#fafaff"/>
${happy ? '<path d="M16 115l4 8m160 20 8-8M62 12l7 8" stroke="#ff9068" stroke-width="6"/><use href="#spark" x="175" y="42"/>' : ""}
${["", '<path d="M62 129l36 8 35-8v30l-35 8-36-8Z" fill="#fff3cb" stroke="#362575" stroke-width="4"/>', '<path d="M16 24h40" stroke="#fff" stroke-width="8" stroke-linecap="round" stroke-dasharray="1 17"/>', "", '<path d="M99 162l-16-15Q74 131 99 138Q124 131 115 147Z" fill="#ff938a"/>', '<path d="M81 130h38q0 22-15 23v7h9v5H87v-5h9v-7q-15-1-15-23" fill="#ffcb52"/>', '<path d="M95 164q-22-9 5-41q0 11 9 16q15 24-14 25" fill="#ff8a43"/><use href="#spark" x="98" y="151"/>', '<path d="M83 144l12 12 23-24" fill="none" stroke="#fff" stroke-width="8"/>'][i]}</svg>`;
}
