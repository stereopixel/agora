/**
 * A board's fingers and wheel: one finger drags, two pinch, the wheel zooms, and a press that
 * didn't travel is a tap. Used as an attachment on the board's field.
 */
export interface Gestures {
	pan: (dx: number, dy: number) => void;
	zoom: (sx: number, sy: number, factor: number) => void;
	/** A tap at a point of the field, in screen pixels from its top left. */
	tap: (sx: number, sy: number) => void;
	/** A right-click at a point (a long press is not one): the quick way to confirm. */
	secondary?: (sx: number, sy: number) => void;
}

/** A press that moves this far is a drag. */
const SLOP = 8;

export function gestures(g: () => Gestures) {
	return (node: HTMLElement) => {
		const down = new Map<number, { x: number; y: number }>();
		let travelled = 0;
		const at = (e: { clientX: number; clientY: number }) => {
			const r = node.getBoundingClientRect();
			return { x: e.clientX - r.left, y: e.clientY - r.top };
		};
		const press = (e: PointerEvent) => {
			if (!down.size) travelled = 0;
			else travelled = SLOP;
			down.set(e.pointerId, at(e));
			node.setPointerCapture?.(e.pointerId);
		};
		const drag = (e: PointerEvent) => {
			const was = down.get(e.pointerId);
			if (!was) return;
			const now = at(e);
			if (down.size === 1) {
				travelled += Math.hypot(now.x - was.x, now.y - was.y);
				if (travelled < SLOP) return;
				g().pan(now.x - was.x, now.y - was.y);
			} else {
				const other = [...down].find(([id]) => id !== e.pointerId)![1];
				const before = Math.hypot(was.x - other.x, was.y - other.y);
				const after = Math.hypot(now.x - other.x, now.y - other.y);
				g().pan((now.x - was.x) / 2, (now.y - was.y) / 2);
				if (before > 0) g().zoom((now.x + other.x) / 2, (now.y + other.y) / 2, after / before);
			}
			down.set(e.pointerId, now);
		};
		const release = (e: PointerEvent) => {
			if (!down.delete(e.pointerId)) return;
			if (e.type === 'pointerup' && !down.size && travelled < SLOP) {
				const p = at(e);
				g().tap(p.x, p.y);
			}
		};
		const wheel = (e: WheelEvent) => {
			e.preventDefault();
			const p = at(e);
			g().zoom(p.x, p.y, Math.exp(-e.deltaY * 0.0015));
		};
		const context = (e: MouseEvent) => {
			const secondary = g().secondary;
			if (!secondary) return;
			e.preventDefault();
			if (e.detail === 0 && e.button === 0) return;
			const p = at(e);
			secondary(p.x, p.y);
		};
		node.addEventListener('contextmenu', context);
		node.addEventListener('pointerdown', press);
		node.addEventListener('pointermove', drag);
		node.addEventListener('pointerup', release);
		node.addEventListener('pointercancel', release);
		node.addEventListener('wheel', wheel, { passive: false });
		return () => {
			node.removeEventListener('pointerdown', press);
			node.removeEventListener('pointermove', drag);
			node.removeEventListener('pointerup', release);
			node.removeEventListener('pointercancel', release);
			node.removeEventListener('wheel', wheel);
			node.removeEventListener('contextmenu', context);
		};
	};
}
