<script lang="ts">
	import { enhance } from '$app/forms';
	import EChart from '$components/explorer/EChart.svelte';
	import Flash from '$components/admin/Flash.svelte';
	import Panel from '$components/admin/Panel.svelte';
	import { formatCount, formatDate, formatDecimal } from '$lib/shared/format';
	import { can } from '$lib/shared/permissions';
	import type { ActionData, PageData } from './$types';

	let { data, form }: { data: PageData; form: ActionData } = $props();

	const editable = $derived(can(data.user, 'survey.weight'));
	const latest = $derived(data.state);
	const diagnostics = $derived(latest?.diagnostics ?? null);

	let trimEdit: boolean | null = $state(null);
	const trim = $derived(trimEdit ?? data.settings.trim);

	let computing = $state(false);

	const withMissing = $derived(data.integrity.filter((report) => report.missing > 0));
	const untargeted = $derived(data.integrity.filter((report) => report.untargeted.length > 0));
	const stale = $derived((latest?.unweighted ?? 0) > 0);
	const publishBlocked = $derived(stale || !!latest?.marginsChanged);
	// Une seule action principale a la fois : calculer, puis publier.
	const computeNeeded = $derived(!latest || publishBlocked);
</script>

<Flash message={form?.message} />

<div class="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
	<div class="flex min-w-0 flex-col gap-6">
		<Panel
			title="Contrôle d'intégrité"
			description="Vérifié sur les réponses synchronisées à l'instant, avant tout calcul."
		>
			{#if data.variableCount === 0}
				<p class="text-sm">
					Aucune marge enregistrée.
					<a href="/admin/sondages/{data.survey.id}/redressement/marges" class="text-coral-ink underline"
						>Fixez les marges</a
					> avant de calculer.
				</p>
			{:else}
				<ul class="flex flex-col gap-2 text-sm">
					{#each data.integrity as report (report.questionCode)}
						<li class="flex flex-wrap justify-between gap-x-4 gap-y-1">
							<span class="font-medium">{report.label}</span>
							<span class={report.untargeted.length > 0 ? 'text-danger font-semibold' : ''}>
								{#if report.untargeted.length > 0}
									Bloquant : {report.untargeted
										.map((modality) => `« ${modality.label} » (${modality.count})`)
										.join(', ')} sans cible
								{:else if report.missing > 0}
									{formatCount(report.missing)} valeur{report.missing > 1 ? 's' : ''} manquante{report.missing >
									1
										? 's'
										: ''}
								{:else}
									Complète, toutes les modalités ciblées
								{/if}
							</span>
						</li>
					{/each}
				</ul>
				{#if untargeted.length > 0}
					<p class="text-danger mt-3 text-sm">
						Une modalité portée par des répondants doit avoir une cible, sinon le calage ne peut pas
						converger. Corrigez-la dans l'onglet Marges.
					</p>
				{/if}
			{/if}
		</Panel>

		<form
			method="POST"
			action="?/compute"
			use:enhance={() => {
				computing = true;
				return async ({ update }) => {
					await update({ reset: false });
					computing = false;
				};
			}}
		>
			<Panel
				title="Paramètres du calage"
				description="Raking ratio (fonction de distance exponentielle de Deville et Särndal) : les poids restent strictement positifs. Le calcul s'arrête dès que l'écart maximal entre une marge obtenue et sa cible passe sous le seuil ε."
			>
				<div class="flex flex-col gap-6">
					<fieldset>
						<legend class="mb-2 text-sm font-semibold">Arrêt du calcul</legend>
						<div class="flex flex-wrap items-start gap-4">
							<label class="field">
								<span class="field-label">Seuil de convergence ε</span>
								<input
									name="tolerance"
									inputmode="decimal"
									value={formatDecimal(data.settings.tolerance, 8)}
									disabled={!editable}
									class="input tabular w-36"
								/>
								<span class="field-hint">en part : 0,0001 vaut 0,01 point</span>
							</label>
							<label class="field">
								<span class="field-label">Itérations au plus</span>
								<input
									name="maxIterations"
									inputmode="numeric"
									value={data.settings.maxIterations}
									disabled={!editable}
									class="input tabular w-36"
								/>
							</label>
						</div>
					</fieldset>

					<fieldset class="flex flex-col gap-3">
						<legend class="mb-1 text-sm font-semibold">Troncature des poids</legend>
						<label class="flex min-h-11 items-center gap-3">
							<input
								type="checkbox"
								name="trim"
								checked={trim}
								onchange={(event) => (trimEdit = event.currentTarget.checked)}
								disabled={!editable}
								class="accent-ink size-5 shrink-0"
							/>
							<span class="text-sm">Borner les poids</span>
						</label>
						<div class="flex flex-wrap gap-4" class:opacity-60={!trim}>
							<label class="field">
								<span class="field-label">Borne basse L</span>
								<input
									name="minWeight"
									inputmode="decimal"
									value={formatDecimal(data.settings.minWeight, 4)}
									disabled={!editable}
									class="input tabular w-28"
								/>
							</label>
							<label class="field">
								<span class="field-label">Borne haute U</span>
								<input
									name="maxWeight"
									inputmode="decimal"
									value={formatDecimal(data.settings.maxWeight, 4)}
									disabled={!editable}
									class="input tabular w-28"
								/>
							</label>
						</div>
						<p class="text-muted text-xs">
							{#if trim}
								Aucun répondant ne pèsera moins de {formatDecimal(data.settings.minWeight, 4)} ni plus de
								{formatDecimal(data.settings.maxWeight, 4)} répondants moyens. Borner protège d'un répondant
								rare qui ferait à lui seul le résultat, au prix d'un écart résiduel aux cibles, que le diagnostic
								chiffre.
							{:else}
								Sans bornes, les marges sont atteintes exactement, mais un répondant rare peut recevoir un
								poids très élevé. Surveillez le rapport w max / w min dans l'onglet Qualité.
							{/if}
						</p>
					</fieldset>

					{#if withMissing.length > 0}
						<label class="border-ink/20 rounded-field flex items-start gap-3 border p-3">
							<input
								type="checkbox"
								name="acceptMissing"
								disabled={!editable}
								class="accent-ink mt-0.5 size-5 shrink-0"
							/>
							<span class="text-sm">
								Je constate les valeurs manquantes sur {withMissing
									.map((report) => `« ${report.label} » (${formatCount(report.missing)})`)
									.join(', ')}. Ces répondants sont gardés, avec un poids neutre sur la variable
								concernée ; la note méthodologique le mentionnera.
							</span>
						</label>
					{/if}

					{#if editable}
						<div class="flex flex-wrap items-center gap-3">
							<button
								type="submit"
								disabled={computing || data.variableCount === 0}
								class="btn {computeNeeded ? 'btn-primary' : 'btn-tonal'}"
							>
								{computing ? 'Calcul en cours…' : 'Lancer le calcul'}
							</button>
							<p class="text-muted text-xs" aria-live="polite">
								{computing
									? `Calage de ${formatCount(data.respondents)} répondants, puis écriture des poids.`
									: 'Chaque calcul crée une nouvelle version, consignée au journal.'}
							</p>
						</div>
					{:else}
						<p class="text-muted text-sm">
							Il faut le droit « Redresser un sondage » pour lancer un calcul.
						</p>
					{/if}
				</div>
			</Panel>
		</form>

		<Panel
			title="Convergence du dernier calcul"
			description="Écart maximal restant entre une marge obtenue et sa cible, après chaque itération, sur une échelle logarithmique. La courbe doit passer sous le trait du seuil ε."
		>
			{#if !data.convergence}
				<p class="text-muted text-sm">
					{latest
						? "Ce calcul date d'avant l'enregistrement de la trace : relancez-le pour la voir."
						: 'Aucun calcul pour le moment.'}
				</p>
			{:else}
				<EChart
					svg={data.convergence.svg}
					option={data.convergence.option}
					height={data.convergence.height}
					label="Écart maximal aux cibles par itération, de {formatDecimal(
						(data.history[0]?.maxDeviation ?? 0) * 100,
						4
					)} à {formatDecimal((data.history.at(-1)?.maxDeviation ?? 0) * 100, 4)} point"
				/>
				<details class="mt-3 text-sm">
					<summary class="text-coral-ink min-h-11 cursor-pointer py-2 underline"
						>Voir les {data.history.length} itérations en tableau</summary
					>
					<table class="data-table mt-2 max-w-sm text-sm">
						<thead>
							<tr>
								<th scope="col">Itération</th>
								<th scope="col" class="text-right">Écart maximal</th>
							</tr>
						</thead>
						<tbody>
							{#each data.history as step (step.iteration)}
								<tr>
									<td class="tabular">{step.iteration}</td>
									<td class="tabular text-right">{formatDecimal(step.maxDeviation * 100, 4)} pt</td>
								</tr>
							{/each}
						</tbody>
					</table>
				</details>
			{/if}
		</Panel>
	</div>

	<aside class="flex min-w-0 flex-col gap-6">
		<Panel title="Dernier calcul">
			{#if !latest || !diagnostics}
				<p class="text-muted text-sm">
					Aucun poids calculé. Rien n'est publié tant que vous ne le décidez pas.
				</p>
			{:else}
				<dl class="flex flex-col gap-2.5 text-sm">
					<div class="flex justify-between gap-3">
						<dt class="text-muted">Version</dt>
						<dd class="tabular font-semibold">{latest.version}</dd>
					</div>
					<div class="flex justify-between gap-3">
						<dt class="text-muted">Calculée le</dt>
						<dd class="text-right">{formatDate(latest.computedAt)}</dd>
					</div>
					<div class="flex justify-between gap-3">
						<dt class="text-muted">Convergence</dt>
						<dd class={diagnostics.converged ? 'font-semibold' : 'text-danger font-semibold'}>
							{diagnostics.converged ? 'Oui' : 'Non'}, {diagnostics.iterations} itération{diagnostics.iterations >
							1
								? 's'
								: ''}
						</dd>
					</div>
					<div class="flex justify-between gap-3">
						<dt class="text-muted">Écart maximal</dt>
						<dd class="tabular">{formatDecimal(diagnostics.maxDeviation * 100, 3)} pt</dd>
					</div>
				</dl>
				<a
					href="/admin/sondages/{data.survey.id}/redressement/qualite"
					class="text-coral-ink mt-3 inline-flex min-h-11 items-center text-sm underline"
					>Lire le tableau de bord qualité</a
				>
			{/if}
		</Panel>

		{#if latest}
			<Panel title="Publication">
				<p class="text-sm">
					{#if latest.isPublished}
						Proposée au public depuis le {formatDate(latest.publishedAt)}, comme seconde lecture à côté
						des données brutes.
					{:else}
						Non publiée : le site public n'affiche que les données brutes.
					{/if}
				</p>

				{#if !latest.isPublished && publishBlocked}
					<p class="text-danger mt-2 text-sm">
						{stale
							? 'Des réponses sont arrivées depuis ce calcul : relancez-le avant de publier.'
							: 'Les marges ont changé depuis ce calcul : relancez-le avant de publier.'}
					</p>
				{/if}

				{#if editable}
					<div class="mt-4">
						{#if latest.isPublished}
							<form method="POST" action="?/unpublish" use:enhance>
								<button type="submit" class="btn btn-tonal">Retirer du site</button>
							</form>
						{:else}
							<form method="POST" action="?/publish" use:enhance>
								<button
									type="submit"
									disabled={publishBlocked}
									class="btn max-w-full whitespace-normal {publishBlocked ? 'btn-tonal' : 'btn-primary'}"
								>
									Publier la lecture redressée
								</button>
							</form>
						{/if}
					</div>
				{/if}

				{#if data.survey.status === 'PUBLISHED' && latest.isPublished}
					<a
						href="/donnees/{data.survey.slug}?lecture=redresse"
						class="text-coral-ink mt-3 inline-flex min-h-11 items-center text-sm underline"
					>
						Voir la lecture redressée
					</a>
				{/if}

				{#if editable}
					<!-- `details` : la confirmation en deux temps marche sans JavaScript. -->
					<details class="border-ink/10 mt-5 border-t pt-4">
						<summary class="btn btn-ghost text-danger">Effacer les poids</summary>
						<p class="text-muted my-3 text-sm">
							Les poids calculés sont effacés. Les marges saisies sont conservées.
						</p>
						<form method="POST" action="?/clear" use:enhance>
							<button type="submit" class="btn btn-danger">Confirmer l'effacement</button>
						</form>
					</details>
				{/if}
			</Panel>
		{/if}
	</aside>
</div>
