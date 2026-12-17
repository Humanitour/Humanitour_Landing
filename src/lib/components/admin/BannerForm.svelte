<script lang="ts">
	import { enhance } from '$app/forms';
	import NoticeBanner from '$components/NoticeBanner.svelte';
	import { BANNER_PAGES, pageLabel, type Banner, type BannerPlacement } from '$lib/shared/banners';
	import type { SubmitFunction } from '@sveltejs/kit';
	import { untrack } from 'svelte';

	interface Props {
		banner?: Banner;
		placements: readonly { value: string; label: string }[];
		textMax: number;
		/** Retour a la liste, sur annulation comme apres enregistrement. */
		onDone: () => void;
	}

	let { banner, placements, textMax, onDone }: Props = $props();

	// Saisie de depart, figee a l'ouverture de l'editeur.
	const start = untrack(() => banner);
	let draft = $state({
		text: start?.text ?? '',
		linkLabel: start?.linkLabel ?? '',
		linkHref: start?.linkHref ?? '',
		placement: start?.placement ?? ('corner' as BannerPlacement),
		closable: start?.closable ?? true,
		active: start?.active ?? true
	});
	let everywhere = $state(!start?.paths.length);
	let paths = $state<string[]>([...(start?.paths ?? [])]);

	// Une adresse saisie hors de la liste reste proposee, pour ne pas la perdre.
	const choices = [
		...BANNER_PAGES.map((page) => page.href),
		...(start?.paths ?? []).filter((path) => !BANNER_PAGES.some((page) => page.href === path))
	];
	// Aucune page cochee vaudrait « tout le site » : on refuse plutot que de surprendre.
	const noPage = $derived(!everywhere && paths.length === 0);

	const floating = $derived(draft.placement === 'corner');
	const preview = $derived<Banner>({
		...draft,
		id: banner?.id ?? '',
		text: draft.text || 'Le texte du bandeau apparaîtra ici.',
		linkHref: draft.linkLabel && draft.linkHref,
		closable: floating || draft.closable,
		paths: []
	});

	// Un refus garde la saisie et l'editeur ouvert.
	const save: SubmitFunction =
		() =>
		async ({ result, update }) => {
			await update({ reset: false });
			if (result.type === 'success') onDone();
		};
</script>

<form
	method="POST"
	action="?/save"
	use:enhance={save}
	class="grid items-start gap-6 lg:grid-cols-2"
>
	<input type="hidden" name="id" value={banner?.id ?? ''} />
	<input type="hidden" name="paths" value={everywhere ? '' : paths.join(' ')} />

	<div class="flex flex-col gap-6">
		<fieldset class="flex flex-col gap-3">
			<legend class="mb-2 font-semibold">Message</legend>
			<label class="field">
				<span class="field-label flex justify-between">
					Texte <span class="text-muted tabular-nums">{draft.text.length}/{textMax}</span>
				</span>
				<textarea
					name="text"
					required
					maxlength={textMax}
					rows="4"
					class="input"
					bind:value={draft.text}></textarea>
			</label>
			<div class="grid gap-3 sm:grid-cols-2">
				<label class="field">
					<span class="field-label">Intitulé du lien (facultatif)</span>
					<input name="linkLabel" bind:value={draft.linkLabel} class="input" />
				</label>
				<label class="field">
					<span class="field-label">Adresse du lien</span>
					<input name="linkHref" bind:value={draft.linkHref} placeholder="/page" class="input" />
				</label>
			</div>
		</fieldset>

		<fieldset>
			<legend class="mb-2 font-semibold">Emplacement</legend>
			{#each placements as placement (placement.value)}
				<label class="flex min-h-11 cursor-pointer items-center gap-3">
					<input
						type="radio"
						name="placement"
						value={placement.value}
						bind:group={draft.placement}
					/>
					{placement.label}
				</label>
			{/each}
		</fieldset>

		<fieldset>
			<legend class="mb-2 font-semibold">Pages</legend>
			<label class="flex min-h-11 cursor-pointer items-center gap-3">
				<input type="radio" value={true} bind:group={everywhere} />
				Tout le site
			</label>
			<label class="flex min-h-11 cursor-pointer items-center gap-3">
				<input type="radio" value={false} bind:group={everywhere} />
				Seulement certaines pages
			</label>
			{#if !everywhere}
				<div class="grid grid-cols-2 gap-x-4 pl-7 sm:grid-cols-3">
					{#each choices as path (path)}
						<label class="flex min-h-11 cursor-pointer items-center gap-2">
							<input type="checkbox" value={path} bind:group={paths} />
							{pageLabel(path)}
						</label>
					{/each}
				</div>
				<p class="text-muted pl-7 text-sm">
					Une rubrique couvre ses sous-pages ; l’accueil ne vaut que pour lui-même.
				</p>
				{#if noPage}
					<p class="text-danger pl-7 text-sm" role="status">Cochez au moins une page.</p>
				{/if}
			{/if}
		</fieldset>

		<fieldset>
			<legend class="mb-2 font-semibold">Comportement</legend>
			<label class="flex min-h-11 cursor-pointer items-center gap-3">
				<input
					type="checkbox"
					name="closable"
					checked={preview.closable}
					disabled={floating}
					onchange={(event) => (draft.closable = event.currentTarget.checked)}
				/>
				Le visiteur peut le fermer
			</label>
			{#if floating}
				<p class="text-muted pl-7 text-sm">
					Toujours vrai pour l’encart, afin de ne jamais masquer la page.
				</p>
			{/if}
			<label class="flex min-h-11 cursor-pointer items-center gap-3">
				<input type="checkbox" name="active" bind:checked={draft.active} />
				Affiché sur le site
			</label>
		</fieldset>
	</div>

	<figure class="lg:sticky lg:top-6">
		<figcaption class="mb-2 font-semibold">Aperçu</figcaption>
		<!-- Page miniature : les blocs gris figurent l en-tete, le contenu et le pied. -->
		<div
			inert
			class={[
				'border-ink/15 bg-paper rounded-panel relative flex min-h-96 flex-col overflow-hidden border',
				!draft.active && 'opacity-50'
			]}
		>
			{#if draft.placement === 'top'}
				<NoticeBanner banner={preview} onClose={() => {}} />
			{/if}
			<div class="border-ink/10 flex items-center justify-between border-b px-4 py-3">
				<span class="bg-ink/20 rounded-pill h-3 w-20"></span>
				<span class="bg-ink/10 rounded-pill h-3 w-32"></span>
			</div>
			<div class="flex flex-1 flex-col gap-2 p-4">
				<span class="bg-ink/15 rounded-pill h-5 w-2/5"></span>
				<span class="bg-ink/10 rounded-pill h-3 w-3/5"></span>
				<span class="bg-ink/10 rounded-pill h-3 w-1/2"></span>
			</div>
			{#if draft.placement === 'bottom'}
				<NoticeBanner banner={preview} onClose={() => {}} />
			{/if}
			<div class="bg-ink/10 h-10"></div>
			{#if floating}
				<div class="absolute right-3 bottom-3 left-3 sm:left-auto sm:w-80">
					<NoticeBanner banner={preview} onClose={() => {}} />
				</div>
			{/if}
		</div>
		{#if !draft.active}
			<p class="text-muted mt-2 text-sm">Masqué : ce bandeau n’apparaît pas sur le site.</p>
		{/if}
	</figure>

	<div class="border-ink/10 flex flex-wrap justify-end gap-3 border-t pt-4 lg:col-span-2">
		<button type="button" class="btn btn-ghost" onclick={onDone}>Annuler</button>
		<button type="submit" class="btn btn-primary" disabled={noPage}>
			{banner ? 'Enregistrer' : 'Créer le bandeau'}
		</button>
	</div>
</form>
