<script lang="ts">
	import { enhance } from '$app/forms';
	import { Callout } from '@kotbo/ui';
	import EmptyState from '$components/admin/EmptyState.svelte';
	import Flash from '$components/admin/Flash.svelte';
	import PageHeader from '$components/admin/PageHeader.svelte';
	import Panel from '$components/admin/Panel.svelte';
	import { can } from '$lib/shared/permissions';
	import type { ActionData, PageData } from './$types';

	let { data, form }: { data: PageData; form: ActionData } = $props();

	const editable = $derived(can(data.user, 'survey.write'));

	/** La carte dont la modification a echoue : son formulaire reste ouvert. */
	const failedCard = $derived(form && 'cardId' in form ? form.cardId : null);

	type Values = {
		title: string;
		comment: string | null;
		chart: string;
		xCode: string;
		yCode: string | null;
		filters: readonly string[];
	};

	const EMPTY: Values = {
		title: '',
		comment: null,
		chart: '',
		xCode: '',
		yCode: null,
		filters: []
	};
</script>

<svelte:head><title>Sélection, {data.survey.title} | Back-office</title></svelte:head>

<PageHeader
	title="Sélection de l'équipe"
	breadcrumb={[
		{ label: 'Sondages', href: '/admin/sondages' },
		{ label: data.survey.title, href: `/admin/sondages/${data.survey.id}` }
	]}
	description="Les croisements que l'équipe met en avant, sur la fiche de l'enquête et sur l'accueil. Chaque carte ouvre l'explorateur public : elle ne fige aucun chiffre."
>
	{#snippet actions()}
		{#if editable && data.questions.length > 0}
			<a href="#ajouter" class="btn btn-primary">Ajouter un croisement</a>
		{/if}
	{/snippet}
</PageHeader>

<Flash message={form?.message} />

{#if data.survey.status !== 'PUBLISHED'}
	<Callout variant="warning" class="mb-5">
		<p>
			L'enquête n'est pas publiée : même publiés, ces croisements ne s'afficheront qu'à sa
			publication.
		</p>
	</Callout>
{/if}

<!--
	Le formulaire d une carte, le meme pour ajouter et pour modifier : une
	liste de filtres par filtre deja pose, plus une vide pour en ajouter un.
-->
{#snippet cardFields(values: Values, prefix: string)}
	<fieldset class="flex min-w-0 flex-col gap-4">
		<legend class="mb-3 text-sm font-semibold">Ce que le public lit</legend>
		<label class="field">
			<span class="field-label">Titre</span>
			<input
				name="title"
				required
				maxlength={data.limits.title}
				value={values.title}
				placeholder="Ce que le croisement montre, en une phrase"
				class="input"
			/>
		</label>
		<label class="field">
			<span class="field-label">Commentaire de l'équipe</span>
			<textarea name="comment" rows="3" maxlength={data.limits.comment} class="input"
				>{values.comment ?? ''}</textarea
			>
			<span class="field-hint">
				Facultatif, {data.limits.comment} caractères au plus. Dites ce qu'il faut regarder, sans citer
				de chiffre : celui du moment s'affichera à l'ouverture.
			</span>
		</label>
	</fieldset>

	<fieldset class="min-w-0">
		<legend class="mb-3 text-sm font-semibold">Données croisées</legend>
		<div class="grid grid-cols-[minmax(0,1fr)] gap-4 sm:grid-cols-2">
			<label class="field">
				<span class="field-label">Question</span>
				<select name="x" required value={values.xCode} class="input">
					<option value="" disabled>Choisir une question</option>
					{#each data.questions as question (question.code)}
						<option value={question.code}>{question.label}</option>
					{/each}
				</select>
			</label>
			<label class="field">
				<span class="field-label">Croisée avec</span>
				<select name="y" value={values.yCode ?? ''} class="input">
					<option value="">Aucun croisement</option>
					{#each data.questions as question (question.code)}
						<option value={question.code}>{question.label}</option>
					{/each}
				</select>
			</label>
			<label class="field">
				<span class="field-label">Graphique</span>
				<select name="chart" value={values.chart} class="input">
					<option value="">Celui par défaut</option>
					<optgroup label="Question seule">
						{#each data.charts.distribution as chart (chart.key)}
							<option value={chart.key}>{chart.label}</option>
						{/each}
					</optgroup>
					<optgroup label="Avec un croisement">
						{#each data.charts.crosstab as chart (chart.key)}
							<option value={chart.key}>{chart.label}</option>
						{/each}
					</optgroup>
				</select>
				<span class="field-hint">
					Un graphique qui ne va pas avec le croisement est remplacé par celui par défaut.
				</span>
			</label>
			<div class="flex min-w-0 flex-col gap-4">
				{#each [...values.filters, ''] as filter, index (`${prefix}-${index}`)}
					<label class="field">
						<span class="field-label">{index === 0 ? 'Restreindre à' : 'Et à'}</span>
						<select name="filtre" value={filter} class="input">
							<option value="">{index === 0 ? 'Tous les répondants' : 'Aucun autre filtre'}</option>
							{#each data.filterChoices as group (group.label)}
								<optgroup label={group.label}>
									{#each group.options as option (option.value)}
										<option value={option.value}>{option.label}</option>
									{/each}
								</optgroup>
							{/each}
						</select>
					</label>
				{/each}
			</div>
		</div>
	</fieldset>
{/snippet}

<div class="flex flex-col gap-6">
	{#if data.cards.length === 0}
		<EmptyState
			title="Aucun croisement choisi"
			description={editable
				? 'Ajoutez-en un avec le formulaire ci-dessous : il restera hors ligne jusqu’à sa publication.'
				: 'L’équipe n’a encore mis aucun croisement en avant pour cette enquête.'}
		/>
	{:else}
		<Panel
			title="Les croisements choisis"
			description="Dans l'ordre d'affichage. La fiche de l'enquête les montre tous ; l'accueil montre les premiers publiés."
		>
			<ol class="divide-ink/10 divide-y">
				{#each data.cards as card, index (card.id)}
					<li class="py-5 first:pt-0 last:pb-0">
						<span class="badge {card.isPublished ? 'badge-success' : 'badge-neutral'}">
							{card.isPublished ? 'Publié' : 'Hors ligne'}
						</span>
						<h3 class="mt-1 font-semibold break-words">{card.title}</h3>
						{#if card.described}
							<p class="text-muted mt-1 text-sm">
								{card.described.question}{card.described.crossedWith
									? `, croisée avec ${card.described.crossedWith}`
									: ''}{card.described.filters.length > 0
									? `, parmi ${card.described.filters.join(' et ')}`
									: ''}.
							</p>
						{:else}
							<p class="text-danger mt-1 text-sm">
								Une question ou une réponse de ce croisement n'existe plus : il ne s'affiche pas sur le
								site. Modifiez-le ou supprimez-le.
							</p>
						{/if}
						{#if card.comment}
							<p class="mt-2 text-sm leading-relaxed break-words">{card.comment}</p>
						{/if}

						<div class="mt-3 flex flex-wrap items-center gap-2">
							{#if editable}
								<form method="POST" action="?/publish" use:enhance>
									<input type="hidden" name="cardId" value={card.id} />
									<input type="hidden" name="publish" value={card.isPublished ? 'false' : 'true'} />
									<button
										type="submit"
										disabled={!card.isPublished && !card.described}
										class="btn btn-sm {card.isPublished ? 'btn-tonal' : 'btn-primary'}"
									>
										{card.isPublished ? 'Retirer du site' : 'Publier'}
									</button>
								</form>
							{/if}
							<a href={card.previewUrl} target="_blank" rel="noopener" class="btn btn-tonal btn-sm">
								Voir dans l'explorateur
							</a>
							{#if editable}
								<form method="POST" action="?/move" use:enhance>
									<input type="hidden" name="cardId" value={card.id} />
									<input type="hidden" name="direction" value="up" />
									<button
										type="submit"
										disabled={index === 0}
										aria-label="Monter « {card.title} »"
										class="btn btn-ghost btn-sm">Monter</button
									>
								</form>
								<form method="POST" action="?/move" use:enhance>
									<input type="hidden" name="cardId" value={card.id} />
									<input type="hidden" name="direction" value="down" />
									<button
										type="submit"
										disabled={index === data.cards.length - 1}
										aria-label="Descendre « {card.title} »"
										class="btn btn-ghost btn-sm">Descendre</button
									>
								</form>
								<form method="POST" action="?/delete" use:enhance class="ml-auto">
									<input type="hidden" name="cardId" value={card.id} />
									<button
										type="submit"
										aria-label="Supprimer « {card.title} »"
										class="btn btn-danger btn-sm">Supprimer</button
									>
								</form>
							{/if}
						</div>

						{#if editable}
							<details class="mt-2" open={failedCard === card.id}>
								<summary class="flex min-h-11 cursor-pointer items-center text-sm font-semibold">
									Modifier
								</summary>
								<form method="POST" action="?/update" use:enhance class="mt-3 flex flex-col gap-6">
									<input type="hidden" name="cardId" value={card.id} />
									{@render cardFields(card, card.id)}
									<div>
										<button type="submit" class="btn btn-primary">Enregistrer</button>
									</div>
								</form>
							</details>
						{/if}
					</li>
				{/each}
			</ol>
		</Panel>
	{/if}

	{#if editable}
		<div id="ajouter" class="scroll-mt-24">
			<Panel
				title="Ajouter un croisement"
				description="Le croisement arrive hors ligne, en dernier. Vérifiez-le dans l'explorateur avant de le publier."
			>
				{#if data.questions.length === 0}
					<p class="text-muted text-sm">
						Aucune question croisable dans cette enquête : rendez-en une croisable depuis
						<a href="/admin/sondages/{data.survey.id}" class="text-coral-ink underline">
							la fiche du sondage</a
						>.
					</p>
				{:else}
					<form method="POST" action="?/create" use:enhance class="flex flex-col gap-6">
						{@render cardFields(EMPTY, 'new')}
						<div>
							<button type="submit" class="btn btn-primary">Ajouter à la sélection</button>
						</div>
					</form>
				{/if}
			</Panel>
		</div>
	{/if}
</div>
