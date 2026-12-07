<script lang="ts">
	import { untrack } from 'svelte';
	import { Callout } from '@kotbo/ui';
	import '../../../admin.css';
	import { enhance } from '$app/forms';
	import { setContentContext } from '$components/content/context';
	import BlockFields from '$components/admin/editor/BlockFields.svelte';
	import BlockFrame from '$components/admin/editor/BlockFrame.svelte';
	import InlineToolbar from '$components/admin/editor/InlineToolbar.svelte';
	import { applyCommand, type FieldChange, type FieldKind } from '$components/admin/editor/inline';
	import StatusBadge from '$components/admin/StatusBadge.svelte';
	import { insertAfter, move, removeAt, type ArrangedBlock } from '$lib/shared/content/arrange';
	import { setPath } from '$lib/shared/content/form';
	import { getContentBlockType } from '$lib/shared/content';
	import { getContentTemplate, prepareTemplate } from '$lib/shared/content/templates';
	import { can } from '$lib/shared/permissions';
	import type { ActionData, PageData } from './$types';

	let { data, form }: { data: PageData; form: ActionData } = $props();

	/**
	 * L'editeur de page.
	 *
	 * Il rend les vrais composants du site, avec les vraies donnees, et le texte
	 * se tape DANS la page : les composants publics marquent les elements qui
	 * portent un champ, et l'editeur les rend modifiables. Le panneau de droite
	 * ne garde que ce qui ne se tape pas — images, variantes de mise en page,
	 * boutons, listes.
	 *
	 * La page entiere tient en memoire : deplacer, dupliquer ou retirer une
	 * section ne demande aucune requete, et rien ne part en base tant qu'on
	 * n'enregistre pas.
	 *
	 * `+page@.svelte` : la page sort du gabarit du back-office pour occuper
	 * l'ecran entier. La garde de permission ne repose donc pas dessus, elle est
	 * dans `+page.server.ts` comme sur chaque ecran d'administration.
	 */
	const editable = $derived(can(data.user, 'content.write'));
	const publishable = $derived(can(data.user, 'content.publish'));

	interface EditorBlock extends ArrangedBlock {
		/** Le motif du refus de validation, ou `null`. */
		invalid: string | null;
	}

	/*
	 * Point de depart de l'edition : ensuite, ce sont les sections a l'ecran qui
	 * font foi. `untrack` le dit au compilateur plutot que de le laisser deviner
	 * qu'une lecture unique est voulue. Meme remarque que dans `ListField`.
	 */
	let nextKey = untrack(() => data.blocks.length);
	let blocks: EditorBlock[] = $state(
		untrack(() =>
			data.blocks.map((block, index) => ({
				key: index,
				type: block.type,
				data: block.data,
				invalid: null
			}))
		)
	);

	/** La section ouverte dans le panneau, par sa cle de travail. */
	let selected: number | null = $state(null);
	/** Le rang apres lequel poser une nouvelle section, `null` si le catalogue est ferme. */
	let adding: number | null = $state(null);
	/** Vrai des qu'une modification n'est pas enregistree. */
	let dirty = $state(false);
	/** Sur petit ecran, le canevas et le panneau ne tiennent pas cote a cote. */
	let panelOpen = $state(false);
	/** Le champ enrichi qui a le curseur : la barre de mise en forme s'y pose. */
	let focused: { kind: FieldKind; element: HTMLElement } | null = $state(null);
	/** Confirmation de la remise a zero : elle remplace la page entiere. */
	let resetting = $state(false);
	/** Motif d'un modele d'origine illisible, affiche plutot que tu. */
	let resetError: string | null = $state(null);

	/** Les chemins modifiables dans le rendu, par section. */
	let inlinePaths: Record<number, readonly string[]> = $state({});
	/** Le panneau, pour y reporter ce qui vient d'etre tape dans la page. */
	let panel: HTMLElement | undefined = $state();

	/**
	 * Ce qui est tape dans le rendu, en attente.
	 *
	 * Volontairement HORS de l'etat reactif : retenir chaque frappe ferait
	 * reconstruire a Svelte les noeuds qu'on est en train de remplir, et le
	 * curseur sauterait. La saisie est retenue quand le curseur quitte le champ,
	 * et de toute facon avant l'enregistrement.
	 */
	let pending: Record<number, Record<string, unknown>> = {};

	const current = $derived(blocks.find((block) => block.key === selected) ?? null);
	const currentIndex = $derived(blocks.findIndex((block) => block.key === selected));
	const broken = $derived(blocks.filter((block) => block.invalid !== null));


	function labelOf(type: string): string {
		return getContentBlockType(type)?.label ?? type;
	}

	/*
	 * Le contexte que les sections publiques lisent. Les jetons sont ceux que le
	 * site applique vraiment : un texte qui cite le seuil d'anonymat affiche donc
	 * ici la meme valeur qu'en ligne, et l'apercu ne ment pas.
	 */
	setContentContext({
		get tokens() {
			return data.tokens;
		},
		get team() {
			return data.team;
		},
		get catalogue() {
			return undefined;
		}
	});

	function touch() {
		dirty = true;
	}

	function select(key: number) {
		selected = key;
		adding = null;
		panelOpen = true;
	}

	function onMove(index: number, direction: -1 | 1) {
		blocks = move(blocks, index, direction);
		touch();
	}

	/** La copie garde tout de l'originale sauf sa cle de travail, qui l'identifie. */
	function onDuplicate(index: number) {
		const source = blocks[index];
		if (!source) return;

		blocks = insertAfter(blocks, index, { ...source, key: nextKey++ });
		touch();
	}

	function onRemove(index: number) {
		const removed = blocks[index];
		blocks = removeAt(blocks, index);
		if (removed && removed.key === selected) selected = null;
		touch();
	}

	/**
	 * Ajoute une section deja remplie d'un exemple juste.
	 *
	 * Une section vide obligerait a la remplir avant de voir quoi que ce soit, et
	 * la page passerait par un etat casse entre l'ajout et la saisie.
	 */
	function onAdd(type: string, after: number) {
		const definition = getContentBlockType(type);
		if (!definition) return;

		const starter = definition.parseData(definition.starter);
		if (!starter.ok) return;

		const key = nextKey++;
		blocks = insertAfter(blocks, after, { key, type, data: starter.data, invalid: null });
		adding = null;
		selected = key;
		panelOpen = true;
		touch();
	}

	/* ------------------------------------------------------------------ */
	/* L'edition dans le texte rendu                                       */
	/* ------------------------------------------------------------------ */

	/** Une frappe dans la page : retenue en attente, pas encore dans l'etat. */
	function onEdit(key: number, change: FieldChange) {
		pending[key] = { ...(pending[key] ?? {}), [change.path]: change.value };
		touch();
	}

	/**
	 * Verse dans une section ce qui a ete tape dedans, et valide le tout.
	 *
	 * Appele quand le curseur quitte un champ, et avant tout enregistrement.
	 * C'est le seul moment ou Svelte a le droit de refaire le rendu d'un champ
	 * qu'on vient de remplir — a ce moment-la, le curseur en est deja sorti.
	 */
	function commit(key: number): EditorBlock | null {
		const index = blocks.findIndex((block) => block.key === key);
		const block = blocks[index];
		if (!block) return null;

		const held = pending[key];
		if (!held) return block;
		delete pending[key];

		let next = block.data;
		for (const [path, value] of Object.entries(held)) {
			next = setPath(next, path, value);
			mirror(path, value);
		}

		const definition = getContentBlockType(block.type);
		const parsed = definition?.parseData(next);

		const updated: EditorBlock =
			parsed && parsed.ok
				? { ...block, data: parsed.data, invalid: null }
				: { ...block, data: next, invalid: parsed ? parsed.reason : null };

		blocks[index] = updated;
		return updated;
	}

	/**
	 * Reporte dans le panneau ce qui vient d'etre tape dans la page.
	 *
	 * Les listes repetables restent dans le panneau — c'est la qu'on ajoute,
	 * retire et reordonne une ligne — alors que le texte de leurs lignes se tape
	 * dans la page. Le meme champ a donc bien deux surfaces, et sans ce report la
	 * plus ancienne gagnerait : le panneau renvoie TOUS ses champs a chaque
	 * frappe, y compris ceux qu'il n'a pas vus changer.
	 *
	 * C'est le chemin commun qui rend le report possible : le champ du panneau
	 * s'appelle `data.items.0.term` et la marque du rendu vaut `items.0.term`.
	 */
	function mirror(path: string, value: unknown) {
		if (!panel || typeof value !== 'string') return;

		const field = panel.querySelector(`[name="data.${CSS.escape(path)}"]`);
		if (field instanceof HTMLInputElement || field instanceof HTMLTextAreaElement) {
			field.value = value;
			// `defaultValue` autant que `value` : une remise a zero du formulaire
			// rendrait sinon au champ sa valeur d'avant la frappe.
			field.defaultValue = value;
		}
	}

	/**
	 * Toutes les sections, saisies en attente versees.
	 *
	 * Rend le tableau plutot que de compter sur l'etat : le document part dans la
	 * foulee, et attendre que la reactivite ait circule serait exactement le
	 * genre de course qui enregistre la version d'avant.
	 */
	function commitAll(): EditorBlock[] {
		for (const key of Object.keys(pending)) commit(Number(key));
		return blocks;
	}

	function buildDocument(): string {
		return JSON.stringify(
			commitAll().map((block) => ({ type: block.type, data: block.data }))
		);
	}

	/** La barre flottante agit sur le champ qui a le curseur, et relit son document. */
	function onCommand(command: string, value?: string) {
		const field = focused;
		if (!field || selected === null) return;

		const doc = applyCommand(field.element, command, value);
		const path = field.element.dataset['field'];
		if (path === undefined) return;

		onEdit(selected, { path, kind: 'doc', value: doc });
	}

	/* ------------------------------------------------------------------ */
	/* Le panneau                                                          */
	/* ------------------------------------------------------------------ */

	function onFields(
		key: number,
		result: { ok: true; data: Record<string, unknown> } | { ok: false; reason: string }
	) {
		const index = blocks.findIndex((block) => block.key === key);
		const block = blocks[index];
		if (!block) return;

		// Une saisie refusee ne remplace pas l'apercu par du vide : la derniere
		// version valide reste affichee, et le motif du refus s'affiche sur la
		// section comme dans le panneau. L'enregistrement, lui, est bloque.
		blocks[index] = result.ok
			? { ...block, data: result.data, invalid: null }
			: { ...block, invalid: result.reason };
		touch();
	}

	/**
	 * Remet la page a sa version d'origine, celle qui vit dans le code du site.
	 *
	 * C'est le modele de `shared/content/templates/` : la version ecrite et
	 * relue, celle que le site sert tant qu'une page n'a jamais ete publiee. Elle
	 * REMPLACE les sections a l'ecran, d'ou la confirmation.
	 *
	 * Le remplacement a lieu ici et pas sur le serveur, volontairement : la page
	 * d'origine s'affiche, on la regarde, et rien n'est ecrit en base tant qu'on
	 * n'a pas enregistre. Une remise a zero qui ecrirait d'abord et montrerait
	 * ensuite ne laisserait pas le droit de changer d'avis.
	 *
	 * Les cles de travail sont toutes neuves, donc chaque section est remontee :
	 * c'est ce qui ramene le texte tape dans la page a sa valeur d'origine,
	 * puisque le rendu en repart de zero.
	 */
	function reset() {
		const template = getContentTemplate(data.page.key);
		if (!template) return;

		const prepared = prepareTemplate(template);
		if (!prepared.ok) {
			// Un modele qui ne passe pas sa propre validation est un bogue du depot,
			// pas une faute de saisie : on le dit tel quel plutot que de vider la
			// page a moitie.
			resetError = `Modèle d'origine illisible : ${prepared.reason}`;
			resetting = false;
			return;
		}

		pending = {};
		inlinePaths = {};
		blocks = prepared.blocks.map((block, index) => ({
			key: nextKey + index,
			type: block.type,
			data: block.data,
			invalid: null
		}));
		nextKey += prepared.blocks.length;

		selected = null;
		adding = null;
		focused = null;
		resetting = false;
		resetError = null;
		// Rien n'est encore en base : la page d'origine est a l'ecran, elle attend
		// un enregistrement comme n'importe quelle modification.
		dirty = true;
	}

	/** Une navigation accidentelle ne doit pas emporter une page non enregistree. */
	function onBeforeUnload(event: BeforeUnloadEvent) {
		if (!dirty) return;
		event.preventDefault();
	}
</script>

<svelte:head>
	<title>{data.page.label}, édition, back-office</title>
	<meta name="robots" content="noindex" />
</svelte:head>

<svelte:window onbeforeunload={onBeforeUnload} />

<div class="bg-cream flex h-dvh flex-col">
	<!-- Bandeau d'edition : ce qui vaut pour la page entiere, et rien d'autre. -->
	<header class="border-ink/12 bg-paper z-20 shrink-0 border-b">
		<div class="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-2.5">
			<div class="flex min-w-0 items-center gap-3">
				<a href="/admin/contenu" class="btn btn-ghost">Quitter</a>
				<div class="min-w-0">
					<p class="truncate font-semibold">{data.page.label}</p>
					<p class="text-muted truncate text-xs">{data.page.href}</p>
				</div>
				{#if data.status}<StatusBadge status={data.status} />{/if}
			</div>

			<div class="flex flex-wrap items-center gap-2">
				<!--
					L'etat d'enregistrement se lit en toutes lettres et non a une
					pastille : « Modifications non enregistrées » ne demande pas de
					distinguer deux couleurs.
				-->
				<p class="text-sm {dirty ? 'text-danger font-semibold' : 'text-muted'}" role="status">
					{dirty ? 'Modifications non enregistrées' : 'Tout est enregistré'}
				</p>

				<button
					type="button"
					class="btn btn-tonal lg:hidden"
					aria-expanded={panelOpen}
					onclick={() => (panelOpen = !panelOpen)}
				>
					{panelOpen ? 'Voir la page' : 'Modifier'}
				</button>

				{#if editable}
					{#if resetting}
						<button type="button" class="btn bg-danger text-paper" onclick={reset}>
							Confirmer, remplacer la page
						</button>
						<button type="button" class="btn btn-ghost" onclick={() => (resetting = false)}>
							Annuler
						</button>
					{:else}
						<!--
							Reinitialiser remplace la page entiere : deux clics, comme la
							suppression d'une section. Desactive quand cette page n'a pas de
							modele, pour que le bouton ne promette pas une action sans effet.
						-->
						<button
							type="button"
							class="btn btn-ghost"
							disabled={!data.hasTemplate}
							onclick={() => (resetting = true)}
							title={data.hasTemplate
								? "Remplacer la page par sa version d'origine, celle qui vit dans le code du site"
								: "Cette page n'a pas de version d'origine dans le code"}
						>
							Réinitialiser
						</button>
					{/if}

					<!--
						Le document est pose dans le `FormData` au moment de l'envoi, et non
						tenu dans un champ cache : il faut d'abord verser ce qui est encore
						en attente dans les champs de la page, et un champ derive aurait
						enregistre la version d'avant.
					-->
					<form
						method="POST"
						action="?/save"
						use:enhance={({ formData }) => {
							formData.set('document', buildDocument());
							return async ({ update, result }) => {
								if (result.type === 'success') dirty = false;
								await update({ reset: false });
							};
						}}
					>
						<button
							type="submit"
							disabled={broken.length > 0}
							class="btn {publishable ? 'btn-tonal' : 'btn-primary'}"
						>
							Enregistrer
						</button>
					</form>
				{/if}

				{#if publishable}
					{#if data.status === 'PUBLISHED'}
						<form method="POST" action="?/unpublish" use:enhance>
							<button type="submit" class="btn btn-ghost">Dépublier</button>
						</form>
					{/if}
					<form
						method="POST"
						action="?/publish"
						use:enhance={({ formData }) => {
							formData.set('document', buildDocument());
							return async ({ update, result }) => {
								if (result.type === 'success') dirty = false;
								await update({ reset: false });
							};
						}}
					>
						<button
							type="submit"
							disabled={broken.length > 0}
							class="btn btn-primary"
						>
							Enregistrer et publier
						</button>
					</form>
				{/if}
			</div>
		</div>

		{#if resetting}
			<Callout variant="warning" class="mx-4 mb-2">
				« Réinitialiser » remplace les {blocks.length} section{blocks.length > 1 ? 's' : ''} à l'écran
				par la version d'origine de la page, celle qui est écrite dans le code du site. Rien ne part
				en base avant que vous enregistriez.
			</Callout>
		{/if}

		{#if resetError}
			<Callout variant="danger" class="mx-4 mb-2">{resetError}</Callout>
		{/if}

		{#if form?.message}
			<Callout class="mx-4 mb-2">{form.message}</Callout>
		{/if}

		{#if broken.length > 0}
			<Callout variant="danger" class="mx-4 mb-2">
				{broken.length} section{broken.length > 1 ? 's' : ''} à corriger avant d'enregistrer :
				{broken.map((block) => labelOf(block.type)).join(', ')}.
			</Callout>
		{/if}

		{#if data.fromTemplate}
			<Callout class="mx-4 mb-2">
				Cette page n'a jamais été enregistrée : vous partez de son modèle d'origine, celui que le
				site sert aujourd'hui.
			</Callout>
		{/if}
	</header>

	<InlineToolbar element={focused?.element ?? null} onapply={onCommand} />

	<div class="flex min-h-0 flex-1">
		<!--
			Le canevas. Fond blanc et largeur entiere : c'est la page telle qu'elle
			sera, pas une maquette dans une carte.
		-->
		<main
			class="canvas bg-paper min-w-0 flex-1 overflow-y-auto lg:block"
			class:hidden={panelOpen}
			aria-label="Aperçu de la page"
		>
			{#if blocks.length === 0}
				<div class="p-16 text-center">
					<p class="text-lg font-semibold">Page vide</p>
					<p class="text-muted mx-auto mt-2 max-w-md text-sm">
						Ajoutez une première section depuis le panneau, ou réappliquez le modèle d'origine
						depuis l'écran de contenu.
					</p>
					{#if editable}
						<button
							type="button"
							class="btn btn-primary mt-6"
							onclick={() => {
								adding = -1;
								panelOpen = true;
							}}
						>
							Ajouter une section
						</button>
					{/if}
				</div>
			{/if}

			{#each blocks as block, index (block.key)}
				{#if editable}
					<div class="group/add relative h-0">
						<button
							type="button"
							class="btn btn-sm border-ink/30 bg-paper absolute top-0 left-1/2 z-10 min-h-11 -translate-x-1/2 -translate-y-1/2 border-dashed opacity-0 transition-opacity group-hover/add:opacity-100 focus:opacity-100 pointer-coarse:opacity-100"
							onclick={() => {
								adding = index - 1;
								selected = null;
								panelOpen = true;
							}}
						>
							+ Ajouter une section ici
						</button>
					</div>
				{/if}

				<BlockFrame
					{index}
					{editable}
					total={blocks.length}
					type={block.type}
					label={labelOf(block.type)}
					data={block.data}
					selected={block.key === selected}
					invalid={block.invalid}
					onselect={() => select(block.key)}
					onmove={(direction) => onMove(index, direction)}
					onduplicate={() => onDuplicate(index)}
					onremove={() => onRemove(index)}
					onedit={(change) => onEdit(block.key, change)}
					onfield={(field) => (focused = field && field.kind === 'doc' ? field : null)}
					oninline={(paths) => (inlinePaths[block.key] = paths)}
					oncommit={() => commit(block.key)}
				/>
			{/each}

			{#if editable && blocks.length > 0}
				<div class="border-ink/12 border-t p-8 text-center">
					<button
						type="button"
						class="btn btn-tonal"
						onclick={() => {
							adding = blocks.length - 1;
							selected = null;
							panelOpen = true;
						}}
					>
						+ Ajouter une section en fin de page
					</button>
				</div>
			{/if}
		</main>

		<!-- Le panneau. Il ne pilote jamais le canevas autrement que par les donnees. -->
		<aside
			bind:this={panel}
			class="border-ink/12 bg-cream w-full shrink-0 overflow-y-auto border-l lg:block lg:w-96"
			class:hidden={!panelOpen}
			aria-label="Réglages de la section"
		>
			{#if adding !== null}
				<div class="border-ink/12 bg-paper flex items-center justify-between gap-3 border-b px-4 py-3">
					<h2 class="font-semibold">Ajouter une section</h2>
					<button type="button" class="btn btn-ghost btn-sm" onclick={() => (adding = null)}>
						Fermer
					</button>
				</div>
				<div class="flex flex-col gap-5 p-4">
					{#each data.blockLibrary as group (group.label)}
						<div>
							<p class="text-muted mb-2 text-xs font-semibold">{group.label}</p>
							<ul class="flex flex-col gap-2">
								{#each group.types as type (type.key)}
									<li>
										<button
											type="button"
											onclick={() => onAdd(type.key, adding ?? blocks.length - 1)}
											class="list-row list-row--pressable border-ink/15 bg-paper rounded-field flex-col items-start gap-0.5 border"
										>
											<span class="text-sm font-semibold">{type.label}</span>
											<span class="text-muted text-xs">{type.description}</span>
										</button>
									</li>
								{/each}
							</ul>
						</div>
					{/each}
				</div>
			{:else if current}
				<div class="border-ink/12 bg-paper flex items-center justify-between gap-3 border-b px-4 py-3">
					<div class="min-w-0">
						<h2 class="truncate font-semibold">{labelOf(current.type)}</h2>
						<p class="text-muted text-xs">
							Section {currentIndex + 1} sur {blocks.length}
						</p>
					</div>
					<button type="button" class="btn btn-ghost btn-sm" onclick={() => (selected = null)}>
						Fermer
					</button>
				</div>

				<div class="p-4">
					{#if current.invalid}
						<Callout variant="danger" class="mb-4">{current.invalid}</Callout>
					{/if}

					<!--
						`{#key}` : changer de section recree les champs. Sans cela, ils
						garderaient les valeurs de la section precedente, puisqu'ils sont
						poses une fois et ne sont plus pilotes ensuite.
					-->
					{#key current.key}
						<BlockFields
							type={current.type}
							data={current.data}
							library={data.library}
							disabled={!editable}
							inline={inlinePaths[current.key] ?? []}
							onchange={(result) => onFields(current.key, result)}
						/>
					{/key}
				</div>
			{:else}
				<div class="p-6">
					<h2 class="font-semibold">Tapez dans la page</h2>
					<p class="text-muted mt-2 text-sm">
						Les titres et les textes se modifient directement à gauche : cliquez dedans et
						écrivez. Une barre de mise en forme apparaît au-dessus des textes qui acceptent le
						gras, les listes et les liens.
					</p>
					<p class="text-muted mt-3 text-sm">
						Ce panneau garde le reste : images, variantes de mise en page, boutons, listes.
						Survolez une section pour la monter, la dupliquer ou la retirer.
					</p>

					{#if data.tokenList.length > 0}
						<h3 class="mt-6 text-sm font-semibold">Valeurs citées</h3>
						<p class="text-muted mt-1 text-sm">
							Certains textes citent une valeur que le site applique vraiment, au lieu de la
							recopier :
						</p>
						<ul class="text-muted mt-2 flex flex-col gap-1 text-sm">
							{#each data.tokenList as token (token.token)}
								<li>
									<code class="bg-paper rounded px-1 break-all">{token.token}</code>
									: {token.label}
								</li>
							{/each}
						</ul>
					{/if}

					<a
						href="/admin/contenu/{data.page.key.toLowerCase()}"
						class="btn btn-tonal mt-6"
					>
						Ouvrir l'éditeur en formulaire
					</a>
				</div>
			{/if}
		</aside>
	</div>
</div>

<style>
	/*
	 * Ce qui se tape dans la page se signale au survol, jamais au repos.
	 *
	 * Un lisere permanent sur chaque texte modifiable ferait mentir l'apercu :
	 * on ne verrait plus la page telle qu'elle sera. Au survol, en revanche, il
	 * faut savoir avant de cliquer ou l'on peut ecrire.
	 *
	 * `:global` parce que ces elements ne sont pas ecrits ici : ce sont les
	 * composants publics qui les rendent, et `inline.ts` qui pose l'attribut.
	 */
	:global(.canvas [contenteditable]) {
		cursor: text;
	}

	:global(.canvas [contenteditable]:hover) {
		outline: 1px dashed color-mix(in oklab, var(--color-ink) 45%, transparent);
		outline-offset: 4px;
	}

	/* Le contour de saisie l'emporte sur le contour global de `:focus-visible` :
	   dans le canevas, il doit se distinguer du survol sans le recopier. */
	:global(.canvas [contenteditable]:focus) {
		outline: 2px solid var(--color-ink);
		outline-offset: 4px;
	}
</style>
