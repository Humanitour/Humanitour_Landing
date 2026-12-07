<script lang="ts">
	import FilterBar from '$components/admin/FilterBar.svelte';
	import PageHeader from '$components/admin/PageHeader.svelte';
	import Table from '$components/admin/Table.svelte';
	import { formatDate } from '$lib/shared/format';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();

	const filtering = $derived(data.filters.search !== '' || data.filters.entity !== '');

	/**
	 * Le lien « plus anciennes » doit emporter les filtres actifs, sinon la page
	 * suivante revient sur le journal entier et la lecture repart de zero.
	 */
	const olderHref = $derived.by(() => {
		if (!data.nextCursor) return null;

		const parts = [`avant=${encodeURIComponent(data.nextCursor)}`];
		if (data.filters.search !== '') parts.push(`q=${encodeURIComponent(data.filters.search)}`);
		if (data.filters.entity !== '') parts.push(`objet=${encodeURIComponent(data.filters.entity)}`);

		return `?${parts.join('&')}`;
	});
</script>

<svelte:head><title>Journal, back-office</title></svelte:head>

<PageHeader
	title="Journal"
	description="Qui a publié quoi, et quand. Un institut qui reproche l'opacité aux autres doit pouvoir le dire."
/>

<FilterBar active={filtering}>
	<label class="field w-full sm:w-auto sm:flex-1">
		<span class="field-label">Rechercher</span>
		<input
			type="search"
			name="q"
			value={data.filters.search}
			placeholder="Action ou auteur"
			class="input"
		/>
	</label>
	<label class="field w-full sm:w-56">
		<span class="field-label">Objet</span>
		<select name="objet" class="input">
			<option value="">Tous</option>
			{#each data.entities as entity (entity)}
				<option value={entity} selected={data.filters.entity === entity}>{entity}</option>
			{/each}
		</select>
	</label>
</FilterBar>

<Table
	empty={data.events.length === 0}
	emptyTitle={filtering ? 'Aucune entrée ne correspond' : 'Journal vide'}
	emptyDescription={filtering
		? 'Élargissez la recherche ou changez l’objet demandé.'
		: 'Les actions du back-office apparaîtront ici.'}
	minWidth="44rem"
>
	{#snippet head()}
		<th scope="col">Date</th>
		<th scope="col">Auteur</th>
		<th scope="col">Action</th>
		<th scope="col">Objet</th>
	{/snippet}
	{#snippet body()}
		{#each data.events as event (event.id)}
			<tr class="align-top">
				<td class="text-muted whitespace-nowrap">{formatDate(event.createdAt)}</td>
				<td>{event.actor}</td>
				<td>
					<code class="bg-cream rounded px-1.5 py-0.5 text-xs">{event.action}</code>
				</td>
				<td class="max-w-md">
					<span>{event.entity}</span>
					{#if event.metadata !== '{}'}
						<span class="text-muted block font-mono text-xs break-all">{event.metadata}</span>
					{/if}
				</td>
			</tr>
		{/each}
	{/snippet}
</Table>

{#if olderHref}
	<div class="mt-4">
		<a href={olderHref} class="btn btn-tonal">Entrées plus anciennes</a>
	</div>
{/if}
