/**
 * A tooltip for anything, including pieces inside an SVG board, where `Tip` (a button) can't go:
 * `{@attach tooltip(text)}`. It opens on a mouse's hover and on keyboard focus, as the same small
 * dark bubble. Touch has no hover: give phones a tap that shows the same words.
 */
import type { Attachment } from 'svelte/attachments';

interface Box {
	left: number;
	top: number;
	width: number;
	height: number;
}

/** Above the anchor and centred on it, below when there is no room, always inside the window. */
export function placeBubble(
	anchor: Box,
	bubble: { w: number; h: number },
	win: { w: number; h: number }
): { left: number; top: number } {
	const pad = 8;
	const left = Math.max(
		pad,
		Math.min(anchor.left + anchor.width / 2 - bubble.w / 2, win.w - bubble.w - pad)
	);
	const above = anchor.top - bubble.h - pad;
	return { left, top: above >= pad ? above : anchor.top + anchor.height + pad };
}

export function tooltip(text: string | null | undefined): Attachment {
	return (node) => {
		if (!text) return;
		let bubble: HTMLElement | null = null;
		const hide = () => {
			bubble?.remove();
			bubble = null;
			window.removeEventListener('scroll', hide, true);
			window.removeEventListener('keydown', escape);
		};
		const escape = (e: KeyboardEvent) => e.key === 'Escape' && hide();
		const show = () => {
			if (bubble) return;
			bubble = document.createElement('div');
			bubble.className = 'hover-tip';
			bubble.setAttribute('aria-hidden', 'true');
			bubble.textContent = text;
			// A modal dialog is above the page: its tooltips go inside it.
			(node.closest('dialog') ?? document.body).append(bubble);
			const r = bubble.getBoundingClientRect();
			const at = placeBubble(
				node.getBoundingClientRect(),
				{ w: r.width, h: r.height },
				{ w: window.innerWidth, h: window.innerHeight }
			);
			bubble.style.left = `${at.left}px`;
			bubble.style.top = `${at.top}px`;
			window.addEventListener('scroll', hide, true);
			window.addEventListener('keydown', escape);
		};
		const enter = (e: Event) => (e as PointerEvent).pointerType === 'mouse' && show();
		const focus = () => node.matches(':focus-visible') && show();
		const events: [string, (e: Event) => void][] = [
			['pointerenter', enter],
			['pointerleave', hide],
			['pointerdown', hide],
			['focus', focus],
			['blur', hide]
		];
		for (const [name, f] of events) node.addEventListener(name, f);
		return () => {
			hide();
			for (const [name, f] of events) node.removeEventListener(name, f);
		};
	};
}
