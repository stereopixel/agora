/**
 * Every music track the site ships, all CC0 (public domain): what it is called, who wrote it, where
 * it came from. `web/scripts/sfx/music.ts` builds `static/music/<id>.mp3` from it; `music.ts` says
 * which game plays what.
 */
export interface Source {
	title: string;
	by: string;
	/** The page it was offered on, with its licence. */
	page: string;
	/** The original file, and the start of its SHA-256. */
	url: string;
	sha: string;
	/** A short loop: how many times to play it through (it then fades out). */
	times?: number;
}

export const TRACKS = {
	observing: {
		title: 'Observing the Star',
		by: 'yd',
		page: 'https://opengameart.org/content/another-space-background-track',
		url: 'https://opengameart.org/sites/default/files/ObservingTheStar.ogg',
		sha: 'd208059cbe7b2115'
	},
	outthere: {
		title: 'Out There',
		by: 'yd',
		page: 'https://opengameart.org/content/space-music-out-there',
		url: 'https://opengameart.org/sites/default/files/OutThere.ogg',
		sha: '6e02a32d963b8406'
	},
	deadship: {
		title: 'My Very Own Dead Ship',
		by: 'yd',
		page: 'https://opengameart.org/content/background-space-track',
		url: 'https://opengameart.org/sites/default/files/MyVeryOwnDeadShip.ogg',
		sha: '08d572588e310672'
	},
	singularity: {
		title: 'Singularity',
		by: 'vitalezzz',
		page: 'https://opengameart.org/content/singularity-0',
		url: 'https://opengameart.org/sites/default/files/singularity_calm.mp3',
		sha: '73f5628439c4ebb2'
	},
	gravity: {
		title: 'Gravity Turn',
		by: 'vitalezzz',
		page: 'https://opengameart.org/content/gravity-turn',
		url: 'https://opengameart.org/sites/default/files/gravity_turn_calm_4.mp3',
		sha: '615c9fc49f16bdec'
	},
	pondering: {
		title: 'Pondering the Cosmos',
		by: 'Ruskerdax',
		page: 'https://opengameart.org/content/pondering-the-cosmos',
		url: 'https://opengameart.org/sites/default/files/Ruskerdax%20-%20Pondering%20the%20Cosmos_0.mp3',
		sha: 'a4aec454a7ad452e'
	},
	universe: {
		title: 'Through the Universe',
		by: 'vitalezzz',
		page: 'https://opengameart.org/content/through-the-universe',
		url: 'https://opengameart.org/sites/default/files/throughtheuniverse_2.mp3',
		sha: 'c93c8b5af8fc7a47'
	},
	merchants: {
		title: 'Merchants and Sea Salt',
		by: 'NBJDLukasAbsolute',
		page: 'https://opengameart.org/content/merchants-and-sea-salt',
		url: 'https://opengameart.org/sites/default/files/merchants_and_sea_salt.wav',
		sha: '9b8a68253409073d'
	},
	seaside: {
		title: 'Seaside Village',
		by: 'KarateStudios',
		page: 'https://opengameart.org/content/seaside-village',
		url: 'https://opengameart.org/sites/default/files/Sea%20side%20Village.mp3',
		sha: '5cb5ed6701ec4621',
		times: 2
	},
	cruise: {
		title: 'Cruise',
		by: 'SpringySpringo',
		page: 'https://opengameart.org/content/cruise-0',
		url: 'https://opengameart.org/sites/default/files/cruise.mp3',
		sha: '0c900f0b7814d3d6'
	},
	barque: {
		title: 'Barque sur le lac',
		by: 'Loyalty Freak Music',
		page: 'https://opengameart.org/content/barque-sur-le-lac',
		url: 'https://opengameart.org/sites/default/files/Komiku_-_04_-_Barque_sur_le_lac.mp3',
		sha: 'b6e80f2dffba95a8'
	},
	seasong: {
		title: 'Song of the Sea',
		by: 'Kistol',
		page: 'https://opengameart.org/content/song-of-the-sea',
		url: 'https://opengameart.org/sites/default/files/song_of_the_sea.ogg',
		sha: '6c38b73c0f10770b'
	},
	market: {
		title: 'Market Day',
		by: 'RandomMind',
		page: 'https://opengameart.org/content/medieval-market-day',
		url: 'https://opengameart.org/sites/default/files/Market_Day.mp3',
		sha: '2ee59b8898adae04'
	},
	inn: {
		title: 'The Old Tower Inn',
		by: 'RandomMind',
		page: 'https://opengameart.org/content/medieval-the-old-tower-inn',
		url: 'https://opengameart.org/sites/default/files/The_Old_Tower_Inn.mp3',
		sha: '3fe4070015b880b5'
	},
	feast: {
		title: "King's Feast",
		by: 'RandomMind',
		page: 'https://opengameart.org/content/medieval-kings-feast',
		url: 'https://opengameart.org/sites/default/files/Kings_Feast.mp3',
		sha: '62be996d03d996fb'
	},
	rejoicing: {
		title: 'Rejoicing',
		by: 'RandomMind',
		page: 'https://opengameart.org/content/medieval-rejoicing',
		url: 'https://opengameart.org/sites/default/files/Rejoicing.mp3',
		sha: '00c08c2c7f1bab47'
	},
	tavern: {
		title: 'Tavern',
		by: 'yd',
		page: 'https://opengameart.org/content/tavern-0',
		url: 'https://opengameart.org/sites/default/files/Tavern.ogg',
		sha: 'd8171fc382bce5ea',
		times: 2
	},
	pub: {
		title: 'Crowded Pub',
		by: 'Bobjt',
		page: 'https://opengameart.org/content/crowded-pub',
		url: 'https://opengameart.org/sites/default/files/crowded_pub_2025_1.ogg',
		sha: '88274c54a2bbcba7',
		times: 3
	},
	bard: {
		title: "The Bard's Tale",
		by: 'RandomMind',
		page: 'https://opengameart.org/content/medieval-the-bards-tale',
		url: 'https://opengameart.org/sites/default/files/The_Bards_Tale.mp3',
		sha: '6e93e8e8215bea17'
	},
	minstrel: {
		title: 'Minstrel Dance',
		by: 'RandomMind',
		page: 'https://opengameart.org/content/medieval-minstrel-dance',
		url: 'https://opengameart.org/sites/default/files/Minstrel_Dance.mp3',
		sha: 'b01ff311b30a6cba'
	},
	harvest: {
		title: 'Harvest Season',
		by: 'RandomMind',
		page: 'https://opengameart.org/content/medieval-harvest-season',
		url: 'https://opengameart.org/sites/default/files/harvestseason_1.mp3',
		sha: 'f9fc3eab787aa70b'
	},
	explore: {
		title: 'Exploration',
		by: 'RandomMind',
		page: 'https://opengameart.org/content/medieval-exploration',
		url: 'https://opengameart.org/sites/default/files/Exploration.mp3',
		sha: '7e412350d4f4a777'
	},
	grasslands: {
		title: 'Grasslands',
		by: 'DST',
		page: 'https://opengameart.org/content/grasslands-theme',
		url: 'https://opengameart.org/sites/default/files/DST-GrassLands.mp3',
		sha: '351a69f4da524d20'
	},
	dowland: {
		title: 'If My Complaints (Dowland, 1597)',
		by: 'Of Far Different Nature',
		page: 'https://opengameart.org/content/historic-renaissance-music-from-1597-if-my-complaints-could-passions-move-by-john-dowland',
		url: 'https://opengameart.org/sites/default/files/Of%20Far%20Different%20Nature%20x%20John%20Dowland%20-%20If%20my%20Complaints%20Could%20Passions%20Move.mp3',
		sha: 'd0e038bbc05df025'
	},
	lament: {
		title: "Lament for a Warrior's Soul",
		by: 'RandomMind',
		page: 'https://opengameart.org/content/fantasy-lament-for-a-warriors-soul',
		url: 'https://opengameart.org/sites/default/files/Lament_for_a_Warriors_Soul.mp3',
		sha: 'ae1b767e0162c7ca'
	},
	north: {
		title: 'Northumberland',
		by: 'Spring Spring',
		page: 'https://opengameart.org/content/northumberland',
		url: 'https://opengameart.org/sites/default/files/northumberland.mp3',
		sha: '93cecfd3492531d8'
	},
	chant: {
		title: 'Chant',
		by: 'christislord',
		page: 'https://opengameart.org/content/chant-instrumental',
		url: 'https://opengameart.org/sites/default/files/ChantInstrumental.mp3',
		sha: 'b3d099e4892711ac'
	},
	glade: {
		title: 'Beautiful Forest',
		by: 'nene',
		page: 'https://opengameart.org/content/beautiful-forest-orchestra',
		url: 'https://opengameart.org/sites/default/files/beautiful_forest_16bit_44.1khz_1.ogg',
		sha: 'affee8ea651ac18b',
		times: 2
	},
	field: {
		title: 'The Field of Dreams',
		by: 'pauliuw',
		page: 'https://opengameart.org/content/the-field-of-dreams',
		url: 'https://opengameart.org/sites/default/files/the_field_of_dreams.mp3',
		sha: '103a7032a49be7e8'
	},
	winged: {
		title: 'The Winged Forest',
		by: 'Tsorthan Grove',
		page: 'https://opengameart.org/content/the-winged-forest',
		url: 'https://opengameart.org/sites/default/files/the_winged_forest.mp3',
		sha: '5f06777a9b0f5047'
	},
	hope: {
		title: 'Forest of Hope',
		by: 'Tarush Singhal',
		page: 'https://opengameart.org/content/forest-of-hope',
		url: 'https://opengameart.org/sites/default/files/forest_of_hope.mp3',
		sha: 'c651fd81c85f8bd9'
	},
	faraway: {
		title: 'Faraway',
		by: 'obscure music',
		page: 'https://opengameart.org/content/faraway',
		url: 'https://opengameart.org/sites/default/files/Faraway.mp3',
		sha: '9ea86422aa94c6f9'
	},
	meadows: {
		title: 'Lost in the Meadows',
		by: 'HaelDB',
		page: 'https://opengameart.org/content/lost-in-the-meadows',
		url: 'https://opengameart.org/sites/default/files/lost%20in%20the%20meadows_0.flac',
		sha: '1b11acb81dc34b0c'
	},
	fire: {
		title: 'A Small Fire Will Do',
		by: 'Trex0n',
		page: 'https://opengameart.org/content/a-small-fire-will-do-calming-loop',
		url: 'https://opengameart.org/sites/default/files/mp3.mp3',
		sha: '79c47eca6e3039d0',
		times: 2
	}
} as const satisfies Record<string, Source>;
export type TrackId = keyof typeof TRACKS;
