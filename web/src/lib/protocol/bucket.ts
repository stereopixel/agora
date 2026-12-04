/** A token bucket: `rate` messages a second on average, bursts of up to `burst`. */
export class Bucket {
	private tokens: number;
	private filled = Date.now();

	constructor(
		private readonly rate: number,
		private readonly burst: number
	) {
		this.tokens = burst;
	}

	/** Takes one token; false when the sender is over its rate. */
	take(): boolean {
		const now = Date.now();
		this.tokens = Math.min(this.burst, this.tokens + ((now - this.filled) / 1000) * this.rate);
		this.filled = now;
		if (this.tokens < 1) return false;
		this.tokens -= 1;
		return true;
	}
}
