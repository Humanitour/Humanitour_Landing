<script lang="ts">
	import { enhance } from '$app/forms';
	import Flash from '$components/admin/Flash.svelte';
	import PageHeader from '$components/admin/PageHeader.svelte';
	import Panel from '$components/admin/Panel.svelte';
	import type { Banner } from '$lib/shared/banners';
	import type { SubmitFunction } from '@sveltejs/kit';
	import type { ActionData, PageData } from './$types';

	let { data, form }: { data: PageData; form: ActionData } = $props();

	const placementLabel = (value: string) =>
		data.placements.find((entry) => entry.value === value)?.label;

	// Un refus garde la saisie ; seul un nouveau bandeau cree vide le formulaire.
	const keepValues =
		(reset: boolean): SubmitFunction =>
		() =>
		async ({ result, update }) => {
			await update({ reset: reset && result.type === 'success' });
		};
</script>

<svelte:head><title>Bandeaux, back-office</title></svelte:head>

<PageHeader
	title="Bandeaux"
	description="Les annonces affichées sur le site public : leur texte, leur place et les pages concernées."
/>

<Flash message={form?.message} />

{#snippet fields(banner: Banner | null)}
	<form
		method="POST"
		action="?/save"
		use:enhance={keepValues(!banner)}
		class="grid gap-4 sm:grid-cols-2"
	>
		<input type="hidden" name="id" value={banner?.id ?? ''} />
		<label class="field sm:col-span-2">
			<span class="field-label">Texte</span>
			<textarea name="text" required maxlength={data.textMax} rows="3" class="input"
				>{banner?.text ?? ''}</textarea
			>
		</label>
		<label class="field">
			<span class="field-label">Intitulé du lien (facultatif)</span>
			<input name="linkLabel" value={banner?.linkLabel ?? ''} class="input" />
		</label>
		<label class="field">
			<span class="field-label">Adresse du lien</span>
			<input name="linkHref" value={banner?.linkHref ?? ''} placeholder="/page" class="input" />
		</label>
		<label class="field">
			<span class="field-label">Emplacement</span>
			<select name="placement" class="input">
				{#each data.placements as placement (placement.value)}
					<option value={placement.value} selected={placement.value === banner?.placement}>
						{placement.label}
					</option>
				{/each}
			</select>
		</label>
		<label class="field">
			<span class="field-label">Pages (vide : tout le site)</span>
			<input
				name="paths"
				value={banner?.paths.join(', ') ?? ''}
				placeholder="/, /donnees"
				class="input"
			/>
		</label>
		<p class="text-muted text-sm sm:col-span-2">
			« / » vise l’accueil seul, « /donnees » couvre aussi ses sous-pages. L’encart en bas à droite
			est toujours fermable, pour ne jamais masquer la page.
		</p>
		<div class="flex flex-wrap items-center gap-x-6 gap-y-2 sm:col-span-2">
			<label class="flex min-h-11 items-center gap-2">
				<input type="checkbox" name="closable" checked={banner?.closable ?? true} />
				Le visiteur peut le fermer
			</label>
			<label class="flex min-h-11 items-center gap-2">
				<input type="checkbox" name="active" checked={banner?.active ?? true} />
				Affiché sur le site
			</label>
			<button type="submit" class="btn btn-primary ml-auto">
				{banner ? 'Enregistrer' : 'Créer le bandeau'}
			</button>
		</div>
	</form>
{/snippet}

<div class="flex flex-col gap-6">
	{#each data.banners as banner (banner.id)}
		<Panel
			title={banner.active ? placementLabel(banner.placement) : 'Masqué'}
			description={banner.paths.length ? banner.paths.join(', ') : 'Tout le site'}
		>
			{@render fields(banner)}

			<details class="mt-3">
				<summary class="btn btn-ghost btn-sm list-none">Supprimer</summary>
				<form method="POST" action="?/delete" use:enhance class="mt-2">
					<input type="hidden" name="id" value={banner.id} />
					<button type="submit" class="btn btn-danger btn-sm">Confirmer la suppression</button>
				</form>
			</details>
		</Panel>
	{:else}
		<p class="text-muted">Aucun bandeau : rien ne s’affiche sur le site.</p>
	{/each}

	<Panel title="Nouveau bandeau">{@render fields(null)}</Panel>
</div>
