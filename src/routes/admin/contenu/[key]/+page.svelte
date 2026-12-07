<script lang="ts">
	import { untrack } from 'svelte';
	import { enhance } from '$app/forms';
	import EmptyState from '$components/admin/EmptyState.svelte';
	import FieldInput from '$components/admin/content/FieldInput.svelte';
	import Flash from '$components/admin/Flash.svelte';
	import PageHeader from '$components/admin/PageHeader.svelte';
	import Panel from '$components/admin/Panel.svelte';
	import StatusBadge from '$components/admin/StatusBadge.svelte';
	import { formatDate } from '$lib/shared/format';
	import { can } from '$lib/shared/permissions';
	import type { ActionData, PageData } from './$types';

	let { data, form }: { data: PageData; form: ActionData } = $props();

	const editable = $derived(can(data.user, 'content.write'));
	const publishable = $derived(can(data.user, 'content.publish'));

	/**
	 * La section dont on ouvre le catalogue d'ajout, ou `null` pour la fin de
	 * page. Ajouter une section la ou on la veut evite d'en poser une neuvieme
	 * en bas d'une page et de la remonter case par case.
	 */
	let addingAfter: string | null = $state(null);

	/** Confirmation de suppression, par section : rien ne s'efface au premier clic. */
	let confirming: string | null = $state(null);

	/* Les sections sont repliees ; une section ajoutee depuis l'arrivee sur
	   l'ecran s'ouvre, puisque c'est elle qu'on vient remplir. */
	const present = untrack(() => new Set(data.blocks.map((block) => block.id)));
</script>

<svelte:head><title>{data.page.label}, back-office</title></svelte:head>

<PageHeader
	title={data.page.label}
	breadcrumb={[{ label: 'Pages du site', href: '/admin/contenu' }]}
	description="Page publique : {data.page.href}"
>
	{#snippet actions()}
		{#if data.status}
			<StatusBadge status={data.status} />
		{/if}
		{#if publishable && data.status === 'PUBLISHED'}
			<form method="POST" action="?/unpublish" use:enhance>
				<button type="submit" class="btn btn-ghost">Dépublier</button>
			</form>
		{/if}
		{#if editable}
			<a href="/admin/contenu/{data.page.key.toLowerCase()}/edition" class="btn btn-tonal">
				Modifier sur la page
			</a>
		{/if}
		{#if publishable && data.status !== 'PUBLISHED'}
			<form method="POST" action="?/publish" use:enhance>
				<button type="submit" class="btn btn-primary">Publier</button>
			</form>
		{/if}
	{/snippet}
</PageHeader>

<Flash message={form?.message} />

{#snippet catalogue(after: string | null)}
	<!--
		Le catalogue des sections, range par famille. Chaque entree dit ce qu'elle
		fait : « Deux colonnes » ne se choisit pas sur son nom seul.
	-->
	<div class="flex flex-col gap-4">
		{#each data.blockLibrary as group (group.label)}
			<div>
				<p class="text-muted mb-2 text-xs font-semibold">{group.label}</p>
				<ul class="grid gap-2 sm:grid-cols-2">
					{#each group.types as type (type.key)}
						<li class="flex">
							<form
								method="POST"
								action="?/addBlock"
								class="flex w-full"
								use:enhance={() => {
									addingAfter = null;
									return async ({ update }) => update({ reset: false });
								}}
							>
								<input type="hidden" name="type" value={type.key} />
								<input type="hidden" name="after" value={after ?? ''} />
								<button
									type="submit"
									class="list-row list-row--pressable border-ink/15 rounded-field flex-col items-start justify-start gap-0.5 border"
								>
									<span class="text-sm font-semibold">{type.label}</span>
									<span class="text-muted text-xs">{type.description}</span>
								</button>
							</form>
						</li>
					{/each}
				</ul>
			</div>
		{/each}
	</div>
{/snippet}

<div class="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
	<div class="flex min-w-0 flex-col gap-3">
		{#if data.blocks.length === 0}
			<EmptyState
				title="Page vide"
				description="Ajoutez une première section ci-dessous, ou réappliquez le modèle d'origine pour retrouver la page telle qu'elle a été composée."
			/>
		{/if}

		{#each data.blocks as block, index (block.id)}
			<div class="section-card-flush relative">
				<details open={!present.has(block.id)}>
					<summary class="flex min-h-16 cursor-pointer flex-col justify-center py-3 pl-5 {editable ? 'pr-28' : 'pr-5'}">
						<span class="font-semibold">{block.typeLabel}</span>
						<span class="text-muted line-clamp-1 text-xs break-all">
							Section {index + 1} sur {data.blocks.length}{typeof block.data.title === 'string' &&
							block.data.title !== ''
								? ` · ${block.data.title}`
								: ''}
						</span>
					</summary>

					<form method="POST" action="?/saveBlock" use:enhance class="border-ink/10 flex flex-col gap-4 border-t p-5">
						<input type="hidden" name="id" value={block.id} />

						{#if block.fields.length === 0}
							<p class="text-warning text-sm">
								Cette section utilise un type qui n'existe plus (« {block.type} »). Elle ne
								s'affiche plus sur le site et n'est plus modifiable, seulement supprimable.
							</p>
						{/if}

						{#each block.fields as field (field.name)}
							<FieldInput
								{field}
								name="data.{field.name}"
								value={block.data[field.name]}
								library={data.library}
								disabled={!editable}
							/>
						{/each}

						{#if editable}
							<div class="border-ink/10 flex flex-wrap gap-2 border-t pt-4">
								{#if block.fields.length > 0}
									<button type="submit" class="btn btn-primary">Enregistrer la section</button>
								{/if}
								<button type="submit" formaction="?/duplicateBlock" class="btn btn-ghost">
									Dupliquer
								</button>

								<!--
									La suppression demande une confirmation : la base est la source
									de ce que le site affiche, une section supprimee disparait de la
									page. Le modele d'origine reste le filet, mais il remet la page
									entiere, pas une section.
								-->
								<div class="ml-auto flex flex-wrap gap-2">
									{#if confirming === block.id}
										<button type="button" onclick={() => (confirming = null)} class="btn btn-ghost">
											Annuler
										</button>
										<button type="submit" formaction="?/deleteBlock" class="btn bg-danger text-paper">
											Confirmer la suppression
										</button>
									{:else}
										<button type="button" onclick={() => (confirming = block.id)} class="btn btn-danger">
											Supprimer
										</button>
									{/if}
								</div>
							</div>
						{/if}
					</form>
				</details>

				{#if editable}
					<!-- Hors du volet : on reordonne la page sans ouvrir les sections. -->
					<form method="POST" action="?/moveBlock" use:enhance class="absolute top-2.5 right-3 flex gap-1">
						<input type="hidden" name="id" value={block.id} />
						<button
							type="submit"
							name="direction"
							value="up"
							disabled={index === 0}
							class="btn btn-tonal size-11 p-0"
							aria-label="Monter la section {index + 1}"
						>
							↑
						</button>
						<button
							type="submit"
							name="direction"
							value="down"
							disabled={index === data.blocks.length - 1}
							class="btn btn-tonal size-11 p-0"
							aria-label="Descendre la section {index + 1}"
						>
							↓
						</button>
					</form>
				{/if}
			</div>

			{#if editable && index < data.blocks.length - 1}
				{#if addingAfter === block.id}
					<Panel title="Ajouter une section ici">
						{@render catalogue(block.id)}
						<button type="button" onclick={() => (addingAfter = null)} class="btn btn-ghost mt-4">
							Fermer
						</button>
					</Panel>
				{:else}
					<button type="button" onclick={() => (addingAfter = block.id)} class="btn btn-ghost btn-sm self-center">
						+ Ajouter une section ici
					</button>
				{/if}
			{/if}
		{/each}

		{#if editable}
			<details class="section-card-flush mt-3" open={data.blocks.length === 0}>
				<summary class="min-h-12 cursor-pointer px-5 py-3.5 font-semibold">
					Ajouter une section en fin de page
				</summary>
				<div class="border-ink/10 border-t p-5">
					{@render catalogue(null)}
				</div>
			</details>
		{/if}
	</div>

	<aside class="flex min-w-0 flex-col gap-6">
		<Panel title="État">
			<dl class="flex flex-col gap-3 text-sm">
				<div class="flex justify-between gap-3">
					<dt class="text-muted">Sur le site</dt>
					<dd class="font-semibold">
						{data.status === 'PUBLISHED' ? 'Cette version' : "Le modèle d'origine"}
					</dd>
				</div>
				<div class="flex justify-between gap-3">
					<dt class="text-muted">Sections</dt>
					<dd class="tabular font-semibold">{data.blocks.length}</dd>
				</div>
				{#if data.publishedAt}
					<div class="flex justify-between gap-3">
						<dt class="text-muted">Publiée le</dt>
						<dd class="font-semibold">{formatDate(data.publishedAt)}</dd>
					</div>
				{/if}
				{#if data.updatedAt}
					<div class="flex justify-between gap-3">
						<dt class="text-muted">Modifiée le</dt>
						<dd class="font-semibold">{formatDate(data.updatedAt)}</dd>
					</div>
				{/if}
			</dl>

			<a href={data.page.href} class="btn btn-tonal btn-full mt-4">Voir la page publique</a>
		</Panel>

		{#if editable}
			<Panel title="Téléverser une image">
				<!--
					Formulaire a part, et non un champ de section : HTML interdit un
					formulaire dans un formulaire, et une image doit etre visible avant
					l'enregistrement de la section qui l'emploie. Une fois deposee, elle
					rejoint la bibliotheque et se choisit dans n'importe quelle section.
				-->
				<form
					method="POST"
					action="?/uploadImage"
					enctype="multipart/form-data"
					use:enhance
					class="flex flex-col gap-3"
				>
					<input
						type="file"
						name="fichier"
						accept="image/jpeg,image/png,image/webp,image/gif,image/avif"
						aria-label="Fichier image"
						class="input"
					/>
					<button type="submit" class="btn btn-tonal">Téléverser</button>
					<p class="field-hint">
						JPEG, PNG, WebP, GIF ou AVIF, 8 Mo au maximum. Les dimensions sont relevées
						automatiquement pour réserver la place de l'image.
					</p>
				</form>
			</Panel>
		{/if}

		<Panel title="Comment ça marche">
			<p class="text-muted text-sm">
				Ce que vous composez ici est ce que le site affiche, une fois la page publiée. Tant qu'elle
				ne l'est pas, ou si vous la dépubliez, le site sert son modèle d'origine.
			</p>
			<p class="text-muted mt-3 text-sm">
				Certains textes citent une valeur que le site applique vraiment, au lieu de la recopier :
			</p>
			<ul class="text-muted mt-2 flex flex-col gap-1 text-sm">
				{#each data.tokens as token (token.token)}
					<li><code class="bg-cream rounded px-1 break-all">{token.token}</code> : {token.label}</li>
				{/each}
			</ul>
		</Panel>

		{#if editable && data.hasTemplate}
			<Panel title="Modèle d'origine">
				<p class="text-muted text-sm">
					Remet la page telle qu'elle a été composée : la version de référence, écrite et relue,
					qui vit dans le code du site. Elle <strong>remplace</strong> les sections actuelles.
				</p>
				<!-- Deux gestes sans script : le volet tient lieu de confirmation. -->
				<details class="mt-4">
					<summary class="btn btn-danger">Réappliquer le modèle</summary>
					<form method="POST" action="?/applyTemplate" use:enhance class="mt-3">
						<button type="submit" class="btn bg-danger text-paper">
							Remplacer les {data.blocks.length} sections
						</button>
					</form>
				</details>
			</Panel>
		{/if}
	</aside>
</div>
