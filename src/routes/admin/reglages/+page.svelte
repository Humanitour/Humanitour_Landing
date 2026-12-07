<script lang="ts">
	import { enhance } from '$app/forms';
	import { Callout } from '@kotbo/ui';
	import Flash from '$components/admin/Flash.svelte';
	import PageHeader from '$components/admin/PageHeader.svelte';
	import Panel from '$components/admin/Panel.svelte';
	import { formatDate } from '$lib/shared/format';
	import type { ActionData, PageData } from './$types';

	let { data, form }: { data: PageData; form: ActionData } = $props();
</script>

<svelte:head><title>Réglages, back-office</title></svelte:head>

<PageHeader title="Réglages" description="Ce qui s'applique à l'ensemble de la plateforme." />

<Flash message={form?.message} />

<div class="max-w-2xl">
	<Panel
		title="Seuil d'anonymat"
		description="Tout agrégat portant sur moins de répondants que ce seuil est masqué, sur le site comme dans l'API."
	>
		<!-- `reset: false` : le reset du formulaire ramenerait l'ancien seuil a l'ecran. -->
		<form
			method="POST"
			use:enhance={() =>
				({ update }) =>
					update({ reset: false })}
			class="flex flex-col gap-4"
		>
			<div class="field">
				<label for="seuil" class="field-label">Nombre minimal de répondants</label>
				<input
					id="seuil"
					type="number"
					name="threshold"
					min="0"
					required
					value={data.threshold}
					aria-describedby="seuil-aide"
					class="input w-32!"
				/>
				<p id="seuil-aide" class="field-hint">
					Défaut : {data.defaultThreshold}, la norme de diffusion des données locales. Le baisser
					augmente le risque qu'un croisement fin permette de reconnaître quelqu'un. À 0, aucun
					effectif n'est masqué.
				</p>
			</div>

			<Callout>
				Le masquage s'applique dans la couche d'agrégation, pas à l'affichage : un chiffre masqué ne
				peut donc pas fuiter par un export ou par l'API. Une seconde passe masque une case
				supplémentaire quand la première se retrouverait par soustraction.
			</Callout>

			<div class="flex flex-wrap items-center justify-between gap-3">
				<button type="submit" class="btn btn-primary">Enregistrer</button>
				{#if data.updatedAt}
					<p class="text-muted text-xs">
						Dernière modification le {formatDate(data.updatedAt)}
						{#if data.updatedBy}par {data.updatedBy}{/if}.
					</p>
				{/if}
			</div>
		</form>
	</Panel>
</div>
