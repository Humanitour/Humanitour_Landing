<script lang="ts">
	import { ListGroup, ListRow } from '@kotbo/ui';
	import EmptyState from '$components/admin/EmptyState.svelte';
	import PageHeader from '$components/admin/PageHeader.svelte';
	import { formatDate } from '$lib/shared/format';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();

	const KIND_LABELS: Record<string, string> = {
		survey: 'Sondage',
		media: 'Média',
		user: 'Compte'
	};

	const count = $derived(data.results.length);
</script>

<svelte:head><title>Recherche, back-office</title></svelte:head>

<PageHeader
	title="Recherche"
	description="Sondages, médias et comptes. Vous ne voyez ici que ce que vos permissions vous laissent déjà consulter."
/>

<form method="GET" class="mb-6 flex flex-wrap items-end gap-3">
	<label class="field min-w-0 flex-1 basis-64">
		<span class="field-label">Votre recherche</span>
		<input
			type="search"
			name="q"
			value={data.query}
			placeholder="Un titre, une adresse publique, un nom, un courriel"
			class="input min-h-11"
		/>
	</label>
	<button type="submit" class="btn btn-primary min-h-11">Rechercher</button>
</form>

{#if data.query === ''}
	<EmptyState
		title="Que cherchez-vous ?"
		description="Saisissez un mot : la recherche porte sur les titres, les adresses publiques, les noms et les courriels."
	/>
{:else if count === 0}
	<EmptyState
		title="Aucun résultat"
		description="Rien ne correspond à « {data.query} » dans ce que vous pouvez consulter. Essayez un mot plus court ou une autre orthographe."
	/>
{:else}
	<div class="wrap-anywhere">
		<ListGroup title="{count} résultat{count > 1 ? 's affichés' : ' affiché'}">
			{#each data.results as result (result.kind + result.id)}
				<ListRow
					label={result.title}
					description={[
						KIND_LABELS[result.kind] ?? result.kind,
						result.subtitle,
						`modifié le ${formatDate(result.updatedAt)}`
					]
						.filter(Boolean)
						.join(' · ')}
					href={result.href}
				/>
			{/each}
		</ListGroup>
	</div>
{/if}
