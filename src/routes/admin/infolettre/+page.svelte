<script lang="ts">
	import { enhance } from '$app/forms';
	import { Callout } from '@kotbo/ui';
	import CounterStrip from '$components/admin/CounterStrip.svelte';
	import FilterBar from '$components/admin/FilterBar.svelte';
	import Flash from '$components/admin/Flash.svelte';
	import PageHeader from '$components/admin/PageHeader.svelte';
	import Panel from '$components/admin/Panel.svelte';
	import StatusBadge from '$components/admin/StatusBadge.svelte';
	import Table from '$components/admin/Table.svelte';
	import { formatCount, formatDate } from '$lib/shared/format';
	import type { ActionData, PageData } from './$types';

	let { data, form }: { data: PageData; form: ActionData } = $props();

	const previous = $derived(data.page > 1 ? data.page - 1 : null);
	const next = $derived(data.page < data.pages ? data.page + 1 : null);

	/**
	 * L'adresse d'une page de la liste, recherche conservee.
	 *
	 * Construite a la main plutot qu'avec `URLSearchParams` : la regle
	 * `svelte/prefer-svelte-reactivity` interdit la classe native dans un
	 * composant, et deux parametres ne valent pas d'en importer une reactive.
	 */
	function pageHref(target: number): string {
		const parts: string[] = [];
		if (data.search !== '') parts.push(`q=${encodeURIComponent(data.search)}`);
		if (target > 1) parts.push(`page=${target}`);
		return parts.length === 0 ? '?' : `?${parts.join('&')}`;
	}
</script>

<svelte:head><title>Infolettre, back-office</title></svelte:head>

<PageHeader
	title="Infolettre"
	description="Les personnes qui ont demandé à recevoir des nouvelles. C'est la seule liste nominative du site."
>
	{#snippet actions()}
		{#if data.manageable}
			<a href="/admin/infolettre/abonnes.csv" class="btn btn-tonal">Exporter en CSV</a>
		{/if}
		<a href="/admin/infolettre/campagnes" class="btn btn-primary">Voir les campagnes</a>
	{/snippet}
</PageHeader>

<Flash message={form?.message} />

{#if !data.mailConfigured}
	<Callout variant="warning" title="L'envoi n'est pas configuré" class="mb-5">
		<code class="font-mono text-xs">RESEND_TOKEN</code> manque dans l'environnement du serveur. Les
		inscriptions sont enregistrées, mais aucun lien de confirmation ne part tant que la clé n'est pas
		renseignée.
	</Callout>
{/if}

<CounterStrip
	counters={[
		{ label: 'Abonnés', total: data.total, current: data.lastThirty },
		{ label: 'Confirmées', total: data.confirmed },
		{ label: 'En attente de confirmation', total: data.pending }
	]}
/>

<FilterBar active={data.search !== ''}>
	<label class="field w-full sm:w-72">
		<span class="field-label">Chercher une adresse</span>
		<input
			type="search"
			name="q"
			value={data.search}
			placeholder="exemple@courriel.fr"
			class="input"
		/>
	</label>
</FilterBar>

{#if data.search !== ''}
	<p class="text-muted mb-3 text-sm" role="status">
		{formatCount(data.matching)} adresse{data.matching > 1 ? 's' : ''} contenant « {data.search} », sur
		{formatCount(data.total)}.
	</p>
{/if}

<Table
	empty={data.subscribers.length === 0}
	emptyTitle={data.search === '' ? 'Personne pour le moment' : 'Aucune adresse ne correspond'}
	emptyDescription={data.search === ''
		? "Le formulaire d'inscription vit sur la page d'accueil et sur /infolettre. Les inscriptions apparaîtront ici."
		: 'Essayez une autre recherche, ou affichez toute la liste.'}
	minWidth="44rem"
>
	{#snippet head()}
		<th scope="col">Adresse</th>
		<th scope="col">Inscription</th>
		<th scope="col">État</th>
		{#if data.manageable}
			<th scope="col" class="text-right">Actions</th>
		{/if}
	{/snippet}

	{#snippet body()}
		{#each data.subscribers as subscriber (subscriber.id)}
			<tr>
				<td class="break-all">{subscriber.email}</td>
				<td class="text-muted">{formatDate(subscriber.createdAt)}</td>
				<td>
					<StatusBadge status={subscriber.confirmedAt ? 'CONFIRMED' : 'UNCONFIRMED'} />
				</td>
				{#if data.manageable}
					<td>
						<div class="flex flex-wrap items-start justify-end gap-2">
							{#if !subscriber.confirmedAt && data.mailConfigured}
								<form method="POST" action="?/resendConfirmation" use:enhance>
									<input type="hidden" name="email" value={subscriber.email} />
									<button type="submit" class="btn btn-tonal btn-sm">Renvoyer le lien</button>
								</form>
							{/if}
							<!-- `details` : la confirmation en deux temps marche aussi sans JavaScript. -->
							<details class="text-right">
								<summary class="btn btn-ghost btn-sm list-none">Désabonner</summary>
								<form method="POST" action="?/unsubscribe" use:enhance class="mt-2">
									<input type="hidden" name="email" value={subscriber.email} />
									<button type="submit" class="btn btn-danger btn-sm">
										Confirmer la désinscription
									</button>
								</form>
							</details>
						</div>
					</td>
				{/if}
			</tr>
		{/each}
	{/snippet}
</Table>

{#if data.pages > 1}
	<nav class="mt-5 flex flex-wrap items-center justify-between gap-3" aria-label="Pages de la liste">
		{#if previous}
			<a href={pageHref(previous)} class="btn btn-tonal">Page précédente</a>
		{:else}
			<span></span>
		{/if}

		<p class="text-muted text-sm">Page {data.page} sur {data.pages}</p>

		{#if next}
			<a href={pageHref(next)} class="btn btn-tonal">Page suivante</a>
		{:else}
			<span></span>
		{/if}
	</nav>
{/if}

<div class="mt-6 flex flex-col gap-6">
	{#if data.manageable}
		<details class="section-card px-5 py-3" open={data.total === 0}>
			<summary class="min-h-11 cursor-pointer content-center text-sm font-semibold">
				Importer des adresses
			</summary>
			<form method="POST" action="?/import" use:enhance class="flex flex-col gap-3 py-2">
				<label class="field">
					<span class="field-label">Adresses à importer</span>
					<textarea
						name="emails"
						rows="4"
						required
						placeholder="alice@exemple.fr, bob@exemple.fr"
						aria-describedby="import-aide"
						class="input"
					></textarea>
				</label>
				<p id="import-aide" class="field-hint mt-0!">
					Collez une colonne copiée depuis un tableur, ou une liste tapée à la main : une adresse
					par ligne, ou séparées par une virgule. Une adresse importée ici est confirmée d'office.
				</p>
				<div>
					<button type="submit" class="btn btn-tonal">Importer ces adresses</button>
				</div>
			</form>
		</details>
	{/if}

	<Panel title="Consentement et données">
		<div class="flex max-w-3xl flex-col gap-2 text-sm">
			<p>
				Une adresse saisie sur le site ou dans un sondage reçoit un lien de confirmation ; sans clic
				dans les 30 jours, elle est effacée. Seules les adresses confirmées reçoivent les
				campagnes.
			</p>
			<p class="text-muted">
				La base retient l'adresse, la date, et l'empreinte tronquée de l'adresse IP quand elle
				existe. Cette empreinte prouve le consentement et ne sort jamais de la base : ni à l'écran,
				ni à l'export. Aucune relation ne relie un abonné à une réponse de sondage. Une adresse
				importée ou reçue via un sondage ne porte pas d'empreinte, faute d'IP à prouver.
			</p>
		</div>
	</Panel>
</div>
