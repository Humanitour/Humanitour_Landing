<script lang="ts">
	import { onMount, untrack } from 'svelte';
	import { page } from '$app/state';
	import Footer from '$components/Footer.svelte';
	import Header from '$components/Header.svelte';
	import NoticeBanner from '$components/NoticeBanner.svelte';

	import { bannersFor, dismissKey, type Banner } from '$lib/shared/banners';

	let { data, children } = $props();

	// La fermeture reste dans le navigateur du visiteur, sans cookie.
	const STORE = 'dismissed-banners';
	let dismissed = $state<string[]>([]);
	/** Pages vues par annonce, pour celles qui sont limitees. */
	const SEEN = 'seen-banners';
	let seen = $state<Record<string, number>>({});
	let mounted = $state(false);

	onMount(() => {
		try {
			const stored: unknown = JSON.parse(localStorage.getItem(STORE) ?? '[]');
			if (Array.isArray(stored)) dismissed = stored;
			seen = { ...JSON.parse(localStorage.getItem(SEEN) ?? '{}') };
		} catch {
			// Stockage refuse ou illisible : les annonces se montrent.
		}
		mounted = true;
	});

	const pathname = $derived(page.url.pathname);

	// Une page vue de plus a chaque changement de chemin, apres lecture du stockage.
	$effect(() => {
		const path = pathname;
		if (!mounted) return;
		untrack(() => {
			const limited = bannersFor(data.banners, path).filter((banner) => banner.maxViews);
			if (limited.length === 0) return;
			for (const banner of limited) {
				const key = dismissKey(banner);
				seen[key] = (seen[key] ?? 0) + 1;
			}
			try {
				localStorage.setItem(SEEN, JSON.stringify(seen));
			} catch {
				// Le compte ne vaudra que pour cette visite.
			}
		});
	});

	const shown = $derived(
		bannersFor(data.banners, pathname).filter(
			(banner) =>
				!(banner.closable && dismissed.includes(dismissKey(banner))) &&
				!(banner.maxViews && (seen[dismissKey(banner)] ?? 0) > banner.maxViews)
		)
	);
	const at = (placement: Banner['placement']) =>
		shown.filter((banner) => banner.placement === placement);
	// L'encart flottant attend le montage : un encart deja ferme ne clignote pas.
	const corner = $derived(mounted ? at('corner') : []);

	function close(banner: Banner) {
		dismissed = [...dismissed, dismissKey(banner)];
		try {
			localStorage.setItem(STORE, JSON.stringify(dismissed));
		} catch {
			// La fermeture ne vaudra que pour cette visite.
		}
	}
</script>

<!-- Premier element focalisable de la page : il donne au clavier un moyen de
     sauter la navigation sans la traverser entree par entree. -->
<a
	href="#contenu"
	class="bg-ink text-paper rounded-pill sr-only px-5 py-3 font-semibold focus:not-sr-only focus:absolute focus:top-3 focus:left-3 focus:z-100"
>
	Aller au contenu
</a>

<div class="flex min-h-full flex-col">
	{#each at('top') as banner (banner.id)}
		<NoticeBanner {banner} onClose={() => close(banner)} />
	{/each}
	<Header />
	<main id="contenu" class="flex-1">
		{@render children()}
	</main>
	{#each at('bottom') as banner (banner.id)}
		<NoticeBanner {banner} onClose={() => close(banner)} />
	{/each}
	<Footer />
</div>

{#if corner.length}
	<div
		class="pointer-events-none fixed inset-x-3 bottom-3 z-40 flex max-h-[50dvh] flex-col gap-2 overflow-y-auto sm:left-auto sm:w-96"
	>
		{#each corner as banner (banner.id)}
			<NoticeBanner {banner} onClose={() => close(banner)} />
		{/each}
	</div>
{/if}
