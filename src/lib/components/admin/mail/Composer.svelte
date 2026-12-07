<script module lang="ts">
	export interface ComposerValues {
		to: string;
		cc: string;
		bcc: string;
		subject: string;
		markdown: string;
	}
</script>

<script lang="ts">
	import { untrack } from 'svelte';
	import type { SubmitFunction } from '@sveltejs/kit';
	import { enhance } from '$app/forms';
	import MarkdownToolbar from '$components/admin/MarkdownToolbar.svelte';
	import { checkAttachments, formatBytes } from '$lib/shared/mail/attachments';

	interface Props {
		/** Action de formulaire, `?/send` par exemple. */
		action: string;
		/** L'expediteur affiche : « Humanitour <contact@humanitour.fr> ». */
		from: string;
		/** Lues au montage seulement : le parent remonte le composant (`#key`) pour en changer. */
		values: ComposerValues;
		/** Champs caches propres a l'ecran : mode de reponse, message cite. */
		hidden?: Record<string, string>;
		/** Signature de la boite, rappelee sous le texte. */
		signature?: string | null;
		/** Ce que le message emporte sans qu'on l'ajoute : pieces jointes transferees. */
		note?: string | null;
		submitLabel?: string;
		disabled?: boolean;
		onCancel?: () => void;
		onSent?: () => void;
	}

	let {
		action,
		from,
		values,
		hidden = {},
		signature = null,
		note = null,
		submitLabel = 'Envoyer',
		disabled = false,
		onCancel,
		onSent
	}: Props = $props();

	// Pas d'effet de recopie : il ne tourne pas au rendu serveur, et il effacait
	// la saisie quand un courriel arrivant rechargeait les donnees de la page.
	const initial = untrack(() => ({ ...values }));
	let to = $state(initial.to);
	let cc = $state(initial.cc);
	let bcc = $state(initial.bcc);
	let subject = $state(initial.subject);
	let markdown = $state(initial.markdown);

	let editor: HTMLTextAreaElement | undefined = $state();
	let files: File[] = $state([]);
	let sending = $state(false);

	const fileError = $derived(checkAttachments(files));

	function onFiles(event: Event) {
		const input = event.currentTarget as HTMLInputElement;
		files = [...(input.files ?? [])];
	}

	const submit: SubmitFunction = ({ cancel }) => {
		if (fileError) {
			cancel();
			return;
		}
		sending = true;
		return async ({ result, update }) => {
			await update({ reset: false });
			sending = false;
			if (result.type === 'success' || result.type === 'redirect') onSent?.();
		};
	};

	const row = 'grid gap-1 sm:grid-cols-[4rem_minmax(0,1fr)] sm:items-center';
	const field = 'input min-h-11 text-base sm:text-sm';
</script>

<form
	method="POST"
	{action}
	enctype="multipart/form-data"
	use:enhance={submit}
	class="flex flex-col gap-3"
>
	{#each Object.entries(hidden) as [name, value] (name)}
		<input type="hidden" {name} {value} />
	{/each}

	<p class="text-muted text-sm break-words">De : <span class="text-ink">{from}</span></p>

	<label class={row}>
		<span class="text-sm font-semibold">À</span>
		<input
			name="to"
			bind:value={to}
			required
			autocomplete="off"
			class={field}
			placeholder="adresse@exemple.fr, autre@exemple.fr"
		/>
	</label>

	<details open={initial.cc !== '' || initial.bcc !== ''} class="sm:pl-16">
		<summary class="flex min-h-11 cursor-pointer items-center text-sm">Ajouter Cc ou Cci</summary>
		<div class="flex flex-col gap-3 sm:-ml-16">
			<label class={row}>
				<span class="text-sm font-semibold">Cc</span>
				<input name="cc" bind:value={cc} autocomplete="off" class={field} />
			</label>
			<label class={row}>
				<span class="text-sm font-semibold">Cci</span>
				<input name="bcc" bind:value={bcc} autocomplete="off" class={field} />
			</label>
		</div>
	</details>

	<label class={row}>
		<span class="text-sm font-semibold">Objet</span>
		<input name="subject" bind:value={subject} required maxlength="250" class={field} />
	</label>

	<MarkdownToolbar bind:value={markdown} textarea={editor} />

	<label class="field">
		<span class="sr-only">Message</span>
		<textarea
			bind:this={editor}
			name="markdown"
			bind:value={markdown}
			required
			rows="10"
			class="input text-base leading-relaxed sm:text-sm"
			placeholder="Votre message"
		></textarea>
		<span class="field-hint">**gras**, *italique*, [lien](https://…) et listes « - ».</span>
	</label>

	{#if signature}
		<p class="text-muted text-xs whitespace-pre-line">Signature ajoutée : {signature}</p>
	{/if}
	{#if note}
		<p class="text-muted text-xs">{note}</p>
	{/if}

	<div class="field">
		<label>
			<span class="field-label">Pièces jointes</span>
			<input
				type="file"
				name="files"
				multiple
				onchange={onFiles}
				class="block min-h-11 w-full text-sm"
			/>
		</label>
		{#if files.length > 0}
			<ul class="text-muted text-xs break-words">
				{#each files as file (file.name + file.size)}
					<li>{file.name} · {formatBytes(file.size)}</li>
				{/each}
			</ul>
		{/if}
		{#if fileError}
			<p class="field-error" role="alert">{fileError}</p>
		{/if}
	</div>

	<div class="border-ink/10 flex flex-wrap justify-between gap-2 border-t pt-3">
		<button
			type="submit"
			disabled={disabled || sending || fileError !== null}
			class="btn btn-primary min-h-11 px-6"
		>
			{sending ? 'Envoi…' : submitLabel}
		</button>
		{#if onCancel}
			<button type="button" onclick={onCancel} class="btn btn-ghost min-h-11">Annuler</button>
		{/if}
	</div>
</form>
