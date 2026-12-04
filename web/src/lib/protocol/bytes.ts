/** Byte helpers shared by the session layer. */

export function toBase64(bytes: Uint8Array): string {
	let s = '';
	for (let i = 0; i < bytes.length; i += 0x8000) {
		s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
	}
	return btoa(s);
}

const BASE64 = /^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/;

/** True if `text` is standard padded base64 (what {@link toBase64} writes). */
export function isBase64(text: unknown): text is string {
	return typeof text === 'string' && BASE64.test(text);
}

export function fromBase64(text: string): Uint8Array {
	const raw = atob(text);
	const out = new Uint8Array(raw.length);
	for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
	return out;
}

export function toHex(bytes: Uint8Array): string {
	return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

export function randomBytes(n: number): Uint8Array {
	const out = new Uint8Array(n);
	crypto.getRandomValues(out);
	return out;
}

/** Splits the engine's framing: `u32` little-endian length + bytes, repeated. */
export function unframe(buf: Uint8Array): Uint8Array[] {
	const out: Uint8Array[] = [];
	const view = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
	let at = 0;
	while (at + 4 <= buf.length) {
		const len = view.getUint32(at, true);
		if (at + 4 + len > buf.length) break;
		out.push(buf.slice(at + 4, at + 4 + len));
		at += 4 + len;
	}
	return out;
}

export function frame(msgs: Uint8Array[]): Uint8Array {
	const total = msgs.reduce((n, m) => n + 4 + m.length, 0);
	const out = new Uint8Array(total);
	const view = new DataView(out.buffer);
	let at = 0;
	for (const m of msgs) {
		view.setUint32(at, m.length, true);
		out.set(m, at + 4);
		at += 4 + m.length;
	}
	return out;
}

export function sameBytes(a: Uint8Array, b: Uint8Array): boolean {
	if (a.length !== b.length) return false;
	for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
	return true;
}
