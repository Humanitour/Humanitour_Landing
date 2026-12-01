<script lang="ts">
	import ContentBlocks from '$components/ContentBlocks.svelte';
	import { SITE } from '$lib/shared/site';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();
</script>

<svelte:head>
	<title>Participer | {SITE.name}</title>
	<meta
		name="description"
		content="Trois manières de participer à Humanitour : répondre aux sondages citoyens, soutenir la campagne HelloAsso ou rejoindre la communauté."
	/>
</svelte:head>

<ContentBlocks blocks={data.blocks} tokens={data.tokens} />
