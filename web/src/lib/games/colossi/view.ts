/** What the parts of the table are given: seats, names and faces. */
import type { PublicProfile } from '#lib/profile/profile.svelte.js';

export interface People {
	name: (seat: number) => string;
	avatar: (seat: number) => string | null;
	profile: (seat: number) => PublicProfile | null;
	bot: (seat: number) => boolean;
	online: (seat: number) => boolean;
	/** Still choosing. */
	thinking: (seat: number) => boolean;
}
