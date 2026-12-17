<script lang="ts">
	import { onMount } from 'svelte';
	import { deserialize, enhance } from '$app/forms';
	import { invalidateAll } from '$app/navigation';
	import { Callout } from '@kotbo/ui';
	import { closeAfter } from '$components/admin/enhance';
	import CounterStrip from '$components/admin/CounterStrip.svelte';
	import Dialog from '$components/admin/Dialog.svelte';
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

	let selected: string[] = $state([]);
	let confirming = $state(false);
	// Sans JavaScript, rien ne reactiverait des boutons desactives au rendu serveur.
	let hydrated = $state(false);
	onMount(() => {
		hydrated = true;
	});

	// Changer de page ou de recherche vide la selection : on n'agit pas sur une
	// adresse qu'on ne voit plus.
	$effect.pre(() => {
		void data.subscribers;
		selected = [];
	});

	const allSelected = $derived(
		data.subscribers.length > 0 && selected.length === data.subscribers.length
	);
	const none = $derived(hydrated && selected.length === 0);

	// Suivi du renvoi groupé : une requête par adresse, pour compter en direct.
	let sending: {
		total: number;
		done: number;
		sent: number;
		running: boolean;
		error: string;
	} | null = $state(null);

	/** Renvoie 1 si le lien est parti, 0 si l'adresse est ignorée ; lève le message sinon. */
	async function resendOne(id: string): Promise<number> {
		const body = new FormData();
		body.set('ids', id);
		const response = await fetch('?/bulkResend', {
			method: 'POST',
			headers: { 'x-sveltekit-action': 'true' },
			body
		}).catch(() => {
			throw new Error('La connexion a été coupée.');
		});
		const result = deserialize(await response.text());
		if (result.type === 'success') return Number(result.data?.sent);
		throw new Error(
			result.type === 'failure' ? String(result.data?.message) : 'Le serveur a refusé la demande.'
		);
	}

	async function resendSelection(event: SubmitEvent) {
		// Les autres boutons du formulaire (export) gardent leur envoi natif.
		if ((event.submitter as HTMLButtonElement | null)?.value !== 'resend') return;
		event.preventDefault();
		if (sending?.running) return;

		const ids = [...selected];
		sending = { total: ids.length, done: 0, sent: 0, running: true, error: '' };

		for (const id of ids) {
			try {
				const sent = await resendOne(id);
				sending.sent += sent;
				sending.done += 1;
				// shortcut: cadence fixe sous la limite de débit de Resend, pas de reprise sur 429.
				if (sent > 0 && sending.done < ids.length) await new Promise((r) => setTimeout(r, 500));
			} catch (error) {
				sending.error = error instanceof Error ? error.message : String(error);
				break;
			}
		}

		sending.running = false;
		await invalidateAll();
	}

	function toggleAll() {
		selected = allSelected ? [] : data.subscribers.map((subscriber) => subscriber.id);
	}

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
		<code class="font-mono text-xs">RESEND_TOKEN</code> manque dans l'environnement du serveur. Les inscriptions
		sont enregistrées, mais aucun lien de confirmation ne part tant que la clé n'est pas renseignée.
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

{#if data.manageable && data.subscribers.length > 0}
	<form
		id="bulk"
		method="POST"
		action="?/bulkResend"
		onsubmit={resendSelection}
		class="mb-3 flex flex-wrap items-center gap-2"
	>
		{#if hydrated}
			<label class="flex min-h-11 items-center gap-3 px-3 text-sm">
				<input
					type="checkbox"
					checked={allSelected}
					indeterminate={selected.length > 0 && !allSelected}
					onchange={toggleAll}
					class="accent-ink size-4"
				/>
				<span>
					{selected.length > 0
						? `${selected.length} sélectionnée${selected.length > 1 ? 's' : ''}`
						: 'Tout sélectionner sur cette page'}
				</span>
			</label>
		{/if}
		{#if data.mailConfigured}
			<button
				type="submit"
				value="resend"
				disabled={none || sending?.running}
				class="btn btn-ghost btn-sm min-h-11"
			>
				{sending?.running ? 'Envoi en cours…' : 'Renvoyer le lien'}
			</button>
		{/if}
		<button
			type="submit"
			formmethod="GET"
			formaction="/admin/infolettre/abonnes.csv"
			disabled={none}
			class="btn btn-ghost btn-sm min-h-11"
		>
			Exporter la sélection
		</button>
		{#if hydrated}
			<button
				type="button"
				onclick={() => (confirming = true)}
				disabled={none}
				class="btn btn-danger btn-sm min-h-11"
			>
				Désabonner
			</button>
		{/if}
	</form>
{/if}

{#if sending}
	{@const skipped = sending.done - sending.sent}
	<section class="section-card mb-3 px-5 py-4" aria-label="Renvoi des liens de confirmation">
		<div
			class="bg-cream border-ink/15 h-3 overflow-hidden rounded-full border"
			role="progressbar"
			aria-valuemin={0}
			aria-valuemax={sending.total}
			aria-valuenow={sending.done}
			aria-label="Adresses traitées"
		>
			<div class="bg-ink h-full" style="width: {(sending.done / sending.total) * 100}%"></div>
		</div>
		<p class="mt-2 text-sm" role="status">
			{sending.sent} lien{sending.sent > 1 ? 's' : ''} envoyé{sending.sent > 1 ? 's' : ''},
			{sending.done} sur {sending.total} adresse{sending.total > 1 ? 's' : ''} traitée{sending.done >
			1
				? 's'
				: ''}.
			{#if skipped > 0}
				{skipped} ignorée{skipped > 1 ? 's' : ''} : déjà confirmée{skipped > 1 ? 's' : ''} ou relancée{skipped >
				1
					? 's'
					: ''} récemment.
			{/if}
			{#if sending.running}
				Gardez cette page ouverte jusqu'à la fin.
			{/if}
		</p>
		{#if sending.error}
			<p class="text-danger mt-2 text-sm" role="alert">Envoi interrompu : {sending.error}</p>
		{/if}
	</section>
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
		{#if data.manageable}
			<th scope="col"><span class="sr-only">Sélection</span></th>
		{/if}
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
				{#if data.manageable}
					<td class="w-px">
						<label class="flex size-11 items-center justify-center">
							<span class="sr-only">Sélectionner {subscriber.email}</span>
							<input
								type="checkbox"
								form="bulk"
								name="ids"
								value={subscriber.id}
								bind:group={selected}
								class="accent-ink size-4"
							/>
						</label>
					</td>
				{/if}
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
	<nav
		class="mt-5 flex flex-wrap items-center justify-between gap-3"
		aria-label="Pages de la liste"
	>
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

<Dialog open={confirming} title="Désabonner la sélection ?" onClose={() => (confirming = false)}>
	<p>
		{selected.length} adresse{selected.length > 1 ? 's seront effacées' : ' sera effacée'} de la liste.
		Rien ne se récupère ensuite.
	</p>
	{#snippet footer()}
		<button type="button" onclick={() => (confirming = false)} class="btn btn-ghost min-h-11">
			Annuler
		</button>
		<form
			method="POST"
			action="?/bulkUnsubscribe"
			use:enhance={closeAfter(() => (confirming = false))}
		>
			{#each selected as id (id)}
				<input type="hidden" name="ids" value={id} />
			{/each}
			<button type="submit" class="btn btn-danger min-h-11">Désabonner</button>
		</form>
	{/snippet}
</Dialog>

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
						class="input"></textarea>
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
				dans les 30 jours, elle est effacée. Seules les adresses confirmées reçoivent les campagnes.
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
