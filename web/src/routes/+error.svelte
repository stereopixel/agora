<!-- Any page that doesn't exist (or isn't open on this site). -->
<script lang="ts">
	import { page } from '$app/state';
	import AppHeader from '#lib/design/AppHeader.svelte';
	import SiteFooter from '#lib/design/SiteFooter.svelte';
</script>

<svelte:head><title>Not found · Agora</title></svelte:head>

<div class="flex min-h-dvh flex-col">
	<AppHeader />
	<main class="mx-auto grid w-full max-w-md flex-1 place-items-center px-4 pb-24">
		<div class="w-full">
			<p class="label">{page.status}</p>
			<h1 class="mt-2 text-3xl font-semibold">
				{page.status === 404 ? 'Nothing here' : 'Something went wrong'}
			</h1>
			<p class="mt-2 leading-relaxed text-ink-soft">
				{page.status === 404
					? 'This page doesn’t exist. Start a table or join one from the home page.'
					: (page.error?.message ?? 'Try again in a moment.')}
			</p>
			<a class="btn-primary btn-lg mt-6 w-full" href="/">Go to the home page</a>
		</div>
	</main>
	<footer class="mx-auto w-full max-w-md px-4">
		<SiteFooter class="border-t border-line py-6" />
	</footer>
</div>
