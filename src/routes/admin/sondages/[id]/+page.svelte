<script lang="ts">
	import { enhance } from '$app/forms';
	import { Callout } from '@kotbo/ui';
	import Dialog from '$components/admin/Dialog.svelte';
	import Flash from '$components/admin/Flash.svelte';
	import PageHeader from '$components/admin/PageHeader.svelte';
	import Panel from '$components/admin/Panel.svelte';
	import StatusBadge from '$components/admin/StatusBadge.svelte';
	import { formatCount } from '$lib/shared/format';
	import { can } from '$lib/shared/permissions';
	import type { ActionData, PageData } from './$types';

	let { data, form }: { data: PageData; form: ActionData } = $props();

	const editable = $derived(can(data.user, 'survey.write'));

	/** Ce qui manque encore pour publier : la meme regle que la liste des enquetes. */
	const missing = $derived(
		[
			data.survey.methodology?.trim() ? null : 'la méthodologie',
			data.questions.length > 0 ? null : 'au moins une question'
		].filter(Boolean)
	);

	/** Une date ISO vers la valeur attendue par un champ `date`. */
	function dateValue(value: Date | null): string {
		return value ? new Date(value).toISOString().slice(0, 10) : '';
	}

	/**
	 * Question dont la suppression attend confirmation. Seules celles qui
	 * portent des reponses passent par la fenetre : les autres n'emportent rien.
	 */
	let pendingDelete = $state<{ id: string; code: string; label: string; answers: number } | null>(
		null
	);
	let deleteConfirm = $state('');

	const typeLabel = $derived(
		(key: string) => data.questionTypes.find((type) => type.key === key)?.label ?? key
	);
</script>

<svelte:head><title>{data.survey.title}, back-office</title></svelte:head>

<PageHeader
	title={data.survey.title}
	breadcrumb={[{ label: 'Sondages', href: '/admin/sondages' }]}
	description="Adresse publique : /donnees/{data.survey.slug}"
>
	{#snippet actions()}
		<span class="self-center"><StatusBadge status={data.survey.status} /></span>
		{#if can(data.user, 'survey.sync')}
			<a href="/admin/sondages/{data.survey.id}/openforms" class="btn btn-primary">
				Collecte Openforms
			</a>
		{/if}
		{#if can(data.user, 'survey.read')}
			<a href="/admin/sondages/{data.survey.id}/reponses" class="btn btn-tonal">Réponses</a>
			<a href="/admin/sondages/{data.survey.id}/selection" class="btn btn-tonal">Sélection</a>
			<a href="/admin/sondages/{data.survey.id}/redressement" class="btn btn-tonal">
				Redressement
			</a>
		{/if}
	{/snippet}
</PageHeader>

<Flash message={form?.message} />

<div class="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-start">
	<!-- L'etat passe devant sur telephone : c'est lui qui dit quoi faire. -->
	<aside class="lg:order-2">
		<Panel title="État">
			<dl class="flex flex-col gap-3 text-sm">
				<div class="flex justify-between gap-3">
					<dt class="text-muted">Réponses</dt>
					<dd class="tabular font-semibold">{formatCount(data.survey.responseCount)}</dd>
				</div>
				<div class="flex justify-between gap-3">
					<dt class="text-muted">Questions</dt>
					<dd class="tabular font-semibold">{formatCount(data.questions.length)}</dd>
				</div>
				<div class="flex justify-between gap-3">
					<dt class="text-muted">Méthodologie</dt>
					<dd class="font-semibold">
						{data.survey.methodology?.trim() ? 'Renseignée' : 'Manquante'}
					</dd>
				</div>
			</dl>

			{#if data.survey.status === 'PUBLISHED'}
				<a href="/donnees/{data.survey.slug}" class="btn btn-tonal btn-full mt-4">
					Voir la page publique
				</a>
			{:else if missing.length > 0}
				<Callout variant="warning" class="mt-4">
					<p>Avant publication, il manque {missing.join(' et ')}.</p>
				</Callout>
			{:else}
				<p class="text-muted mt-4 text-sm">
					Prête à publier depuis
					<a href="/admin/sondages" class="text-coral-ink underline">la liste des enquêtes</a>.
				</p>
			{/if}
		</Panel>
	</aside>

	<div class="flex flex-col gap-6 lg:order-1">
		<Panel
			title="Questionnaire"
			description="L'ordre ci-dessous est celui des questions sur la page publique."
		>
			{#if data.questions.length === 0}
				<p class="text-muted text-sm">
					{#if editable}
						Aucune question. Reprenez celles du formulaire depuis la collecte Openforms, ou ajoutez-en
						une ci-dessous : son code sera déduit du libellé et entrera dans les permaliens de
						croisement.
					{:else}
						Aucune question dans cette enquête.
					{/if}
				</p>
			{:else}
				<ol class="divide-ink/10 divide-y">
					{#each data.questions as question, index (question.id)}
						<li class="py-3 first:pt-0 last:pb-0">
							<p class="font-medium break-words">{question.label}</p>
							<p class="text-muted mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
								<code class="bg-cream rounded px-1.5 py-0.5 break-all">{question.code}</code>
								<span>{typeLabel(question.type)}</span>
								{#if question.optionCount > 0}
									<span>{question.optionCount} modalités</span>
								{/if}
								<span>{formatCount(question.answerCount)} réponse(s)</span>
								{#if !question.isCrossable}
									<span class="badge badge-warning">non croisable</span>
								{/if}
							</p>

							{#if editable}
								<div class="mt-2 flex flex-wrap items-center gap-2">
									<a
										href="/admin/sondages/{data.survey.id}/questions/{question.id}"
										class="btn btn-tonal btn-sm"
										aria-label="Modifier « {question.label} »"
									>
										Modifier
									</a>
									<form method="POST" action="?/moveQuestion" use:enhance>
										<input type="hidden" name="questionId" value={question.id} />
										<input type="hidden" name="direction" value="up" />
										<button
											type="submit"
											disabled={index === 0}
											class="btn btn-ghost btn-sm min-w-11"
											aria-label="Monter « {question.label} »"
										>
											↑
										</button>
									</form>
									<form method="POST" action="?/moveQuestion" use:enhance>
										<input type="hidden" name="questionId" value={question.id} />
										<input type="hidden" name="direction" value="down" />
										<button
											type="submit"
											disabled={index === data.questions.length - 1}
											class="btn btn-ghost btn-sm min-w-11"
											aria-label="Descendre « {question.label} »"
										>
											↓
										</button>
									</form>
									{#if question.answerCount > 0}
										<button
											type="button"
											onclick={() => {
												deleteConfirm = '';
												pendingDelete = {
													id: question.id,
													code: question.code,
													label: question.label,
													answers: question.answerCount
												};
											}}
											class="btn btn-danger btn-sm ml-auto"
											aria-label="Supprimer « {question.label} »"
										>
											Supprimer
										</button>
									{:else}
										<form method="POST" action="?/deleteQuestion" use:enhance class="ml-auto">
											<input type="hidden" name="questionId" value={question.id} />
											<button
												type="submit"
												class="btn btn-danger btn-sm"
												aria-label="Supprimer « {question.label} »"
											>
												Supprimer
											</button>
										</form>
									{/if}
								</div>
							{/if}
						</li>
					{/each}
				</ol>
			{/if}

			{#snippet footer()}
				{#if editable}
					<form
						method="POST"
						action="?/addQuestion"
						use:enhance
						class="flex flex-wrap items-end gap-2"
					>
						<label class="field flex-1 basis-56">
							<span class="field-label">Libellé de la nouvelle question</span>
							<input
								name="label"
								required
								minlength="3"
								placeholder="Quelle est votre priorité pour la France ?"
								class="input"
							/>
						</label>
						<label class="field max-w-full">
							<span class="field-label">Type</span>
							<select name="type" class="input">
								{#each data.questionTypes as type (type.key)}
									<option value={type.key}>{type.label}</option>
								{/each}
							</select>
						</label>
						<button type="submit" class="btn btn-tonal">Ajouter la question</button>
					</form>
				{/if}
			{/snippet}
		</Panel>

		<Panel
			title="Fiche de l'enquête"
			description="La méthodologie est obligatoire avant publication. C'est ce qui distingue cette enquête d'un sondage opaque."
		>
			<form method="POST" action="?/metadata" use:enhance class="flex flex-col gap-8">
				<fieldset class="flex min-w-0 flex-col gap-4">
					<legend class="mb-3 text-base font-semibold">Présentation</legend>

					<label class="field">
						<span class="field-label">Titre</span>
						<input
							name="title"
							required
							value={data.survey.title}
							disabled={!editable}
							class="input"
						/>
					</label>

					<label class="field">
						<span class="field-label">Sous-titre</span>
						<input
							name="subtitle"
							value={data.survey.subtitle ?? ''}
							disabled={!editable}
							class="input"
						/>
					</label>

					<label class="field">
						<span class="field-label">Présentation</span>
						<textarea name="description" rows="3" disabled={!editable} class="input"
							>{data.survey.description ?? ''}</textarea
						>
					</label>

					<div class="grid gap-4 sm:grid-cols-2">
						<label class="field">
							<span class="field-label">Début du terrain</span>
							<input
								type="date"
								name="fieldworkStart"
								value={dateValue(data.survey.fieldworkStart)}
								disabled={!editable}
								class="input"
							/>
						</label>

						<label class="field">
							<span class="field-label">Fin du terrain</span>
							<input
								type="date"
								name="fieldworkEnd"
								value={dateValue(data.survey.fieldworkEnd)}
								disabled={!editable}
								class="input"
							/>
						</label>
					</div>
				</fieldset>

				<fieldset class="border-ink/10 flex min-w-0 flex-col gap-4 border-t pt-5">
					<!-- `float-left` sort la legende du trait de bordure, ou le navigateur la pose sinon. -->
					<legend class="float-left w-full text-base font-semibold">Méthodologie et anonymat</legend>

					<label class="field">
						<span class="field-label">Méthodologie (obligatoire pour publier)</span>
						<textarea name="methodology" rows="8" disabled={!editable} class="input"
							>{data.survey.methodology ?? ''}</textarea
						>
						<span class="field-hint">
							Mode de collecte, construction de l'échantillon, limites connues. Publiée telle quelle.
						</span>
					</label>

					<label class="field">
						<span class="field-label">Seuil d'anonymat propre à cette enquête</span>
						<input
							type="number"
							name="kAnonymityThreshold"
							min="0"
							value={data.survey.kAnonymityThreshold ?? ''}
							disabled={!editable}
							class="input max-w-32"
						/>
						<span class="field-hint">
							Laissez vide pour appliquer le réglage global. Ne le baissez que si vous savez ce que
							vous faites.
						</span>
					</label>
				</fieldset>

				<!--
					La fiche du jeu de donnees.

					Ce qu'un reutilisateur doit savoir AVANT de telecharger : sur qui
					porte l'enquete, comment elle a ete collectee, si elle sera mise a
					jour. Tout y est facultatif, et ce qui reste vide ne s'affiche pas
					sur la fiche publique plutot que d'y laisser une ligne vide.
				-->
				<fieldset class="border-ink/10 flex min-w-0 flex-col gap-4 border-t pt-5">
					<legend class="float-left w-full text-base font-semibold">Fiche du jeu de données</legend>

					<label class="field">
						<span class="field-label">Thèmes et mots-clés</span>
						<input
							name="keywords"
							value={data.survey.keywords.join(', ')}
							placeholder="pouvoir d'achat, logement, abstention"
							disabled={!editable}
							class="input"
						/>
						<span class="field-hint">
							Séparés par des virgules. Ils deviennent filtrables dans le catalogue public.
						</span>
					</label>

					<div class="grid gap-4 sm:grid-cols-2">
						<label class="field">
							<span class="field-label">Couverture géographique</span>
							<input
								name="geographicCoverage"
								value={data.survey.geographicCoverage ?? ''}
								placeholder="France métropolitaine, treize régions"
								disabled={!editable}
								class="input"
							/>
						</label>

						<label class="field">
							<span class="field-label">Mode de collecte</span>
							<input
								name="collectionMode"
								value={data.survey.collectionMode ?? ''}
								placeholder="Face-à-face sur le terrain"
								disabled={!editable}
								class="input"
							/>
						</label>
					</div>

					<label class="field">
						<span class="field-label">Fréquence de mise à jour</span>
						<input
							name="updateFrequency"
							value={data.survey.updateFrequency ?? ''}
							placeholder="Enquête ponctuelle, pas de mise à jour prévue"
							disabled={!editable}
							class="input"
						/>
						<span class="field-hint">
							Dire « enquête ponctuelle, pas de mise à jour prévue » vaut mieux que ne rien dire :
							le silence laisse croire que le jeu est abandonné.
						</span>
					</label>
				</fieldset>

				<!--
					Referencement et partage. Facultatif : a defaut, la page se rabat
					sur le titre et le sous-titre, qui sont deja ecrits pour etre lus.
				-->
				<fieldset class="border-ink/10 flex min-w-0 flex-col gap-4 border-t pt-5">
					<legend class="float-left w-full text-base font-semibold">Référencement et partage</legend>

					<label class="field">
						<span class="field-label">Titre de référencement</span>
						<input
							name="metaTitle"
							value={data.survey.metaTitle ?? ''}
							disabled={!editable}
							class="input"
						/>
						<span class="field-hint">Laissez vide pour reprendre le titre de l'enquête.</span>
					</label>

					<label class="field">
						<span class="field-label">Description de partage</span>
						<textarea name="metaDescription" rows="3" disabled={!editable} class="input"
							>{data.survey.metaDescription ?? ''}</textarea
						>
						<span class="field-hint">
							Ce qui s'affiche sous le lien sur les réseaux et dans les moteurs. À défaut, le
							sous-titre sert.
						</span>
					</label>
				</fieldset>

				{#if editable}
					<div>
						<button type="submit" class="btn btn-primary">Enregistrer la fiche</button>
					</div>
				{/if}
			</form>
		</Panel>
	</div>
</div>

<Dialog
	open={pendingDelete !== null}
	title="Supprimer une question et ses réponses"
	onClose={() => (pendingDelete = null)}
>
	{#if pendingDelete}
		<form
			method="POST"
			action="?/deleteQuestion"
			use:enhance={() => {
				return async ({ update }) => {
					pendingDelete = null;
					await update();
				};
			}}
			class="flex flex-col gap-4"
		>
			<input type="hidden" name="questionId" value={pendingDelete.id} />
			<p>
				« {pendingDelete.label} » porte {formatCount(pendingDelete.answers)} réponse(s). Elles seront
				effacées de ce site ; Openforms les garde. Si la question vient du formulaire, son champ sera
				écarté et ne reviendra pas à la prochaine reprise.
			</p>

			<label class="field">
				<span class="field-label">
					Recopiez le code de la question pour confirmer&nbsp;:
					<code class="font-semibold break-all">{pendingDelete.code}</code>
				</span>
				<input
					name="confirm"
					bind:value={deleteConfirm}
					autocomplete="off"
					spellcheck="false"
					class="input"
				/>
			</label>

			<div class="border-ink/10 flex flex-wrap justify-end gap-2 border-t pt-4">
				<button type="button" onclick={() => (pendingDelete = null)} class="btn btn-ghost">
					Annuler
				</button>
				<button
					type="submit"
					disabled={deleteConfirm.trim() !== pendingDelete.code}
					class="btn btn-danger"
				>
					Supprimer la question
				</button>
			</div>
		</form>
	{/if}
</Dialog>
