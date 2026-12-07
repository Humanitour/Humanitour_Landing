<script lang="ts">
	import EmptyState from '$components/admin/EmptyState.svelte';
	import Panel from '$components/admin/Panel.svelte';
	import { formatCount, formatShare } from '$lib/shared/format';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();

	const base = $derived(`/admin/sondages/${data.survey.id}/redressement`);
</script>

<div class="flex flex-col gap-6">
	{#if data.respondents === 0}
		<EmptyState
			title="Aucun répondant à redresser"
			description="Les réponses viennent de forms.humanitour.fr. Rien à caler tant qu'aucune n'est synchronisée."
		>
			{#snippet action()}
				<a href="/admin/sondages/{data.survey.id}/openforms" class="btn btn-primary">
					Synchroniser depuis la fiche Openforms
				</a>
			{/snippet}
		</EmptyState>
	{:else}
		<div class="stat-kpi">
			<p class="tabular text-3xl font-semibold">{formatCount(data.respondents)}</p>
			<p class="text-muted mt-1 text-sm">
				répondant{data.respondents > 1 ? 's' : ''} à redresser. Toutes les réponses viennent de
				forms.humanitour.fr, et le redressement porte sur l'ensemble de celles synchronisées.
			</p>
		</div>
	{/if}

	<Panel
		title="Variables de calage possibles"
		description="Seules les questions à réponse unique peuvent porter un calage : chaque répondant doit tomber dans une case, et une seule. La colonne « Recensement » indique la variable de l'Insee que le libellé des modalités évoque."
	>
		{#if data.questions.length === 0}
			<p class="text-sm">
				Aucune question de cette enquête ne peut porter un calage. Il faut une question à choix unique,
				croisable, avec des modalités déclarées : sexe, tranche d'âge, groupe socioprofessionnel,
				région.
				<a href="/admin/sondages/{data.survey.id}" class="text-coral-ink underline"
					>Voir les questions de l'enquête</a
				>.
			</p>
		{:else}
			<div class="overflow-x-auto">
				<table class="data-table min-w-xl text-sm">
					<thead>
						<tr>
							<th scope="col">Question</th>
							<th scope="col">Recensement</th>
							<th scope="col" class="text-right">Valeurs manquantes</th>
							<th scope="col">Retenue</th>
						</tr>
					</thead>
					<tbody>
						{#each data.questions as question (question.code)}
							<tr class="align-top">
								<th scope="row" class="text-ink text-sm font-medium">
									{question.label}
									<code class="bg-cream text-muted ml-1 rounded px-1.5 py-0.5 text-xs font-normal"
										>{question.code}</code
									>
								</th>
								<td>{question.dimension ?? 'Aucune : cibles à saisir à la main'}</td>
								<td class="tabular text-right {question.missing > 0 ? 'text-danger font-semibold' : ''}">
									{formatCount(question.missing)}
									{#if data.respondents > 0}
										<span class="text-muted font-normal"
											>({formatShare(question.missing / data.respondents)})</span
										>
									{/if}
								</td>
								<td>{question.selected ? 'Oui' : 'Non'}</td>
							</tr>
						{/each}
					</tbody>
				</table>
			</div>

			<p class="text-muted mt-4 text-xs">
				Une valeur manquante est un répondant qui n'a pas répondu à la question. Le calcul ne l'exclut
				pas : il garde un poids neutre sur cette variable, ce que l'onglet Calcul vous demande de
				confirmer.
			</p>

			<a href="{base}/marges" class="btn btn-primary mt-4">Fixer les marges</a>
		{/if}
	</Panel>

	{#if data.questions.length > 0 && data.respondents > 0}
		<Panel title="Structure de l'échantillon brut">
			<div class="grid grid-cols-1 gap-6 md:grid-cols-2">
				{#each data.questions as question (question.code)}
					<section class="min-w-0">
						<h3 class="mb-2 text-sm font-semibold">{question.label}</h3>
						<div class="overflow-x-auto">
							<table class="data-table text-sm">
								<caption class="sr-only">Répartition brute : {question.label}</caption>
								<thead>
									<tr>
										<th scope="col">Modalité</th>
										<th scope="col" class="text-right">Effectif</th>
										<th scope="col" class="text-right">Part</th>
									</tr>
								</thead>
								<tbody>
									{#each question.rows as row (row.key)}
										<tr>
											<th scope="row" class="text-ink text-sm font-normal">{row.label}</th>
											<td class="tabular text-right">{formatCount(row.count)}</td>
											<td class="tabular text-right">{formatShare(row.share)}</td>
										</tr>
									{/each}
								</tbody>
							</table>
						</div>
					</section>
				{/each}
			</div>
		</Panel>
	{/if}
</div>
