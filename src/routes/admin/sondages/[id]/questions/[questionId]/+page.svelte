<script lang="ts">
	import { enhance } from '$app/forms';
	import Flash from '$components/admin/Flash.svelte';
	import PageHeader from '$components/admin/PageHeader.svelte';
	import Panel from '$components/admin/Panel.svelte';
	import { formatCount } from '$lib/shared/format';
	import type { ActionData, PageData } from './$types';

	let { data, form }: { data: PageData; form: ActionData } = $props();
</script>

<svelte:head><title>{data.question.label}, back-office</title></svelte:head>

<PageHeader
	title={data.question.label}
	breadcrumb={[
		{ label: 'Sondages', href: '/admin/sondages' },
		{ label: 'Enquête', href: `/admin/sondages/${data.surveyId}` }
	]}
	description="{data.type.label}. {data.type.description}"
/>

<Flash message={form?.message} />

<div class="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-start">
	<div class="flex flex-col gap-6">
		<Panel title="La question">
			<form method="POST" action="?/save" use:enhance class="flex flex-col gap-4">
				<label class="field">
					<span class="field-label">Libellé</span>
					<textarea name="label" rows="2" required class="input">{data.question.label}</textarea>
					<span class="field-hint">
						Le libellé exact posé sur le terrain. Il est affiché avec chaque graphique, parce que la
						formulation fait partie du résultat.
					</span>
				</label>

				<label class="field">
					<span class="field-label">Aide à la passation</span>
					<textarea name="help" rows="2" class="input">{data.question.help ?? ''}</textarea>
				</label>

				<label class="flex min-h-11 items-start gap-2.5">
					<input
						type="checkbox"
						name="isCrossable"
						checked={data.question.isCrossable}
						disabled={!data.type.crossable}
						class="accent-ink mt-1 size-4"
					/>
					<span class="text-sm">
						<span class="font-semibold">Proposer au croisement</span>
						<span class="text-muted block text-xs">
							{#if data.type.crossable}
								Décochez pour retirer cette question de l'explorateur public.
							{:else}
								Ce type n'est jamais croisable : trop de modalités, et risque de réidentification.
							{/if}
						</span>
					</span>
				</label>

				<!-- Repliee quand elle ne sert pas : un champ ferme est quand meme soumis. -->
				<details open={!data.type.usesOptions || data.question.config.trim() !== '{}'}>
					<summary class="flex min-h-11 cursor-pointer items-center text-sm font-semibold">
						Configuration avancée (JSON)
					</summary>
					<label class="field mt-2">
						<span class="sr-only">Configuration (JSON)</span>
						<textarea name="config" rows="6" spellcheck="false" class="input font-mono text-xs!"
							>{data.question.config}</textarea
						>
						<span class="field-hint">
							Bornes d'une échelle, unité et tranches d'un nombre. Validée par le type de question :
							une configuration refusée n'est pas enregistrée.
						</span>
					</label>
				</details>

				<div>
					<button type="submit" class="btn btn-primary">Enregistrer la question</button>
				</div>
			</form>
		</Panel>

		{#if data.type.usesOptions}
			<Panel
				title="Modalités"
				description="Les modalités marquées « sans réponse » sont comptées comme les autres, mais affichées en retrait et en gris."
			>
				{#if data.options.length === 0}
					<p class="text-muted text-sm">
						Aucune modalité. Ajoutez-en ci-dessous : sans elles, la synchronisation refusera les
						réponses qui portent sur cette question.
					</p>
				{:else}
					<ul class="divide-ink/10 divide-y">
						{#each data.options as option (option.id)}
							<li class="py-4 first:pt-0 last:pb-0">
								<form
									method="POST"
									action="?/updateOption"
									use:enhance
									class="flex flex-wrap items-end gap-2"
								>
									<input type="hidden" name="optionId" value={option.id} />

									<label class="field flex-1 basis-48">
										<span class="field-label">Libellé</span>
										<input name="label" value={option.label} class="input" />
									</label>

									<label class="field">
										<span class="field-label">Couleur</span>
										<input
											type="color"
											name="color"
											value={option.color ?? '#FF5757'}
											class="input h-11 w-16 p-1!"
										/>
									</label>

									<label class="flex min-h-11 items-center gap-2 text-sm">
										<input
											type="checkbox"
											name="isNonResponse"
											checked={option.isNonResponse}
											class="accent-ink size-4"
										/>
										Sans réponse
									</label>

									<button type="submit" class="btn btn-tonal">Enregistrer</button>
								</form>

								<div class="mt-2 flex items-center justify-between gap-3">
									<code class="text-muted bg-cream min-w-0 rounded px-1.5 py-0.5 text-xs break-all">
										{option.code}
									</code>
									<form method="POST" action="?/deleteOption" use:enhance>
										<input type="hidden" name="optionId" value={option.id} />
										<button
											type="submit"
											class="btn btn-danger btn-sm"
											aria-label="Supprimer la modalité « {option.label} »"
										>
											Supprimer
										</button>
									</form>
								</div>
							</li>
						{/each}
					</ul>
				{/if}

				{#snippet footer()}
					<form method="POST" action="?/addOption" use:enhance class="flex flex-wrap items-end gap-2">
						<label class="field flex-1 basis-56">
							<span class="field-label">Nouvelle modalité</span>
							<input name="label" required placeholder="Le pouvoir d'achat" class="input" />
						</label>
						<label class="flex min-h-11 items-center gap-2 text-sm">
							<input type="checkbox" name="isNonResponse" class="accent-ink size-4" />
							Sans réponse
						</label>
						<button type="submit" class="btn btn-tonal">Ajouter la modalité</button>
					</form>
				{/snippet}
			</Panel>

			{#if data.options.length > 0}
				<Panel
					title="Regroupement en blocs"
					description="Associez chaque modalité à un bloc (par exemple Total gauche, Total centre, Total droite) pour activer le regroupement dans l'explorateur public. Laissez vide pour garder la modalité séparée."
				>
					<form method="POST" action="?/saveBlocs" use:enhance class="flex flex-col gap-3">
						<datalist id="bloc-presets">
							<option value="Total gauche"></option>
							<option value="Total centre"></option>
							<option value="Total droite"></option>
						</datalist>

						<ul class="divide-ink/10 divide-y">
							{#each data.options as option (option.id)}
								<li class="flex flex-wrap items-center justify-between gap-2 py-2">
									<span class="min-w-0 flex-1 basis-48 text-sm font-medium break-words">
										{option.label}
									</span>
									<input
										type="text"
										name="bloc:{option.code}"
										value={option.bloc}
										list="bloc-presets"
										placeholder="Aucun bloc"
										aria-label="Bloc pour {option.label}"
										class="input sm:max-w-56"
									/>
								</li>
							{/each}
						</ul>

						<div>
							<button type="submit" class="btn btn-tonal">Enregistrer les blocs</button>
						</div>
					</form>
				</Panel>
			{/if}
		{/if}
	</div>

	<aside>
		<Panel title="Repères">
			<dl class="flex flex-col gap-3 text-sm">
				<div class="flex justify-between gap-3">
					<dt class="text-muted">Code</dt>
					<dd class="min-w-0">
						<code class="bg-cream rounded px-1.5 py-0.5 text-xs break-all">{data.question.code}</code>
					</dd>
				</div>
				<div class="flex justify-between gap-3">
					<dt class="text-muted">Type</dt>
					<dd class="font-semibold">{data.type.label}</dd>
				</div>
				<div class="flex justify-between gap-3">
					<dt class="text-muted">Réponses</dt>
					<dd class="tabular font-semibold">{formatCount(data.question.answerCount)}</dd>
				</div>
			</dl>

			<p class="text-muted mt-4 text-xs">
				Le code entre dans les permaliens de croisement partagés à l'extérieur. Il ne peut donc plus
				être modifié après création.
			</p>
		</Panel>
	</aside>
</div>
