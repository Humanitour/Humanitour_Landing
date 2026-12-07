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
	import { formatCount, formatDate } from '$lib/shared/format';
	import { can } from '$lib/shared/permissions';
	import type { ActionData, PageData } from './$types';

	let { data, form }: { data: PageData; form: ActionData } = $props();

	let creating = $state(false);

	/**
	 * Enquete visee par une suppression, et recopie de son identifiant.
	 *
	 * Une enquete emporte ses reponses : la boite de dialogue dit ce qui part,
	 * et des qu il y a des reponses en jeu, elle demande de recopier
	 * l identifiant. On valide une confirmation par reflexe, on ne recopie pas
	 * un nom par reflexe.
	 */
	let deleteTarget: {
		id: string;
		title: string;
		slug: string;
		responseCount: number;
	} | null = $state(null);
	let confirmation = $state('');
	let deleteForm: HTMLFormElement | null = $state(null);

	const confirmed = $derived.by(() => {
		if (!deleteTarget || deleteTarget.responseCount === 0) return true;
		return confirmation.trim() === deleteTarget.slug;
	});

	function askDelete(survey: { id: string; title: string; slug: string; responseCount: number }) {
		confirmation = '';
		deleteTarget = survey;
	}

	const filtering = $derived(data.filters.search !== '' || data.filters.status !== null);
</script>

<svelte:head><title>Sondages, back-office</title></svelte:head>

<PageHeader
	title="Sondages"
	description="Chaque enquête porte son questionnaire, ses réponses et sa méthodologie."
>
	{#snippet actions()}
		{#if can(data.user, 'survey.write')}
			<button
				type="button"
				onclick={() => (creating = !creating)}
				aria-expanded={creating}
				class="btn {creating ? 'btn-ghost' : 'btn-primary'}"
			>
				{creating ? 'Annuler' : 'Nouvelle enquête'}
			</button>
		{/if}
	{/snippet}
</PageHeader>

<Flash message={form?.message} />

{#if creating && can(data.user, 'survey.write')}
	<div class="mb-6">
		<Panel
			title="Nouvelle enquête"
			description="L'adresse publique est déduite du titre. Elle ne changera plus une fois l'enquête publiée."
		>
			<form method="POST" action="?/create" use:enhance class="flex flex-wrap items-end gap-3">
				<label class="field min-w-0 flex-1 basis-64">
					<span class="field-label">Titre de l'enquête</span>
					<input
						name="title"
						required
						minlength="3"
						placeholder="Présidentielle 2027, le tour de France"
						class="input"
					/>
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
			placeholder="Titre ou adresse publique"
			class="input"
		/>
	</label>
	<label class="field">
		<span class="field-label">Statut</span>
		<select name="statut" class="input">
			<option value="">Tous</option>
			<option value="DRAFT" selected={data.filters.status === 'DRAFT'}>Brouillon</option>
			<option value="PUBLISHED" selected={data.filters.status === 'PUBLISHED'}>Publié</option>
			<option value="ARCHIVED" selected={data.filters.status === 'ARCHIVED'}>Archivé</option>
		</select>
	</label>
</FilterBar>

<Table
	empty={data.surveys.length === 0}
	emptyTitle={filtering ? 'Aucune enquête ne correspond' : 'Aucune enquête'}
	emptyDescription={filtering
		? 'Élargissez la recherche ou changez le statut demandé.'
		: 'Créez une enquête, puis reliez-lui un formulaire Openforms pour recevoir son questionnaire et ses réponses.'}
	minWidth="48rem"
>
	{#snippet head()}
		<th scope="col">Enquête</th>
		<th scope="col">Statut</th>
		<th scope="col" class="text-right!">Questions</th>
		<th scope="col" class="text-right!">Réponses</th>
		<th scope="col" class="text-right!">Actions</th>
	{/snippet}
	{#snippet body()}
		{#each data.surveys as survey (survey.id)}
			<tr>
				<td>
					<a
						href="/admin/sondages/{survey.id}"
						class="inline-flex min-h-11 items-center font-semibold underline-offset-2 hover:underline"
					>
						{survey.title}
					</a>
					<p class="text-muted text-xs">
						/donnees/{survey.slug}, modifié le {formatDate(survey.updatedAt)}
					</p>
					{#if survey.status !== 'PUBLISHED' && !survey.canPublish}
						<!-- En clair et pas seulement en infobulle : au doigt, un bouton grise ne dit rien. -->
						<p class="text-warning mt-1 text-xs">
							Pour publier : une méthodologie et au moins une question.
						</p>
					{/if}
				</td>
				<td><StatusBadge status={survey.status} /></td>
				<td class="tabular text-right">{formatCount(survey.questionCount)}</td>
				<td class="tabular text-right">{formatCount(survey.responseCount)}</td>
				<td>
					<div class="flex items-center justify-end gap-2">
						{#if can(data.user, 'survey.publish')}
							{#if survey.status === 'PUBLISHED'}
								<form method="POST" action="?/unpublish" use:enhance>
									<input type="hidden" name="id" value={survey.id} />
									<button type="submit" class="btn btn-tonal btn-sm">Dépublier</button>
								</form>
							{:else}
								<form method="POST" action="?/publish" use:enhance>
									<input type="hidden" name="id" value={survey.id} />
									<button type="submit" disabled={!survey.canPublish} class="btn btn-primary btn-sm">
										Publier
									</button>
								</form>
							{/if}
						{/if}

						{#if can(data.user, 'survey.sync')}
							<a href="/admin/sondages/{survey.id}/openforms" class="btn btn-ghost btn-sm">
								Openforms
							</a>
						{/if}

						{#if can(data.user, 'survey.delete')}
							<button
								type="button"
								disabled={survey.status === 'PUBLISHED'}
								onclick={() => askDelete(survey)}
								title={survey.status === 'PUBLISHED'
									? "Dépubliez l'enquête d'abord : son adresse est peut-être déjà citée ailleurs."
									: undefined}
								class="btn btn-danger btn-sm ml-3"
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
	use:enhance={closeAfter(() => {
		deleteTarget = null;
		confirmation = '';
	})}
	class="hidden"
>
	<input type="hidden" name="id" value={deleteTarget?.id ?? ''} />
	<input type="hidden" name="confirmation" value={confirmation} />
</form>

<Dialog
	open={deleteTarget !== null}
	title="Supprimer cette enquête ?"
	onClose={() => (deleteTarget = null)}
>
	<p>
		« {deleteTarget?.title} » sera supprimée définitivement de ce site, avec ses questions, ses
		modalités et
		<strong>{formatCount(deleteTarget?.responseCount ?? 0)} réponse(s)</strong>. Les soumissions
		restent chez Openforms.
	</p>
	{#if (deleteTarget?.responseCount ?? 0) > 0}
		<label class="field mt-4">
			<span class="field-label">
				Recopiez l'identifiant de l'enquête pour confirmer&nbsp;:
				<code class="font-semibold break-all">{deleteTarget?.slug}</code>
			</span>
			<input
				type="text"
				bind:value={confirmation}
				autocomplete="off"
				spellcheck="false"
				class="input"
			/>
		</label>
	{/if}
	{#snippet footer()}
		<button type="button" onclick={() => (deleteTarget = null)} class="btn btn-ghost">
			Annuler
		</button>
		<button
			type="button"
			disabled={!confirmed}
			onclick={() => deleteForm?.requestSubmit()}
			class="btn btn-danger"
		>
			Supprimer définitivement
		</button>
	{/snippet}
</Dialog>
