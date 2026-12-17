<script lang="ts">
	import { enhance } from '$app/forms';
	import { FormSelect, MultiSelect, ToggleSwitch } from '@kotbo/ui';
	import NoticeBanner from '$components/NoticeBanner.svelte';
	import {
		BANNER_PAGES,
		pageLabel,
		type Banner,
		type BannerColor,
		type BannerPlacement
	} from '$lib/shared/banners';
	import type { SubmitFunction } from '@sveltejs/kit';
	import { untrack } from 'svelte';

	interface Props {
		banner?: Banner;
		placements: readonly { value: string; label: string }[];
		colors: readonly { value: string; label: string }[];
		textMax: number;
		/** Retour a la liste, sur annulation comme apres enregistrement. */
		onDone: () => void;
	}

	let { banner, placements, colors, textMax, onDone }: Props = $props();

	// Saisie de depart, figee a l'ouverture de l'editeur.
	const start = untrack(() => banner);
	let draft = $state({
		text: start?.text ?? '',
		linkLabel: start?.linkLabel ?? '',
		linkHref: start?.linkHref ?? '',
		placement: start?.placement ?? ('corner' as BannerPlacement),
		color: start?.color ?? ('cream' as BannerColor),
		closable: start?.closable ?? true,
		maxViews: start?.maxViews || null,
		active: start?.active ?? true
	});
	let paths = $state<string[]>([...(start?.paths ?? [])]);

	// Une adresse saisie hors de la liste reste proposee, pour ne pas la perdre.
	const choices = [
		...BANNER_PAGES.map((page) => page.href),
		...(start?.paths ?? []).filter((path) => !BANNER_PAGES.some((page) => page.href === path))
	];
	const floating = $derived(draft.placement === 'corner');
	const preview = $derived<Banner>({
		...draft,
		id: banner?.id ?? '',
		maxViews: 0,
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
	<input type="hidden" name="paths" value={paths.join(' ')} />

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

		<fieldset class="flex flex-col gap-3">
			<legend class="mb-2 font-semibold">Affichage</legend>
			<div class="grid gap-3 sm:grid-cols-2">
				<div class="field">
					<label class="field-label" for="banner-placement">Emplacement</label>
					<FormSelect id="banner-placement" bind:value={draft.placement}>
						{#each placements as placement (placement.value)}
							<option value={placement.value}>{placement.label}</option>
						{/each}
					</FormSelect>
					<input type="hidden" name="placement" value={draft.placement} />
				</div>
				<div class="field">
					<label class="field-label" for="banner-color">Couleur</label>
					<FormSelect id="banner-color" bind:value={draft.color}>
						{#each colors as color (color.value)}
							<option value={color.value}>{color.label}</option>
						{/each}
					</FormSelect>
					<input type="hidden" name="color" value={draft.color} />
				</div>
			</div>
			<div class="field pages">
				<label class="field-label" for="banner-pages">Pages</label>
				<MultiSelect
					id="banner-pages"
					bind:values={paths}
					options={choices.map((path) => ({ id: path, name: pageLabel(path) }))}
					placeholder={paths.length ? 'Ajouter une page' : 'Tout le site'}
					describedBy="banner-pages-hint"
				/>
				<p id="banner-pages-hint" class="text-muted text-sm">
					Aucune page choisie : tout le site. Une rubrique couvre ses sous-pages ; l’accueil ne vaut
					que pour lui-même.
				</p>
			</div>
		</fieldset>

		<fieldset>
			<legend class="mb-2 font-semibold">Comportement</legend>
			<label class="field mb-2 sm:max-w-xs">
				<span class="field-label">Disparaît après (pages vues)</span>
				<input
					type="number"
					name="maxViews"
					min="1"
					max="100"
					placeholder="Jamais"
					class="input"
					bind:value={draft.maxViews}
				/>
			</label>
			<div class="flex min-h-11 items-center gap-3">
				<ToggleSwitch
					checked={preview.closable}
					disabled={floating}
					ariaLabel="Le visiteur peut le fermer"
					onToggle={(value) => (draft.closable = value)}
				/>
				<span>Le visiteur peut le fermer</span>
				<input type="hidden" name="closable" value={String(preview.closable)} />
			</div>
			{#if floating}
				<p class="text-muted text-sm">
					Toujours vrai pour l’encart, afin de ne jamais masquer la page.
				</p>
			{/if}
			<div class="flex min-h-11 items-center gap-3">
				<ToggleSwitch
					checked={draft.active}
					ariaLabel="Affiché sur le site"
					activeClass="bg-success!"
					onToggle={(value) => (draft.active = value)}
				/>
				<span>Affiché sur le site</span>
				<input type="hidden" name="active" value={String(draft.active)} />
			</div>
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
		<button type="submit" class="btn btn-primary">
			{banner ? 'Enregistrer' : 'Créer le bandeau'}
		</button>
	</div>
</form>

<style>
	/* Kotbo montre le debut de l identifiant sous chaque choix : ici un chemin, sans interet. */
	.pages :global(.kotbo-mselect__option-id) {
		display: none;
	}

	/* Le cadre entier porte deja le focus : pas de second contour autour de la saisie. */
	.pages :global(.kotbo-mselect__input:focus-visible) {
		outline: none;
		box-shadow: none;
	}
</style>
