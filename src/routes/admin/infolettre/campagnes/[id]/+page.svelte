<script lang="ts">
	import { enhance } from '$app/forms';
	import { invalidateAll } from '$app/navigation';
	import { Callout } from '@kotbo/ui';
	import { untrack } from 'svelte';
	import { closeAfter } from '$components/admin/enhance';
	import Dialog from '$components/admin/Dialog.svelte';
	import Flash from '$components/admin/Flash.svelte';
	import MarkdownToolbar from '$components/admin/MarkdownToolbar.svelte';
	import PageHeader from '$components/admin/PageHeader.svelte';
	import Panel from '$components/admin/Panel.svelte';
	import StatusBadge from '$components/admin/StatusBadge.svelte';
	import { formatCount, formatDate } from '$lib/shared/format';
	import { brandedEmail } from '$lib/shared/mail/layout';
	import { CAMPAIGN_REASON } from '$lib/shared/newsletter';
	import type { SubmitFunction } from '@sveltejs/kit';
	import type { ActionData, PageData } from './$types';

	let { data, form }: { data: PageData; form: ActionData } = $props();

	const draft = $derived(data.campaign.status === 'DRAFT');
	const editable = $derived(draft && data.writable);

	// Etat local du formulaire, pour l'apercu en direct. Il repart des donnees
	// du serveur a chaque rechargement (apres un enregistrement, une diffusion).
	// Initialise aussi hors effet : le rendu serveur doit porter le texte, sinon
	// un enregistrement sans JavaScript l'ecraserait par des champs vides.
	let subject = $state(untrack(() => data.campaign.subject));
	let preheader = $state(untrack(() => data.campaign.preheader ?? ''));
	let markdown = $state(untrack(() => data.campaign.markdown));
	$effect.pre(() => {
		subject = data.campaign.subject;
		preheader = data.campaign.preheader ?? '';
		markdown = data.campaign.markdown;
	});

	let editor: HTMLTextAreaElement | undefined = $state();
	let width: 'desktop' | 'mobile' = $state('desktop');
	let confirmingSend = $state(false);
	let confirmingDelete = $state(false);
	let busy: string | null = $state(null);

	/**
	 * L'apercu rend exactement le HTML qui partira : meme fonction, meme
	 * gabarit. Seul le lien de desinscription est generique, puisqu'il porte
	 * l'adresse signee de chaque destinataire.
	 */
	const preview = $derived(
		brandedEmail({
			subject,
			preheader: preheader || undefined,
			markdown: markdown || '*Le texte de la campagne apparaîtra ici.*',
			reason: CAMPAIGN_REASON,
			unsubscribeUrl: `${data.origin}/infolettre/desinscription`,
			origin: data.origin
		}).html
	);

	// Pendant la diffusion, la page se relit toutes les trois secondes pour
	// suivre la progression. Rien ne tourne une fois la campagne envoyee.
	$effect(() => {
		if (data.campaign.status !== 'SENDING' || !data.running) return;
		const timer = setInterval(() => invalidateAll(), 3000);
		return () => clearInterval(timer);
	});

	const progress = $derived(
		data.campaign.recipientCount === 0
			? 0
			: Math.min(
					1,
					(data.campaign.sentCount + data.campaign.failedCount) / data.campaign.recipientCount
				)
	);

	/**
	 * Suit l'action en cours pour griser les boutons et nommer l'attente. Le
	 * formulaire de redaction porte trois boutons : c'est celui qui a soumis
	 * qui dit laquelle.
	 */
	const track: SubmitFunction = ({ submitter, action }) => {
		busy = submitter?.getAttribute('formaction')?.slice(2) ?? action.search.slice(2);
		return async ({ update }) => {
			await update({ reset: false });
			busy = null;
		};
	};
</script>

<svelte:head><title>{data.campaign.subject}, back-office</title></svelte:head>

<PageHeader
	title={data.campaign.subject}
	breadcrumb={[
		{ label: 'Infolettre', href: '/admin/infolettre' },
		{ label: 'Campagnes', href: '/admin/infolettre/campagnes' }
	]}
	description={data.campaign.createdBy
		? `Rédigée par ${data.campaign.createdBy.displayName}.`
		: undefined}
>
	{#snippet actions()}
		<StatusBadge status={data.campaign.status} />
	{/snippet}
</PageHeader>

<Flash message={form?.message} />

{#if !data.mailConfigured}
	<Callout variant="warning" title="L'envoi n'est pas configuré" class="mb-5">
		<code class="font-mono text-xs">RESEND_TOKEN</code> manque. Vous pouvez rédiger, mais ni l'essai ni
		la diffusion ne partiront.
	</Callout>
{/if}

{#if data.campaign.status !== 'DRAFT'}
	<section class="section-card mb-6 px-5 py-4" aria-labelledby="bilan">
		<h2 id="bilan" class="text-base font-semibold">
			{data.campaign.status === 'SENDING' ? 'Diffusion en cours' : 'Bilan de la diffusion'}
		</h2>

		{#if data.campaign.status === 'SENDING'}
			<div class="mt-3">
				<div
					class="bg-cream border-ink/15 h-3 overflow-hidden rounded-full border"
					role="progressbar"
					aria-valuemin={0}
					aria-valuemax={data.campaign.recipientCount}
					aria-valuenow={data.campaign.sentCount + data.campaign.failedCount}
					aria-label="Courriels remis à Resend"
				>
					<div class="bg-ink h-full" style="width: {Math.round(progress * 100)}%"></div>
				</div>
				<p class="text-muted mt-2 text-sm" aria-live="polite">
					{formatCount(data.campaign.sentCount)} envoyés sur {formatCount(
						data.campaign.recipientCount
					)}.
					{#if !data.running}
						La diffusion est à l'arrêt : {formatCount(data.queued)} courriels restent à envoyer.
					{/if}
				</p>
			</div>

			{#if data.campaign.lastError}
				<p class="text-danger mt-3 text-sm" role="alert">
					<strong class="font-semibold">Interrompue :</strong>
					{data.campaign.lastError}
				</p>
			{/if}

			{#if !data.running && data.writable}
				<form method="POST" action="?/send" use:enhance={track} class="mt-4">
					<button type="submit" disabled={busy !== null} class="btn btn-primary">
						Reprendre la diffusion
					</button>
				</form>
			{/if}
		{/if}

		<dl class="mt-4 grid grid-cols-2 gap-x-6 gap-y-3 text-sm sm:grid-cols-5">
			<div>
				<dt class="text-muted">Destinataires</dt>
				<dd class="font-mono text-lg font-semibold">{formatCount(data.campaign.recipientCount)}</dd>
			</div>
			<div>
				<dt class="text-muted">Remis</dt>
				<dd class="font-mono text-lg font-semibold">{formatCount(data.campaign.deliveredCount)}</dd>
			</div>
			<div>
				<dt class="text-muted">Rejetés</dt>
				<dd class="font-mono text-lg font-semibold">{formatCount(data.campaign.bouncedCount)}</dd>
			</div>
			<div>
				<dt class="text-muted">Signalés comme indésirables</dt>
				<dd class="font-mono text-lg font-semibold">
					{formatCount(data.campaign.complainedCount)}
				</dd>
			</div>
			<div>
				<dt class="text-muted">Échecs d'envoi</dt>
				<dd class="font-mono text-lg font-semibold">{formatCount(data.campaign.failedCount)}</dd>
			</div>
		</dl>
		<p class="text-muted mt-3 text-xs">
			« Remis » compte les accusés de réception des serveurs destinataires, pas les lectures : aucun
			pixel de suivi n'est posé dans les courriels. Une adresse rejetée définitivement ou qui
			signale l'infolettre est retirée de la liste.
			{#if data.campaign.sentAt}Diffusion terminée le {formatDate(
					data.campaign.sentAt
				)}{#if data.campaign.sentBy}, lancée par {data.campaign.sentBy.displayName}{/if}.{/if}
		</p>
	</section>
{/if}

<form method="POST" action="?/save" use:enhance={track} class="grid gap-6 xl:grid-cols-2">
	<div class="flex min-w-0 flex-col gap-6">
		<Panel title="Rédaction">
			<div class="flex flex-col gap-4">
				<label class="field">
					<span class="field-label">Objet</span>
					<input
						name="subject"
						required
						maxlength="200"
						bind:value={subject}
						disabled={!editable}
						class="input"
					/>
				</label>

				<label class="field">
					<span class="field-label">Texte d'aperçu</span>
					<input
						name="preheader"
						maxlength="150"
						bind:value={preheader}
						disabled={!editable}
						class="input"
					/>
					<span class="field-hint">
						Affiché par la messagerie à côté de l'objet. Facultatif, 150 caractères au plus.
					</span>
				</label>

				<div class="flex flex-col gap-1.5">
					<label for="campaign-markdown" class="field-label mb-0!">Texte</label>
					{#if editable}
						<MarkdownToolbar bind:value={markdown} textarea={editor} />
					{/if}
					<textarea
						id="campaign-markdown"
						name="markdown"
						rows="18"
						bind:this={editor}
						bind:value={markdown}
						disabled={!editable}
						class="input font-mono leading-relaxed"></textarea>
				</div>

				<details class="text-sm">
					<summary class="min-h-11 cursor-pointer content-center font-semibold">
						Mise en forme
					</summary>
					<dl class="mt-3 grid grid-cols-1 gap-x-4 gap-y-1.5 break-words sm:grid-cols-[auto_1fr]">
						<dt class="font-mono text-xs"># Titre</dt>
						<dd>
							Titre principal ; <code class="font-mono text-xs">##</code> et
							<code class="font-mono text-xs">###</code> pour les niveaux suivants
						</dd>
						<dt class="font-mono text-xs">**gras** *italique*</dt>
						<dd>Emphase</dd>
						<dt class="font-mono text-xs">[texte](https://…)</dt>
						<dd>
							Lien ; un chemin comme <code class="font-mono text-xs">/donnees</code> pointe vers le site
						</dd>
						<dt class="font-mono text-xs">- élément</dt>
						<dd>
							Liste à puces ; <code class="font-mono text-xs">1.</code> pour une liste numérotée
						</dd>
						<dt class="font-mono text-xs">&gt; citation</dt>
						<dd>Citation</dd>
						<dt class="font-mono text-xs">![légende](https://…)</dt>
						<dd>Image, en HTTPS, seule sur sa ligne</dd>
						<dt class="font-mono text-xs">-&gt; [Texte](https://…)</dt>
						<dd>Bouton</dd>
						<dt class="font-mono text-xs">!video[Titre](https://…)</dt>
						<dd>
							Vidéo, seule sur sa ligne : une messagerie ne la lit pas sur place, le courriel montre
							la vignette (YouTube) et un bouton qui l'ouvre
						</dd>
						<dt class="font-mono text-xs">---</dt>
						<dd>Séparateur</dd>
					</dl>
					<p class="text-muted mt-3 text-xs">
						Le HTML n'est pas interprété : il s'affiche tel quel. C'est voulu, un courriel de
						l'association ne transporte ni script ni pixel de suivi.
					</p>
				</details>
			</div>

			{#snippet footer()}
				{#if editable}
					<div class="flex flex-wrap items-center gap-2">
						<button type="submit" disabled={busy !== null} class="btn btn-tonal">
							{busy === 'save' ? 'Enregistrement…' : 'Enregistrer'}
						</button>
						<button
							type="submit"
							formaction="?/test"
							disabled={busy !== null || !data.mailConfigured}
							class="btn btn-tonal"
						>
							{busy === 'test' ? 'Envoi…' : `M'envoyer un essai`}
						</button>
						<button
							type="button"
							onclick={() => (confirmingSend = true)}
							disabled={busy !== null || !data.mailConfigured || data.confirmed === 0}
							class="btn btn-primary ml-auto"
						>
							Diffuser à {formatCount(data.confirmed)} adresse{data.confirmed > 1 ? 's' : ''}
						</button>
						<p class="field-hint w-full break-all">L'essai part à {data.testAddress}.</p>
					</div>
				{:else if data.writable}
					<button type="submit" formaction="?/duplicate" class="btn btn-tonal">
						Repartir de cette campagne
					</button>
				{/if}
			{/snippet}
		</Panel>
	</div>

	<div class="flex min-w-0 flex-col gap-3">
		<div class="flex flex-wrap items-center justify-between gap-2">
			<h2 class="text-base font-semibold">Aperçu</h2>
			<div class="filter-pills" role="group" aria-label="Largeur de l'aperçu">
				<button
					type="button"
					aria-pressed={width === 'desktop'}
					onclick={() => (width = 'desktop')}
					class="filter-pill min-h-11"
				>
					Ordinateur
				</button>
				<button
					type="button"
					aria-pressed={width === 'mobile'}
					onclick={() => (width = 'mobile')}
					class="filter-pill min-h-11"
				>
					Téléphone
				</button>
			</div>
		</div>
		<p class="text-muted text-sm">
			<span class="font-semibold">{subject || 'Sans objet'}</span>
			{#if preheader}<span> · {preheader}</span>{/if}
		</p>
		<!-- `sandbox` vide : ni script, ni formulaire, ni navigation depuis l'apercu. -->
		<iframe
			title="Aperçu du courriel"
			sandbox=""
			srcdoc={preview}
			class="border-ink/15 rounded-panel mx-auto h-[44rem] w-full border bg-white"
			style:max-width={width === 'mobile' ? '375px' : '100%'}
		></iframe>
	</div>
</form>

{#if editable}
	<div class="border-ink/12 mt-6 flex flex-wrap items-center justify-between gap-3 border-t pt-6">
		<p class="text-muted text-sm">Un brouillon supprimé ne se récupère pas.</p>
		<button type="button" onclick={() => (confirmingDelete = true)} class="btn btn-danger">
			Supprimer ce brouillon
		</button>
	</div>
{/if}

<Dialog
	open={confirmingSend}
	title="Diffuser la campagne ?"
	onClose={() => (confirmingSend = false)}
>
	<p>
		« {subject} » part à <strong>{formatCount(data.confirmed)}</strong> adresse{data.confirmed > 1
			? 's'
			: ''} confirmée{data.confirmed > 1 ? 's' : ''}. Une fois lancée, la diffusion ne s'annule pas
		et le texte ne se modifie plus.
	</p>
	<p class="text-muted mt-2">Le texte affiché à l'écran est enregistré avant l'envoi.</p>
	{#snippet footer()}
		<div class="flex flex-wrap justify-end gap-2">
			<button type="button" onclick={() => (confirmingSend = false)} class="btn btn-ghost">
				Annuler
			</button>
			<button type="submit" form="send-form" class="btn btn-primary">Diffuser maintenant</button>
		</div>
	{/snippet}
</Dialog>

<!-- Le formulaire de diffusion reprend les champs a l'ecran, pour que parte ce
     qui est affiche et non la derniere version enregistree. -->
<form
	id="send-form"
	method="POST"
	action="?/send"
	use:enhance={closeAfter(() => (confirmingSend = false))}
	class="hidden"
>
	<input type="hidden" name="subject" value={subject} />
	<input type="hidden" name="preheader" value={preheader} />
	<input type="hidden" name="markdown" value={markdown} />
</form>

<Dialog
	open={confirmingDelete}
	title="Supprimer ce brouillon ?"
	onClose={() => (confirmingDelete = false)}
>
	<p>« {subject} » sera supprimé. Rien n'a été envoyé, rien ne sera perdu chez les abonnés.</p>
	{#snippet footer()}
		<div class="flex flex-wrap justify-end gap-2">
			<button type="button" onclick={() => (confirmingDelete = false)} class="btn btn-ghost">
				Annuler
			</button>
			<form method="POST" action="?/delete" use:enhance>
				<button type="submit" class="btn btn-danger">Supprimer</button>
			</form>
		</div>
	{/snippet}
</Dialog>
