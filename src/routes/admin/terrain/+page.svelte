<script lang="ts">
	import { enhance } from '$app/forms';
	import { beforeNavigate } from '$app/navigation';
	import { closeAfter } from '$components/admin/enhance';
	import Dialog from '$components/admin/Dialog.svelte';
	import EmptyState from '$components/admin/EmptyState.svelte';
	import FieldMap, { type Mark } from '$components/admin/FieldMap.svelte';
	import Flash from '$components/admin/Flash.svelte';
	import PageHeader from '$components/admin/PageHeader.svelte';
	import Panel from '$components/admin/Panel.svelte';
	import type { Point } from '$lib/shared/field';
	import type { ActionData, PageData } from './$types';

	let { data, form }: { data: PageData; form: ActionData } = $props();

	const ACTIVITIES = ['En entretien', 'En route', 'En pause'];

	type Opened =
		| { kind: 'checkin' | 'zone' | 'team' | 'deleteTeam' }
		| { kind: 'deleteZone'; id: string; label: string }
		| { kind: 'removeMember'; userId: string; name: string }
		| null;

	let opened = $state<Opened>(null);
	let picked = $state<Point | null>(null);
	let focus = $state<Point | null>(null);
	let activity = $state('');
	let locating = $state(false);
	let gpsError = $state('');

	const team = $derived(data.teams.find((candidate) => candidate.id === data.teamId) ?? null);
	const shown = $derived(team ? [team] : data.teams);
	const myCheckin = $derived(team?.checkins.find((checkin) => checkin.userId === data.user.id));

	/** Les miennes d'abord, puis les libres, puis celles des autres ; les faites a la fin. */
	const zones = $derived.by(() => {
		if (!team) return [];
		const rank = (zone: (typeof team.zones)[number]) => {
			if (zone.done) return 3;
			if (zone.assigneeId === data.user.id) return 0;
			return zone.assigneeId ? 2 : 1;
		};
		return [...team.zones].sort((a, b) => rank(a) - rank(b));
	});

	const marks = $derived<Mark[]>(
		shown.flatMap((group) => [
			...group.zones.map((zone): Mark => ({
				kind: zone.done ? 'done' : 'todo',
				lat: zone.lat,
				lng: zone.lng,
				title: `${zone.label} : ${zone.done ? 'faite' : (zone.assigneeName ?? 'libre')}`
			})),
			...group.checkins.map((checkin): Mark => ({
				kind: 'person',
				lat: checkin.lat,
				lng: checkin.lng,
				title: `${checkin.name}, ${checkin.time} : ${checkin.activity}`
			}))
		])
	);

	const addable = $derived(
		data.candidates.filter(
			(candidate) => !team?.members.some((member) => member.userId === candidate.id)
		)
	);

	// Un point choisi sur une carte ne suit pas vers une autre equipe.
	beforeNavigate(() => {
		picked = null;
		focus = null;
	});

	function close() {
		opened = null;
	}

	function href(surveyId: string | null, teamId?: string): string {
		return `?sondage=${surveyId}${teamId ? `&equipe=${teamId}` : ''}`;
	}

	function show(point: Point) {
		focus = { lat: point.lat, lng: point.lng };
		document.getElementById('carte')?.scrollIntoView({ block: 'nearest' });
	}

	function locate() {
		gpsError = '';
		if (!navigator.geolocation) {
			gpsError = 'Cet appareil ne donne pas sa position. Touchez la carte.';
			return;
		}
		locating = true;
		navigator.geolocation.getCurrentPosition(
			({ coords }) => {
				picked = { lat: coords.latitude, lng: coords.longitude };
				focus = picked;
				locating = false;
			},
			() => {
				gpsError = 'Position refusée ou introuvable. Touchez la carte à la place.';
				locating = false;
			},
			{ enableHighAccuracy: true, timeout: 15000 }
		);
	}

	/** Ouvre le partage de position ; sans point deja choisi, le GPS part tout seul. */
	function startCheckin() {
		activity = myCheckin?.activity ?? '';
		opened = { kind: 'checkin' };
		if (!picked) locate();
	}
</script>

<svelte:head><title>Terrain, back-office</title></svelte:head>

{#snippet point()}
	<input type="hidden" name="lat" value={picked?.lat ?? ''} />
	<input type="hidden" name="lng" value={picked?.lng ?? ''} />
{/snippet}

<PageHeader
	title="Terrain"
	description="Les équipes de chaque sondage, les zones à couvrir et où chacun se trouve aujourd’hui."
>
	{#snippet actions()}
		{#if team?.isMember}
			<button type="button" class="btn btn-primary" onclick={startCheckin}>
				{myCheckin ? 'Mettre à jour ma position' : 'Je suis ici'}
			</button>
		{/if}
		{#if data.manager && data.surveyId}
			<button type="button" class="btn btn-tonal" onclick={() => (opened = { kind: 'team' })}>
				Nouvelle équipe
			</button>
		{/if}
	{/snippet}
</PageHeader>

<Flash message={form?.message} />

{#if data.surveys.length === 0}
	<EmptyState
		title={data.manager ? 'Aucun sondage en cours' : 'Vous n’êtes dans aucune équipe'}
		description={data.manager
			? 'Créez un sondage, puis revenez composer ses équipes.'
			: 'Demandez à un référent de vous ajouter à la sienne.'}
	/>
{:else}
	{#if data.surveys.length > 1}
		<nav aria-label="Sondage" class="filter-pills mb-3">
			{#each data.surveys as survey (survey.id)}
				<a
					href={href(survey.id)}
					aria-current={survey.id === data.surveyId ? 'page' : undefined}
					class="filter-pill min-h-11 {survey.id === data.surveyId
						? 'border-ink text-ink font-semibold'
						: ''}"
				>
					{survey.title}
				</a>
			{/each}
		</nav>
	{/if}

	{#if data.teams.length === 0}
		<EmptyState
			title="Aucune équipe sur ce sondage"
			description={data.manager
				? '« Nouvelle équipe » crée la première.'
				: 'Demandez à un référent de vous ajouter.'}
		/>
	{:else}
		{#if data.teams.length > 1}
			<nav aria-label="Équipe" class="filter-pills mb-4">
				<a
					href={href(data.surveyId, 'toutes')}
					data-sveltekit-noscroll
					aria-current={team ? undefined : 'page'}
					class="filter-pill min-h-11 {team ? '' : 'border-ink text-ink font-semibold'}"
				>
					Toutes les équipes
				</a>
				{#each data.teams as item (item.id)}
					<a
						href={href(data.surveyId, item.id)}
						data-sveltekit-noscroll
						aria-current={item.id === data.teamId ? 'page' : undefined}
						class="filter-pill min-h-11 {item.id === data.teamId
							? 'border-ink text-ink font-semibold'
							: ''}"
					>
						{item.name}
					</a>
				{/each}
			</nav>
		{/if}

		<div class="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_24rem]">
			<div id="carte" class="min-w-0 lg:sticky lg:top-4">
				<!-- Recreee au changement de sondage ou d'equipe, pour se recadrer. -->
				{#key `${data.surveyId}:${data.teamId}`}
					<FieldMap {marks} {picked} {focus} onPick={(next) => (picked = next)} />
				{/key}

				<div role="status">
					{#if picked && team && (team.isMember || team.canRun)}
						<div class="section-card mt-2 flex flex-wrap items-center gap-2 p-3">
							<p class="mr-auto text-sm font-semibold">Point choisi sur la carte</p>
							{#if team.canRun}
								<button
									type="button"
									class="btn btn-primary"
									onclick={() => (opened = { kind: 'zone' })}
								>
									Ajouter une zone ici
								</button>
							{/if}
							{#if team.isMember}
								<button type="button" class="btn btn-tonal" onclick={startCheckin}>
									Je suis ici
								</button>
							{/if}
							<button type="button" class="btn btn-ghost" onclick={() => (picked = null)}>
								Annuler
							</button>
						</div>
					{/if}
				</div>

				<ul class="text-muted mt-2 flex flex-wrap gap-4 text-xs">
					<li class="flex items-center gap-1.5">
						<span aria-hidden="true" class="border-ink bg-paper h-3 w-3 rounded-full border-2"
						></span>
						Zone à faire
					</li>
					<li class="flex items-center gap-1.5">
						<span aria-hidden="true" class="bg-ink h-3 w-3 rounded-full"></span>Zone faite
					</li>
					<li class="flex items-center gap-1.5">
						<span aria-hidden="true" class="border-ink bg-coral h-3 w-3 rounded-full border"></span>
						Une personne
					</li>
				</ul>
			</div>

			<div class="flex min-w-0 flex-col gap-6">
				{#if !team}
					<Panel title="Avancement" description="Choisissez une équipe pour l’organiser.">
						<ul class="flex flex-col gap-3">
							{#each data.teams as item (item.id)}
								{@const done = item.zones.filter((zone) => zone.done).length}
								<li>
									<a
										href={href(data.surveyId, item.id)}
										data-sveltekit-noscroll
										class="block min-h-11"
									>
										<span class="font-semibold underline">{item.name}</span>
										<span class="text-muted block text-sm">
											{done} zones faites sur {item.zones.length} · {item.checkins.length} sur
											{item.members.length} localisés
										</span>
									</a>
									{#if item.zones.length > 0}
										<progress
											value={done}
											max={item.zones.length}
											class="accent-ink h-2 w-full"
											aria-label="Zones faites par {item.name}"
										></progress>
									{/if}
								</li>
							{/each}
						</ul>
					</Panel>
				{:else}
					<Panel
						title="Zones"
						description="{team.zones.filter((zone) => zone.done).length} faites sur {team.zones
							.length}"
					>
						<ul class="flex flex-col gap-4 text-sm">
							{#each zones as zone (zone.id)}
								{@const mine = zone.assigneeId === data.user.id}
								<li class="border-ink/12 border-b pb-4 wrap-break-word last:border-0 last:pb-0">
									<button
										type="button"
										class="min-h-11 text-left font-semibold underline"
										onclick={() => show(zone)}
									>
										{zone.label}<span class="sr-only">, voir sur la carte</span>
									</button>
									<p class="text-muted">
										{zone.done ? 'Faite' : 'À faire'} ·
										{mine ? 'à vous' : (zone.assigneeName ?? 'libre')}
									</p>
									{#if zone.note}<p>{zone.note}</p>{/if}

									<div class="mt-2 flex flex-wrap items-center gap-2">
										<form method="POST" action="?/moveZone" use:enhance class="contents">
											<input type="hidden" name="zoneId" value={zone.id} />
											{#if !zone.assigneeId && !zone.done && team.isMember}
												<button class="btn btn-primary" name="step" value="take">
													Je la prends
												</button>
											{/if}
											{#if mine || team.canRun}
												<button
													class="btn btn-tonal"
													name="step"
													value={zone.done ? 'reopen' : 'done'}
												>
													{zone.done ? 'Rouvrir' : 'C’est fait'}
												</button>
											{/if}
											{#if mine && !zone.done}
												<button class="btn btn-ghost" name="step" value="release">La rendre</button>
											{/if}
										</form>
									</div>

									{#if team.canRun}
										<div class="mt-2 flex flex-wrap items-center gap-2">
											<!-- Choisir enregistre : pas de second bouton a trouver. -->
											<form method="POST" action="?/assignZone" use:enhance class="min-w-0 flex-1">
												<input type="hidden" name="zoneId" value={zone.id} />
												<select
													name="assigneeId"
													class="input w-full"
													aria-label="Confier {zone.label} à"
													onchange={(event) => event.currentTarget.form?.requestSubmit()}
												>
													<option value="" selected={!zone.assigneeId}>Confiée à personne</option>
													{#each team.members as member (member.userId)}
														<option
															value={member.userId}
															selected={member.userId === zone.assigneeId}
														>
															{member.name}
														</option>
													{/each}
												</select>
											</form>
											<button
												type="button"
												class="btn btn-ghost text-danger"
												onclick={() =>
													(opened = { kind: 'deleteZone', id: zone.id, label: zone.label })}
											>
												Supprimer<span class="sr-only"> {zone.label}</span>
											</button>
										</div>
									{/if}
								</li>
							{:else}
								<li class="text-muted">
									{team.canRun
										? 'Aucune zone. Touchez la carte à l’endroit à couvrir, puis « Ajouter une zone ici ».'
										: 'Aucune zone pour l’instant. Votre référent les placera sur la carte.'}
								</li>
							{/each}
						</ul>
					</Panel>

					<Panel title="Aujourd’hui" description="Positions partagées, visibles jusqu’à minuit.">
						<ul class="flex flex-col gap-2 text-sm">
							{#each team.checkins as checkin (checkin.userId)}
								<li class="wrap-break-word">
									<button type="button" class="min-h-11 text-left" onclick={() => show(checkin)}>
										<span class="font-semibold underline">{checkin.name}</span>
										· {checkin.time}
										<span class="block">{checkin.activity}</span>
									</button>
								</li>
							{:else}
								<li class="text-muted">Personne n’a encore partagé sa position.</li>
							{/each}
						</ul>
						{#if myCheckin}
							<form method="POST" action="?/checkOut" use:enhance class="mt-3">
								<input type="hidden" name="teamId" value={team.id} />
								<button class="btn btn-ghost">Effacer ma position</button>
							</form>
						{/if}
					</Panel>

					<Panel title="Membres" description="{team.members.length} dans l’équipe">
						<ul class="flex flex-col gap-2 text-sm">
							{#each team.members as member (member.userId)}
								<li class="flex flex-wrap items-center gap-2">
									<span class="mr-auto wrap-break-word">
										{member.name}
										{#if member.isReferent}<span class="text-muted">· référent</span>{/if}
									</span>
									{#if data.manager}
										<form method="POST" action="?/saveMember" use:enhance>
											<input type="hidden" name="teamId" value={team.id} />
											<input type="hidden" name="userId" value={member.userId} />
											{#if !member.isReferent}
												<input type="hidden" name="isReferent" value="on" />
											{/if}
											<button class="btn btn-ghost">
												{member.isReferent ? 'Retirer référent' : 'Nommer référent'}
												<span class="sr-only"> : {member.name}</span>
											</button>
										</form>
									{/if}
									{#if team.canRun && (data.manager || !member.isReferent)}
										<button
											type="button"
											class="btn btn-ghost text-danger"
											onclick={() =>
												(opened = {
													kind: 'removeMember',
													userId: member.userId,
													name: member.name
												})}
										>
											Retirer<span class="sr-only"> {member.name}</span>
										</button>
									{/if}
								</li>
							{:else}
								<li class="text-muted">Équipe vide.</li>
							{/each}
						</ul>

						{#if team.canRun && addable.length > 0}
							<form
								method="POST"
								action="?/saveMember"
								use:enhance
								class="mt-4 flex flex-col gap-2"
							>
								<input type="hidden" name="teamId" value={team.id} />
								<label class="field">
									<span class="field-label">Ajouter quelqu’un</span>
									<select name="userId" required class="input">
										<option value="">Choisir un compte</option>
										{#each addable as candidate (candidate.id)}
											<option value={candidate.id}>{candidate.displayName}</option>
										{/each}
									</select>
								</label>
								{#if data.manager}
									<label class="flex min-h-11 items-center gap-2 text-sm">
										<input type="checkbox" name="isReferent" class="h-5 w-5" /> Comme référent
									</label>
								{/if}
								<button class="btn btn-tonal">Ajouter</button>
							</form>
						{/if}

						{#if data.manager}
							<button
								type="button"
								class="btn btn-ghost text-danger mt-4"
								onclick={() => (opened = { kind: 'deleteTeam' })}
							>
								Supprimer l’équipe
							</button>
						{/if}
					</Panel>
				{/if}
			</div>
		</div>
	{/if}
{/if}

<Dialog open={opened?.kind === 'checkin'} title="Je suis ici" onClose={close}>
	{#if team}
		<form
			id="form-checkin"
			method="POST"
			action="?/checkIn"
			use:enhance={closeAfter(() => {
				close();
				picked = null;
			})}
			class="flex flex-col gap-4"
		>
			<input type="hidden" name="teamId" value={team.id} />
			{@render point()}
			<p role="status" class="text-sm">
				{#if locating}
					Recherche de votre position…
				{:else if gpsError}
					<span class="text-danger">{gpsError}</span>
				{:else if picked}
					Position trouvée : elle est entourée sur la carte.
				{/if}
			</p>
			<button type="button" class="btn btn-tonal self-start" onclick={locate} disabled={locating}>
				Relancer le GPS
			</button>
			<div class="filter-pills" role="group" aria-label="Réponses rapides">
				{#each ACTIVITIES as choice (choice)}
					<button
						type="button"
						class="filter-pill min-h-11"
						aria-pressed={activity === choice}
						onclick={() => (activity = choice)}
					>
						{choice}
					</button>
				{/each}
			</div>
			<label class="field">
				<span class="field-label">Ce que vous faites</span>
				<input name="activity" required maxlength="200" class="input" bind:value={activity} />
				<span class="field-hint">Visible par l’équipe et les responsables, jusqu’à minuit.</span>
			</label>
		</form>
	{/if}
	{#snippet footer()}
		<div class="flex flex-wrap justify-end gap-2">
			<button type="button" class="btn btn-ghost" onclick={close}>Annuler</button>
			<button type="submit" form="form-checkin" class="btn btn-primary" disabled={!picked}>
				Partager ma position
			</button>
		</div>
	{/snippet}
</Dialog>

<Dialog open={opened?.kind === 'zone'} title="Nouvelle zone" onClose={close}>
	{#if team}
		<form
			id="form-zone"
			method="POST"
			action="?/createZone"
			use:enhance={closeAfter(() => {
				close();
				picked = null;
			})}
			class="flex flex-col gap-4"
		>
			<input type="hidden" name="teamId" value={team.id} />
			{@render point()}
			<label class="field">
				<span class="field-label">Nom de la zone</span>
				<input name="label" required maxlength="200" class="input" />
				<span class="field-hint">
					Un lieu que l’équipe reconnaît : une place, un marché, un quartier.
				</span>
			</label>
			<label class="field">
				<span class="field-label">Consigne (facultative)</span>
				<input name="note" maxlength="200" class="input" />
			</label>
		</form>
	{/if}
	{#snippet footer()}
		<div class="flex flex-wrap justify-end gap-2">
			<button type="button" class="btn btn-ghost" onclick={close}>Annuler</button>
			<button type="submit" form="form-zone" class="btn btn-primary">Ajouter la zone</button>
		</div>
	{/snippet}
</Dialog>

<Dialog open={opened?.kind === 'team'} title="Nouvelle équipe" onClose={close}>
	<form
		id="form-team"
		method="POST"
		action="?/createTeam"
		use:enhance={closeAfter(close)}
		class="flex flex-col gap-4"
	>
		<input type="hidden" name="surveyId" value={data.surveyId} />
		<label class="field">
			<span class="field-label">Nom de l’équipe</span>
			<input name="name" required maxlength="200" class="input" />
		</label>
	</form>
	{#snippet footer()}
		<div class="flex flex-wrap justify-end gap-2">
			<button type="button" class="btn btn-ghost" onclick={close}>Annuler</button>
			<button type="submit" form="form-team" class="btn btn-primary">Créer l’équipe</button>
		</div>
	{/snippet}
</Dialog>

<!-- Les trois retraits definitifs passent par la meme confirmation. -->
<Dialog
	open={opened?.kind === 'deleteTeam' ||
		opened?.kind === 'deleteZone' ||
		opened?.kind === 'removeMember'}
	title={opened?.kind === 'deleteZone'
		? `Supprimer la zone « ${opened.label} » ?`
		: opened?.kind === 'removeMember'
			? `Retirer ${opened.name} de l’équipe ?`
			: `Supprimer l’équipe « ${team?.name} » ?`}
	onClose={close}
>
	<p class="text-sm">
		{opened?.kind === 'removeMember'
			? 'Ses zones non terminées redeviennent libres.'
			: opened?.kind === 'deleteZone'
				? 'La zone disparaît de la carte pour toute l’équipe.'
				: 'Ses zones et les positions du jour sont supprimées avec elle.'}
	</p>
	{#if team && opened}
		<form id="form-remove" method="POST" action="?/{opened.kind}" use:enhance={closeAfter(close)}>
			<input type="hidden" name="teamId" value={team.id} />
			{#if opened.kind === 'deleteZone'}<input type="hidden" name="zoneId" value={opened.id} />{/if}
			{#if opened.kind === 'removeMember'}
				<input type="hidden" name="userId" value={opened.userId} />
			{/if}
		</form>
	{/if}
	{#snippet footer()}
		<div class="flex flex-wrap justify-end gap-2">
			<button type="button" class="btn btn-ghost" onclick={close}>Annuler</button>
			<button type="submit" form="form-remove" class="btn btn-ghost text-danger">
				{opened?.kind === 'removeMember' ? 'Retirer' : 'Supprimer'}
			</button>
		</div>
	{/snippet}
</Dialog>
