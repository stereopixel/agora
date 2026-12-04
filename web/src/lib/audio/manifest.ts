/**
 * What a sound pack looks like on disk. `web/scripts/sfx/render.ts` writes `static/sfx/<pack>/`:
 * one sprite file per format (`<pack>.ogg`, `<pack>.mp3`) holding every sound back to back, and a
 * `manifest.json` saying where each starts. A pack is fetched once, when its game opens.
 */
export interface Sprite {
	/** Seconds from the start of the file. */
	start: number;
	/** Seconds long. */
	dur: number;
}

export interface Manifest {
	pack: string;
	/** Published file names by format, next to the manifest. */
	files: { ogg: string; mp3: string };
	sprites: Record<string, Sprite>;
}

export type Format = keyof Manifest['files'];

/** Where a pack's files are served. */
export const packUrl = (pack: string, file: string) => `/sfx/${pack}/${file}`;
