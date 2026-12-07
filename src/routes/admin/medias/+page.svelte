<script lang="ts">
	import { enhance } from '$app/forms';
	import { closeAfter } from '$components/admin/enhance';
	import Dialog from '$components/admin/Dialog.svelte';
	import FilterBar from '$components/admin/FilterBar.svelte';
	import Flash from '$components/admin/Flash.svelte';
	import PageHeader from '$components/admin/PageHeader.svelte';
	import Panel from '$components/admin/Panel.svelte';
	import StatusBadge from '$components/admin/StatusBadge.svelte';
	import Table from '$components/admin/Table.svelte';
	import { formatDate } from '$lib/shared/format';
	import { can } from '$lib/shared/permissions';
	import type { ActionData, PageData } from './$types';

	let { data, form }: { data: PageData; form: ActionData } = $props();

	let creating = $state(false);
	let deleteTarget: { id: string; title: string } | null = $state(null);
	let deleteForm: HTMLFormElement | undefined = $state();

	const filtering = $derived(
		data.filters.search !== '' || data.filters.status !== null || data.filters.kind !== null
	);
</script>

<svelte:head><title>Médiathèque, back-office</title></svelte:head>

<PageHeader
	title="Médiathèque"
	description="Articles, reportages vidéo, podcasts et reprises de presse."
>
	{#snippet actions()}
		{#if can(data.user, 'media.write')}
			<button
				type="button"
				onclick={() => (creating = !creating)}
				aria-expanded={creating}
				class="btn {creating ? 'btn-ghost' : 'btn-primary'}"
			>
				{creating ? 'Annuler' : 'Nouveau média'}
			</button>
		{/if}
	{/snippet}
</PageHeader>

<Flash message={form?.message} />

{#if creating && can(data.user, 'media.write')}
	<div class="mb-6">
		<Panel title="Nouveau média">
			<form method="POST" action="?/create" use:enhance class="flex flex-wrap items-end gap-3">
				<label class="field flex-1 basis-56">
					<span class="field-label">Titre</span>
					<input name="title" required minlength="3" class="input" />
				</label>
				<label class="field">
					<span class="field-label">Nature</span>
					<select name="kind" class="input">
						{#each data.kinds as kind (kind.key)}
							<option value={kind.key}>{kind.label}</option>
						{/each}
					</select>
				</label>
				<button type="submit" class="btn btn-primary">Créer</button>
			</form>
		</Panel>
	</div>
{/if}

<FilterBar active={filtering}>
	<label class="field flex-1 basis-56">
		<span class="field-label">Rechercher</span>
		<input
			type="search"
			name="q"
			value={data.filters.search}
			placeholder="Titre, adresse ou chapô"
			class="input"
		/>
	</label>
	<label class="field">
		<span class="field-label">Nature</span>
		<select name="nature" class="input">
			<option value="">Toutes</option>
			{#each data.kinds as kind (kind.key)}
				<option value={kind.key} selected={data.filters.kind === kind.key}>{kind.label}</option>
			{/each}
		</select>
	</label>
	<label class="field">
		<span class="field-label">Statut</span>
		<select name="statut" class="input">
			<option value="">Tous</option>
			<option value="DRAFT" selected={data.filters.status === 'DRAFT'}>Brouillon</option>
			<option value="SCHEDULED" selected={data.filters.status === 'SCHEDULED'}>Programmé</option>
			<option value="PUBLISHED" selected={data.filters.status === 'PUBLISHED'}>Publié</option>
			<option value="ARCHIVED" selected={data.filters.status === 'ARCHIVED'}>Archivé</option>
		</select>
	</label>
</FilterBar>

<Table
	empty={data.items.length === 0}
	emptyTitle={filtering ? 'Aucun média ne correspond' : 'Médiathèque vide'}
	emptyDescription={filtering
		? 'Élargissez la recherche, ou changez la nature et le statut demandés.'
		: can(data.user, 'media.write')
			? 'Créez le premier avec « Nouveau média », en haut de la page.'
			: 'Les médias créés par l’équipe apparaîtront ici.'}
>
	{#snippet head()}
		<th scope="col" class="px-5 py-3 font-semibold">Titre</th>
		<th scope="col" class="px-3 py-3 font-semibold">Nature</th>
		<th scope="col" class="px-3 py-3 font-semibold">Statut</th>
		<th scope="col" class="px-5 py-3 text-right font-semibold">Actions</th>
	{/snippet}
	{#snippet body()}
		{#each data.items as item (item.id)}
			<tr class="border-ink/12 border-b last:border-0">
				<td class="px-5 py-3">
					<a href="/admin/medias/{item.id}" class="font-semibold hover:underline">
						{item.title}
					</a>
					<p class="text-muted mt-0.5 text-xs">
						/medias/{item.slug}
						{#if item.publishedAt}, {formatDate(item.publishedAt)}{/if}
						{#if item.author}, {item.author}{/if}
					</p>
				</td>
				<td class="px-3 py-3">{item.kindLabel}</td>
				<td class="px-3 py-3"><StatusBadge status={item.status} /></td>
				<td class="px-5 py-3">
					<div class="flex justify-end gap-2">
						<a href="/admin/medias/{item.id}" class="btn btn-tonal btn-sm">Modifier</a>
						{#if can(data.user, 'media.delete')}
							<button
								type="button"
								onclick={() => (deleteTarget = { id: item.id, title: item.title })}
								class="btn btn-danger btn-sm ml-2"
							>
								Supprimer
							</button>
						{/if}
					</div>
				</td>
			</tr>
		{/each}
	{/snippet}
</Table>

<form
	bind:this={deleteForm}
	method="POST"
	action="?/delete"
	use:enhance={closeAfter(() => (deleteTarget = null))}
	class="hidden"
>
	<input type="hidden" name="id" value={deleteTarget?.id ?? ''} />
</form>

<Dialog
	open={deleteTarget !== null}
	title="Supprimer ce média ?"
	onClose={() => (deleteTarget = null)}
>
	<p>
		« {deleteTarget?.title} » sera supprimé définitivement, y compris de la médiathèque publique.
	</p>
	{#snippet footer()}
		<button type="button" onclick={() => (deleteTarget = null)} class="btn btn-ghost">
			Annuler
		</button>
		<button type="button" onclick={() => deleteForm?.requestSubmit()} class="btn btn-danger">
			Supprimer
		</button>
	{/snippet}
</Dialog>
