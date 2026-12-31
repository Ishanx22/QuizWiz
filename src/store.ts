import { openDB } from "idb";
import { type Data, empty, restore } from "./engine";
const open = () =>
	openDB("quizwiz", 2, {
		upgrade(db, old) {
			if (old === 0) db.createObjectStore("local");
		},
	});
export async function read() {
	const db = await open();
	try {
		const value = await db.get("local", "study");
		return value === undefined ? empty() : restore(value);
	} finally {
		db.close();
	}
}
export async function write(change: (draft: Data) => void, replace?: Data) {
	const db = await open();
	try {
		const tx = db.transaction("local", "readwrite");
		const value = replace ?? (await tx.store.get("study"));
		const d = value === undefined ? empty() : restore(value);
		change(d);
		const checked = restore(d);
		await tx.store.put(checked, "study");
		await tx.done;
		return checked;
	} finally {
		db.close();
	}
}
