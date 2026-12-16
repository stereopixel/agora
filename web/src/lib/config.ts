import type { ServerKey } from '#lib/engine/index.js';

export type Signaling = 'self' | 'cloud';

export interface RuntimeConfig {
	/** `self`: the deployment's own PeerJS server at /peerjs. `cloud`: PeerJS public broker. */
	signaling: Signaling;
	/** Extra STUN/TURN servers added to the defaults. */
	iceServers: RTCIceServer[];
	/** `api`: fetch short-lived relay credentials from /api/turn. `none`: no relay from us. */
	turn: 'api' | 'none';
	/** Server keys peers trust for entitlement badges (empty: badges are never shown). */
	entitlementKeys: ServerKey[];
	/** The store is open (accounts and buying work). */
	store: boolean;
	/** The store is the in-browser demo (`STORE=demo`): no API, nothing charged. Implies `store`. */
	storeDemo: boolean;
	/** Every skin is free to use for everyone, owned or not (before launch). `false`: paid skins need their item. */
	skinsOpen: boolean;
	/** Only relayed routes (hides players' addresses from each other; needs a TURN relay). */
	relayOnly: boolean;
	/** Who runs this site, for the imprint and privacy pages (from the deployment's settings). */
	operator: Operator;
	/**
	 * Where painted art sets are served from (`ART_ORIGIN`, no trailing slash): `/art-sets`, this
	 * site's nginx passing on the art bucket, or a CDN's URL; empty for the sets built into the
	 * site's own `/art/` (the dev server). See `skins/art.ts`.
	 */
	artOrigin: string;
}

export interface Operator {
	name: string;
	email: string;
	/** Postal address, lines separated by newlines. */
	address: string;
}

const DEFAULTS: RuntimeConfig = {
	signaling: 'cloud',
	iceServers: [],
	turn: 'none',
	entitlementKeys: [],
	store: false,
	storeDemo: false,
	skinsOpen: true,
	relayOnly: false,
	operator: { name: '', email: '', address: '' },
	artOrigin: ''
};

const text = (v: unknown, max: number) => (typeof v === 'string' ? v.slice(0, max) : '');

/** A path on this site (`/art-sets`) or an http(s) URL, with no query, fragment, quote or `..`,
 * its trailing slashes dropped; else empty. */
const origin = (v: unknown) =>
	typeof v === 'string' &&
	(/^https?:\/\/[^\s?#'"<>\\]+$/.test(v) || /^\/[a-z0-9-]+(\/[a-z0-9-]+)*\/?$/.test(v)) &&
	!v.includes('..')
		? v.replace(/\/+$/, '')
		: '';

const isKey = (k: unknown): k is ServerKey =>
	typeof k === 'object' &&
	k !== null &&
	typeof (k as ServerKey).kid === 'string' &&
	typeof (k as ServerKey).pk === 'string' &&
	/^[0-9a-f]{64}$/.test((k as ServerKey).pk);

export function runtimeConfig(): RuntimeConfig {
	const raw = typeof window === 'undefined' ? undefined : window.__AGORA_CONFIG;
	return {
		signaling: raw?.signaling === 'self' ? 'self' : DEFAULTS.signaling,
		iceServers: Array.isArray(raw?.iceServers) ? raw.iceServers : DEFAULTS.iceServers,
		turn: raw?.turn === 'api' ? 'api' : DEFAULTS.turn,
		entitlementKeys: Array.isArray(raw?.entitlementKeys)
			? raw.entitlementKeys.filter(isKey)
			: DEFAULTS.entitlementKeys,
		store: raw?.store === true || raw?.store === 'demo',
		storeDemo: raw?.store === 'demo',
		skinsOpen: raw?.skinsOpen !== false,
		relayOnly: raw?.relayOnly === true,
		operator: {
			name: text(raw?.operator?.name, 200),
			email: text(raw?.operator?.email, 200),
			address: text(raw?.operator?.address, 500)
		},
		artOrigin: origin(raw?.artOrigin)
	};
}

/** This deployment offers a relay (TURN) to route through. */
export function relayAvailable(): boolean {
	const c = runtimeConfig();
	return (
		c.turn === 'api' ||
		c.iceServers.some((s) =>
			(Array.isArray(s.urls) ? s.urls : [s.urls]).some((u) => /^turns?:/.test(u))
		)
	);
}
