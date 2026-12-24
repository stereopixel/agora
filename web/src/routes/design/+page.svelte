<!--
	The design prototype: every core screen in each of its states, on made-up data, plus the
	design system (tokens with contrast ratios, seats, buttons, cards, logo). Screens are the real
	components the app uses, so what is signed off here is what ships. `?s=<screen>` opens one;
	the bar at the bottom (or the arrow keys) steps through them.
-->
<script lang="ts">
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { onMount, untrack } from 'svelte';
	import { prefs } from '#lib/prefs.svelte.js';
	import AppHeader from '#lib/design/AppHeader.svelte';
	import Icon from '#lib/design/Icon.svelte';
	import Logo from '#lib/design/Logo.svelte';
	import QuaysideLookBoard from '#lib/games/quayside/LookBoard.svelte';
	import MarchwallLookBoard from '#lib/games/marchwall/LookBoard.svelte';
	import MarchwallTable from '#lib/games/marchwall/MarchwallTable.svelte';
	import ColossiTable from '#lib/games/colossi/ColossiTable.svelte';
	import HedgerowTable from '#lib/games/hedgerow/HedgerowTable.svelte';
	import MainlineTable from '#lib/games/mainline/MainlineTable.svelte';
	import TaproomTable from '#lib/games/taproom/TaproomTable.svelte';
	import KitPreview from './KitPreview.svelte';
	import IconAudit from './IconAudit.svelte';
	import AvatarOptions from './AvatarOptions.svelte';
	import {
		lobbySeats,
		quaysideRoom,
		quaysidePayout,
		emberholmRoom,
		marchwallRoom,
		type MarchwallState,
		taproomRoom,
		type TaproomState,
		afterSurvey,
		beforeScoring,
		beforeLastCount,
		beforeTelling,
		colossiRoom,
		type ColossiState,
		hedgerowRoom,
		hedgerowTurn,
		type HedgerowState,
		type HedgerowTurn,
		mainlineRoom,
		type MainlineState,
		briarwoodRoom,
		driftwakeRoom,
		driftwakeBeat,
		type DriftwakeState,
		briarwoodBeat,
		emberholmBuilds,
		emberholmLanding,
		emberholmHappens,
		REPORTS,
		SHELF,
		type QuaysideState,
		type EmberholmState,
		type BriarwoodState,
		ME,
		COIN_PRICES,
		BUNDLES,
		LOOKS,
		PROFILES,
		HISTORY
	} from '#lib/design/mock.js';
	import PlayerCard from '#lib/design/PlayerCard.svelte';
	import Profile from '#lib/screens/Profile.svelte';
	import Rules from '#lib/screens/Rules.svelte';
	import { GAME_RULES } from '#lib/games/rules.js';
	import { earnedFrom } from '#lib/profile/history.js';
	import { itemOf, skinById } from '#lib/skins/catalog.js';
	import { resolveLooks } from '#lib/skins/resolve.js';
	import { expansionLabel, expansionsOf, gameInfo, type GameId } from '#lib/engine/index.js';
	import LookPicker from '#lib/design/LookPicker.svelte';
	import CloseUpArt from '#lib/design/shop/CloseUpArt.svelte';
	import { SKINS } from '#lib/skins/catalog.js';
	import { closeUpsOf } from '#lib/skins/closeups.js';
	import RoomCode from '#lib/design/RoomCode.svelte';
	import SeatChip from '#lib/design/SeatChip.svelte';
	import { SHAPE_NAMES } from '#lib/design/SeatMark.svelte';
	import Segmented from '#lib/design/Segmented.svelte';
	import Sheet from '#lib/design/Sheet.svelte';
	import { toast } from '#lib/design/toast.svelte.js';
	import { games, gameTime } from '#lib/engine/index.js';
	import QuaysideTable from '#lib/games/quayside/QuaysideTable.svelte';
	import EmberholmTable from '#lib/games/emberholm/EmberholmTable.svelte';
	import BriarwoodTable from '#lib/games/briarwood/BriarwoodTable.svelte';
	import { BEATS, type Beat } from '#lib/games/briarwood/beats.js';
	import type { Rehearsal } from '#lib/games/briarwood/turn/rehearse.js';
	import { REHEARSALS, type Rehearsal as DwRehearsal } from '#lib/games/driftwake/turn/rehearse.js';
	import DriftwakeTable from '#lib/games/driftwake/DriftwakeTable.svelte';
	import Replay from './Replay.svelte';
	import SoundBoard from './SoundBoard.svelte';
	import Home from '#lib/screens/Home.svelte';
	import Invite from '#lib/screens/Invite.svelte';
	import Lobby from '#lib/screens/Lobby.svelte';
	import RoomProblem from '#lib/screens/RoomProblem.svelte';
	import NetworkTest from '#lib/screens/NetworkTest.svelte';
	import Store from '#lib/screens/Store.svelte';
	import Account from '#lib/screens/Account.svelte';

	interface Screen {
		id: string;
		group: string;
		name: string;
	}
	const dwBeat = (id: string) =>
		(id === 'dw-news' ? 'result' : id.slice(8)) as Parameters<typeof driftwakeBeat>[0];
	const DW_REHEARSALS = REHEARSALS.map((r) => `dw-${r}`);

	const SCREENS: Screen[] = [
		{ id: 'landing', group: 'Start', name: 'Home' },
		{ id: 'invited', group: 'Start', name: 'Invite link (live preview)' },
		{ id: 'invited-code', group: 'Start', name: 'Private table, joining by code' },
		{ id: 'invited-loading', group: 'Start', name: 'Finding table' },
		{ id: 'invited-missing', group: 'Start', name: 'Table not found' },
		{ id: 'resume', group: 'Start', name: 'Home, a game to rejoin' },
		{ id: 'lobby-connecting', group: 'Room', name: 'Opening the table' },
		{ id: 'lobby-host', group: 'Room', name: 'Host, waiting for players' },
		{ id: 'lobby-options', group: 'Room', name: 'Host, expansions & scenarios' },
		{ id: 'lobby-practice', group: 'Room', name: 'Practice lobby (with bots)' },
		{ id: 'lobby-full', group: 'Room', name: 'Host, everyone here' },
		{ id: 'lobby-guest', group: 'Room', name: 'Guest, waiting' },
		{ id: 'lobby-private', group: 'Room', name: 'Host, private table, removing a player' },
		{ id: 'lobby-card', group: 'Room', name: 'A player’s card' },
		{ id: 'room-password', group: 'Room', name: 'Joining a private table without the password' },
		{ id: 'room-kicked', group: 'Room', name: 'Voted off the table' },
		{ id: 'audit-icons', group: 'Design', name: 'Cross-game icon & tile audit' },
		{ id: 'audit-avatars', group: 'Design', name: 'Player avatar layout options (A / B / C)' },
		{ id: 'qs-keeping', group: 'Quayside', name: 'Choosing deeds (sealed)' },
		{ id: 'qs-trading', group: 'Quayside', name: 'Trading, an offer to you' },
		{ id: 'qs-open', group: 'Quayside', name: 'Trading, offers to anyone' },
		{ id: 'qs-building', group: 'Quayside', name: 'Building shops' },
		{ id: 'qs-finished', group: 'Quayside', name: 'Results' },
		{ id: 'qs-payout', group: 'Quayside', name: 'A year’s income paid' },
		{ id: 'qs-news', group: 'Quayside', name: 'Updates kept until dismissed' },
		{ id: 'mw-place', group: 'Marchwall', name: 'Your turn: place a tile' },
		{ id: 'mw-closing', group: 'Marchwall', name: 'A placement that closes a feature' },
		{ id: 'mw-deploy', group: 'Marchwall', name: 'Send a follower, some spots taken' },
		{ id: 'mw-waiting', group: 'Marchwall', name: 'Another turn, a large board' },
		{ id: 'mw-ending', group: 'Marchwall', name: 'The end, counted' },
		{ id: 'mw-finished', group: 'Marchwall', name: 'Results' },
		{ id: 'tp-bonus', group: 'Taproom', name: 'The Moon: pick a bonus' },
		{ id: 'tp-draw', group: 'Taproom', name: 'Keep the guests or draw again' },
		{ id: 'tp-draft', group: 'Taproom', name: 'Your pick from the coaster' },
		{ id: 'tp-plan', group: 'Taproom', name: 'Plan: dice to place' },
		{ id: 'tp-four', group: 'Taproom', name: 'Four players, late: dice to place' },
		{ id: 'tp-serve', group: 'Taproom', name: 'Serve: dice to collect' },
		{ id: 'tp-spend', group: 'Taproom', name: 'Serve: spend what you earned' },
		{ id: 'tp-denied', group: 'Taproom', name: 'Serve: send a guest away' },
		{ id: 'tp-waiting', group: 'Taproom', name: 'Another seat serves' },
		{ id: 'tp-free', group: 'Taproom', name: 'Evening 8: improve a tile free' },
		{ id: 'tp-ending', group: 'Taproom', name: 'The end, counted' },
		{ id: 'tp-finished', group: 'Taproom', name: 'Results' },
		{ id: 'ml-first', group: 'Mainline', name: 'First tickets: keep at least 2' },
		{ id: 'ml-opening', group: 'Mainline', name: 'Your turn, early' },
		{ id: 'ml-turn', group: 'Mainline', name: 'Your turn: take, build or draw' },
		{ id: 'ml-second', group: 'Mainline', name: 'One more card to take' },
		{ id: 'ml-tunnel', group: 'Mainline', name: 'A tunnel asks for more' },
		{ id: 'ml-tunnelStuck', group: 'Mainline', name: 'A tunnel you can’t pay' },
		{ id: 'ml-tickets', group: 'Mainline', name: 'Tickets drawn: keep at least 1' },
		{ id: 'ml-waiting', group: 'Mainline', name: 'Another seat’s turn' },
		{ id: 'ml-last', group: 'Mainline', name: 'Your last turn' },
		{ id: 'ml-five', group: 'Mainline', name: 'Five players' },
		{ id: 'ml-ending', group: 'Mainline', name: 'The end, counted' },
		{ id: 'ml-finished', group: 'Mainline', name: 'Results' },
		{ id: 'co-sides', group: 'Colossi', name: 'Choosing a side' },
		{ id: 'co-first', group: 'Colossi', name: 'The first pick, four players' },
		{ id: 'co-lastPick', group: 'Colossi', name: 'The last pick of an age' },
		{ id: 'co-war', group: 'Colossi', name: 'Second age, after the first conflicts' },
		{ id: 'co-ways', group: 'Colossi', name: 'Different ways to pay' },
		{ id: 'co-chosen', group: 'Colossi', name: 'Chosen, waiting for others' },
		{ id: 'co-three', group: 'Colossi', name: 'Three players, third age' },
		{ id: 'co-sevenEarly', group: 'Colossi', name: 'Seven players, first age' },
		{ id: 'co-seven', group: 'Colossi', name: 'Seven players, third age' },
		{ id: 'co-reveal', group: 'Colossi', name: 'Everyone’s cards shown' },
		{ id: 'co-conflicts', group: 'Colossi', name: 'An age ends: conflicts' },
		{ id: 'co-ending', group: 'Colossi', name: 'The end, counted' },
		{ id: 'co-finished', group: 'Colossi', name: 'Results' },
		{ id: 'co-finishedSeven', group: 'Colossi', name: 'Results, seven players' },
		{ id: 'hg-keep', group: 'Hedgerow', name: 'Setting up: birds, food and a study' },
		{ id: 'hg-opening', group: 'Hedgerow', name: 'Your first turn' },
		{ id: 'hg-turn', group: 'Hedgerow', name: 'Your turn' },
		{ id: 'hg-late', group: 'Hedgerow', name: 'Your turn, late' },
		{ id: 'hg-bigHand', group: 'Hedgerow', name: 'A large hand' },
		{ id: 'hg-dice', group: 'Hedgerow', name: 'Take dice from the birdfeeder' },
		{ id: 'hg-alike', group: 'Hedgerow', name: 'Dice all alike: roll first?' },
		{ id: 'hg-lay', group: 'Hedgerow', name: 'Lay eggs' },
		{ id: 'hg-draw', group: 'Hedgerow', name: 'Draw birds' },
		{ id: 'hg-extra', group: 'Hedgerow', name: 'Buy one more' },
		{ id: 'hg-swap', group: 'Hedgerow', name: 'A power with a price' },
		{ id: 'hg-confirm', group: 'Hedgerow', name: 'A power that gives others something' },
		{ id: 'hg-any', group: 'Hedgerow', name: 'Choose a food' },
		{ id: 'hg-copy', group: 'Hedgerow', name: 'Copy another bird' },
		{ id: 'hg-more', group: 'Hedgerow', name: 'Play another bird' },
		{ id: 'hg-study', group: 'Hedgerow', name: 'Keep one of two studies' },
		{ id: 'hg-deal', group: 'Hedgerow', name: 'Birds turned up for everyone' },
		{ id: 'hg-drop', group: 'Hedgerow', name: 'Discard birds at the end of a turn' },
		{ id: 'hg-waiting', group: 'Hedgerow', name: 'Another seat’s turn' },
		{ id: 'hg-five', group: 'Hedgerow', name: 'Five players' },
		{ id: 'hg-alone', group: 'Hedgerow', name: 'Alone, with the Twitcher' },
		{ id: 'hg-turn-copse', group: 'Hedgerow', name: 'A rival’s turn: Feed' },
		{ id: 'hg-turn-meadow', group: 'Hedgerow', name: 'A rival’s turn: Lay' },
		{ id: 'hg-turn-mere', group: 'Hedgerow', name: 'A rival’s turn: Draw' },
		{ id: 'hg-turn-play', group: 'Hedgerow', name: 'A rival’s turn: a bird' },
		{ id: 'hg-survey-ending', group: 'Hedgerow', name: 'A round ends: the goal' },
		{ id: 'hg-ending', group: 'Hedgerow', name: 'The end, counted' },
		{ id: 'hg-finished', group: 'Hedgerow', name: 'Results' },
		{ id: 'hg-aloneFinished', group: 'Hedgerow', name: 'Results, alone' },
		{ id: 'hg-aloneLost', group: 'Hedgerow', name: 'Results, alone: the Twitcher wins' },
		{ id: 'hg-alone-ending', group: 'Hedgerow', name: 'The end, counted: the Twitcher wins' },
		{ id: 'kit-table', group: 'Kit', name: 'Table kit: panels, turn bar, flip card, sprites' },
		{ id: 'bw-pick', group: 'Briarwood', name: 'Picking a faction' },
		{ id: 'bw-keep', group: 'Briarwood', name: 'Advanced setup: put two back (frost board)' },
		{ id: 'bw-marquise', group: 'Briarwood', name: 'Marquise: Day actions' },
		{ id: 'bw-confirm-build', group: 'Briarwood', name: 'Confirming a build' },
		{ id: 'bw-confirm-battle', group: 'Briarwood', name: 'Confirming a battle' },
		{ id: 'bw-confirm-march', group: 'Briarwood', name: 'Confirming a march' },
		{ id: 'bw-pile', group: 'Briarwood', name: 'Looking through the discards' },
		{ id: 'bw-timber', group: 'Briarwood', name: 'Marquise: too little timber at Dawn' },
		{ id: 'bw-edict', group: 'Briarwood', name: 'Eyrie: adding to the Edict' },
		{ id: 'bw-eyrie', group: 'Briarwood', name: 'Eyrie: carrying out the Edict' },
		{ id: 'bw-ambush', group: 'Briarwood', name: 'Attacked: ambush?' },
		{ id: 'bw-losses', group: 'Briarwood', name: 'Choosing losses' },
		{ id: 'bw-discard', group: 'Briarwood', name: 'Discarding to five' },
		{ id: 'bw-finished', group: 'Briarwood', name: 'Results' },
		{ id: 'bw-uprising', group: 'Briarwood', name: 'Alliance: an uprising (three players)' },
		{ id: 'bw-alliance', group: 'Briarwood', name: 'Alliance: Day' },
		{ id: 'bw-raids', group: 'Briarwood', name: 'Alliance: night raids' },
		{ id: 'bw-outcry', group: 'Briarwood', name: 'Outcry: a card for the Alliance' },
		{ id: 'bw-purge', group: 'Briarwood', name: 'Alliance: a den is lost' },
		{ id: 'bw-news', group: 'Briarwood', name: 'Updates kept until dismissed' },
		{ id: 'bw-finished3', group: 'Briarwood', name: 'Results (three players)' },
		{ id: 'bw-character', group: 'Briarwood', name: 'Vagabond: picking a character' },
		{ id: 'bw-forest', group: 'Briarwood', name: 'Vagabond: slinking out of a forest' },
		{ id: 'bw-vagabond', group: 'Briarwood', name: 'Vagabond: Day (four players)' },
		{ id: 'bw-refresh', group: 'Briarwood', name: 'Vagabond: refreshing items' },
		{ id: 'bw-damage', group: 'Briarwood', name: 'Vagabond: taking hits' },
		{ id: 'bw-finished4', group: 'Briarwood', name: 'Results (four players)' },
		{ id: 'bw-duchy', group: 'Briarwood', name: 'Underworld: the Duchy’s Assembly (Lake)' },
		{ id: 'bw-corvid', group: 'Briarwood', name: 'Underworld: the Corvids’ plots (Lake)' },
		{ id: 'bw-parliament', group: 'Briarwood', name: 'Underworld: the Duchy’s ministers act' },
		{ id: 'bw-sway', group: 'Briarwood', name: 'Underworld: the Duchy sways a minister' },
		{ id: 'bw-plots', group: 'Briarwood', name: 'Underworld: the Corvids flip plots' },
		{ id: 'bw-conspire', group: 'Briarwood', name: 'Riverfolk: the Cult’s conspiracies' },
		{ id: 'bw-reveal', group: 'Briarwood', name: 'Riverfolk: the Cult reveals cards' },
		{ id: 'bw-rites', group: 'Briarwood', name: 'Riverfolk: the Cult’s rituals' },
		{ id: 'bw-company', group: 'Briarwood', name: 'Riverfolk: the Company’s Day' },
		{ id: 'bw-prices', group: 'Briarwood', name: 'Riverfolk: the Company sets prices' },
		{ id: 'bw-long', group: 'Briarwood', name: 'Long names (four players)' },
		{ id: 'bw-mountain', group: 'Briarwood', name: 'The Mountain map (a look)' },
		{ id: 'bw-frost', group: 'Briarwood', name: 'The Frost map (a look)' },
		...Object.entries(BEATS).map(([k, name]) => ({
			id: `bw-beat-${k}`,
			group: 'Briarwood',
			name: `Beat: ${name}`
		})),
		{ id: 'dw-news', group: 'Driftwake', name: 'Updates kept until dismissed' },
		{ id: 'dw-planning', group: 'Driftwake', name: 'Mission Leader: picking a contract' },
		{ id: 'dw-stayAtBase', group: 'Driftwake', name: 'Staying at base: keep an objective' },
		{ id: 'dw-negotiate', group: 'Driftwake', name: 'Mission Leader: terms on the table' },
		{ id: 'dw-invited', group: 'Driftwake', name: 'Named in terms: agree?' },
		{ id: 'dw-execute', group: 'Driftwake', name: 'Mission Leader on the floor (four players)' },
		{ id: 'dw-ally', group: 'Driftwake', name: 'An ally on the floor' },
		{ id: 'dw-peek', group: 'Driftwake', name: 'Tamsin Rook: play one of three' },
		{ id: 'dw-rewards', group: 'Driftwake', name: 'A bonus card' },
		{ id: 'dw-refit', group: 'Driftwake', name: 'A fifth ship part: remove one' },
		{ id: 'dw-buying', group: 'Driftwake', name: 'Buying' },
		{ id: 'dw-objectives', group: 'Driftwake', name: 'Claiming objectives' },
		{ id: 'dw-over', group: 'Driftwake', name: 'Results' },
		{ id: 'dw-duel', group: 'Driftwake', name: 'Two players: hired hands' },
		{ id: 'dw-duelOver', group: 'Driftwake', name: 'Results (two players)' },
		{ id: 'dw-solo', group: 'Driftwake', name: 'Solo: on a contract' },
		{ id: 'dw-soloOver', group: 'Driftwake', name: 'Solo: the score' },
		{ id: 'dw-five', group: 'Driftwake', name: 'Five players' },
		{ id: 'dw-long', group: 'Driftwake', name: 'Long names (five players)' },
		{ id: 'dw-beat-roll', group: 'Driftwake', name: 'Beat: rolling hazard' },
		{ id: 'dw-beat-result', group: 'Driftwake', name: 'Beat: a contract done' },
		{ id: 'dw-beat-hazard', group: 'Driftwake', name: 'Beat: paid, then hazard' },
		{ id: 'dw-beat-failed', group: 'Driftwake', name: 'Beat: a contract failed' },
		{ id: 'dw-beat-count', group: 'Driftwake', name: 'Beat: the final count' },
		{ id: 'dw-beat-buy', group: 'Driftwake', name: 'Beat: a ship part bought' },
		{ id: 'dw-pick-contract', group: 'Driftwake', name: 'A contract picked: its moves in the bar' },
		{ id: 'dw-pick-part', group: 'Driftwake', name: 'A ship part picked, to buy' },
		{ id: 'dw-confirm', group: 'Driftwake', name: 'A move waiting for its confirm' },
		{ id: 'dw-terms', group: 'Driftwake', name: 'Composing terms' },
		{ id: 'dw-ship', group: 'Driftwake', name: 'Your ship (sheet)' },
		{ id: 'dw-pile', group: 'Driftwake', name: 'Your discards (sheet)' },
		{ id: 'art-quayside', group: 'Art', name: 'Quayside look board (renders)' },
		{ id: 'art-marchwall', group: 'Art', name: 'Marchwall tiles joined on random boards' },
		{ id: 'eh-opening', group: 'Emberholm', name: 'Opening: placing a settlement' },
		{ id: 'eh-main', group: 'Emberholm', name: 'Your turn: trade and build' },
		{ id: 'eh-rich', group: 'Emberholm', name: 'Your turn: everything affordable' },
		{ id: 'eh-offer', group: 'Emberholm', name: 'An offer to you' },
		{ id: 'eh-open', group: 'Emberholm', name: 'Your offer to anyone, two takers' },
		{ id: 'eh-taking', group: 'Emberholm', name: 'An offer to anyone, from the player on turn' },
		{ id: 'eh-discard', group: 'Emberholm', name: 'A 7: discarding' },
		{ id: 'eh-robber', group: 'Emberholm', name: 'Moving the robber' },
		{ id: 'eh-large', group: 'Emberholm', name: 'Six players: the large island' },
		{ id: 'eh-second', group: 'Emberholm', name: 'Six players: your second turn' },
		{ id: 'eh-finished', group: 'Emberholm', name: 'Results' },
		{ id: 'eh-produce', group: 'Emberholm', name: 'Story: a roll and what it pays' },
		{ id: 'eh-theft', group: 'Emberholm', name: 'Story: a 7, the robber, a theft' },
		{ id: 'eh-turn', group: 'Emberholm', name: 'Story: a knight, a trade, a card bought' },
		{ id: 'eh-build', group: 'Emberholm', name: 'Story: a road, a settlement, a city' },
		{ id: 'eh-news', group: 'Emberholm', name: 'Updates kept until dismissed' },
		{ id: 'eh-ashMain', group: 'Emberholm · Ashfleet', name: 'Your turn: guards, cities, cards' },
		{
			id: 'eh-ashMaxGuards',
			group: 'Emberholm · Ashfleet',
			name: 'Max guards (6) & 4 progress cards'
		},
		{
			id: 'eh-ashRoll',
			group: 'Emberholm · Ashfleet',
			name: 'Your roll, both hands over the limit'
		},
		{ id: 'eh-ashAway', group: 'Emberholm · Ashfleet', name: 'Another turn: your guards wait' },
		{ id: 'eh-ashNear', group: 'Emberholm · Ashfleet', name: 'The fleet is close' },
		{ id: 'eh-ashAnswer', group: 'Emberholm · Ashfleet', name: 'A card asks you to answer' },
		{ id: 'eh-ashCity', group: 'Emberholm · Ashfleet', name: 'Your cities (sheet)' },
		{ id: 'eh-ashSecond', group: 'Emberholm · Ashfleet', name: 'Six players: your second turn' },
		{ id: 'eh-ashHeld', group: 'Emberholm · Ashfleet', name: 'The fleet lands: the island holds' },
		{
			id: 'eh-ashLost',
			group: 'Emberholm · Ashfleet',
			name: 'The fleet lands and wins: cities lost'
		},
		{
			id: 'eh-ashGrow',
			group: 'Emberholm · Ashfleet',
			name: 'Story: a track, a metropolis, guards'
		},
		{ id: 'eh-tideMain', group: 'Emberholm · Tidewild', name: 'New Shores: your turn, ships out' },
		{ id: 'eh-tidePick', group: 'Emberholm · Tidewild', name: 'A vein pays: pick your goods' },
		{ id: 'eh-tideFog', group: 'Emberholm · Tidewild', name: 'Fogbound: mist on the sea' },
		{ id: 'eh-tideSix', group: 'Emberholm · Tidewild', name: 'Six players: the Archipelago' },
		{
			id: 'eh-tideAsh',
			group: 'Emberholm · Tidewild',
			name: 'With Ashfleet: guards and ships'
		},
		{ id: 'eh-tideWeavers', group: 'Emberholm · Tidewild', name: "Weavers' Isles: cloth woven" },
		{ id: 'eh-tideKin', group: 'Emberholm · Tidewild', name: 'Lost Kin: kin home, more adrift' },
		{ id: 'eh-tideWorks', group: 'Emberholm · Tidewild', name: 'Great Works: beside the works' },
		{ id: 'eh-tideKeeps', group: 'Emberholm · Tidewild', name: 'Wolf Keeps: a keep to raid' },
		{ id: 'look-quayside', group: 'Looks', name: 'Quayside, skinned (Lantern quay, rims)' },
		{ id: 'look-sandstone', group: 'Looks', name: 'Quayside, free Sandstone board' },
		{ id: 'look-shallows', group: 'Looks', name: 'Emberholm, free Shallows island' },
		{ id: 'profile', group: 'Profile', name: 'Profile, well used' },
		{ id: 'profile-new', group: 'Profile', name: 'Profile, first visit' },
		{ id: 'profile-achievements', group: 'Profile', name: 'Profile, achievements' },
		{ id: 'profile-looks-quayside', group: 'Profile', name: 'Profile, collection (Quayside)' },
		{ id: 'profile-looks-marchwall', group: 'Profile', name: 'Profile, collection (Marchwall)' },
		{ id: 'profile-edit', group: 'Profile', name: 'Profile, edit' },
		{ id: 'rules-quayside', group: 'Rules', name: 'Quayside rules page' },
		{ id: 'rules-emberholm', group: 'Rules', name: 'Emberholm rules page' },
		{ id: 'store', group: 'Store', name: 'Shop' },
		{ id: 'store-guest', group: 'Store', name: 'Shop, signed out' },
		{ id: 'store-item', group: 'Store', name: 'Shop, an item up close' },
		{ id: 'store-short', group: 'Store', name: 'Shop, not enough coins' },
		{ id: 'store-pack', group: 'Store', name: 'Shop, a pack you own' },
		{ id: 'store-closeups', group: 'Store', name: 'Every look up close' },
		{ id: 'account-signin', group: 'Account', name: 'Sign in' },
		{ id: 'account-code', group: 'Account', name: 'Entering the code' },
		{ id: 'account-owned', group: 'Account', name: 'Signed in, with purchases' },
		{ id: 'account-checkout', group: 'Account', name: 'Back from checkout' },
		{ id: 'network-good', group: 'Network test', name: 'All good' },
		{ id: 'network-poor', group: 'Network test', name: 'Strict router' }
	];

	const current = $derived(page.url.searchParams.get('s'));
	/** `?bare=1`: no prototype toolbar, for pictures of a table (`scripts/shop-shots.ts`). */
	const bare = $derived(page.url.searchParams.get('bare') === '1');
	/** `?skin=<id>`: a sample table wearing a look as if owned. */
	const wornBy = (game: GameId, seats: number) => {
		const ids = page.url.searchParams.getAll('skin');
		return ids.length
			? resolveLooks(game, seats, [], [], { ids, items: ids.map((id) => itemOf(skinById(id)!)) })
			: undefined;
	};
	const index = $derived(SCREENS.findIndex((s) => s.id === current));
	const screen = $derived(SCREENS[index]);
	/** What just happened arrives a moment after the table, so its story plays. */
	const TOLD = ['co-reveal', 'co-conflicts'];
	const CO_TOLD: Record<string, ColossiState> = {
		reveal: 'seven',
		conflicts: 'war',
		ending: 'finishedSeven'
	};
	async function colossiScreen(id: string) {
		const done = await colossiRoom(CO_TOLD[id] ?? (id as ColossiState));
		if (!(id in CO_TOLD)) return { done, before: done };
		return { done, before: id === 'ending' ? beforeScoring(done) : await beforeTelling(done) };
	}
	let counted = $state(false);
	$effect(() => {
		counted = false;
		if (!screen.id.endsWith('-ending') && !TOLD.includes(screen.id)) return;
		const t = setTimeout(() => (counted = true), 1200);
		return () => clearTimeout(t);
	});
	const go = (i: number) => goto(`/design?s=${SCREENS[(i + SCREENS.length) % SCREENS.length].id}`);
	const groups = $derived([...new Set(SCREENS.map((s) => s.group))]);

	function keys(e: KeyboardEvent) {
		if (!screen || (e.target as HTMLElement)?.closest('input, dialog, [role=toolbar]')) return;
		if (e.key === 'ArrowRight') go(index + 1);
		if (e.key === 'ArrowLeft') go(index - 1);
		if (e.key === 'Escape') goto('/design');
	}

	// The kept-updates screen turns the setting on while it shows (not saved).
	$effect(() => {
		if (!current?.endsWith('-news')) return;
		const was = untrack(() => prefs.keepNews);
		untrack(() => (prefs.keepNews = true));
		return () => (prefs.keepNews = was);
	});

	// Interactive bits of the lobby screens.
	let lobbyGame = $state<GameId>('quayside');
	let lobbySeatsCount = $state(4);
	let lobbyConfig = $state<Record<string, unknown>>({});
	let lobbyCount = $state(1);
	let lobbyLocked = $state(false);
	let lobbyPassword = $state<string | null>(null);
	$effect(() => {
		if (current === 'lobby-options') {
			lobbyGame = 'emberholm';
			lobbySeatsCount = 4;
			lobbyConfig = { ashfleet: true, tidewild: 'newShores' };
			lobbyCount = 2;
		} else if (current === 'lobby-practice') {
			lobbyGame = 'briarwood';
			lobbySeatsCount = 4;
			lobbyConfig = { ...gameInfo('briarwood')!.defaultConfig };
			lobbyCount = 4;
		} else {
			lobbyGame = 'quayside';
			lobbySeatsCount = 4;
			lobbyConfig = {};
			lobbyCount =
				current === 'lobby-full'
					? 4
					: current === 'lobby-guest' || current === 'lobby-private'
						? 3
						: 2;
		}
		lobbyPassword = current === 'lobby-private' ? 'k7qx-m2pd-hw' : null;
		lobbyLocked = false;
	});
	const lobbyInfo = $derived(gameInfo(lobbyGame)!);
	const lobbyExpansions = $derived(
		expansionsOf(lobbyInfo, lobbyConfig).map((x) => expansionLabel(x, lobbyConfig))
	);
	let card = $state<number | null>(null);
	$effect(() => {
		card = current === 'lobby-card' ? 1 : null;
	});
	let designProfile = $state({ ...PROFILES[0]! });

	// Gallery state.
	let seg = $state<'one' | 'two' | 'three'>('two');
	let sheet = $state(false);
	const surfaces = ['bg', 'surface', 'surface-2', 'sunken', 'line', 'line-strong'];
	const inks = [
		['ink', 'bg'],
		['ink-soft', 'bg'],
		['ink-faint', 'surface'],
		['accent', 'surface'],
		['accent-ink', 'accent'],
		['danger', 'surface'],
		['good', 'surface'],
		['warn', 'surface'],
		['on-table', 'table'],
		['on-table-soft', 'table'],
		['on-table-hot', 'table']
	];

	// Contrast ratios, computed from the live tokens (so they follow the theme).
	let ratios = $state<Record<string, number>>({});
	function rgb(v: string): number[] {
		const el = document.createElement('div');
		el.style.color = v;
		document.body.append(el);
		const m = getComputedStyle(el)
			.color.match(/[\d.]+/g)!
			.map(Number);
		el.remove();
		return m.slice(0, 3);
	}
	function lum([r, g, b]: number[]) {
		const f = (c: number) => ((c /= 255) <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
		return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
	}
	function ratio(fg: string, bg: string) {
		const [a, b] = [lum(rgb(`var(--${fg})`)), lum(rgb(`var(--${bg})`))].sort((x, y) => y - x);
		return Math.round(((a + 0.05) / (b + 0.05)) * 10) / 10;
	}
	function measure() {
		const r: Record<string, number> = {};
		for (const [fg, bg] of inks) r[`${fg}/${bg}`] = ratio(fg, bg);
		for (let s = 0; s < 8; s++) {
			r[`on-seat-${s}/seat-${s}`] = ratio(`on-seat-${s}`, `seat-${s}`);
			r[`seat-${s}/table`] = ratio(`seat-${s}`, 'table');
		}
		ratios = r;
	}
	onMount(() => {
		if (screen) return;
		measure();
		const mq = matchMedia('(prefers-color-scheme: dark)');
		mq.addEventListener('change', measure);
		const obs = new MutationObserver(measure);
		obs.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
		return () => {
			mq.removeEventListener('change', measure);
			obs.disconnect();
		};
	});
	const grade = (r: number | undefined, min = 4.5) =>
		r === undefined ? '' : r >= min ? 'text-good' : 'text-danger';
</script>

<svelte:window onkeydown={keys} />
<svelte:head>
	<title>{screen ? `${screen.name} · ` : ''}Design · Agora</title>
	<meta name="robots" content="noindex" />
</svelte:head>

{#if screen}
	{#key screen.id}
		{#if screen.id === 'landing' || screen.id === 'resume'}
			<Home
				games={SHELF}
				ongoing={screen.id === 'resume'
					? [
							{ code: 'K7QXM', game: 'emberholm' },
							{ code: 'P4RTY', game: 'quayside', practice: true }
						]
					: []}
				home="/design"
				onJoin={() => goto('/design?s=invited')}
				onHost={() => goto('/design?s=lobby-host')}
				onPractice={() => goto('/design?s=lobby-practice')}
				onForget={() => toast('Forgotten (prototype)')}
			/>
		{:else if screen.id.startsWith('invited')}
			{@const eh = gameInfo('emberholm')!}
			<Invite
				code="K7QXM"
				status={screen.id === 'invited-loading'
					? 'loading'
					: screen.id === 'invited-missing'
						? 'not-found'
						: 'ready'}
				game={screen.id === 'invited'
					? {
							id: 'quayside',
							name: 'Quayside',
							blurb: games()[0].blurb,
							time: gameTime(games()[0].minutes),
							details: '4 players · six years of trading',
							expansions: [],
							rules: '/rules?game=quayside',
							hostName: 'Rita',
							seated: 2,
							seats: 4,
							started: false,
							full: false,
							locked: false,
							private: false
						}
					: screen.id === 'invited-code'
						? {
								id: 'emberholm',
								name: eh.name,
								blurb: eh.blurb,
								time: gameTime(eh.minutes),
								details: '4 players · raiders and guards, first to 13',
								expansions: ['Ashfleet'],
								rules: '/rules?game=emberholm&expansion=ashfleet',
								hostName: 'Rita',
								seated: 2,
								seats: 4,
								started: false,
								full: false,
								locked: false,
								private: true
							}
						: null}
				needsPassword={screen.id === 'invited-code'}
				home="/design"
				onRetry={() => goto('/design?s=invited')}
				onJoin={() => goto('/design?s=lobby-guest')}
			/>
		{:else if screen.id.startsWith('lobby-')}
			{@const isPractice = screen.id === 'lobby-practice'}
			<Lobby
				code="K7QXM"
				invite="https://agora.example/join?code=K7QXM{lobbyPassword ? `#pw=${lobbyPassword}` : ''}"
				game={{ id: lobbyInfo.id, name: lobbyInfo.name, blurb: lobbyInfo.blurb }}
				info={lobbyInfo}
				games={games()}
				config={lobbyConfig}
				expansions={lobbyExpansions}
				details={`${lobbySeatsCount} ${lobbySeatsCount === 1 ? 'player' : 'players'} · ${lobbyInfo.describe(lobbyConfig, lobbySeatsCount)}`}
				seats={lobbySeatsCount}
				practice={isPractice}
				rulesUrl="/rules?game={lobbyInfo.id}"
				onPlayer={(seat) => (card = seat)}
				players={screen.id === 'lobby-guest'
					? lobbySeats(lobbyCount).map((p) => ({ ...p, you: p.seat === 1, host: p.seat === 0 }))
					: isPractice
						? lobbySeats(lobbyCount).map((p) => ({ ...p, bot: p.seat > 0 }))
						: lobbySeats(lobbyCount)}
				isHost={screen.id !== 'lobby-guest'}
				connecting={screen.id === 'lobby-connecting' ? 'Opening the table' : null}
				isPrivate={!!lobbyPassword}
				password={lobbyPassword}
				locked={lobbyLocked}
				onLock={(on) => (lobbyLocked = on)}
				onPassword={(pw) => (lobbyPassword = pw)}
				onRename={(n) => toast(`Renamed to ${n} (prototype)`)}
				onConfigure={(patch) => {
					if (patch.game && patch.game !== lobbyGame) {
						const next = gameInfo(patch.game)!;
						lobbyGame = next.id;
						lobbyConfig = { ...next.defaultConfig };
						lobbySeatsCount = next.defaultSeats ?? next.seats[1];
						if (isPractice) lobbyCount = lobbySeatsCount;
						else lobbyCount = Math.min(lobbyCount, lobbySeatsCount);
						return;
					}
					if (patch.config) lobbyConfig = patch.config;
					if (patch.seats) {
						lobbySeatsCount = patch.seats;
						if (isPractice) lobbyCount = lobbySeatsCount;
						else lobbyCount = Math.min(lobbyCount, lobbySeatsCount);
					}
				}}
				onRemove={(seat) => {
					lobbyCount = Math.max(1, lobbyCount - 1);
					toast(`Seat ${seat + 1} removed (prototype)`);
				}}
				onAddBot={() => (lobbyCount = Math.min(lobbySeatsCount, lobbyCount + 1))}
				onFillBots={() => (lobbyCount = lobbySeatsCount)}
				onStart={() => goto('/design?s=game-passing')}
				home="/design"
			>
				{#snippet look()}
					{#if !isPractice}
						<LookPicker
							game={lobbyInfo.id}
							seat={screen.id === 'lobby-guest' ? 1 : 0}
							creator={screen.id !== 'lobby-guest'}
							owned={ME.items}
							store="/design?s=store"
							prices={COIN_PRICES}
						/>
					{/if}
				{/snippet}
			</Lobby>
			{#if card !== null}
				<PlayerCard
					bind:open={() => card !== null, (v) => !v && (card = null)}
					seat={card}
					profile={PROFILES[card]!}
					bot={card === 2}
					you={card === 0}
				/>
			{/if}
		{:else if screen.id.startsWith('profile')}
			<Profile
				profile={screen.id === 'profile-new'
					? { name: '', avatar: '5.0.2.21.1', title: '', motto: '', pins: [] }
					: designProfile}
				games={games()}
				history={screen.id === 'profile-new' ? [] : HISTORY}
				earned={screen.id === 'profile-new'
					? []
					: earnedFrom(
							HISTORY,
							games().map((g) => g.id)
						)}
				tab={screen.id.startsWith('profile-looks')
					? 'looks'
					: screen.id === 'profile-achievements'
						? 'achievements'
						: screen.id === 'profile-edit'
							? 'edit'
							: 'overview'}
				lookGame={screen.id === 'profile-looks-quayside'
					? 'quayside'
					: screen.id === 'profile-looks-marchwall'
						? 'marchwall'
						: undefined}
				owned={ME.items}
				store="/design?s=store"
				prices={COIN_PRICES}
				onChange={(c) => (designProfile = { ...designProfile, ...c })}
				home="/design"
			/>
		{:else if screen.id === 'audit-icons'}
			<IconAudit />
		{:else if screen.id === 'audit-avatars'}
			<AvatarOptions />
		{:else if screen.id.startsWith('rules-')}
			{#await GAME_RULES[screen.id.slice(6) as GameId]() then body}
				<Rules game={gameInfo(screen.id.slice(6))!} rules={body} home="/design" />
			{/await}
		{:else if screen.id === 'room-password'}
			<RoomProblem
				title="This table is private"
				body="Ask the host for the password, or for their invite link."
				password={{ value: '', retry: () => goto('/design?s=lobby-guest') }}
				home="/design"
			/>
		{:else if screen.id === 'room-kicked'}
			<RoomProblem
				title="You were voted off"
				body="The other players voted you off the table. A bot plays your seat now."
				home="/design"
			/>
		{:else if screen.id === 'qs-payout' || screen.id === 'qs-news'}
			{#await quaysidePayout() then r}
				<Replay before={r.before} after={r.after}>
					{#snippet table(rs)}
						<QuaysideTable
							{rs}
							act={async () => toast('In the prototype, moves go nowhere')}
							leave={() => goto('/design')}
							voteStall={async () => toast('Vote cast (prototype)', 'good')}
							home="/design"
						/>
					{/snippet}
				</Replay>
			{/await}
		{:else if screen.id.startsWith('qs-')}
			{#await quaysideRoom(screen.id.slice(3) as QuaysideState) then rs}
				<QuaysideTable
					{rs}
					act={async () => toast('In the prototype, moves go nowhere')}
					leave={() => goto('/design')}
					voteStall={async () => toast('Vote cast (prototype)', 'good')}
					home="/design"
				/>
			{/await}
		{:else if screen.id.startsWith('bw-beat-') || screen.id === 'bw-news'}
			{#await briarwoodBeat(screen.id === 'bw-news' ? 'battle' : (screen.id.slice(8) as Beat)) then r}
				<Replay before={r.before} after={r.after}>
					{#snippet table(rs)}
						<BriarwoodTable
							{rs}
							act={async () => toast('In the prototype, moves go nowhere')}
							leave={() => goto('/design')}
							voteStall={async () => toast('Vote cast (prototype)', 'good')}
							home="/design"
						/>
					{/snippet}
				</Replay>
			{/await}
		{:else if screen.id.startsWith('bw-confirm-') || screen.id === 'bw-pile'}
			{#await briarwoodRoom('marquise') then rs}
				<BriarwoodTable
					{rs}
					rehearse={screen.id.replace(/^bw-(confirm-)?/, '') as Rehearsal}
					act={async () => toast('In the prototype, moves go nowhere')}
					leave={() => goto('/design')}
					voteStall={async () => toast('Vote cast (prototype)', 'good')}
					home="/design"
				/>
			{/await}
		{:else if screen.id.startsWith('bw-')}
			{#await briarwoodRoom(screen.id.slice(3) as BriarwoodState) then rs}
				<BriarwoodTable
					{rs}
					act={async () => toast('In the prototype, moves go nowhere')}
					leave={() => goto('/design')}
					voteStall={async () => toast('Vote cast (prototype)', 'good')}
					home="/design"
				/>
			{/await}
		{:else if screen.id.startsWith('dw-beat-') || screen.id === 'dw-news'}
			{#await driftwakeBeat(dwBeat(screen.id)) then r}
				<Replay before={r.before} after={r.after}>
					{#snippet table(rs)}
						<DriftwakeTable
							{rs}
							act={async () => toast('In the prototype, moves go nowhere')}
							leave={() => goto('/design')}
							voteStall={async () => toast('Vote cast (prototype)', 'good')}
							home="/design"
						/>
					{/snippet}
				</Replay>
			{/await}
		{:else if (DW_REHEARSALS as string[]).includes(screen.id)}
			{@const r = screen.id.slice(3) as DwRehearsal}
			{#await driftwakeRoom(r === 'pick-part' ? 'buying' : r === 'terms' ? 'negotiate' : 'planning') then rs}
				<DriftwakeTable
					{rs}
					rehearse={r}
					act={async () => toast('In the prototype, moves go nowhere')}
					leave={() => goto('/design')}
					voteStall={async () => toast('Vote cast (prototype)', 'good')}
					home="/design"
				/>
			{/await}
		{:else if screen.id.startsWith('dw-')}
			{#await driftwakeRoom(screen.id.slice(3) as DriftwakeState) then rs}
				<DriftwakeTable
					{rs}
					act={async () => toast('In the prototype, moves go nowhere')}
					leave={() => goto('/design')}
					voteStall={async () => toast('Vote cast (prototype)', 'good')}
					home="/design"
				/>
			{/await}
		{:else if screen.id.startsWith('mw-')}
			{#await marchwallRoom(screen.id === 'mw-ending' ? 'finished' : (screen.id.slice(3) as MarchwallState)) then done}
				{@const rs = screen.id === 'mw-ending' && !counted ? beforeLastCount(done) : done}
				<MarchwallTable
					{rs}
					act={async () => toast('In the prototype, moves go nowhere')}
					leave={() => goto('/design')}
					voteStall={async () => toast('Vote cast (prototype)', 'good')}
					skins={wornBy('marchwall', rs.room?.seats ?? 3)}
					home="/design"
				/>
			{/await}
		{:else if screen.id.startsWith('ml-')}
			{#await mainlineRoom(screen.id === 'ml-ending' ? 'finished' : (screen.id.slice(3) as MainlineState)) then done}
				{@const rs = screen.id === 'ml-ending' && !counted ? beforeScoring(done) : done}
				<MainlineTable
					{rs}
					act={async () => toast('In the prototype, moves go nowhere')}
					leave={() => goto('/design')}
					voteStall={async () => toast('Vote cast (prototype)', 'good')}
					home="/design"
				/>
			{/await}
		{:else if screen.id.startsWith('co-')}
			{#await colossiScreen(screen.id.slice(3)) then { done, before }}
				<ColossiTable
					rs={!counted ? before : done}
					act={async () => toast('In the prototype, moves go nowhere')}
					leave={() => goto('/design')}
					voteStall={async () => toast('Vote cast (prototype)', 'good')}
					home="/design"
				/>
			{/await}
		{:else if screen.id.startsWith('hg-turn-')}
			{#await hedgerowTurn(screen.id.slice(8) as HedgerowTurn) then [first, ...rest]}
				<Replay before={first} after={rest}>
					{#snippet table(rs)}
						<HedgerowTable
							{rs}
							act={async () => toast('In the prototype, moves go nowhere')}
							leave={() => goto('/design')}
							voteStall={async () => toast('Vote cast (prototype)', 'good')}
							home="/design"
						/>
					{/snippet}
				</Replay>
			{/await}
		{:else if screen.id.startsWith('hg-')}
			{@const told = {
				'hg-ending': 'finished',
				'hg-alone-ending': 'aloneLost',
				'hg-survey-ending': 'late'
			}[screen.id]}
			{#await hedgerowRoom((told ?? screen.id.slice(3)) as HedgerowState) then done}
				{@const rs =
					told === 'late' && counted
						? afterSurvey(done)
						: told && told !== 'late' && !counted
							? beforeScoring(done)
							: done}
				<HedgerowTable
					{rs}
					act={async () => toast('In the prototype, moves go nowhere')}
					leave={() => goto('/design')}
					voteStall={async () => toast('Vote cast (prototype)', 'good')}
					home="/design"
				/>
			{/await}
		{:else if screen.id.startsWith('tp-')}
			{@const ends = screen.id === 'tp-ending'}
			{#await taproomRoom(ends ? 'finished' : (screen.id.slice(3) as TaproomState)) then done}
				{@const rs = ends && !counted ? beforeScoring(done) : done}
				<TaproomTable
					{rs}
					act={async () => toast('In the prototype, moves go nowhere')}
					leave={() => goto('/design')}
					voteStall={async () => toast('Vote cast (prototype)', 'good')}
					home="/design"
				/>
			{/await}
		{:else if screen.id === 'art-quayside'}
			<QuaysideLookBoard />
		{:else if screen.id === 'art-marchwall'}
			<MarchwallLookBoard skins={wornBy('marchwall', 3)} />
		{:else if screen.id === 'kit-table'}
			<KitPreview />
		{:else if ['eh-produce', 'eh-news', 'eh-theft', 'eh-turn'].includes(screen.id)}
			{#await emberholmHappens(screen.id.slice(3) as 'produce' | 'news' | 'theft' | 'turn') then r}
				<Replay before={r.before} after={r.after}>
					{#snippet table(rs)}
						<EmberholmTable
							{rs}
							act={async () => toast('In the prototype, moves go nowhere')}
							leave={() => goto('/design')}
							voteStall={async () => toast('Vote cast (prototype)', 'good')}
							home="/design"
						/>
					{/snippet}
				</Replay>
			{/await}
		{:else if ['eh-ashHeld', 'eh-ashLost', 'eh-build', 'eh-ashGrow'].includes(screen.id)}
			{#await screen.id === 'eh-build' || screen.id === 'eh-ashGrow' ? emberholmBuilds(screen.id === 'eh-build' ? 'build' : 'ashGrow') : emberholmLanding(screen.id === 'eh-ashHeld' ? 'ashHeld' : 'ashLost') then r}
				<Replay before={r.before} after={r.after}>
					{#snippet table(rs)}
						<EmberholmTable
							{rs}
							act={async () => toast('In the prototype, moves go nowhere')}
							leave={() => goto('/design')}
							voteStall={async () => toast('Vote cast (prototype)', 'good')}
							home="/design"
						/>
					{/snippet}
				</Replay>
			{/await}
		{:else if screen.id.startsWith('eh-')}
			{#await emberholmRoom(screen.id.slice(3) as EmberholmState) then rs}
				<EmberholmTable
					{rs}
					openCity={screen.id === 'eh-ashCity'}
					act={async () => toast('In the prototype, moves go nowhere')}
					leave={() => goto('/design')}
					voteStall={async () => toast('Vote cast (prototype)', 'good')}
					home="/design"
				/>
			{/await}
		{:else if screen.id.startsWith('look-')}
			{@const sk = LOOKS[screen.id]!}
			<div class="contents" style={sk.skins.room}>
				{#if sk.game === 'quayside'}
					{#await quaysideRoom('building') then rs}
						<QuaysideTable
							{rs}
							act={async () => toast('In the prototype, moves go nowhere')}
							leave={() => goto('/design')}
							voteStall={async () => {}}
							home="/design"
							skins={sk.skins}
						/>
					{/await}
				{:else}
					{#await emberholmRoom('main') then rs}
						<EmberholmTable
							{rs}
							act={async () => toast('In the prototype, moves go nowhere')}
							leave={() => goto('/design')}
							voteStall={async () => {}}
							home="/design"
							skins={sk.skins}
						/>
					{/await}
				{/if}
			</div>
		{:else if screen.id === 'store-closeups'}
			<main class="mx-auto grid w-full max-w-7xl gap-8 p-4">
				{#each SKINS.filter((s) => s.art) as s (s.id)}
					<section>
						<h2 class="mb-2 font-brand text-xl font-extrabold">
							{gameInfo(s.game)?.name} · {s.name}
						</h2>
						<div class="grid gap-3 md:grid-cols-3">
							{#each closeUpsOf(s.game, s.art, true) as c (c.id)}
								<figure class="overflow-hidden rounded-lg border-2 border-rule bg-surface">
									<CloseUpArt scene={c} alt={c.says} />
									<figcaption class="p-2 text-sm"><b>{c.label}.</b> {c.says}</figcaption>
								</figure>
							{/each}
						</div>
					</section>
				{/each}
			</main>
		{:else if screen.id.startsWith('store')}
			<AppHeader home="/design" />
			<Store
				prices={COIN_PRICES}
				bundles={BUNDLES}
				owned={screen.id === 'store-guest' ? [] : ME.items}
				balance={screen.id === 'store-guest' ? null : screen.id === 'store-short' ? 120 : ME.coins}
				open={screen.id === 'store-item' || screen.id === 'store-short'
					? 'marchwall-steampunk'
					: screen.id === 'store-pack'
						? 'marchwall-lowpoly'
						: null}
				onSpend={(i) => toast(`Bought ${i.name} (prototype)`, 'good')}
				onBuyCoins={(b) => toast(`Checkout for ${b.coins} coins opens at the merchant`)}
				onTry={(i) => toast(`A practice game in ${i.name} (prototype)`)}
			/>
		{:else if screen.id.startsWith('account-')}
			<AppHeader home="/design" />
			<Account
				status={screen.id === 'account-signin' || screen.id === 'account-code'
					? 'guest'
					: 'signed-in'}
				me={screen.id === 'account-signin' || screen.id === 'account-code' ? null : ME}
				codeFor={screen.id === 'account-code' ? 'ada@example.com' : undefined}
				checkout={screen.id === 'account-checkout' ? 'waiting' : null}
				store
				actions={{
					sendCode: async () => toast('Code sent (prototype)'),
					verifyCode: async () => toast('Signed in (prototype)', 'good'),
					passkey: async () => toast('Passkeys work on the real page'),
					addPasskey: async () => toast('Passkeys work on the real page'),
					signOut: async () => toast('Signed out (prototype)'),
					deleteAccount: async () => toast('Deleted (prototype)'),
					receipts: async () => toast('Receipts open at the merchant')
				}}
			/>
		{:else if screen.id.startsWith('network-')}
			<AppHeader home="/design" />
			<NetworkTest
				report={REPORTS[screen.id === 'network-good' ? 'good' : 'poor']}
				step={null}
				onRun={() => toast('The real test runs at /network')}
			/>
		{/if}
	{/key}

	{#if !bare}
		<nav
			class="fixed top-2 left-1/2 z-[90] flex -translate-x-1/2 items-center gap-1 rounded-full border border-line bg-surface p-1 text-sm text-ink shadow-float max-sm:hidden"
			aria-label="Prototype"
		>
			<button
				class="btn-icon size-9 rounded-full"
				onclick={() => go(index - 1)}
				aria-label="Previous screen"
			>
				<Icon name="back" size={16} />
			</button>
			<a href="/design" class="max-w-[48vw] truncate px-2 text-center text-xs sm:max-w-none">
				<span class="text-ink-soft tabular-nums">{index + 1}/{SCREENS.length}</span>
				{screen.name}
			</a>
			<button
				class="btn-icon size-9 rounded-full"
				onclick={() => go(index + 1)}
				aria-label="Next screen"
			>
				<Icon name="arrow-right" size={16} />
			</button>
		</nav>
	{/if}
{:else}
	<AppHeader links={[{ href: '/', label: 'App' }]} />
	<main class="mx-auto w-full max-w-5xl px-4 pb-20 sm:px-8">
		<p class="label">Design system</p>
		<h1 class="mt-2 text-3xl font-semibold sm:text-4xl">Agora, screen by screen</h1>
		<p class="mt-2 max-w-2xl leading-relaxed text-ink-soft">
			A clickable prototype of the core screens on made-up data, built from the same components the
			app runs. Open any screen, then step through with the arrow keys or the bar at the bottom.
		</p>

		<div class="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
			{#each groups as g (g)}
				<section class="panel p-4">
					<h2 class="px-1 font-semibold">{g}</h2>
					<ul class="mt-2">
						{#each SCREENS.filter((s) => s.group === g) as s (s.id)}
							<li>
								<a
									href="/design?s={s.id}"
									class="flex min-h-11 items-center justify-between gap-2 rounded-lg px-2 text-sm text-ink-soft hover:bg-surface-2 hover:text-ink"
								>
									{s.name}
									<Icon name="arrow-right" size={16} />
								</a>
							</li>
						{/each}
					</ul>
				</section>
			{/each}
		</div>

		<h2 class="mt-16 text-2xl font-semibold">Principles</h2>
		<ol class="mt-4 grid gap-4 text-sm leading-relaxed text-ink-soft sm:grid-cols-2">
			<li>
				<b class="text-ink">The game is the hero.</b> The frame is quiet cream and walnut; colour is kept
				for meaning: players, your turn, danger.
			</li>
			<li>
				<b class="text-ink">Players by colour and shape.</b> Every seat has both, so the table reads without
				colour vision.
			</li>
			<li>
				<b class="text-ink">One place for "what now".</b> The prompt bar sits above your own area in every
				game; your turn is the accent.
			</li>
			<li>
				<b class="text-ink">Each game owns its table.</b> No shared felt; skins change the table and card
				backs.
			</li>
			<li>
				<b class="text-ink">Two taps to a table.</b> Host or join from the home page; settings in one
				sheet.
			</li>
			<li>
				<b class="text-ink">Thumbs first.</b> Main actions at the bottom on phones, 44px targets, nothing
				hover-only.
			</li>
		</ol>

		<h2 class="mt-16 text-2xl font-semibold">Logo</h2>
		<div class="mt-4 flex flex-wrap items-end gap-8">
			<span class="text-4xl"><Logo /></span>
			<span class="text-xl"><Logo /></span>
			<span class="text-[64px] leading-none"><Logo markOnly /></span>
			<span class="text-[32px] leading-none"><Logo markOnly /></span>
			<span class="text-[16px] leading-none"><Logo markOnly /></span>
		</div>

		<h2 class="mt-16 text-2xl font-semibold">Colour</h2>
		<p class="mt-1 text-sm text-ink-soft">
			Contrast ratios are measured live in this theme. Text needs 4.5, large text and shapes 3.
		</p>
		<div class="mt-4 grid grid-cols-3 gap-3 sm:grid-cols-6">
			{#each surfaces as t (t)}
				<div>
					<div class="h-14 rounded-xl border border-line" style="background: var(--{t})"></div>
					<p class="mt-1.5 font-mono text-xs">{t}</p>
				</div>
			{/each}
		</div>
		<ul class="mt-6 grid gap-2 sm:grid-cols-2">
			{#each inks as [fg, bg] (fg)}
				<li
					class="flex items-center justify-between rounded-xl border border-line px-4 py-3"
					style="background: var(--{bg}); color: var(--{fg})"
				>
					<span class="font-medium">{fg} on {bg}</span>
					<span
						class="rounded-md bg-surface px-1.5 font-mono text-xs {grade(ratios[`${fg}/${bg}`])}"
					>
						{ratios[`${fg}/${bg}`] ?? '…'}
					</span>
				</li>
			{/each}
		</ul>

		<h2 class="mt-16 text-2xl font-semibold">Seats</h2>
		<p class="mt-1 text-sm text-ink-soft">One colour and one shape per seat, in every game.</p>
		<ul class="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
			{#each SHAPE_NAMES as shape, s (s)}
				<li class="panel flex items-center gap-3 p-3">
					<SeatChip
						seat={s}
						name={['Rita', 'Ada', 'Basil', 'Cleo', 'Dex', 'Edda', 'Finn', 'Gus'][s]}
					/>
					<div class="text-xs leading-snug">
						<p class="font-medium">Seat {s + 1} · {shape}</p>
						<p class="font-mono {grade(ratios[`on-seat-${s}/seat-${s}`], 3)}">
							label {ratios[`on-seat-${s}/seat-${s}`] ?? '…'}
						</p>
						<p class="font-mono {grade(ratios[`seat-${s}/table`], 3)}">
							on table {ratios[`seat-${s}/table`] ?? '…'}
						</p>
					</div>
				</li>
			{/each}
		</ul>
		<div class="mt-4 flex flex-wrap items-center gap-4">
			<SeatChip seat={0} name="Rita" size="lg" turn />
			<SeatChip seat={1} name="Ada" size="md" online={false} />
			<SeatChip seat={2} name="Basil" size="md" bot />
			<SeatChip seat={3} name="Cleo" size="sm" />
			<SeatChip seat={4} name="Dex" size="xs" />
			<span class="text-sm text-ink-soft">turn · away · bot · sizes</span>
		</div>

		<h2 class="mt-16 text-2xl font-semibold">Sound</h2>
		<p class="mt-1 text-sm text-ink-soft">
			Every pre-rendered effect and what a game makes of its events. Pack files are
			<code>static/sfx</code>; regenerate them with <code>just sfx</code>.
		</p>
		<SoundBoard />

		<h2 class="mt-16 text-2xl font-semibold">Buttons and inputs</h2>
		<div class="mt-4 flex flex-wrap items-center gap-2">
			<button class="btn-primary">Primary</button>
			<button class="btn-accent">Your move</button>
			<button class="btn-secondary">Secondary</button>
			<button class="btn-ghost">Ghost</button>
			<button class="btn-danger">Danger</button>
			<button class="btn-primary" disabled>Disabled</button>
			<button class="btn-icon" aria-label="Settings"><Icon name="settings" /></button>
		</div>
		<div class="mt-4 grid max-w-xl gap-3 sm:grid-cols-2">
			<input class="field" placeholder="A text field" />
			<Segmented
				options={[
					{ value: 'one', label: 'One' },
					{ value: 'two', label: 'Two' },
					{ value: 'three', label: 'Three' }
				]}
				bind:value={seg}
				label="Example"
			/>
		</div>
		<div class="mt-4 flex flex-wrap gap-2">
			<button class="btn-secondary" onclick={() => (sheet = true)}>Open a sheet</button>
			<button class="btn-secondary" onclick={() => toast('Invite link copied', 'good')}>
				Toast
			</button>
			<button class="btn-secondary" onclick={() => toast('That move could not be sent.', 'warn')}>
				Warning toast
			</button>
		</div>
		<div class="mt-6 max-w-md">
			<RoomCode code="K7QXM" invite="https://agora.example/?join=K7QXM" />
		</div>
	</main>

	<Sheet
		bind:open={sheet}
		title="A sheet"
		lead="Bottom sheet on phones, a dialog on wider screens."
	>
		<p class="text-sm text-ink-soft">Content goes here.</p>
		<button class="btn-primary mt-4 w-full" onclick={() => (sheet = false)}>Done</button>
	</Sheet>
{/if}
