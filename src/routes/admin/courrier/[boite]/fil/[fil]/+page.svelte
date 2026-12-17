<script lang="ts">
	import { enhance } from '$app/forms';
	import { tick, untrack } from 'svelte';
	import { closeAfter } from '$components/admin/enhance';
	import Composer, { type ComposerValues } from '$components/admin/mail/Composer.svelte';
	import Dialog from '$components/admin/Dialog.svelte';
	import Flash from '$components/admin/Flash.svelte';
	import {
		formatMailbox,
		forwardSubject,
		replyRecipients,
		replySubject
	} from '$lib/shared/mail/address';
	import { formatBytes } from '$lib/shared/mail/attachments';
	import { formatMessageDate } from '$lib/shared/mail/dates';
	import { hasRemoteImages, sandboxedDocument } from '$lib/shared/mail/sandbox';
	import { STATUS_LABELS, isProblem } from '$lib/shared/mail/status';
	import type { ActionData, PageData } from './$types';

	let { data, form }: { data: PageData; form: ActionData } = $props();

	const base = $derived(`/admin/courrier/${data.mailbox.id}`);
	const from = $derived(
		formatMailbox({ name: data.mailbox.displayName, address: data.mailbox.address })
	);
	/** « Retour » ramene au dossier ou le fil est range, pas toujours a la reception. */
	const backHref = $derived(
		{
			INBOX: base,
			ARCHIVE: `${base}?dossier=archives`,
			SPAM: `${base}?dossier=indesirables`,
			TRASH: `${base}?dossier=corbeille`
		}[data.thread.folder]
	);

	type Mode = 'reponse' | 'tous' | 'transfert';
	type Message = PageData['messages'][number];

	let composing: { mode: Mode; messageId: string; values: ComposerValues } | null = $state(null);
	let composerEl: HTMLElement | undefined = $state();
	let remoteImages: Record<string, boolean> = $state({});
	let confirmingDelete = $state(false);

	interface ComposeFailure {
		readonly mode: string;
		readonly messageId: string;
		readonly to: string;
		readonly cc: string;
		readonly bcc: string;
		readonly subject: string;
		readonly markdown: string;
	}

	// Apres un envoi refuse, le formulaire revient avec la saisie : on le rouvre
	// tel quel plutot que de perdre le texte.
	$effect.pre(() => {
		const failed = form && 'compose' in form ? (form.compose as ComposeFailure | undefined) : null;
		if (!failed) return;
		composing = {
			mode: failed.mode as Mode,
			messageId: failed.messageId,
			values: {
				to: failed.to,
				cc: failed.cc,
				bcc: failed.bcc,
				subject: failed.subject,
				markdown: failed.markdown
			}
		};
	});

	async function open(mode: Mode, message: Message) {
		const recipients =
			mode === 'transfert'
				? { to: [], cc: [] }
				: replyRecipients(message, data.mailbox.address, mode === 'tous');
		composing = {
			mode,
			messageId: message.id,
			values: {
				to: recipients.to.join(', '),
				cc: recipients.cc.join(', '),
				bcc: '',
				subject:
					mode === 'transfert' ? forwardSubject(message.subject) : replySubject(message.subject),
				markdown: ''
			}
		};
		await tick();
		composerEl?.scrollIntoView({ block: 'start' });
		composerEl
			?.querySelector<HTMLInputElement | HTMLTextAreaElement>(
				mode === 'transfert' ? 'input[name="to"]' : 'textarea'
			)
			?.focus();
	}

	/** Ajuste la hauteur du cadre a son contenu : pas de seconde barre de defilement. */
	function fitFrame(frame: HTMLIFrameElement) {
		const height = frame.contentDocument?.documentElement.scrollHeight;
		if (height) frame.style.height = `${Math.min(height + 16, 4000)}px`;
	}

	/** Un cadre charge dans un message replie n'avait pas de hauteur : on le remesure. */
	function refit(event: Event) {
		(event.currentTarget as HTMLElement).querySelectorAll('iframe').forEach(fitFrame);
	}

	const last = $derived(data.messages.at(-1));
	// Le message ouvert a l'arrivee le reste quand une reponse arrive pendant la lecture.
	const openedFirst = untrack(() => data.messages.at(-1)?.id);
	const composingMessage = $derived(
		data.messages.find((message) => message.id === composing?.messageId)
	);

	const MODE_TITLES: Record<Mode, string> = {
		reponse: 'Répondre',
		tous: 'Répondre à tous',
		transfert: 'Transférer'
	};
	const move = 'btn btn-ghost btn-sm min-h-11';
</script>

<svelte:head><title>{data.thread.subject}, {data.mailbox.address}</title></svelte:head>

{#snippet replyButtons(message: Message, mainClass: string)}
	<button type="button" onclick={() => open('reponse', message)} class="btn min-h-11 {mainClass}">
		Répondre
	</button>
	{#if message.cc.length > 0 || message.to.length > 1}
		<button type="button" onclick={() => open('tous', message)} class="btn btn-tonal min-h-11">
			Répondre à tous
		</button>
	{/if}
	<button type="button" onclick={() => open('transfert', message)} class="btn btn-tonal min-h-11">
		Transférer
	</button>
{/snippet}

<a href={backHref} class="btn btn-ghost mb-2 min-h-11">Retour à la liste</a>

<h1 class="mb-3 text-xl font-bold tracking-tight break-words sm:text-2xl">{data.thread.subject}</h1>

<div class="mb-4 flex items-center gap-1 overflow-x-auto p-1 sm:flex-wrap">
	<form method="POST" action="?/move" use:enhance class="contents">
		{#if data.thread.folder === 'INBOX'}
			<button type="submit" name="op" value="archiver" class="btn btn-tonal btn-sm min-h-11">
				Archiver
			</button>
		{:else}
			<button type="submit" name="op" value="reception" class="btn btn-tonal btn-sm min-h-11">
				Remettre en réception
			</button>
		{/if}
		<button
			type="submit"
			name="op"
			value={data.thread.starred ? 'nepassuivre' : 'suivre'}
			aria-pressed={data.thread.starred}
			class={move}
		>
			{data.thread.starred ? 'Ne plus suivre' : 'Suivre'}
		</button>
		<button type="submit" name="op" value="nonlu" class={move}>Marquer comme non lu</button>
		{#if data.thread.folder !== 'SPAM'}
			<button type="submit" name="op" value="indesirable" class={move}>Indésirable</button>
		{/if}
		{#if data.thread.folder !== 'TRASH'}
			<button type="submit" name="op" value="corbeille" class={move}>Corbeille</button>
		{/if}
	</form>

	{#if data.thread.folder === 'TRASH'}
		<button
			type="button"
			onclick={() => (confirmingDelete = true)}
			class="btn btn-danger btn-sm min-h-11 sm:ml-auto"
		>
			Supprimer définitivement
		</button>
	{/if}
</div>

<Flash message={form?.message} />

<ol class="flex flex-col gap-3">
	{#each data.messages as message (message.id)}
		{@const html = message.html}
		<li>
			<article class="section-card-flush" aria-labelledby="entete-{message.id}">
				<details open={message.id === last?.id || message.id === openedFirst} ontoggle={refit}>
					<summary class="flex min-h-14 cursor-pointer flex-col justify-center px-4 py-2 sm:px-5">
						<span class="flex items-baseline justify-between gap-3">
							<span id="entete-{message.id}" class="min-w-0 truncate text-sm font-semibold">
								{message.fromName ?? message.fromAddress}
							</span>
							<span class="text-muted shrink-0 text-xs">{formatMessageDate(message.sentAt)}</span>
						</span>
						<span class="text-muted truncate text-xs">À : {message.to.join(', ')}</span>
						{#if message.spoofed}
							<span class="text-coral-ink text-xs font-semibold">Expéditeur non authentifié</span>
						{/if}
						{#if message.direction === 'OUTBOUND' && isProblem(message.status)}
							<span class="text-danger text-xs font-semibold">
								{STATUS_LABELS[message.status]}
							</span>
						{/if}
					</summary>

					<div class="border-ink/10 text-muted border-t px-4 py-2 text-xs break-words sm:px-5">
						<p>De : {message.fromName ?? ''} &lt;{message.fromAddress}&gt;</p>
						<p>À : {message.to.join(', ')}</p>
						{#if message.cc.length > 0}<p>Cc : {message.cc.join(', ')}</p>{/if}
						{#if message.bcc.length > 0}<p>Cci : {message.bcc.join(', ')}</p>{/if}
						{#if message.direction === 'OUTBOUND'}
							<p class={isProblem(message.status) ? 'text-danger font-semibold' : ''}>
								{STATUS_LABELS[message.status]}{#if message.sentBy}, par {message.sentBy
										.displayName}{/if}
								{#if message.statusDetail && isProblem(message.status)}
									: {message.statusDetail}{/if}
							</p>
						{/if}
					</div>

					{#if message.spoofed}
						<p class="bg-coral-wash text-coral-ink px-4 py-2 text-sm font-semibold sm:px-5" role="note">
							Ce message ne vient probablement pas de {message.fromAddress} : le domaine de
							l'expéditeur ne l'a pas authentifié (échec DMARC). Ne suivez pas ses liens sans
							vérifier.
						</p>
					{/if}

					<div class="px-4 py-4 sm:px-5">
						{#if html}
							{#if hasRemoteImages(html) && !remoteImages[message.id]}
								<p class="text-muted mb-3 flex flex-wrap items-center gap-2 text-sm">
									Les images distantes sont bloquées : elles diraient à l'expéditeur que ce message
									a été ouvert.
									<button
										type="button"
										onclick={() => (remoteImages[message.id] = true)}
										class="btn btn-tonal btn-sm min-h-11"
									>
										Afficher les images
									</button>
								</p>
							{/if}
							<!-- Sans `allow-scripts` : aucun script du message ne s'execute. La
							     politique de securite du document interdit toute requete sortante,
							     hors images autorisees. `allow-same-origin` sert seulement a
							     mesurer la hauteur du contenu. -->
							<iframe
								title="Message de {message.fromName ?? message.fromAddress}"
								sandbox="allow-same-origin allow-popups allow-popups-to-escape-sandbox"
								srcdoc={sandboxedDocument(html, {
									remoteImages: remoteImages[message.id] ?? false
								})}
								onload={(event) => fitFrame(event.currentTarget as HTMLIFrameElement)}
								class="block h-64 w-full border-0 bg-white"
							></iframe>
						{:else}
							<p class="text-sm leading-relaxed break-words whitespace-pre-wrap">
								{message.text ?? ''}
							</p>
						{/if}
					</div>

					{#if message.attachments.length > 0}
						<ul
							class="border-ink/10 flex flex-wrap gap-2 border-t px-4 py-3 sm:px-5"
							aria-label="Pièces jointes"
						>
							{#each message.attachments as attachment (attachment.id)}
								<li class="max-w-full">
									<a
										href="/admin/courrier/pieces/{attachment.id}"
										class="border-ink/20 bg-cream rounded-field inline-flex min-h-11 max-w-full items-center gap-2 border px-3 py-1.5 text-sm"
									>
										<span class="max-w-60 min-w-0 truncate font-semibold">{attachment.filename}</span>
										<span class="text-muted shrink-0 text-xs">{formatBytes(attachment.size)}</span>
									</a>
								</li>
							{/each}
						</ul>
					{/if}

					<!-- Le dernier message a ses boutons sous le fil, la ou la lecture s'arrete. -->
					{#if message.id !== last?.id}
						<footer class="border-ink/10 flex flex-wrap gap-2 border-t px-4 py-3 sm:px-5">
							{@render replyButtons(message, 'btn-tonal')}
						</footer>
					{/if}
				</details>
			</article>
		</li>
	{/each}
</ol>

<section bind:this={composerEl} class="mt-4 scroll-mt-20" aria-label="Rédaction">
	{#if composing && composingMessage}
		<div class="section-card p-4 sm:p-5">
			<h2 class="mb-3 text-base font-semibold">{MODE_TITLES[composing.mode]}</h2>
			{#key `${composing.mode}:${composing.messageId}`}
				<Composer
					action="?/send"
					{from}
					values={composing.values}
					hidden={{ mode: composing.mode, messageId: composing.messageId }}
					signature={data.signature}
					note={composing.mode === 'transfert' && composingMessage.attachments.length > 0
						? `Les ${composingMessage.attachments.length} pièce(s) jointe(s) du message d'origine partent avec le transfert.`
						: 'Le message cité est ajouté sous votre texte.'}
					disabled={!data.mailConfigured}
					onCancel={() => (composing = null)}
					onSent={() => (composing = null)}
				/>
			{/key}
		</div>
	{:else if last}
		<div class="flex flex-wrap gap-2">
			{@render replyButtons(last, 'btn-primary px-6')}
		</div>
	{/if}
</section>

<Dialog
	open={confirmingDelete}
	title="Supprimer ce fil ?"
	onClose={() => (confirmingDelete = false)}
>
	<p>Ce fil et ses pièces jointes seront supprimés définitivement. Rien ne se récupère ensuite.</p>
	{#snippet footer()}
		<button type="button" onclick={() => (confirmingDelete = false)} class="btn btn-ghost min-h-11">
			Annuler
		</button>
		<form
			method="POST"
			action="?/deleteForever"
			use:enhance={closeAfter(() => (confirmingDelete = false))}
		>
			<button type="submit" class="btn btn-danger min-h-11">Supprimer définitivement</button>
		</form>
	{/snippet}
</Dialog>
