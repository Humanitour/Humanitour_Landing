<script lang="ts">
	import type { Snippet } from 'svelte';
	import { page } from '$app/state';
	import { Callout } from '@kotbo/ui';
	import PageHeader from '$components/admin/PageHeader.svelte';
	import { formatDate } from '$lib/shared/format';
	import type { LayoutData } from './$types';

	let { data, children }: { data: LayoutData; children: Snippet } = $props();

	const base = $derived(`/admin/sondages/${data.survey.id}/redressement`);

	/*
	 * L ordre des onglets est l ordre du travail : on regarde l echantillon, on
	 * fixe les marges, on calcule, on juge la qualite, on publie la note. Le
	 * numero est dans le libelle parce que c est une sequence, pas un menu.
	 */
	const tabs = $derived([
		{ href: base, label: '1. Échantillon' },
		{ href: `${base}/marges`, label: '2. Marges et cibles' },
		{ href: `${base}/calcul`, label: '3. Calcul' },
		{ href: `${base}/qualite`, label: '4. Qualité' },
		{ href: `${base}/rapport`, label: '5. Rapport et export' }
	]);

	const latest = $derived(data.state);
</script>

<svelte:head><title>Redressement, {data.survey.title} | Back-office</title></svelte:head>

<PageHeader
	title="Redressement"
	breadcrumb={[
		{ label: 'Sondages', href: '/admin/sondages' },
		{ label: data.survey.title, href: `/admin/sondages/${data.survey.id}` }
	]}
	description="Calage sur marges (Deville et Särndal, méthode raking ratio) : chaque répondant reçoit un poids pour que l'échantillon rejoigne les parts de la population. La lecture brute reste celle affichée par défaut sur le site public."
/>

<p class="-mt-4 mb-4 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm" role="status">
	{#if !latest}
		<span class="text-muted">Aucun calcul pour l'instant.</span>
	{:else}
		<span class="badge text-xs font-semibold {latest.isPublished ? 'badge-success' : 'badge-neutral'}">
			{latest.isPublished ? 'Publiée à côté de la lecture brute' : 'Non publiée'}
		</span>
		<span class="text-muted">
			Version {latest.version}, calculée le {formatDate(latest.computedAt)}{latest.computedBy
				? ` par ${latest.computedBy}`
				: ''}.
		</span>
	{/if}
</p>

{#if latest && (latest.marginsChanged || latest.unweighted > 0)}
	<Callout variant="warning" title="Ce calcul n'est plus à jour" class="mb-4">
		{#if latest.marginsChanged}
			<p>Les marges ont changé depuis ce calcul.</p>
		{/if}
		{#if latest.unweighted > 0}
			<p>{latest.unweighted} réponse{latest.unweighted > 1 ? 's' : ''} sans poids.</p>
		{/if}
		<p><a href="{base}/calcul" class="font-semibold underline">Relancer le calcul</a></p>
	</Callout>
{/if}

<!-- Des liens et non des onglets JS : chaque etape est une page. -->
<nav aria-label="Étapes du redressement" class="tab-group mb-6">
	{#each tabs as tab (tab.href)}
		{@const current = page.url.pathname === tab.href}
		<a
			href={tab.href}
			aria-current={current ? 'page' : undefined}
			class="tab-button"
			class:active={current}
		>
			{tab.label}
		</a>
	{/each}
</nav>

{@render children()}
