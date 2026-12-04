/**
 * The network test: can this browser reach the signaling server, find its public address
 * (STUN) and a relay (TURN), and does its NAT keep one public port for every destination?
 * Two players connect directly only if their NATs allow it; otherwise a relay carries the game.
 *
 * Logic adapted from racing-game's net.ts (the checks, not the UI or the wording).
 */
import { iceServers, openPeer, signalingDescription } from './peer.js';

export interface Candidate {
	type: string;
	proto: string;
	addr: string;
	port: number;
}

export type Verdict = 'good' | 'fair' | 'poor' | 'offline';

export interface Check {
	label: string;
	ok: boolean | null;
	detail: string;
}

export interface NetReport {
	verdict: Verdict;
	headline: string;
	advice: string[];
	checks: Check[];
	/** Plain text to paste into a chat when asking for help. */
	text: string;
}

/** Hides the last part of an address in the shareable report. */
const mask = (a: string) =>
	a.includes(':') ? a.replace(/(:[0-9a-f]*){2}$/i, ':…') : a.replace(/\.\d+$/, '.x');

/** Collects ICE candidates from a throwaway connection (no remote side needed). */
function gather(
	servers: RTCIceServer[],
	ms: number
): Promise<{ candidates: Candidate[]; errors: string[] }> {
	return new Promise((resolve) => {
		const candidates: Candidate[] = [];
		const errors: string[] = [];
		let pc: RTCPeerConnection;
		try {
			pc = new RTCPeerConnection({ iceServers: servers });
		} catch (e) {
			resolve({ candidates, errors: [`WebRTC unavailable: ${(e as Error).message}`] });
			return;
		}
		const done = () => {
			clearTimeout(timer);
			pc.close();
			resolve({ candidates, errors });
		};
		const timer = setTimeout(done, ms);
		pc.addEventListener('icecandidate', (e) => {
			if (!e.candidate) return done();
			const c = e.candidate;
			candidates.push({
				type: c.type ?? '?',
				proto: c.protocol ?? '?',
				addr: c.address ?? '?',
				port: c.port ?? 0
			});
		});
		pc.addEventListener('icecandidateerror', (e) => {
			const ev = e as RTCPeerConnectionIceErrorEvent;
			errors.push(`${ev.url ?? 'server'}: ${ev.errorCode} ${ev.errorText ?? ''}`.trim());
		});
		pc.createDataChannel('probe');
		pc.createOffer()
			.then((o) => pc.setLocalDescription(o))
			.catch((e) => {
				errors.push(`offer failed: ${(e as Error).message}`);
				done();
			});
	});
}

/** Runs every check; `onStep` hears what is being tested. */
export async function diagnose(onStep: (s: string) => void = () => {}): Promise<NetReport> {
	const where = signalingDescription();
	const servers = await iceServers();

	onStep('Reaching the signaling server');
	const t0 = performance.now();
	let signaling: string | null = null;
	try {
		(await openPeer(undefined, 10000)).destroy();
	} catch (e) {
		signaling = (e as Error).message;
	}
	const signalMs = Math.round(performance.now() - t0);

	onStep('Looking for your public address and a relay');
	// The servers games really use, and several STUN servers on one socket: a NAT that hands out
	// a different public port per destination (symmetric, CGNAT) defeats direct connections.
	const [main, nat] = await Promise.all([
		gather(servers, 7000),
		gather(
			[
				{ urls: 'stun:stun.l.google.com:19302' },
				{ urls: 'stun:stun1.l.google.com:19302' },
				{ urls: 'stun:stun.cloudflare.com:3478' }
			],
			6000
		)
	]);
	const stun = main.candidates.some((c) => c.type === 'srflx');
	const turn = main.candidates.some((c) => c.type === 'relay');
	const turnConfigured = servers.some((s) =>
		(Array.isArray(s.urls) ? s.urls : [s.urls]).some((u) => u.startsWith('turn'))
	);
	const srflx = nat.candidates.filter((c) => c.type === 'srflx' && c.proto === 'udp');
	const symmetric = srflx.length >= 2 && new Set(srflx.map((c) => c.port)).size >= 2;

	const checks: Check[] = [
		{
			label: 'Signaling server',
			ok: signaling === null,
			detail: signaling ?? `Reached ${where} in ${signalMs} ms`
		},
		{
			label: 'Public address (STUN)',
			ok: stun,
			detail: stun ? 'Found: other players can try to reach you directly' : 'Not found'
		},
		{
			label: 'Your router (NAT)',
			ok: srflx.length < 2 ? null : !symmetric,
			detail:
				srflx.length < 2
					? 'Not enough answers to tell'
					: symmetric
						? 'Strict: a new public port for every player'
						: 'Friendly: keeps one public port'
		},
		{
			label: 'Relay (TURN)',
			ok: turnConfigured ? turn : null,
			detail: !turnConfigured
				? 'None set up on this site'
				: turn
					? 'Reachable: a fallback when direct fails'
					: 'Set up, but not reachable from here'
		}
	];

	let verdict: Verdict;
	let headline: string;
	const advice: string[] = [];
	if (signaling !== null) {
		verdict = 'offline';
		headline = "Can't reach the signaling server";
		advice.push(
			'Nobody can find your table without it, whatever the network. Check your connection, then reload.'
		);
	} else if (!stun && !turn) {
		verdict = 'poor';
		headline = 'Peer-to-peer looks blocked here';
		advice.push(
			'Nothing came back from the address servers. A VPN, a school or office firewall, or a browser privacy setting that blocks WebRTC usually causes this.'
		);
		advice.push('Try another browser, or switch to a phone hotspot.');
	} else if (symmetric && !turn) {
		verdict = 'poor';
		headline = 'Your router makes direct connections hard';
		advice.push(
			"It gives every connection a different public port, which mobile data and some routers do. Players on friendly networks may still reach you, but two strict networks usually can't meet without a relay."
		);
	} else if (symmetric || !turn) {
		verdict = 'fair';
		headline = turn ? 'Should work through the relay' : 'Should work with most players';
		advice.push(
			turn
				? 'Direct connections are unlikely, but the relay can carry the game.'
				: 'Direct connections work between most home networks. A player behind a strict router or on mobile data may not get through, because this site has no relay.'
		);
	} else {
		verdict = 'good';
		headline = 'Ready to play';
		advice.push('Direct connections should work, with a relay to fall back on.');
	}
	advice.push("If a friend still can't join, ask them to run this test too.");

	const errors = [...new Set([...main.errors, ...nat.errors])].slice(0, 6);
	const text = [
		`Agora network test, ${new Date().toISOString()}`,
		`Browser: ${navigator.userAgent}`,
		...checks.map((c) => `${c.label}: ${c.ok === null ? '?' : c.ok ? 'ok' : 'NO'} (${c.detail})`),
		`Candidates: ${main.candidates.map((c) => `${c.type}/${c.proto} ${mask(c.addr)}`).join('; ') || 'none'}`,
		...(errors.length ? [`ICE errors: ${errors.join(' | ')}`] : []),
		`Verdict: ${headline}`
	].join('\n');

	return { verdict, headline, advice, checks, text };
}
