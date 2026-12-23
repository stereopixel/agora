/**
 * Whether this browser's table is telling a story (`Director`): the bots it plays wait for it, so
 * their moves arrive one at a time instead of piling up behind the animation (`Room.botHold`).
 */
let telling = false;
export const isTelling = () => telling;

/** Reports `playing` while the calling table is mounted. */
export function reportTelling(playing: () => boolean) {
	$effect(() => {
		telling = playing();
	});
	$effect(() => () => (telling = false));
}
