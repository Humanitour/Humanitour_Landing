<script lang="ts">
	import { enhance } from '$app/forms';
	import { ToggleSwitch } from '@kotbo/ui';
	import BannerForm from '$components/admin/BannerForm.svelte';
	import Dialog from '$components/admin/Dialog.svelte';
	import { closeAfter } from '$components/admin/enhance';
	import Flash from '$components/admin/Flash.svelte';
	import PageHeader from '$components/admin/PageHeader.svelte';
	import Panel from '$components/admin/Panel.svelte';
	import { pageLabel, type Banner } from '$lib/shared/banners';
	import type { ActionData, PageData } from './$types';

	let { data, form }: { data: PageData; form: ActionData } = $props();

	/** `null` : la liste ; `new` : creation ; sinon l'identifiant modifie. */
	let editing = $state<string | null>(null);
	let removing = $state<Banner | null>(null);

	const edited = $derived(data.banners.find((banner) => banner.id === editing));
	const online = $derived(data.banners.filter((banner) => banner.active).length);
	const placementLabel = (value: string) =>
		data.placements.find((entry) => entry.value === value)?.label;
	const pagesLabel = (paths: readonly string[]) =>
		paths.length ? paths.map(pageLabel).join(', ') : 'Tout le site';
</script>

<svelte:head><title>Bandeaux, back-office</title></svelte:head>

<PageHeader
	title="Bandeaux"
	description="Les annonces affichées sur le site public : leur texte, leur place et les pages concernées."
/>

<Flash message={form?.message} />

{#if editing}
	<Panel title={editing === 'new' ? 'Nouveau bandeau' : 'Modifier le bandeau'}>
		{#key editing}
			<BannerForm
				banner={edited}
				placements={data.placements}
				colors={data.colors}
				textMax={data.textMax}
				onDone={() => (editing = null)}
			/>
		{/key}
	</Panel>
{:else}
	<div class="mb-4 flex justify-end">
		<button type="button" class="btn btn-primary" onclick={() => (editing = 'new')}>
			Nouveau bandeau
		</button>
	</div>

	<p class="text-muted mb-3 text-sm" role="status">
		{online} affiché{online > 1 ? 's' : ''} sur le site, {data.banners.length - online} masqué{data
			.banners.length -
			online >
		1
			? 's'
			: ''}.
	</p>

	<Panel>
		<ul class="divide-ink/10 -my-3 divide-y">
			{#each data.banners as banner (banner.id)}
				<li class="flex flex-col gap-3 py-4 lg:flex-row lg:items-center">
					<form
						id="toggle-{banner.id}"
						method="POST"
						action="?/toggle"
						use:enhance
						class="flex min-h-11 shrink-0 items-center gap-2 text-sm font-semibold lg:w-32"
					>
						<input type="hidden" name="id" value={banner.id} />
						<ToggleSwitch
							checked={banner.active}
							ariaLabel="Afficher sur le site : {banner.text}"
							activeClass="bg-success!"
							onToggle={() =>
								(document.getElementById(`toggle-${banner.id}`) as HTMLFormElement).requestSubmit()}
						/>
						<span class={banner.active ? 'text-success' : 'text-muted'}>
							{banner.active ? 'Affiché' : 'Masqué'}
						</span>
					</form>
					<div class={['min-w-0 flex-1', !banner.active && 'opacity-60']}>
						<p class="line-clamp-2 font-medium">{banner.text}</p>
						<p class="text-muted mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
							<span>{placementLabel(banner.placement)}</span>
							<span>{pagesLabel(banner.paths)}</span>
							{#if banner.maxViews}
								<span>{banner.maxViews} pages vues au plus</span>
							{/if}
							<span>{banner.closable ? 'Fermable' : 'Toujours visible'}</span>
						</p>
					</div>
					<div class="flex flex-wrap gap-2">
						<button
							type="button"
							class="btn btn-ghost btn-sm"
							onclick={() => (editing = banner.id)}
						>
							Modifier
						</button>
						<button type="button" class="btn btn-ghost btn-sm" onclick={() => (removing = banner)}>
							Supprimer
						</button>
					</div>
				</li>
			{:else}
				<li class="text-muted py-4">
					Aucun bandeau : rien ne s’affiche sur le site. Créez-en un avec « Nouveau bandeau ».
				</li>
			{/each}
		</ul>
	</Panel>
{/if}

<Dialog open={removing !== null} title="Supprimer ce bandeau ?" onClose={() => (removing = null)}>
	{#if removing}
		<p class="mb-4">« {removing.text} »</p>
		<p class="text-muted mb-4 text-sm">
			La suppression est définitive. Pour le retirer un temps, masquez-le.
		</p>
		<form
			method="POST"
			action="?/delete"
			use:enhance={closeAfter(() => (removing = null))}
			class="flex justify-end gap-3"
		>
			<input type="hidden" name="id" value={removing.id} />
			<button type="button" class="btn btn-ghost" onclick={() => (removing = null)}>Annuler</button>
			<button type="submit" class="btn btn-danger">Supprimer</button>
		</form>
	{/if}
</Dialog>
