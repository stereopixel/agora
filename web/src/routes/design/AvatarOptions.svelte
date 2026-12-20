<!--
	Visual comparison of SeatPanel avatar layout options (`/design?s=audit-avatars`):
	Shows Option A, Option B, and Option C side-by-side across Emberholm, Briarwood, Driftwake,
	Taproom, and a Bot seat so the preferred hierarchy can be chosen visually.
-->
<script lang="ts">
	import Avatar from '#lib/design/Avatar.svelte';
	import Icon from '#lib/design/Icon.svelte';
	import { artRoot } from '#lib/skins/art.js';
	import { paint as ehPaint } from '#lib/games/emberholm/paint.js';
	import { ART as BW_ART, portraitOf } from '#lib/games/briarwood/px.js';
	import { paint as dwPaint } from '#lib/games/driftwake/paint.js';

	const ehRoot = artRoot('emberholm');

	interface Sample {
		game: string;
		seat: number;
		name: string;
		avatar: string | null;
		bot?: boolean;
		portrait: string | null;
		faction?: string;
		isFactionPrimary?: boolean;
		score: string;
		goal?: string;
		last: string;
	}

	const samples: Sample[] = [
		{
			game: 'Emberholm',
			seat: 1,
			name: 'Ada',
			avatar: '2.2.3.0.3',
			portrait: ehPaint.piece(ehRoot, 'settlement', 1),
			score: '5',
			goal: 'of 10',
			last: 'Built a road'
		},
		{
			game: 'Briarwood',
			seat: 0,
			name: 'Rita',
			avatar: '0.1.5.1.1',
			portrait: BW_ART.href(portraitOf('marquise')),
			faction: 'Marquise de Cat',
			isFactionPrimary: true,
			score: '12',
			goal: 'of 30',
			last: 'Built a sawmill (+1)'
		},
		{
			game: 'Driftwake',
			seat: 3,
			name: 'Cleo',
			avatar: '4.4.2.3.0',
			portrait: dwPaint.shipPawn(3),
			score: '3',
			goal: 'of 10',
			last: 'Installed Overcharge Cell'
		},
		{
			game: 'Taproom',
			seat: 1,
			name: 'Ada',
			avatar: '2.2.3.0.3',
			portrait: null,
			score: '18',
			last: 'Served 2 Guests'
		},
		{
			game: 'Bot (any game)',
			seat: 2,
			name: 'Basil',
			avatar: null,
			bot: true,
			portrait: dwPaint.shipPawn(2),
			score: '2',
			goal: 'of 10',
			last: 'Claimed Daring'
		}
	];

	const options: {
		id: 'A' | 'B' | 'C';
		title: string;
		desc: string;
	}[] = [
		{
			id: 'A',
			title: 'Option A (Recommended)',
			desc: 'Avatar in main portrait box + game piece corner badge (Briarwood keeps faction animal primary + avatar corner badge).'
		},
		{
			id: 'B',
			title: 'Option B — Inline Avatar',
			desc: 'Game piece stays in portrait box (Taproom uses Avatar there), and player Avatar sits inline beside their name.'
		},
		{
			id: 'C',
			title: 'Option C — Avatar Primary Everywhere',
			desc: 'Player Avatar is always the main portrait in all 6 games (including Briarwood), with game piece/faction as a corner badge.'
		}
	];
</script>

<main class="mx-auto max-w-6xl space-y-6 p-6 text-ink">
	<header>
		<h1 class="text-2xl font-bold">Player Profile Avatars in SeatPanel — Layout Comparison</h1>
		<p class="mt-1 text-sm text-ink-soft">
			Compare how player profile avatars coexist with game pieces & faction portraits across games.
		</p>
	</header>

	<div class="grid gap-6 lg:grid-cols-3">
		{#each options as opt (opt.id)}
			<section class="flex flex-col gap-3 rounded-2xl border border-line bg-surface p-4">
				<div>
					<h2 class="text-base font-bold">{opt.title}</h2>
					<p class="mt-0.5 text-xs text-ink-soft">{opt.desc}</p>
				</div>

				<div class="flex flex-col gap-2.5">
					{#each samples as s (s.game)}
						{@const avatarInMain =
							opt.id === 'C'
								? true
								: opt.id === 'A'
									? !s.isFactionPrimary
									: !s.portrait}
						{@const showCornerPiece =
							(opt.id === 'C' || (opt.id === 'A' && !s.isFactionPrimary)) && !!s.portrait}
						{@const showCornerAvatar = opt.id === 'A' && !!s.isFactionPrimary && (!!s.avatar || s.bot)}
						{@const showInlineAvatar = opt.id === 'B' && !!s.portrait && (!!s.avatar || s.bot)}

						<div class="space-y-1">
							<span class="text-[11px] font-semibold uppercase tracking-wider text-ink-soft">
								{s.game}
							</span>
							<div class="demo-seat plate" style="--colour: var(--seat-{s.seat % 8})">
								<header>
									<div class="portrait-wrap">
										<div class="portrait">
											{#if avatarInMain}
												{#if s.bot}
													<Icon name="bot" size={24} />
												{:else if s.avatar}
													<Avatar code={s.avatar} name={s.name} size={38} />
												{/if}
											{:else if s.portrait}
												<img src={s.portrait} alt="" />
											{/if}
										</div>

										{#if showCornerPiece && s.portrait}
											<span class="corner-badge piece" title="Game piece">
												<img src={s.portrait} alt="" />
											</span>
										{:else if showCornerAvatar}
											<span class="corner-badge av" title="Player avatar">
												{#if s.bot}
													<Icon name="bot" size={14} />
												{:else if s.avatar}
													<Avatar code={s.avatar} name={s.name} size={20} />
												{/if}
											</span>
										{/if}
									</div>

									<div class="who">
										<p class="name">
											{#if showInlineAvatar}
												<span class="inline-av">
													{#if s.bot}
														<Icon name="bot" size={16} />
													{:else if s.avatar}
														<Avatar code={s.avatar} name={s.name} size={22} />
													{/if}
												</span>
											{/if}
											<span class="truncate">{s.name}</span>
											{#if s.bot}<span class="badge">bot</span>{/if}
										</p>
										{#if s.faction}
											<p class="faction">{s.faction} <span class="more">· card</span></p>
										{/if}
									</div>

									<span class="score">
										<b class="num">{s.score}</b>
										{#if s.goal}<small>{s.goal}</small>{/if}
									</span>
								</header>
								<p class="last"><b>Last:</b> {s.last}</p>
							</div>
						</div>
					{/each}
				</div>
			</section>
		{/each}
	</div>
</main>

<style>
	.demo-seat {
		position: relative;
		display: grid;
		gap: 0.45rem;
		padding: 0.65rem 0.75rem;
		color: var(--on-plate);
	}
	.demo-seat::before {
		content: '';
		position: absolute;
		inset: 0 auto 0 0;
		width: 4px;
		border-radius: var(--plate-radius) 0 0 var(--plate-radius);
		background: var(--colour);
	}
	header {
		display: grid;
		grid-template-columns: auto 1fr auto;
		align-items: center;
		gap: 0.65rem;
	}
	.portrait-wrap {
		position: relative;
		width: 2.85rem;
		height: 2.85rem;
		flex: none;
	}
	.portrait {
		display: flex;
		width: 100%;
		height: 100%;
		align-items: center;
		justify-content: center;
		overflow: hidden;
		border: 2px solid var(--plate-edge);
		border-radius: var(--plate-radius-sm);
		background: var(--plate-sunk);
		box-shadow: inset 0 0 0 2px var(--colour);
	}
	.portrait img {
		max-width: 86%;
		max-height: 86%;
		width: auto;
		height: auto;
		object-fit: contain;
	}
	.corner-badge {
		position: absolute;
		right: -5px;
		bottom: -5px;
		display: flex;
		width: 1.4rem;
		height: 1.4rem;
		align-items: center;
		justify-content: center;
		border-radius: 999px;
		border: 1.5px solid var(--plate-edge);
		background: var(--plate-2);
		box-shadow: 0 1px 4px rgb(0 0 0 / 0.45);
	}
	.corner-badge.piece img {
		max-width: 82%;
		max-height: 82%;
		width: auto;
		height: auto;
		object-fit: contain;
	}
	.who {
		display: grid;
		min-width: 0;
		justify-items: start;
		gap: 0.15rem;
	}
	.name {
		display: flex;
		min-width: 0;
		max-width: 100%;
		align-items: center;
		gap: 0.35rem;
		margin: 0;
		font-family: var(--font-table);
		font-size: 1.05rem;
		font-weight: 600;
		line-height: 1.1;
	}
	.inline-av {
		display: inline-flex;
		flex: none;
		align-items: center;
		justify-content: center;
	}
	.badge {
		flex: none;
		border-radius: 3px;
		background: var(--plate-sunk);
		padding: 0.05rem 0.3rem;
		font-family: var(--font-sans);
		font-size: 0.7rem;
		font-weight: 700;
		color: var(--on-plate-soft);
	}
	.faction {
		margin: 0;
		max-width: 100%;
		overflow: hidden;
		border: 1px solid var(--plate-line);
		border-radius: 4px;
		background: var(--plate-2);
		padding: 0.1rem 0.45rem;
		font-size: 0.78rem;
		font-weight: 650;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.faction .more {
		font-weight: 500;
		color: var(--on-plate-soft);
	}
	.score {
		display: grid;
		justify-items: end;
		line-height: 1;
	}
	.score b {
		font-size: 1.35rem;
		font-weight: 750;
	}
	.score small {
		font-size: 0.7rem;
		color: var(--on-plate-soft);
	}
	.last {
		margin: 0;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
		font-size: 0.78rem;
		color: var(--on-plate-soft);
	}
	.last b {
		color: var(--on-plate);
	}
</style>
