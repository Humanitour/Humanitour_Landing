<script lang="ts">
	import type { Snippet } from 'svelte';
	import { Tabs } from '@kotbo/ui';

	interface Tab {
		readonly id: string;
		readonly label: string;
		readonly panel: Snippet;
	}

	interface Props {
		label: string;
		tabs: readonly Tab[];
	}

	let { label, tabs }: Props = $props();
	let selected: string | undefined = $state(undefined);
	const activeId = $derived(selected ?? tabs[0]?.id ?? '');

	/**
	 * Reserve aux ecrans dont chaque onglet n existe qu avec JS (tableau de
	 * bord, editeur de contenu) : un onglet masque par `hidden` sort du flux
	 * sans JavaScript.
	 */
</script>

<Tabs
	{label}
	tabs={tabs.map(({ id, label }) => ({ id, label }))}
	active={activeId}
	onchange={(id) => (selected = id)}
	class="mb-5"
/>

{#each tabs as tab (tab.id)}
	<div role="tabpanel" aria-label={tab.label} hidden={activeId !== tab.id}>
		{@render tab.panel()}
	</div>
{/each}
