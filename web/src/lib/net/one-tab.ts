/**
 * One tab per table. Two tabs of the same browser would hold the same seat, take the link to the
 * host from each other in turn, and sign two different histories for one seat, which every other
 * player must treat as cheating. The browser's own lock manager keeps the count: a lock goes with
 * its page, however the page goes.
 */

/** A reloading page may still hold its lock for a moment. */
const WAIT_MS = 1500;

/**
 * Takes table `code` for this tab. Resolves to a function that lets it go, or null if another tab
 * has it. `take` takes it anyway; that tab's `onTaken` is then called.
 */
export function holdTable(
	code: string,
	{ take = false, onTaken }: { take?: boolean; onTaken: () => void }
): Promise<(() => void) | null> {
	// Without the API (an old browser, a plain-http address) nothing guards it, as before.
	if (typeof navigator === 'undefined' || !navigator.locks) return Promise.resolve(() => {});
	return new Promise((resolve) => {
		let release: (() => void) | null = null;
		let released = false;
		const opts: LockOptions = take ? { steal: true } : { signal: AbortSignal.timeout(WAIT_MS) };
		navigator.locks
			.request(`agora.table.${code}`, opts, () => {
				const held = new Promise<void>((done) => {
					release = () => {
						released = true;
						done();
					};
				});
				resolve(release);
				return held;
			})
			.catch(() => {
				// Never got it, or another tab took it from us.
				if (!release) resolve(null);
				else if (!released) onTaken();
			});
	});
}
