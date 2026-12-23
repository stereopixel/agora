/**
 * What each seat colour is called, in the order of the `--seat-N` tokens in `app.css` (a test
 * keeps the two in step). Seats change every game, so your card names yours once
 * (`YourColour.svelte`) and your pieces wear your badge (docs/ui-standard.md, "Your colour is
 * unmistakable").
 */
export const SEAT_COLOURS = [
	'orange',
	'blue',
	'green',
	'yellow',
	'pink',
	'brown',
	'grey',
	'olive'
] as const;

/** A seat's colour name (seats past the palette reuse it, as `--seat-{n % 8}` does). */
export const seatColour = (seat: number) => SEAT_COLOURS[seat % SEAT_COLOURS.length];

/** A seat's colour token: its fill, the ink drawn on it, or its tag (text-safe) shade. */
export const seatVar = (seat: number, kind: 'seat' | 'on' | 'tag' = 'seat') =>
	`var(--${kind === 'seat' ? 'seat' : kind === 'on' ? 'on-seat' : 'seat-tag'}-${((seat % 8) + 8) % 8})`;

/** The custom properties `spot-lit` and `spot-tag` read: a thing lit in a seat's colour. */
export const litStyle = (seat: number) =>
	`--lit: ${seatVar(seat)}; --lit-ink: ${seatVar(seat, 'on')}; --lit-tag: ${seatVar(seat, 'tag')}`;
