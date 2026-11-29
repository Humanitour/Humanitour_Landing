<script lang="ts">
	import Button from '$components/Button.svelte';
	import ResizingFrame from '$components/ResizingFrame.svelte';
	import { LINKS } from '$lib/shared/site';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();

	const slug = $derived(encodeURIComponent(data.survey.openformsSlug));
</script>

<svelte:head>
	<title>{data.survey.title}, répondre sur Humanitour</title>
	<!--
		Un questionnaire ouvert n'a pas a etre indexe : c'est la page de resultats
		qui merite d'etre trouvee, et un formulaire en tete de recherche attirerait
		des reponses hors du protocole d'echantillonnage.
	-->
	<meta name="robots" content="noindex" />
</svelte:head>

<div class="bg-cream">
	<div class="mx-auto max-w-3xl px-4 py-14 sm:px-6 sm:py-20">
		<header>
			<p class="text-muted text-sm font-semibold tracking-wide uppercase">Enquête en cours</p>
			<h1 class="enter mt-3 text-4xl sm:text-5xl">{data.survey.title}</h1>
			{#if data.survey.subtitle}
				<p class="measure enter mt-4 text-lg leading-relaxed" style="--enter-delay: 90ms">
					{data.survey.subtitle}
				</p>
			{/if}
		</header>

		<div class="mt-10">
			{#key slug}
				<ResizingFrame
					src="{LINKS.forms.href}/embed/{slug}"
					title="Questionnaire : {data.survey.title}"
					directUrl="{LINKS.forms.href}/f/{slug}"
				/>
			{/key}
		</div>

		<div class="mt-10">
			<Button href="/repondre" variant="outline">Autres enquêtes ouvertes</Button>
		</div>
	</div>
</div>
