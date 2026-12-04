/**
 * The move in hand: what is staged for your confirm, an open chooser, the tap mode and the terms
 * being composed, and when each is dropped or sent. Call it while the table is set up.
 */
import { untrack } from 'svelte';
import { sfx } from '#lib/audio/browser.svelte.js';
import type { Action, Share } from '#lib/engine/driftwake.js';
import { prefs } from '#lib/prefs.svelte.js';
import type { Choice, ChooserState, Draft, TapMode } from '../table.types.js';
import type { Env } from './planner.svelte.js';
import { standing, stillStands } from './standing.js';

export function createHand(env: Env) {
	let draft = $state<Draft | null>(null);
	/** A move with several ways: they take the place of your hand. */
	let chooser = $state<ChooserState | null>(null);
	let mode = $state<TapMode | null>(null);
	let composing = $state(false);
	/** The terms as composed so far, once they name an ally. */
	let offered = $state<Share[] | null>(null);

	function clear() {
		draft = null;
		chooser = null;
		mode = null;
	}
	// A new event drops anything half-done, but a move in hand stays while it still stands: others
	// talking must not take it from you.
	let lastSeq = -1;
	$effect(() => {
		const pub = env.pub();
		const s = pub?.seq ?? -1;
		untrack(() => {
			if (s === lastSeq) return;
			lastSeq = s;
			mode = null;
			if (draft && pub && stillStands(draft.standing, pub, env.legal(), draft.action)) return;
			draft = null;
			chooser = null;
		});
	});
	// A lost turn drops it.
	$effect(() => {
		if (!env.legal().length && !env.busy()) {
			draft = null;
			composing = false;
		}
	});

	async function send(a: Action) {
		clear();
		composing = false;
		sfx().play({ id: 'ui.confirm' });
		await env.play(a);
	}
	/**
	 * Takes a move: held for your confirm (`prefs.confirmMoves`), except rolling and finishing,
	 * which are one tap.
	 */
	function press(a: Action) {
		const pub = env.pub();
		const oneTap = a.type === 'ready' || a.type === 'done' || (a.type === 'pass' && a.to === null);
		if (oneTap || !prefs.confirmMoves || !pub) void send(a);
		else draft = { action: a, standing: standing(pub, a) };
	}
	/** A tap away from any open chooser. */
	function stage(a: Action) {
		chooser = null;
		press(a);
	}
	function choose({ title, choices }: { title: string; choices: Choice[] }) {
		if (choices.length === 1) stage(choices[0].action);
		else if (choices.length) {
			draft = null;
			chooser = { title, choices };
		}
	}
	/** A second tap on what the move in hand is about sends it. */
	function again(picked: number | null, at: number): boolean {
		if (picked !== at || !draft) return false;
		void send(draft.action);
		return true;
	}

	/** Drops the move in hand and any open chooser. */
	function drop() {
		draft = null;
		chooser = null;
	}
	function compose() {
		clear();
		offered = null;
		composing = !composing;
	}

	return {
		get draft() {
			return draft;
		},
		set draft(v) {
			draft = v;
		},
		get chooser() {
			return chooser;
		},
		set chooser(v) {
			chooser = v;
		},
		get mode() {
			return mode;
		},
		set mode(v) {
			mode = v;
		},
		get composing() {
			return composing;
		},
		set composing(v) {
			composing = v;
		},
		get offered() {
			return offered;
		},
		set offered(v) {
			offered = v;
		},
		clear,
		drop,
		compose,
		send,
		press,
		stage,
		choose,
		again
	};
}
