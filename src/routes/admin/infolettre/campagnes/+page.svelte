<script lang="ts">
	import { enhance } from '$app/forms';
	import PageHeader from '$components/admin/PageHeader.svelte';
	import StatusBadge from '$components/admin/StatusBadge.svelte';
	import Table from '$components/admin/Table.svelte';
	import { formatCount, formatDate } from '$lib/shared/format';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();
</script>

<svelte:head><title>Campagnes, back-office</title></svelte:head>

<PageHeader
	title="Campagnes"
	breadcrumb={[{ label: 'Infolettre', href: '/admin/infolettre' }]}
	description="Ce que reçoivent les adresses confirmées. Une campagne diffusée ne se rattrape pas : envoyez-vous d'abord un essai."
>
	{#snippet actions()}
		{#if data.writable}
			<form method="POST" action="?/create" use:enhance>
				<button type="submit" class="btn btn-primary">Rédiger une campagne</button>
			</form>
		{/if}
	{/snippet}
</PageHeader>

<Table
	empty={data.campaigns.length === 0}
	emptyTitle="Aucune campagne pour l'instant"
	emptyDescription={data.writable
		? 'Commencez avec « Rédiger une campagne » : le texte s’écrit en Markdown, avec un aperçu du courriel.'
		: 'Les campagnes rédigées par l’équipe apparaîtront ici.'}
	minWidth="44rem"
>
	{#snippet head()}
		<th scope="col">Objet</th>
		<th scope="col">État</th>
		<th scope="col">Date</th>
		<th scope="col" class="text-right">Destinataires</th>
		<th scope="col" class="text-right">Remis</th>
		<th scope="col" class="text-right">Rejetés ou signalés</th>
	{/snippet}

	{#snippet body()}
		{#each data.campaigns as campaign (campaign.id)}
			<tr>
				<td>
					<a
						href="/admin/infolettre/campagnes/{campaign.id}"
						class="inline-flex min-h-11 items-center font-semibold underline decoration-2 underline-offset-2"
					>
						{campaign.subject}
					</a>
				</td>
				<td><StatusBadge status={campaign.status} /></td>
				<td class="text-muted">{formatDate(campaign.sentAt ?? campaign.updatedAt)}</td>
				<td class="tabular text-right">
					{campaign.status === 'DRAFT' ? '–' : formatCount(campaign.recipientCount)}
				</td>
				<td class="tabular text-right">
					{campaign.status === 'DRAFT' ? '–' : formatCount(campaign.deliveredCount)}
				</td>
				<td class="tabular text-right">
					{campaign.status === 'DRAFT'
						? '–'
						: formatCount(campaign.bouncedCount + campaign.complainedCount)}
				</td>
			</tr>
		{/each}
	{/snippet}
</Table>
