<script lang="ts">
	import { tick } from 'svelte';
	import { INSERT_KINDS, insertAt, snippet, type InsertKind } from '$lib/shared/mail/insert';
	import { safeUrl } from '$lib/shared/mail/markdown';
	import Dialog from './Dialog.svelte';

	interface Props {
		value: string;
		textarea: HTMLTextAreaElement | undefined;
	}

	let { value = $bindable(), textarea }: Props = $props();

	let kind: InsertKind | null = $state(null);
	let text = $state('');
	let url = $state('');
	let refused = $state(false);
	let start = 0;
	let end = 0;

	const current = $derived(INSERT_KINDS[kind ?? 'link']);

	function open(next: InsertKind) {
		start = textarea?.selectionStart ?? value.length;
		end = textarea?.selectionEnd ?? value.length;
		text = value.slice(start, end);
		url = '';
		refused = false;
		kind = next;
	}

	/** Les memes regles que le rendu : ce qui serait ignore a l'envoi est refuse ici. */
	function accepted(candidate: string): boolean {
		if (kind === 'image') return /^https:\/\/\S+$/i.test(candidate.trim());
		return safeUrl(candidate, 'https://humanitour.fr') !== null;
	}

	async function insert() {
		if (!kind) return;
		if (text.trim() === '' || !accepted(url)) {
			refused = true;
			return;
		}
		value = insertAt(value, start, end, snippet(kind, text, url), current.block);
		kind = null;
		await tick();
		textarea?.focus();
	}

	/** La boite vit dans le formulaire de la campagne : Entree ne doit pas l'envoyer. */
	function onEnter(event: KeyboardEvent) {
		if (event.key !== 'Enter') return;
		event.preventDefault();
		void insert();
	}

	const button =
		'border-ink/25 bg-paper press rounded-pill inline-flex min-h-11 items-center justify-center border px-4 py-2 text-sm font-medium';
	const field = 'border-ink/20 bg-paper rounded-field min-h-11 w-full border px-3 py-2 text-sm';
</script>

<div class="flex flex-wrap gap-2" role="group" aria-label="Insérer dans le texte">
	{#each Object.entries(INSERT_KINDS) as [key, entry] (key)}
		<button type="button" class={button} onclick={() => open(key as InsertKind)}>
			{entry.label}
		</button>
	{/each}
</div>

<Dialog open={kind !== null} title="Insérer : {current.label}" onClose={() => (kind = null)}>
	<div class="flex flex-col gap-3">
		<label class="flex flex-col gap-1.5">
			<span class="font-semibold">{current.text}</span>
			<input bind:value={text} onkeydown={onEnter} class={field} />
		</label>
		<label class="flex flex-col gap-1.5">
			<span class="font-semibold">Adresse</span>
			<input
				bind:value={url}
				onkeydown={onEnter}
				inputmode="url"
				placeholder="https://"
				class={field}
			/>
		</label>
		{#if refused}
			<p class="text-danger" role="alert">
				{kind === 'image'
					? 'Il faut une description et une adresse qui commence par https://.'
					: 'Il faut un texte et une adresse en https://, mailto: ou un chemin du site comme /donnees.'}
			</p>
		{/if}
	</div>
	{#snippet footer()}
		<button type="button" class={button} onclick={() => (kind = null)}>Annuler</button>
		<button
			type="button"
			onclick={insert}
			class="bg-ink text-paper press rounded-pill inline-flex min-h-11 items-center px-4 py-2 text-sm font-semibold"
		>
			Insérer
		</button>
	{/snippet}
</Dialog>
