<script lang="ts">
	import { enhance } from '$app/forms';
	import { SvelteSet } from 'svelte/reactivity';
	import { Callout } from '@kotbo/ui';
	import Dialog from '$components/admin/Dialog.svelte';
	import EmptyState from '$components/admin/EmptyState.svelte';
	import Flash from '$components/admin/Flash.svelte';
	import PageHeader from '$components/admin/PageHeader.svelte';
	import Panel from '$components/admin/Panel.svelte';
	import Table from '$components/admin/Table.svelte';
	import TrendChart from '$components/admin/TrendChart.svelte';
	import { formatCount, formatDate } from '$lib/shared/format';
	import { can } from '$lib/shared/permissions';
	import type { ActionData, PageData } from './$types';

	let { data, form }: { data: PageData; form: ActionData } = $props();

	/**
	 * L'ecart entre ce qu'Openforms a collecte et ce qui est publie ici.
	 *
	 * C'est le chiffre qui compte sur cet ecran : un ecart qui ne se resorbe pas
	 * signale une synchronisation en panne, la ou deux compteurs cote a cote
	 * laisseraient le lecteur faire la soustraction — ou ne pas la faire.
	 */
	const pending = $derived(
		data.live?.summary ? data.live.summary.totalResponses - data.survey.mirrored : null
	);

	/**
	 * Champs proposables, lus avec la cle de lecture.
	 *
	 * Pas ceux du rapport d'utilisabilite : celui-ci decrit ce que `humanitour.fr`
	 * sait AFFICHER, et il disparait des que le formulaire est depublie. La
	 * correspondance, elle, porte sur ce que la synchronisation sait LIRE, et
	 * doit rester etablissable collecte fermee.
	 */
	const collectable = $derived(data.live?.fields ?? []);

	/**
	 * Intitule d'un champ distant, par sa cle opaque.
	 *
	 * Le journal des rejets ne connait que la cle (« champ_mru80mbk_1 ») : c'est
	 * elle qu'Openforms renvoie, et c'est elle qu'il faut pour ecrire en base.
	 * Mais elle ne dit rien a l'operateur, qui doit retrouver a quelle question
	 * du formulaire elle correspond. `collectable` porte deja le libelle.
	 */
	const fieldLabels = $derived(new Map(collectable.map((field) => [field.key, field.label])));

	const mapped = $derived(data.questions.filter((question) => question.openformsKey).length);

	const linked = $derived(data.configured && Boolean(data.survey.formId));

	/** Identifiant d'une question par son code, pour lier un rejet a sa fiche. */
	const questionIdByCode = $derived(
		new Map(data.questions.map((question) => [question.code, question.id]))
	);

	const UNKNOWN_MODALITY = /^Modalité inconnue : « (.+) »\.$/;

	/**
	 * Correctif propose sous un rejet « modalite inconnue ».
	 *
	 * La quasi-totalite de ces rejets ne demandent aucune correction de donnees :
	 * le formulaire distant a gagne une option que la question, ici, ne connait
	 * pas encore. La declarer suffit — la ligne repart d'elle-meme au prochain
	 * « Synchroniser », puisqu'elle n'a jamais ete enregistree.
	 */
	function missingModalityFix(rejection: { question: string; reason: string }) {
		const match = UNKNOWN_MODALITY.exec(rejection.reason);
		if (!match) return null;

		const questionId = questionIdByCode.get(rejection.question);
		if (!questionId) return null;

		const label = match[1];
		return { questionId, label, key: `${questionId}::${label}` };
	}

	/** Modalites ajoutees depuis cet ecran, pour ne pas reproposer le meme bouton. */
	const addedModalities = new SvelteSet<string>();

	/**
	 * Suivi de la synchronisation, dans une fenetre.
	 *
	 * Une passe lit le formulaire distant, le compare a la base et ecrit par
	 * lots : sur mille repondants, cela prend plusieurs secondes pendant
	 * lesquelles un bouton muet laisse croire a une page figee — et invite a
	 * cliquer une seconde fois. La fenetre dit ce qui se passe, puis ce qui
	 * s'est passe.
	 */
	interface SyncReport {
		readonly ok: boolean;
		readonly message: string;
		readonly fetched?: number;
		readonly created?: number;
		readonly rejected?: number;
		readonly newsletterSignups?: number;
	}

	let syncing = $state(false);
	let syncReport = $state<SyncReport | null>(null);

	/**
	 * Reinitialisation du miroir. La saisie de l'adresse sert de verrou : le
	 * bouton reste inactif tant qu'elle ne correspond pas, et le serveur la
	 * reverifie de son cote.
	 */
	let resetOpen = $state(false);
	let resetting = $state(false);
	let resetConfirm = $state('');

	/** Intitules des declencheurs. Le journal dit « par quoi », pas « MANUAL ». */
	const TRIGGERS: Record<string, string> = {
		MANUAL: 'à la main',
		SCHEDULED: 'minuterie',
		WEBHOOK: 'webhook',
		SUBMISSION: 'réponse sur le site'
	};

	const OUTCOMES: Record<string, { label: string; badge: string }> = {
		RUNNING: { label: 'En cours', badge: 'badge-warning' },
		SUCCEEDED: { label: 'Réussie', badge: 'badge-success' },
		FAILED: { label: 'Échouée', badge: 'badge-danger' }
	};
</script>

<svelte:head><title>Collecte Openforms, {data.survey.title}</title></svelte:head>

<PageHeader
	title="Collecte Openforms"
	breadcrumb={[
		{ label: 'Sondages', href: '/admin/sondages' },
		{ label: data.survey.title, href: `/admin/sondages/${data.survey.id}` }
	]}
	description="Openforms est le seul canal de collecte. Ce site en publie le miroir."
>
	{#snippet actions()}
		{#if linked}
			<form
				method="POST"
				action="?/sync"
				use:enhance={() => {
					syncing = true;
					syncReport = null;

					return async ({ result, update }) => {
						if (result.type === 'success') {
							const data = (result.data ?? {}) as {
								message?: string;
								outcome?: {
									fetched: number;
									created: number;
									rejected: number;
									newsletterSignups: number;
								};
							};
							syncReport = {
								ok: true,
								message: data.message ?? 'Passe terminée.',
								...data.outcome
							};
						} else if (result.type === 'failure') {
							syncReport = {
								ok: false,
								message:
									((result.data ?? {}) as { message?: string }).message ??
									'La synchronisation a échoué.'
							};
						} else {
							syncReport = { ok: false, message: 'La synchronisation n’a pas abouti.' };
						}

						syncing = false;
						// `update` rafraichit les compteurs de la page : sans lui, l'ecart
						// affiche resterait celui d'avant la passe.
						await update({ reset: false });
					};
				}}
			>
				<button type="submit" disabled={syncing} class="btn btn-primary">
					{syncing ? 'Synchronisation en cours…' : 'Synchroniser maintenant'}
				</button>
			</form>
		{/if}
	{/snippet}
</PageHeader>

<Flash message={form?.message}>
	{#if form?.skipped?.length}
		<!-- Les champs distants qu'aucune question ne recevra. Un ecart tu est un
		     ecart qui dure. -->
		<ul class="mt-2 flex list-disc flex-col gap-1 pl-5">
			{#each form.skipped as line (line)}
				<li class="text-muted text-sm">{line}</li>
			{/each}
		</ul>
	{/if}
</Flash>

{#if !data.configured}
	<EmptyState
		title="Openforms n’est pas configuré"
		description="Renseignez OPENFORMS_URL et OPENFORMS_API_KEY dans l’environnement du serveur, puis rechargez cette page. La clé doit appartenir à un compte qui ne voit que les formulaires de l’enquête."
	/>
{:else if !data.survey.formId}
	<!-- ÉTAPE 1 : relier -->
	<Panel
		title="Relier un formulaire"
		description="Tant qu’aucun formulaire n’est relié, cette enquête n’a aucun moyen de recevoir des réponses."
	>
		{#if data.forms.length === 0}
			<p class="text-muted text-sm">
				Aucun formulaire disponible. Soit la clé d’API n’en voit aucun, soit ils sont déjà reliés à
				d’autres enquêtes. Créez un formulaire chez Openforms ou élargissez la clé, puis rechargez.
			</p>
		{:else}
			<form method="POST" action="?/link" class="flex flex-col gap-4">
				<label class="field">
					<span class="field-label">Formulaire</span>
					<select name="formId" required class="input">
						<option value="">Choisir…</option>
						{#each data.forms as remote (remote.id)}
							<option value={remote.id}>
								{remote.title}, {formatCount(remote.responseCount)} réponse(s){remote.isPublished
									? ''
									: ' (fermé)'}
							</option>
						{/each}
					</select>
				</label>
				<div>
					<button type="submit" class="btn btn-primary whitespace-normal">
						Relier et proposer la correspondance
					</button>
				</div>
			</form>
		{/if}
	</Panel>
{:else}
	<!--
		L'etat de la correspondance se lit avant de synchroniser : une passe
		lancee sans aucune question reliee echoue, et le motif n'apparaissait
		qu'apres coup, dans le journal.
	-->
	{#if mapped === 0}
		<Callout variant="warning" class="mb-5">
			<p>
				Aucune question n’est reliée à un champ. La synchronisation refusera de s’exécuter tant que
				la <a href="#correspondance" class="underline">correspondance</a> n’est pas établie.
			</p>
		</Callout>
	{/if}

	<!-- ÉTAPE 2 : l'état de la collecte, lu chez Openforms -->
	<dl
		class="section-card divide-ink/10 grid divide-y sm:grid-cols-3 sm:divide-x sm:divide-y-0"
	>
		<div class="p-4">
			<dt class="text-muted text-sm font-semibold">Publié ici</dt>
			<dd class="mt-1">
				<p class="tabular text-3xl font-semibold">{formatCount(data.survey.mirrored)}</p>
				{#if pending === null}
					<p class="text-muted mt-1 text-sm">
						Dernière synchronisation :
						{data.survey.syncedAt ? formatDate(data.survey.syncedAt) : 'jamais'}
					</p>
				{:else if pending > 0}
					<p class="text-warning mt-1 text-sm font-semibold">
						{formatCount(pending)} réponse(s) pas encore reprise(s)
					</p>
				{:else}
					<p class="text-muted mt-1 text-sm">À jour avec Openforms.</p>
				{/if}
				{#if data.survey.mirrored > 0}
					<a
						href="/admin/sondages/{data.survey.id}/reponses"
						class="text-coral-ink inline-flex min-h-11 items-center text-sm underline"
					>
						Consulter les réponses
					</a>
				{/if}
			</dd>
		</div>

		<div class="p-4">
			<dt class="text-muted text-sm font-semibold">Chez Openforms</dt>
			<dd class="mt-1">
				{#if data.live?.summary}
					<p class="tabular text-3xl font-semibold">
						{formatCount(data.live.summary.totalResponses)}
					</p>
					<p class="text-muted mt-1 text-sm">soumissions enregistrées, lues à l’instant</p>
				{:else}
					<p class="text-muted text-sm">{data.live?.countersFailure ?? 'Chiffres indisponibles.'}</p>
				{/if}
			</dd>
		</div>

		<div class="p-4">
			<dt class="text-muted text-sm font-semibold">Formulaire</dt>
			<dd class="text-muted mt-1 flex flex-col items-start gap-1 text-sm">
				<span class="badge {data.survey.open ? 'badge-success' : 'badge-neutral'}">
					{data.survey.open ? 'Ouvert' : 'Fermé'}
				</span>
				<p>
					{data.survey.open ? 'Ouvert aux réponses.' : 'Aucune réponse ne peut entrer.'}
				</p>
				{#if data.survey.opensAt}
					<p>Ouvre le {formatDate(data.survey.opensAt)}</p>
				{/if}
				{#if data.survey.closesAt}
					<p>Ferme le {formatDate(data.survey.closesAt)}</p>
				{/if}
				{#if data.survey.maxResponses}
					<p>Quota : {formatCount(data.survey.maxResponses)} réponses</p>
				{/if}
			</dd>
		</div>
	</dl>

	<!-- ÉTAPE 3 : la correspondance -->
	<div id="correspondance" class="mt-6 scroll-mt-24">
		<Panel
			title="Correspondance des champs"
			description="Quelle question de l’enquête reçoit quel champ du formulaire. Une question sans champ n’est jamais alimentée."
		>
			{#if data.questions.length === 0}
				<!--
					Le cas de l'enquete vide n'est plus un cul-de-sac : le formulaire
					distant porte deja le questionnaire, autant le reprendre d'un
					bouton plutot que de le ressaisir champ par champ.
				-->
				<p class="text-muted text-sm">
					Cette enquête n’a aucune question. Reprenez celles du formulaire, ou ajoutez-les à la main
					depuis la fiche du sondage.
				</p>
				<form method="POST" action="?/importQuestions" class="mt-4">
					<button type="submit" class="btn btn-tonal whitespace-normal">
						Reprendre le questionnaire d’Openforms
					</button>
				</form>
			{:else}
				<form method="POST" action="?/map" class="flex flex-col gap-4">
					<p class="text-muted text-sm">
						{formatCount(mapped)} question(s) reliée(s) sur {formatCount(data.questions.length)}.
					</p>

					{#if data.live && collectable.length === 0}
						<p class="text-warning text-sm">
							{data.live.fieldsFailure ??
								'Ce formulaire ne porte aucun champ que la synchronisation saurait reprendre.'}
						</p>
					{/if}

					<div class="divide-ink/10 divide-y">
						{#each data.questions as question (question.id)}
							<label class="grid grid-cols-[minmax(0,1fr)] gap-2 py-3 sm:grid-cols-2 sm:items-center">
								<span class="text-sm break-words">
									<span class="font-semibold">{question.label}</span>
									<span class="text-muted block text-xs">{question.code} · {question.type}</span>
								</span>
								<select name="map:{question.code}" class="input">
									<option value="">Aucun champ</option>
									{#each collectable as field (field.key)}
										<option value={field.key} selected={question.openformsKey === field.key}>
											{field.label} · {field.type} ({field.key})
										</option>
									{/each}
									<!--
										La cle enregistree peut ne plus figurer dans le questionnaire
										distant : le proposer quand meme evite de l'effacer en silence
										au premier enregistrement.
									-->
									{#if question.openformsKey && !collectable.some((f) => f.key === question.openformsKey)}
										<option value={question.openformsKey} selected>
											{question.openformsKey}, absent du formulaire actuel
										</option>
									{/if}
								</select>
							</label>
						{/each}
					</div>
					<div class="flex flex-wrap items-center gap-2">
						<button type="submit" class="btn btn-tonal">Enregistrer la correspondance</button>
						<!--
							`formaction` plutot qu'un second formulaire : deux formulaires
							imbriques sont invalides, et un formulaire voisin obligerait a
							sortir le bouton du bloc auquel il se rapporte.
						-->
						<button type="submit" formaction="?/suggest" class="btn btn-ghost">
							Proposer une correspondance
						</button>
						<button type="submit" formaction="?/importQuestions" class="btn btn-ghost">
							Reprendre les champs manquants
						</button>
					</div>
					<p class="text-muted text-xs">
						La proposition compare les libellés et ne touche pas aux champs déjà associés. La reprise
						crée les questions absentes, avec leurs modalités.
					</p>
				</form>
			{/if}
		</Panel>
	</div>

	<!--
		Le perimetre de la reprise. Un champ du formulaire qui ne sert pas a
		l'enquete (heure de passage, consigne a l'enqueteur) s'ecarte ici avant
		d'etre repris, ou par la suppression de sa question apres coup. Les deux
		listes restent visibles : un ecart se lit, il ne disparait pas.
	-->
	{#if can(data.user, 'survey.write') && (data.unclaimed.length > 0 || data.ignored.length > 0)}
		<div class="mt-6">
			<Panel
				title="Champs à reprendre ou à écarter"
				description="Un champ écarté n'est plus recréé par la reprise du questionnaire, ni proposé à la correspondance."
			>
				{#if data.unclaimed.length > 0}
					<h3 class="text-sm font-semibold">Sans question ici</h3>
					<ul class="divide-ink/10 mt-1 divide-y">
						{#each data.unclaimed as field (field.key)}
							<li class="flex flex-wrap items-center justify-between gap-2 py-2">
								<span class="min-w-0 text-sm break-words">
									{field.label}
									<span class="text-muted block text-xs">{field.type} · {field.key}</span>
								</span>
								<form method="POST" action="?/ignoreField" use:enhance>
									<input type="hidden" name="key" value={field.key} />
									<button
										type="submit"
										class="btn btn-tonal btn-sm"
										aria-label="Écarter « {field.label} »"
									>
										Écarter
									</button>
								</form>
							</li>
						{/each}
					</ul>
				{/if}

				{#if data.ignored.length > 0}
					<h3 class="text-sm font-semibold {data.unclaimed.length > 0 ? 'mt-5' : ''}">Écartés</h3>
					<ul class="divide-ink/10 mt-1 divide-y">
						{#each data.ignored as field (field.key)}
							<li class="flex flex-wrap items-center justify-between gap-2 py-2">
								<span class="text-muted min-w-0 text-sm break-words">
									{field.label}
									{#if field.label !== field.key}<span class="block text-xs">{field.key}</span>{/if}
								</span>
								<form method="POST" action="?/restoreField" use:enhance>
									<input type="hidden" name="key" value={field.key} />
									<button
										type="submit"
										class="btn btn-tonal btn-sm"
										aria-label="Rétablir « {field.label} »"
									>
										Rétablir
									</button>
								</form>
							</li>
						{/each}
					</ul>
				{/if}
			</Panel>
		</div>
	{/if}

	{#if data.live?.summary && data.live.summary.activity.length > 0}
		<div class="mt-6">
			<Panel title="Activité" description="Soumissions par jour, trente derniers jours, chez Openforms.">
				<TrendChart
					points={data.live.summary.activity.map((point) => ({
						key: point.date,
						label: point.date,
						count: point.count,
						// Les chiffres d'Openforms ne passent pas par le seuil de
						// k-anonymat : ils ne sont vus que par le back-office, et masquer
						// un compteur de collecte a l'operateur qui pilote la collecte
						// n'anonymiserait personne.
						suppressed: false
					}))}
					caption="Soumissions par jour"
				/>
			</Panel>
		</div>
	{/if}

	<h2 class="mt-8 mb-3 text-base font-semibold">Journal des synchronisations</h2>
	<Table
		empty={data.syncs.length === 0}
		emptyTitle="Aucune synchronisation"
		emptyDescription="Lancez une première passe avec « Synchroniser maintenant » pour reprendre les réponses déjà collectées."
	>
		<!-- Pas de `<tr>` ici : `Table` pose deja la ligne d'entete autour de ce
		     snippet. En imbriquer une seconde donnait un `<tr>` dans un `<tr>`,
		     que le navigateur defait a sa facon — et l'hydratation ne retombait
		     plus sur ses pieds. -->
		{#snippet head()}
			<th scope="col">Quand</th>
			<th scope="col">Déclenchée</th>
			<th scope="col">Issue</th>
			<th scope="col" class="text-right!">Lues</th>
			<th scope="col" class="text-right!">Reprises</th>
			<th scope="col" class="text-right!">Refusées</th>
			<th scope="col" class="text-right!">Infolettre</th>
		{/snippet}

		{#snippet body()}
			{#each data.syncs as pass (pass.id)}
				<tr class="align-top">
					<td>{formatDate(pass.startedAt)}</td>
					<td>
						{TRIGGERS[pass.trigger] ?? pass.trigger}
						{#if pass.author}<span class="text-muted block text-xs">{pass.author}</span>{/if}
					</td>
					<td>
						<span class="badge {OUTCOMES[pass.status]?.badge ?? 'badge-neutral'}">
							{OUTCOMES[pass.status]?.label ?? pass.status}
						</span>
						{#if pass.message}
							<p class="text-muted mt-1 max-w-md text-xs">{pass.message}</p>
						{/if}
					</td>
					<td class="tabular text-right">{formatCount(pass.fetched)}</td>
					<td class="tabular text-right">{formatCount(pass.created)}</td>
					<td class="tabular text-right">
						{formatCount(pass.rejected)}
						{#if pass.errors.length > 0}
							<!--
								Les rejets sont replies mais presents : une synchronisation ne
								masque jamais un refus, elle evite seulement d'en noyer la liste.
							-->
							<details class="text-left">
								<summary
									class="flex min-h-11 cursor-pointer items-center justify-end text-xs font-semibold whitespace-nowrap"
								>
									Voir les motifs
								</summary>
								<ul class="mt-1 flex min-w-56 flex-col gap-2">
									{#each pass.errors as rejection (rejection.submission + rejection.field)}
										{@const fix = missingModalityFix(rejection)}
										<li class="text-muted text-xs">
											<span class="font-semibold"
												>{fieldLabels.get(rejection.field) ?? rejection.field}</span
											>
											= « {rejection.value} » : {rejection.reason}
											{#if fix}
												<!--
													Corriger a la main demandait de deviner quelle
													question editer, y aller, puis retaper le libelle
													exact — trois occasions de se tromper pour une seule
													option manquante. Le bouton poste directement sur la
													fiche de la question, sans quitter cet ecran.
												-->
												{#if addedModalities.has(fix.key)}
													<p class="mt-1 font-medium">
														« {fix.label} » ajoutée. Resynchronisez pour reprendre cette ligne.
													</p>
												{:else}
													<form
														method="POST"
														action="/admin/sondages/{data.survey
															.id}/questions/{fix.questionId}?/addOption"
														use:enhance={() => {
															return async ({ result, update }) => {
																if (result.type === 'success') addedModalities.add(fix.key);
																await update();
															};
														}}
														class="mt-1"
													>
														<input type="hidden" name="label" value={fix.label} />
														<button
															type="submit"
															class="btn btn-tonal btn-sm text-left whitespace-normal"
														>
															Ajouter « {fix.label} » comme modalité
														</button>
													</form>
												{/if}
											{/if}
										</li>
									{/each}
								</ul>
							</details>
						{/if}
					</td>
					<td class="tabular text-right">{formatCount(pass.newsletterSignups)}</td>
				</tr>
			{/each}
		{/snippet}
	</Table>

	<!-- Les gestes qui defont, a part et en dernier. -->
	<section aria-labelledby="zone-defaire" class="border-ink/10 mt-10 border-t pt-6">
		<h2 id="zone-defaire" class="text-base font-semibold">Détacher ou repartir de zéro</h2>

		<p class="text-muted mt-2 max-w-2xl text-sm">
			Détacher le formulaire arrête la collecte vers cette enquête. Les réponses déjà reprises
			restent publiées.
		</p>
		<form method="POST" action="?/unlink" class="mt-3">
			<button type="submit" class="btn btn-danger">Détacher le formulaire</button>
		</form>

		{#if can(data.user, 'survey.delete') && data.survey.mirrored > 0}
			<p class="text-muted mt-5 max-w-2xl text-sm">
				Réinitialiser efface les {formatCount(data.survey.mirrored)} réponses reprises ici. Openforms les
				garde toutes : une nouvelle synchronisation les reprend avec la correspondance actuelle. Utile
				après une correspondance corrigée, car une réponse déjà reprise n'est jamais réécrite. Le
				redressement est retiré avec elles, le journal des synchronisations reste.
			</p>
			<button
				type="button"
				onclick={() => {
					resetConfirm = '';
					resetOpen = true;
				}}
				class="btn btn-danger mt-3"
			>
				Réinitialiser les réponses
			</button>
		{/if}
	</section>
{/if}

<!--
	Le suivi de la passe.

	Elle s'ouvre au clic et reste ouverte jusqu'au verdict : c'est le seul
	moment ou le back-office fait attendre plusieurs secondes, et un ecran qui
	ne dit rien pendant ce temps se fait cliquer deux fois.

	Pas d'animation d'attente : la charte n'admet aucune boucle (DESIGN.md,
	MOTION 2). L'etat se lit, il ne tourne pas — et `aria-live` le dit aussi a
	qui ne voit pas l'ecran.
-->
<Dialog
	open={syncing || syncReport !== null}
	title={syncing ? 'Synchronisation en cours' : 'Synchronisation terminée'}
	onClose={() => (syncReport = null)}
>
	<div aria-live="polite" aria-busy={syncing}>
		{#if syncing}
			<p>Cette passe lit le formulaire chez Openforms, le compare à la base, puis écrit.</p>
			<p class="text-muted mt-2">
				Sur un millier de répondants, comptez quelques secondes. Les réponses déjà reprises ne le
				sont pas deux fois : vous pouvez fermer cette fenêtre, la passe continue.
			</p>
		{:else if syncReport}
			<p class={syncReport.ok ? '' : 'text-danger'}>{syncReport.message}</p>

			{#if syncReport.fetched !== undefined}
				<dl class="border-ink/10 mt-4 grid grid-cols-2 gap-3 border-t pt-4">
					<div>
						<dt class="text-muted text-xs">Lues chez Openforms</dt>
						<dd class="tabular text-2xl font-semibold">{formatCount(syncReport.fetched)}</dd>
					</div>
					<div>
						<dt class="text-muted text-xs">Reprises ici</dt>
						<dd class="tabular text-2xl font-semibold">{formatCount(syncReport.created ?? 0)}</dd>
					</div>
					<div>
						<dt class="text-muted text-xs">Refusées</dt>
						<dd class="tabular text-2xl font-semibold">{formatCount(syncReport.rejected ?? 0)}</dd>
					</div>
					<div>
						<dt class="text-muted text-xs">Ajoutées à l'infolettre</dt>
						<dd class="tabular text-2xl font-semibold">
							{formatCount(syncReport.newsletterSignups ?? 0)}
						</dd>
					</div>
				</dl>

				{#if (syncReport.rejected ?? 0) > 0}
					<!-- Un rejet ne se tait pas : le journal en donne la soumission, le
					     champ et la valeur fautive, juste sous cette fenetre. -->
					<p class="text-muted mt-3 text-xs">
						Le motif de chaque refus est détaillé dans le journal des synchronisations de cette page.
					</p>
				{/if}
			{/if}
		{/if}
	</div>

	{#snippet footer()}
		<button type="button" disabled={syncing} onclick={() => (syncReport = null)} class="btn btn-tonal">
			Fermer
		</button>
	{/snippet}
</Dialog>

<Dialog
	open={resetOpen}
	title="Réinitialiser les réponses synchronisées"
	onClose={() => {
		if (!resetting) resetOpen = false;
	}}
>
	<form
		method="POST"
		action="?/reset"
		use:enhance={() => {
			resetting = true;
			return async ({ update }) => {
				resetting = false;
				resetOpen = false;
				await update({ reset: false });
			};
		}}
		class="flex flex-col gap-4"
	>
		<p>
			Les {formatCount(data.survey.mirrored)} réponses de cette enquête seront effacées de ce site. Si
			l'enquête est publiée, ses résultats resteront vides jusqu'à la prochaine reprise.
		</p>

		<label class="field">
			<span class="field-label">
				Recopiez l'adresse de l'enquête pour confirmer&nbsp;:
				<code class="font-semibold break-all">{data.survey.slug}</code>
			</span>
			<input
				name="confirm"
				bind:value={resetConfirm}
				autocomplete="off"
				spellcheck="false"
				class="input"
			/>
		</label>

		<label class="flex min-h-11 items-center gap-2">
			<input type="checkbox" name="resync" checked class="accent-ink size-4" />
			<span>Resynchroniser aussitôt depuis Openforms</span>
		</label>

		<div class="border-ink/10 flex flex-wrap justify-end gap-2 border-t pt-4">
			<button
				type="button"
				disabled={resetting}
				onclick={() => (resetOpen = false)}
				class="btn btn-ghost"
			>
				Annuler
			</button>
			<button
				type="submit"
				disabled={resetting || resetConfirm.trim() !== data.survey.slug}
				class="btn btn-danger"
			>
				{resetting ? 'Réinitialisation en cours…' : 'Effacer les réponses'}
			</button>
		</div>
	</form>
</Dialog>
