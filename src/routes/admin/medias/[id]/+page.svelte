<script lang="ts">
	import { enhance } from '$app/forms';
	import { closeAfter } from '$components/admin/enhance';
	import Dialog from '$components/admin/Dialog.svelte';
	import Flash from '$components/admin/Flash.svelte';
	import PageHeader from '$components/admin/PageHeader.svelte';
	import Panel from '$components/admin/Panel.svelte';
	import StatusBadge from '$components/admin/StatusBadge.svelte';
	import { can } from '$lib/shared/permissions';
	import type { ActionData, PageData } from './$types';

	let { data, form }: { data: PageData; form: ActionData } = $props();

	const editable = $derived(can(data.user, 'media.write'));

	let confirmingDelete = $state(false);
	let deleteForm: HTMLFormElement | null = $state(null);

	/** Une date vers la valeur attendue par un champ `datetime-local`. */
	function dateTimeValue(value: Date | null): string {
		if (!value) return '';
		const date = new Date(value);
		const offset = date.getTimezoneOffset() * 60_000;
		return new Date(date.getTime() - offset).toISOString().slice(0, 16);
	}
</script>

<svelte:head><title>{data.item.title}, back-office</title></svelte:head>

<PageHeader
	title={data.item.title}
	breadcrumb={[{ label: 'Médiathèque', href: '/admin/medias' }]}
	description="{data.type.label}, adresse publique /medias/{data.item.slug}"
>
	{#snippet actions()}
		<StatusBadge status={data.item.status} />
	{/snippet}
</PageHeader>

<Flash message={form?.message} />

<form method="POST" action="?/save" use:enhance class="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
	<div class="flex min-w-0 flex-col gap-6">
		<Panel title="Contenu">
			<div class="flex flex-col gap-4">
				<label class="field">
					<span class="field-label">Titre</span>
					<input name="title" required value={data.item.title} disabled={!editable} class="input" />
				</label>

				<label class="field">
					<span class="field-label">Accroche</span>
					<span class="field-hint -mt-1 mb-1.5">
						Affichée sur la carte du média et dans les partages.
					</span>
					<textarea name="excerpt" rows="2" disabled={!editable} class="input"
						>{data.item.excerpt ?? ''}</textarea
					>
				</label>

				{#if data.type.hasBody}
					<label class="field">
						<span class="field-label">Corps de l'article</span>
						<span class="field-hint -mt-1 mb-1.5">
							Texte simple. Les sauts de ligne sont conservés, le HTML n'est pas interprété.
						</span>
						<textarea name="body" rows="16" disabled={!editable} class="input"
							>{data.item.body ?? ''}</textarea
						>
					</label>
				{/if}
			</div>
		</Panel>

		{#if data.type.fields.length > 0}
			<Panel title="Champs propres à {data.type.label.toLowerCase()}">
				<div class="flex flex-col gap-4">
					{#each data.type.fields as field (field.name)}
						<label class="field">
							<span class="field-label">
								{field.label}
								{#if field.required}<span class="field-required">*</span>{/if}
							</span>
							{#if field.help}<span class="field-hint -mt-1 mb-1.5">{field.help}</span>{/if}

							{#if field.type === 'textarea'}
								<textarea name="data.{field.name}" rows="6" disabled={!editable} class="input"
									>{field.value}</textarea
								>
							{:else}
								<input
									type={field.type === 'number' ? 'number' : field.type === 'url' ? 'url' : 'text'}
									name="data.{field.name}"
									value={field.value}
									disabled={!editable}
									class="input"
								/>
							{/if}
						</label>
					{/each}

					{#if data.item.kind === 'VIDEO'}
						<p class="field-hint">
							Hébergeurs acceptés : {data.providers.join(', ')}. L'adresse d'intégration est
							reconstruite par nos soins : aucun paramètre de suivi de l'adresse d'origine n'est
							conservé.
						</p>
					{/if}
				</div>
			</Panel>
		{/if}
	</div>

	<aside class="flex min-w-0 flex-col gap-6">
		<Panel title="Publication">
			<div class="flex flex-col gap-4">
				<label class="field">
					<span class="field-label">Date de publication</span>
					<span class="field-hint -mt-1 mb-1.5">
						Une date future programme la parution : le média apparaîtra de lui-même.
					</span>
					<input
						type="datetime-local"
						name="publishedAt"
						value={dateTimeValue(data.item.publishedAt)}
						disabled={!editable}
						class="input"
					/>
				</label>

				{#if editable}
					<button type="submit" class="btn btn-primary btn-full">Enregistrer</button>
				{/if}
			</div>

			{#snippet footer()}
				{#if can(data.user, 'media.publish')}
					{#if data.item.status === 'PUBLISHED' || data.item.status === 'SCHEDULED'}
						<button type="submit" formaction="?/unpublish" class="btn btn-ghost btn-full">
							Repasser en brouillon
						</button>
					{:else}
						<button type="submit" formaction="?/publish" class="btn btn-tonal btn-full">
							Publier
						</button>
						<p class="field-hint mt-2">
							Publier ne sauvegarde que la date : enregistrez d'abord vos modifications.
						</p>
					{/if}
				{/if}
			{/snippet}
		</Panel>

		<Panel title="Illustration">
			<div class="flex flex-col gap-4">
				<label class="field">
					<span class="field-label">Adresse de l'image</span>
					<input
						type="url"
						name="coverUrl"
						value={data.item.coverUrl ?? ''}
						disabled={!editable}
						class="input"
					/>
				</label>

				<label class="field">
					<span class="field-label">Description de l'image</span>
					<span class="field-hint -mt-1 mb-1.5">
						Lue par les lecteurs d'écran. Laissez vide si l'image est purement décorative.
					</span>
					<input name="coverAlt" value={data.item.coverAlt ?? ''} disabled={!editable} class="input" />
				</label>

				{#if data.item.coverUrl}
					<img
						src={data.item.coverUrl}
						alt={data.item.coverAlt ?? ''}
						class="rounded-panel w-full object-cover"
					/>
				{/if}
			</div>
		</Panel>

		<Panel title="Mots-clés">
			<label class="field">
				<span class="sr-only">Mots-clés</span>
				<span class="field-hint mb-1.5">Séparés par des virgules.</span>
				<input name="tags" value={data.item.tags} disabled={!editable} class="input" />
			</label>
		</Panel>
	</aside>
</form>

{#if can(data.user, 'media.delete')}
	<!--
		Hors du formulaire d edition, et en bas de page : la suppression ne se
		trouve pas sous la main pendant qu on redige, mais elle existe la ou on
		la cherche, sur la fiche elle-meme.
	-->
	<div class="border-ink/12 mt-6 flex flex-wrap items-center justify-between gap-3 border-t pt-6">
		<p class="text-muted text-sm">Supprimer ce média le retire aussi de la médiathèque publique.</p>
		<button type="button" onclick={() => (confirmingDelete = true)} class="btn btn-danger">
			Supprimer ce média
		</button>
	</div>

	<form
		bind:this={deleteForm}
		method="POST"
		action="?/delete"
		use:enhance={closeAfter(() => (confirmingDelete = false))}
		class="hidden"
	></form>

	<Dialog
		open={confirmingDelete}
		title="Supprimer ce média ?"
		onClose={() => (confirmingDelete = false)}
	>
		<p>
			« {data.item.title} » sera supprimé définitivement, y compris de la page publique /medias/{data
				.item.slug}. Rien n'est récupérable.
		</p>
		{#snippet footer()}
			<button type="button" onclick={() => (confirmingDelete = false)} class="btn btn-ghost">
				Annuler
			</button>
			<button type="button" onclick={() => deleteForm?.requestSubmit()} class="btn btn-danger">
				Supprimer définitivement
			</button>
		{/snippet}
	</Dialog>
{/if}
