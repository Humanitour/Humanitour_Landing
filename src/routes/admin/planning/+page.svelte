<script lang="ts">
	import { enhance } from '$app/forms';
	import { closeAfter } from '$components/admin/enhance';
	import Dialog from '$components/admin/Dialog.svelte';
	import EmptyState from '$components/admin/EmptyState.svelte';
	import Flash from '$components/admin/Flash.svelte';
	import PageHeader from '$components/admin/PageHeader.svelte';
	import Panel from '$components/admin/Panel.svelte';
	import {
		WEEKDAYS,
		dayNumber,
		formatDay,
		formatDayShort,
		formatMonth,
		parseMonth
	} from '$lib/shared/planning/calendar';
	import {
		PLANNING_LAYERS,
		planningQuery,
		toggleLayer,
		type PlanningEntry,
		type PlanningLayer
	} from '$lib/shared/planning/entries';
	import { can } from '$lib/shared/permissions';
	import type { ActionData, PageData } from './$types';

	let { data, form }: { data: PageData; form: ActionData } = $props();

	const organizer = $derived(can(data.user, 'planning.write'));
	const monthTitle = $derived(formatMonth(parseMonth(data.month, data.today)));
	const currentMonth = $derived(data.today.slice(0, 7));
	const myOverdue = $derived(
		data.tasks.filter((task) => task.overdue && task.assigneeId === data.user.id).length
	);

	/**
	 * Un repere par calque, en plus de son nom.
	 *
	 * Les teintes sont celles de la palette des graphiques, deja validees en
	 * daltonisme ; elles ne portent jamais seules l'information : la legende
	 * nomme chaque calque, et chaque etiquette le redit au lecteur d'ecran et
	 * dans sa fiche.
	 */
	const LAYER_MARK: Record<PlanningLayer, string> = {
		editorial: '#FF5757',
		meeting: '#1f6fb0',
		survey: '#0f8a6c',
		media: '#ff751f',
		task: '#5b48a6',
		presence: '#9a9a9a'
	};

	/** Dans une case, au-dela de ce nombre, le reste se lit dans la fiche du jour. */
	const CELL_LIMIT = 4;

	type Opened =
		| { kind: 'entry'; entry: PlanningEntry }
		| { kind: 'day'; day: string }
		| { kind: 'event' | 'task' | 'availability'; day: string }
		| null;

	let opened = $state<Opened>(null);

	function close() {
		opened = null;
	}

	function layerHref(layer: PlanningLayer): string {
		return planningQuery(data.month, toggleLayer(data.layers, layer));
	}

	function monthHref(month: string): string {
		return planningQuery(month, data.layers);
	}

	function period(entry: PlanningEntry): string {
		if (entry.start === entry.end) {
			return entry.time ? `${formatDay(entry.start)}, ${entry.time}` : formatDay(entry.start);
		}
		return `Du ${formatDay(entry.start)} au ${formatDay(entry.end)}`;
	}

	function canRemove(entry: PlanningEntry): boolean {
		if (entry.source === 'event' || entry.source === 'task') return organizer;
		if (entry.source === 'availability') return organizer || entry.ownerId === data.user.id;
		return false;
	}

	const openedEntry = $derived(opened?.kind === 'entry' ? opened.entry : null);
	const openedTask = $derived(
		openedEntry?.source === 'task'
			? data.tasks.find((task) => task.id === openedEntry.sourceId)
			: undefined
	);
	const formDay = $derived(opened && 'day' in opened ? opened.day : data.today);
</script>

<svelte:head><title>Planning, back-office</title></svelte:head>

{#snippet chip(entry: PlanningEntry, compact: boolean)}
	<button
		type="button"
		onclick={() => (opened = { kind: 'entry', entry })}
		class="hover:bg-cream focus-visible:outline-ink rounded-field flex w-full min-w-0 gap-1.5 px-1.5 py-1 text-left focus-visible:outline-2 pointer-coarse:min-h-11 {compact
			? 'items-start text-xs'
			: 'min-h-11 items-center text-sm'}"
	>
		<span
			aria-hidden="true"
			class="inline-block h-2 w-2 shrink-0 rounded-sm {compact ? 'mt-1' : ''}"
			style="background-color: {LAYER_MARK[entry.layer]}"
		></span>
		<span class="min-w-0 flex-1 wrap-break-word">
			<span class="sr-only">{PLANNING_LAYERS[entry.layer].label} : </span>
			{#if entry.time}<span class="font-mono text-[0.7rem]">{entry.time}</span>{/if}
			<span class={compact ? 'line-clamp-2' : ''}>{entry.title}</span>
			{#if entry.badge}
				<span class={entry.alert ? 'text-danger font-semibold' : 'text-muted'}>
					· {entry.badge}
				</span>
			{/if}
		</span>
	</button>
{/snippet}

<PageHeader
	title="Planning"
	description="Le calendrier éditorial, les jalons des enquêtes, les publications de médias, les tâches et qui est là."
>
	{#snippet actions()}
		{#if organizer}
			<button
				type="button"
				class="btn btn-primary"
				onclick={() => (opened = { kind: 'event', day: data.today })}
			>
				Nouvel événement
			</button>
			<button
				type="button"
				class="btn btn-tonal"
				onclick={() => (opened = { kind: 'task', day: data.today })}
			>
				Nouvelle tâche
			</button>
		{/if}
		<button
			type="button"
			class="btn max-w-full whitespace-normal {organizer ? 'btn-ghost' : 'btn-primary'}"
			onclick={() => (opened = { kind: 'availability', day: data.today })}
		>
			Déclarer une présence ou une absence
		</button>
	{/snippet}
</PageHeader>

<Flash message={form?.message} />

{#if myOverdue > 0}
	<p class="mb-5 text-sm">
		<a href="#taches" class="text-danger inline-flex min-h-11 items-center font-semibold underline">
			{myOverdue > 1 ? `${myOverdue} de vos tâches sont en retard` : 'Une de vos tâches est en retard'}
		</a>
	</p>
{/if}

<div class="grid gap-6 xl:grid-cols-[minmax(0,1fr)_20rem]">
	<section aria-labelledby="mois" class="min-w-0">
		<div class="mb-4 flex flex-wrap items-center justify-between gap-3">
			<div class="flex items-center gap-2">
				<a href={monthHref(data.previous)} class="btn btn-tonal min-w-11" aria-label="Mois précédent">
					‹
				</a>
				<h2 id="mois" class="min-w-36 text-center text-xl font-bold first-letter:uppercase">
					{monthTitle}
				</h2>
				<a href={monthHref(data.next)} class="btn btn-tonal min-w-11" aria-label="Mois suivant">
					›
				</a>
			</div>
			{#if data.month !== currentMonth}
				<a href={monthHref(currentMonth)} class="btn btn-ghost">Revenir à aujourd’hui</a>
			{/if}
		</div>

		<!--
			Pas le `Calendar` de Kotbo : il navigue par boutons JS, passe en vue jour
			sur telephone et ignore l'adresse. Ici le mois et les calques sont des
			liens, qui se partagent et marchent sans JavaScript.
		-->
		<nav aria-label="Calques affichés" class="filter-pills mb-4">
			{#each data.layerOptions as layer (layer.key)}
				{@const active = data.layers.includes(layer.key as PlanningLayer)}
				<a
					href={layerHref(layer.key as PlanningLayer)}
					title={layer.description}
					class="filter-pill min-h-11 {active ? 'border-ink text-ink font-semibold' : 'line-through'}"
				>
					<span
						aria-hidden="true"
						class="inline-block h-2.5 w-2.5 rounded-sm"
						style="background-color: {LAYER_MARK[layer.key as PlanningLayer]}"
					></span>
					{layer.label}
					<span class="sr-only">{active ? ', affiché' : ', masqué'}</span>
				</a>
			{/each}
		</nav>

		<!-- Grand ecran : la grille du mois. -->
		<div class="section-card-flush hidden md:block">
			<table class="w-full table-fixed border-collapse">
				<caption class="sr-only">Planning de {monthTitle}</caption>
				<thead>
					<tr class="border-ink/12 bg-cream border-b">
						{#each WEEKDAYS as weekday (weekday)}
							<th scope="col" class="text-muted px-2 py-2 text-left text-xs font-semibold">
								<abbr title={weekday} class="no-underline">{weekday.slice(0, 3)}.</abbr>
							</th>
						{/each}
					</tr>
				</thead>
				<tbody>
					{#each data.weeks as week (week[0])}
						<tr class="border-ink/12 border-b last:border-0">
							{#each week as day (day)}
								{@const entries = data.byDay[day] ?? []}
								{@const outside = day < data.monthStart || day > data.monthEnd}
								<td
									class="border-ink/12 h-32 border-r align-top last:border-r-0 {outside
										? 'bg-cream/60'
										: ''}"
								>
									<div class="flex items-center justify-between px-1 pt-1">
										<button
											type="button"
											onclick={() => (opened = { kind: 'day', day })}
											aria-label="Voir le {formatDay(day)}{entries.length > 0
												? `, ${entries.length} entrée${entries.length > 1 ? 's' : ''}`
												: ''}"
											class="focus-visible:outline-ink inline-flex h-8 min-w-8 items-center justify-center rounded-full px-1 text-sm focus-visible:outline-2 pointer-coarse:h-11 pointer-coarse:min-w-11 {day ===
											data.today
												? 'bg-ink text-paper font-bold'
												: outside
													? 'text-muted'
													: 'font-semibold'}"
										>
											{dayNumber(day)}
										</button>
									</div>
									<ul class="flex flex-col px-0.5 pb-1">
										{#each entries.slice(0, CELL_LIMIT) as entry (entry.id)}
											<li>{@render chip(entry, true)}</li>
										{/each}
									</ul>
									{#if entries.length > CELL_LIMIT}
										<button
											type="button"
											onclick={() => (opened = { kind: 'day', day })}
											class="text-coral-ink focus-visible:outline-ink mx-1 mb-1 rounded px-1 text-xs font-semibold underline focus-visible:outline-2 pointer-coarse:min-h-11"
										>
											{entries.length - CELL_LIMIT} de plus
										</button>
									{/if}
								</td>
							{/each}
						</tr>
					{/each}
				</tbody>
			</table>
		</div>

		<!--
			Petit ecran : sept colonnes n'y tiennent pas. Le mois devient un agenda,
			qui ne liste que les jours ou il se passe quelque chose.
		-->
		<div class="md:hidden">
			{#each data.weeks
				.flat()
				.filter((day) => day >= data.monthStart && day <= data.monthEnd && (data.byDay[day]?.length ?? 0) > 0) as day (day)}
				<section class="section-card mb-3 p-3" aria-label={formatDay(day)}>
					<h3 class="mb-1 text-sm font-bold first-letter:uppercase">
						{formatDay(day)}
						{#if day === data.today}<span class="text-coral-ink"> · aujourd’hui</span>{/if}
					</h3>
					<ul>
						{#each data.byDay[day] ?? [] as entry (entry.id)}
							<li>{@render chip(entry, false)}</li>
						{/each}
					</ul>
				</section>
			{:else}
				<EmptyState
					title="Rien de prévu en {monthTitle}"
					description="Sur les calques affichés. Réaffichez un calque barré ou changez de mois."
				/>
			{/each}
		</div>
	</section>

	<aside class="flex min-w-0 flex-col gap-6">
		<Panel
			title="Cette semaine"
			description="Présences et absences déclarées, à partir d’aujourd’hui."
		>
			{@const declared = data.week.filter((day) => (data.presenceWeek[day]?.length ?? 0) > 0)}
			{#if declared.length === 0}
				<p class="text-muted text-sm">Personne n’a rien déclaré pour les sept prochains jours.</p>
			{:else}
				<ul class="flex flex-col gap-3">
					{#each declared as day (day)}
						<li>
							<p class="text-muted text-xs font-semibold first-letter:uppercase">
								{day === data.today ? 'Aujourd’hui' : formatDayShort(day)}
							</p>
							<ul>
								{#each data.presenceWeek[day] ?? [] as entry (entry.id)}
									<li>{@render chip(entry, false)}</li>
								{/each}
							</ul>
						</li>
					{/each}
				</ul>
			{/if}
		</Panel>

		<div id="taches">
			<Panel title="Tâches" description="Les vôtres d’abord, puis par échéance.">
				{#if data.tasks.length === 0}
					<p class="text-muted text-sm">
						Aucune tâche en cours.{organizer ? ' « Nouvelle tâche » en crée une.' : ''}
					</p>
				{:else}
					<ul class="flex flex-col gap-3">
						{#each data.tasks as task (task.id)}
							{@const mine = task.assigneeId === data.user.id}
							<li class="border-ink/12 border-b pb-3 last:border-0 last:pb-0">
								<p
									class="text-sm font-semibold wrap-break-word {task.status === 'DONE'
										? 'text-muted line-through'
										: ''}"
								>
									{task.title}
								</p>
								<p class="text-muted text-xs">
									{task.assigneeName ?? 'Sans responsable'}{mine ? ' (vous)' : ''}
									{#if task.dueOn}
										· <span class={task.overdue ? 'text-danger font-semibold' : ''}>
											{task.overdue ? 'en retard, ' : ''}pour le {formatDayShort(task.dueOn)}
										</span>
									{/if}
								</p>
								{#if mine || organizer}
									<form
										method="POST"
										action="?/setTaskStatus"
										use:enhance
										class="filter-pills mt-2"
									>
										<input type="hidden" name="id" value={task.id} />
										{#each data.taskStatuses as status (status.key)}
											<button
												type="submit"
												name="status"
												value={status.key}
												aria-pressed={task.status === status.key}
												class="filter-pill min-h-11"
											>
												{status.label}
											</button>
										{/each}
									</form>
								{/if}
							</li>
						{/each}
					</ul>
				{/if}
			</Panel>
		</div>
	</aside>
</div>

<!-- Fiche d'une entree -->
<Dialog open={openedEntry !== null} title={openedEntry?.title ?? ''} onClose={close}>
	{#if openedEntry}
		<dl class="flex flex-col gap-2 text-sm">
			<div>
				<dt class="text-muted text-xs">Calque</dt>
				<dd class="flex items-center gap-2 font-semibold">
					<span
						aria-hidden="true"
						class="inline-block h-2.5 w-2.5 rounded-sm"
						style="background-color: {LAYER_MARK[openedEntry.layer]}"
					></span>
					{PLANNING_LAYERS[openedEntry.layer].label}{openedEntry.badge
						? `, ${openedEntry.badge.toLowerCase()}`
						: ''}
				</dd>
			</div>
			<div>
				<dt class="text-muted text-xs">Quand</dt>
				<dd class="first-letter:uppercase">{period(openedEntry)}</dd>
			</div>
			{#if openedEntry.note}
				<div>
					<dt class="text-muted text-xs">Note</dt>
					<dd class="wrap-break-word whitespace-pre-line">{openedEntry.note}</dd>
				</div>
			{/if}
			{#if openedTask}
				<div>
					<dt class="text-muted text-xs">Responsable</dt>
					<dd>{openedTask.assigneeName ?? 'Personne'}</dd>
				</div>
			{/if}
		</dl>
	{/if}
	{#snippet footer()}
		<div class="flex flex-wrap justify-end gap-2">
			{#if openedEntry && canRemove(openedEntry)}
				<form
					method="POST"
					action="?/{openedEntry.source === 'event'
						? 'deleteEvent'
						: openedEntry.source === 'task'
							? 'deleteTask'
							: 'deleteAvailability'}"
					use:enhance={closeAfter(close)}
					class="mr-auto"
				>
					<input type="hidden" name="id" value={openedEntry.sourceId} />
					<button type="submit" class="btn btn-ghost text-danger">Retirer du planning</button>
				</form>
			{/if}
			<button type="button" class="btn btn-ghost" onclick={close}>Fermer</button>
			{#if openedEntry?.href}
				<a href={openedEntry.href} class="btn btn-primary">Ouvrir la fiche</a>
			{/if}
		</div>
	{/snippet}
</Dialog>

<!-- Fiche d'un jour -->
<Dialog
	open={opened?.kind === 'day'}
	title={opened?.kind === 'day' ? formatDay(opened.day) : ''}
	onClose={close}
>
	{#if opened?.kind === 'day'}
		{@const day = opened.day}
		{@const entries = data.byDay[day] ?? []}
		{#if entries.length === 0}
			<p class="text-muted text-sm">Rien de prévu ce jour-là sur les calques affichés.</p>
		{:else}
			<ul>
				{#each entries as entry (entry.id)}
					<li>{@render chip(entry, false)}</li>
				{/each}
			</ul>
		{/if}
	{/if}
	{#snippet footer()}
		<div class="flex flex-wrap justify-end gap-2">
			<button type="button" class="btn btn-ghost mr-auto" onclick={close}>Fermer</button>
			{#if opened?.kind === 'day'}
				{@const day = opened.day}
				<button
					type="button"
					class="btn {organizer ? 'btn-tonal' : 'btn-primary'}"
					onclick={() => (opened = { kind: 'availability', day })}
				>
					Déclarer une présence
				</button>
				{#if organizer}
					<button
						type="button"
						class="btn btn-primary"
						onclick={() => (opened = { kind: 'event', day })}
					>
						Ajouter un événement
					</button>
				{/if}
			{/if}
		</div>
	{/snippet}
</Dialog>

<!-- Nouvel evenement -->
<Dialog open={opened?.kind === 'event'} title="Nouvel événement" onClose={close}>
	<form
		id="form-event"
		method="POST"
		action="?/createEvent"
		use:enhance={closeAfter(close)}
		class="flex flex-col gap-4"
	>
		<label class="field">
			<span class="field-label">Titre</span>
			<input name="title" required maxlength="200" class="input" />
		</label>
		<label class="field">
			<span class="field-label">Nature</span>
			<select name="kind" class="input">
				{#each data.eventKinds as kind (kind.key)}
					<option value={kind.key}>{kind.label}</option>
				{/each}
			</select>
		</label>
		<label class="field">
			<span class="field-label">Canal</span>
			<input name="channel" maxlength="80" class="input" />
			<span class="field-hint">Pour une publication prévue : Instagram, presse, infolettre…</span>
		</label>
		<fieldset class="min-w-0">
			<legend class="mb-2 text-sm font-semibold">Quand</legend>
			<div class="grid gap-3 sm:grid-cols-2">
				<label class="field">
					<span class="field-label">Jour</span>
					<input type="date" name="startDay" required value={formDay} class="input" />
				</label>
				<label class="field">
					<span class="field-label">Heure</span>
					<input type="time" name="startTime" class="input" />
				</label>
				<label class="field">
					<span class="field-label">Jusqu’au</span>
					<input type="date" name="endDay" min={formDay} class="input" />
				</label>
			</div>
			<p class="field-hint">Sans heure, l’événement occupe la journée entière.</p>
		</fieldset>
		<label class="field">
			<span class="field-label">Note</span>
			<textarea name="note" rows="3" maxlength="2000" class="input"></textarea>
		</label>
	</form>
	{#snippet footer()}
		<div class="flex flex-wrap justify-end gap-2">
			<button type="button" class="btn btn-ghost" onclick={close}>Annuler</button>
			<button type="submit" form="form-event" class="btn btn-primary">Ajouter</button>
		</div>
	{/snippet}
</Dialog>

<!-- Nouvelle tache -->
<Dialog open={opened?.kind === 'task'} title="Nouvelle tâche" onClose={close}>
	<form
		id="form-task"
		method="POST"
		action="?/createTask"
		use:enhance={closeAfter(close)}
		class="flex flex-col gap-4"
	>
		<label class="field">
			<span class="field-label">Ce qu’il faut faire</span>
			<input name="title" required maxlength="200" class="input" />
		</label>
		<div class="grid gap-3 sm:grid-cols-2">
			<label class="field">
				<span class="field-label">Responsable</span>
				<select name="assigneeId" class="input">
					<option value="">Personne pour l’instant</option>
					{#each data.members as member (member.id)}
						<option value={member.id}>{member.name}</option>
					{/each}
				</select>
			</label>
			<label class="field">
				<span class="field-label">Échéance</span>
				<input type="date" name="dueOn" class="input" />
			</label>
		</div>
		<label class="field">
			<span class="field-label">Note</span>
			<textarea name="note" rows="3" maxlength="2000" class="input"></textarea>
		</label>
	</form>
	{#snippet footer()}
		<div class="flex flex-wrap justify-end gap-2">
			<button type="button" class="btn btn-ghost" onclick={close}>Annuler</button>
			<button type="submit" form="form-task" class="btn btn-primary">Créer la tâche</button>
		</div>
	{/snippet}
</Dialog>

<!-- Presence ou absence -->
<Dialog open={opened?.kind === 'availability'} title="Présence ou absence" onClose={close}>
	<form
		id="form-availability"
		method="POST"
		action="?/createAvailability"
		use:enhance={closeAfter(close)}
		class="flex flex-col gap-4"
	>
		<fieldset class="flex min-w-0 flex-wrap gap-4 text-sm">
			<legend class="field-label">Vous serez</legend>
			{#each data.availabilityKinds as kind, index (kind.key)}
				<label class="flex min-h-11 items-center gap-2">
					<input type="radio" name="kind" value={kind.key} checked={index === 1} class="h-5 w-5" />
					{kind.label.toLowerCase()}
				</label>
			{/each}
		</fieldset>
		{#if organizer}
			<label class="field">
				<span class="field-label">Pour</span>
				<select name="userId" class="input">
					{#each data.members as member (member.id)}
						<option value={member.id} selected={member.id === data.user.id}>
							{member.name}{member.id === data.user.id ? ' (vous)' : ''}
						</option>
					{/each}
				</select>
			</label>
		{/if}
		<div>
			<div class="grid gap-3 sm:grid-cols-2">
				<label class="field">
					<span class="field-label">Du</span>
					<input type="date" name="startsOn" required value={formDay} class="input" />
				</label>
				<label class="field">
					<span class="field-label">Au</span>
					<input type="date" name="endsOn" min={formDay} class="input" />
				</label>
			</div>
			<p class="field-hint">Sans jour de fin, la période tient en un jour.</p>
		</div>
		<label class="field">
			<span class="field-label">Note</span>
			<input name="note" maxlength="2000" class="input" />
			<span class="field-hint">
				Visible par toute l’équipe : un lieu, un moyen de vous joindre. Pas le motif d’une absence.
			</span>
		</label>
	</form>
	{#snippet footer()}
		<div class="flex flex-wrap justify-end gap-2">
			<button type="button" class="btn btn-ghost" onclick={close}>Annuler</button>
			<button type="submit" form="form-availability" class="btn btn-primary">Enregistrer</button>
		</div>
	{/snippet}
</Dialog>
