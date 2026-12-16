/**
 * {@link Network} over PeerJS WebRTC data channels. The signaling server only introduces peers;
 * game traffic flows directly between each player and the host. Most "can't connect" problems
 * are NAT/firewall problems between two players (a TURN relay fixes them), so connection
 * attempts keep a trace of what happened for error messages.
 *
 * Adapted from racing-game's net.ts (logic only).
 */
import Peer, { type DataConnection, type PeerOptions } from 'peerjs';
import { relayAvailable, runtimeConfig } from '#lib/config.js';
import { prefs } from '#lib/prefs.svelte.js';
import { frame, Joiner, NetError, type Link, type Listener, type Network } from './link.js';

const GOOGLE_STUN: RTCIceServer = { urls: 'stun:stun.l.google.com:19302' };
/**
 * STUN only. PeerJS's defaults also list community TURN relays that no longer resolve; a real
 * relay has to be configured (ICE_SERVERS).
 */
const DEFAULT_ICE: RTCIceServer[] = [
	GOOGLE_STUN,
	{ urls: 'stun:stun1.l.google.com:19302' },
	{ urls: 'stun:stun.cloudflare.com:3478' }
];

/** Relay credentials from /api/turn, kept until shortly before they expire. */
let relay: { servers: RTCIceServer[]; until: number } | null = null;
let fetching: Promise<RTCIceServer[]> | null = null;

async function relayServers(): Promise<RTCIceServer[]> {
	if (runtimeConfig().turn !== 'api') return [];
	if (relay && Date.now() < relay.until) return relay.servers;
	fetching ??= (async () => {
		try {
			const res = await fetch('/api/turn', { signal: AbortSignal.timeout(5000) });
			if (!res.ok) return noRelay();
			const body = (await res.json()) as { iceServers: RTCIceServer[]; expiresAt: number };
			const servers = Array.isArray(body.iceServers) ? body.iceServers : [];
			// Renew five minutes early: a connection made with them must still be able to refresh.
			relay = { servers, until: body.expiresAt * 1000 - 5 * 60_000 };
			return servers;
		} catch {
			return noRelay();
		} finally {
			fetching = null;
		}
	})();
	return fetching;
}

/**
 * No relay this time: direct routes still work for most players. Remembered for a minute so a
 * missing or failing API doesn't hold every new connection up for its whole timeout.
 */
function noRelay(): RTCIceServer[] {
	relay = { servers: [], until: Date.now() + 60_000 };
	return [];
}

/** STUN plus whatever relays this deployment offers (configured, or short-lived from the API). */
export async function iceServers(): Promise<RTCIceServer[]> {
	const extra = [...runtimeConfig().iceServers, ...(await relayServers())];
	return extra.length ? [GOOGLE_STUN, ...extra] : DEFAULT_ICE;
}

/**
 * Whether connections may only use relayed routes: the deployment says so, or the player chose
 * to hide their address (only where there is a relay to hide behind).
 */
export function relayOnly(): boolean {
	return runtimeConfig().relayOnly || (prefs.relayOnly && relayAvailable());
}

export function signalingDescription(): string {
	return runtimeConfig().signaling === 'self'
		? `this site (${location.host}/peerjs)`
		: 'the PeerJS public server';
}

const isRelay = (s: RTCIceServer) =>
	(Array.isArray(s.urls) ? s.urls : [s.urls]).some((u) => /^turns?:/.test(u));

async function peerOptions(): Promise<PeerOptions> {
	const servers = await iceServers();
	if (relayOnly() && !servers.some(isRelay)) {
		throw new NetError(
			'other',
			"You chose to hide your address behind the relay, but the relay isn't answering right now. Try again in a moment, or turn that off in Settings."
		);
	}
	const opts: PeerOptions = {
		// Expected failures (an id already taken, nobody at an old epoch) are part of finding
		// the host; ours are reported through NetError instead.
		debug: 0,
		config: {
			iceServers: servers,
			iceTransportPolicy: relayOnly() ? 'relay' : 'all'
		}
	};
	if (runtimeConfig().signaling === 'self') {
		const secure = location.protocol === 'https:';
		Object.assign(opts, {
			host: location.hostname,
			port: Number(location.port) || (secure ? 443 : 80),
			path: '/',
			secure
		});
	}
	return opts;
}

type PeerError = Error & { type?: string };

export async function openPeer(id?: string, timeoutMs = 12000): Promise<Peer> {
	const opts = await peerOptions();
	return new Promise((resolve, reject) => {
		const peer = id ? new Peer(id, opts) : new Peer(opts);
		const timer = setTimeout(() => {
			peer.destroy();
			reject(new NetError('signaling', 'timed out reaching the signaling server'));
		}, timeoutMs);
		const onError = (err: PeerError) => {
			clearTimeout(timer);
			peer.destroy();
			if (err.type === 'unavailable-id') reject(new NetError('taken', `${id} is taken`));
			else reject(new NetError('signaling', signalingFailure(err)));
		};
		peer.once('open', () => {
			clearTimeout(timer);
			peer.off('error', onError);
			resolve(peer);
		});
		peer.once('error', onError);
	});
}

const signalingFailure = (e: PeerError) =>
	`Could not reach the signaling server at ${signalingDescription()} (${e.type ?? e.message}).`;

/** Wraps an open DataConnection. Messages are JSON values. */
function wrap(dc: DataConnection, onGone: () => void = () => {}): Link {
	let open = true;
	const joiner = new Joiner();
	const link: Link = {
		send(msg) {
			if (!open || !dc.open) return;
			for (const f of frame(msg)) void dc.send(f);
		},
		onMessage: () => {},
		onClose: () => {},
		close() {
			if (!open) return;
			open = false;
			dc.close();
			link.onClose('closed');
			onGone();
		},
		get open() {
			return open;
		}
	};
	dc.on('data', (data) => {
		if (!open) return;
		const m = joiner.take(data);
		if (m !== undefined) link.onMessage(m);
	});
	const drop = (why: string) => {
		if (!open) return;
		open = false;
		link.onClose(why);
		onGone();
	};
	dc.on('close', () => drop('connection closed'));
	dc.on('error', (e) => drop(`connection error: ${e.message}`));
	dc.on('iceStateChanged', (s) => (s === 'failed' || s === 'closed') && drop(`ICE ${s}`));
	return link;
}

export class PeerNetwork implements Network {
	async listen(id: string): Promise<Listener> {
		const peer = await openPeer(id);
		const listener: Listener = {
			id,
			onLink: () => {},
			close: () => peer.destroy()
		};
		peer.on('disconnected', () => {
			// Lost signaling only: links keep working, new players can't find us until this is back.
			setTimeout(() => !peer.destroyed && peer.reconnect(), 1000);
		});
		peer.on('connection', (dc) => {
			const stuck = setTimeout(() => dc.close(), 25000);
			dc.on('open', () => {
				clearTimeout(stuck);
				listener.onLink(wrap(dc));
			});
		});
		return listener;
	}

	async connect(id: string, timeoutMs = 15000): Promise<Link> {
		const peer = await openPeer();
		const trace: string[] = [];
		const t0 = performance.now();
		const log = (s: string) => trace.push(`+${Math.round(performance.now() - t0)}ms ${s}`);
		return new Promise<Link>((resolve, reject) => {
			let settled = false;
			const fail = (kind: NetError['kind'], message: string) => {
				if (settled) return;
				settled = true;
				clearTimeout(timer);
				peer.destroy();
				reject(new NetError(kind, message, trace));
			};
			const timer = setTimeout(
				() =>
					fail(
						'timeout',
						'Found the table but could not open a direct connection. A strict NAT, VPN or firewall usually needs a TURN relay.'
					),
				timeoutMs
			);
			peer.on('error', (e: PeerError) => {
				log(`peer error: ${e.type ?? e.message}`);
				if (e.type === 'peer-unavailable') fail('unavailable', `Nobody is hosting ${id}.`);
				else fail('other', `Connection error: ${e.type ?? e.message}`);
			});
			const dc = peer.connect(id, { reliable: true, serialization: 'json' });
			dc.on('iceStateChanged', (s) => {
				log(`ice: ${s}`);
				if (s === 'failed') fail('timeout', 'No network path to the host (ICE failed).');
			});
			dc.on('open', () => {
				if (settled) return;
				settled = true;
				clearTimeout(timer);
				log('open');
				resolve(wrap(dc, () => setTimeout(() => peer.destroy(), 200)));
			});
		});
	}
}
