<!-- The board's shared paint: the sea's gradient, the sheen over every hex, and the terrain textures. -->
<svelte:options namespace="svg" />

<defs>
	<radialGradient id="eh-sea" cx="50%" cy="45%" r="65%">
		<stop offset="0%" stop-color="var(--eh-sea)" />
		<stop offset="100%" stop-color="var(--eh-sea-2)" />
	</radialGradient>
	<!-- a sea that fills the stage: its edges are the colour behind the table, so nothing seams -->
	<radialGradient id="eh-sea-open" cx="50%" cy="50%" r="50%">
		<stop offset="0%" stop-color="var(--eh-sea)" />
		<stop offset="100%" stop-color="var(--eh-sea-2)" />
	</radialGradient>
	<!-- light from the top: a sheen over every hex -->
	<linearGradient id="eh-sheen" x1="0" y1="0" x2="0.35" y2="1">
		<stop offset="0%" stop-color="white" stop-opacity="0.16" />
		<stop offset="45%" stop-color="white" stop-opacity="0" />
		<stop offset="100%" stop-color="black" stop-opacity="0.14" />
	</linearGradient>
	<pattern id="eh-waves" width="1.3" height="0.8" patternUnits="userSpaceOnUse">
		<path
			d="M.1 .3q.13-.09.26 0t.26 0M.75 .7q.13-.09.26 0t.26 0"
			fill="none"
			stroke="white"
			stroke-opacity="0.09"
			stroke-width="0.03"
			stroke-linecap="round"
		/>
	</pattern>
	<!-- terrain textures, drawn over the terrain colour -->
	<pattern id="eh-tex-forest" width="0.44" height="0.4" patternUnits="userSpaceOnUse">
		<path d="M.04 .36l.09-.2.09.2zM.26 .16l.09-.2.09.2z" fill="black" fill-opacity="0.2" />
	</pattern>
	<pattern id="eh-tex-hills" width="0.36" height="0.24" patternUnits="userSpaceOnUse">
		<path
			d="M0 .12h.36M0 .24h.36M.09 0v.12M.27 .12v.12"
			stroke="black"
			stroke-opacity="0.16"
			stroke-width="0.02"
		/>
	</pattern>
	<pattern id="eh-tex-pasture" width="0.6" height="0.2" patternUnits="userSpaceOnUse">
		<path
			d="M0 .1q.15-.07.3 0t.3 0"
			fill="none"
			stroke="white"
			stroke-opacity="0.2"
			stroke-width="0.022"
		/>
	</pattern>
	<pattern
		id="eh-tex-fields"
		width="0.22"
		height="0.16"
		patternUnits="userSpaceOnUse"
		patternTransform="rotate(-30)"
	>
		<path
			d="M.03 .08h.16"
			stroke="black"
			stroke-opacity="0.16"
			stroke-width="0.035"
			stroke-linecap="round"
		/>
	</pattern>
	<pattern id="eh-tex-mountain" width="0.56" height="0.42" patternUnits="userSpaceOnUse">
		<path d="M.04 .38l.14-.26.14.26z" fill="black" fill-opacity="0.22" />
		<path d="M.18 .12l.14.26h-.14z" fill="black" fill-opacity="0.12" />
		<path d="M.34 .2l.1-.18.1.18z" fill="white" fill-opacity="0.2" />
	</pattern>
	<pattern id="eh-tex-desert" width="0.7" height="0.3" patternUnits="userSpaceOnUse">
		<path
			d="M.04 .12q.15-.1.3 0t.3 0M.2 .27q.1-.06.2 0"
			fill="none"
			stroke="black"
			stroke-opacity="0.14"
			stroke-width="0.025"
			stroke-linecap="round"
		/>
	</pattern>
	<pattern id="eh-tex-vein" width="0.5" height="0.44" patternUnits="userSpaceOnUse">
		<path
			d="M.06 .1l.03.06.06.03-.06.03-.03.06-.03-.06-.06-.03.06-.03zM.32 .3l.02.04.04.02-.04.02-.02.04-.02-.04-.04-.02.04-.02z"
			fill="var(--eh-vein-glint)"
			fill-opacity="0.55"
		/>
	</pattern>
	<pattern id="eh-tex-mist" width="0.9" height="0.36" patternUnits="userSpaceOnUse">
		<path
			d="M.05 .12q.2-.08.4 0t.4 0M.0 .3q.2-.08.4 0"
			fill="none"
			stroke="var(--eh-mist-2)"
			stroke-opacity="0.7"
			stroke-width="0.04"
			stroke-linecap="round"
		/>
	</pattern>
</defs>
