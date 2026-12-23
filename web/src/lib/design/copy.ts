/**
 * Puts text on the clipboard; false when the browser won't. The clipboard API only exists on https
 * and localhost, so a table opened over plain http (a phone on the dev server's LAN address) falls
 * back to copying a selection.
 */
export async function copyText(text: string): Promise<boolean> {
	try {
		await navigator.clipboard.writeText(text);
		return true;
	} catch {
		const box = document.createElement('textarea');
		box.value = text;
		box.readOnly = true;
		box.style.cssText = 'position:fixed;opacity:0';
		const had = document.activeElement as HTMLElement | null;
		document.body.append(box);
		box.select();
		try {
			return document.execCommand('copy');
		} catch {
			return false;
		} finally {
			box.remove();
			had?.focus();
		}
	}
}
