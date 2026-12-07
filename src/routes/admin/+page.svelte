<script lang="ts">
	import { ListGroup, ListRow } from '@kotbo/ui';
	import CounterStrip, { type Counter } from '$components/admin/CounterStrip.svelte';
	import EmptyState from '$components/admin/EmptyState.svelte';
	import ListPanel from '$components/admin/ListPanel.svelte';
	import PageHeader from '$components/admin/PageHeader.svelte';
	import StatusBadge from '$components/admin/StatusBadge.svelte';
	import { buildWorklist } from '$lib/shared/admin/worklist';
	import { formatCount, formatDate } from '$lib/shared/format';
	import { can } from '$lib/shared/permissions';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();

	// Ce qui demande une action passe devant les compteurs et le suivi.
	const work = $derived(buildWorklist(data.work, data.user));
	const groups = $derived(
		[
			{ title: 'En retard ou en échec', urgent: true },
			{ title: 'En attente', urgent: false }
		]
			.map((group) => ({
				...group,
				items: work.filter((item) => (item.tone === 'urgent') === group.urgent)
			}))
			.filter((group) => group.items.length > 0)
	);

	const published = $derived(
		data.surveyStatuses.find((row) => row.status === 'PUBLISHED')?.count ?? 0
	);
	const rejectedRows = $derived(data.syncs.reduce((total, row) => total + row.rejected, 0));

	const counters = $derived.by(() => {
		const list: Counter[] = [];

		if (can(data.user, 'survey.read')) {
			list.push({
				label: 'Sondages',
				total: data.surveys,
				href: '/admin/sondages'
			});
			list.push({
				label: 'Réponses',
				total: data.responses.total,
				current: data.responses.current,
				previous: data.responses.previous
			});
		}

		if (can(data.user, 'media.read')) {
			list.push({
				label: 'Médiathèque',
				total: data.media.total,
				current: data.media.current,
				previous: data.media.previous,
				href: '/admin/medias'
			});
		}

		if (can(data.user, 'newsletter.read')) {
			list.push({
				label: 'Abonnés',
				total: data.subscribers.total,
				current: data.subscribers.current,
				previous: data.subscribers.previous,
				href: '/admin/infolettre'
			});
		}

		return list;
	});

	const ROW = 'flex items-baseline justify-between gap-3 px-4 py-2 text-sm';
</script>

<svelte:head><title>Back-office, Humanitour</title></svelte:head>

<PageHeader
	title="Bonjour {data.user.displayName}"
	description="{data.user.role.name} · {formatCount(published)} sondage{published > 1
		? 's'
		: ''} publié{published > 1 ? 's' : ''} sur le site"
/>

<div class="mb-8 flex flex-col gap-5">
	{#each groups as group (group.title)}
		<ListGroup title={group.title}>
			{#each group.items as item (item.key)}
				<ListRow
					label={item.label}
					description={item.detail}
					href={item.href}
					danger={group.urgent}
				/>
			{/each}
		</ListGroup>
	{:else}
		<EmptyState
			title="Rien n’attend de votre part"
			description="Aucun brouillon en souffrance, aucune publication en retard, aucune synchronisation tombée."
		/>
	{/each}
</div>

{#if counters.length > 0}
	<CounterStrip {counters} />
{/if}

<div class="grid gap-5 lg:grid-cols-2">
	{#if can(data.user, 'audit.read')}
		<ListPanel
			title="Dernières actions"
			rows={data.recentAudit.length}
			empty="Aucune action journalisée."
			href="/admin/journal"
			linkLabel="Ouvrir le journal"
		>
			{#each data.recentAudit as event (event.id)}
				<li class={ROW}>
					<span class="min-w-0">
						<code class="bg-cream rounded px-1.5 py-0.5 text-xs">{event.action}</code>
						<span class="text-muted ml-1.5 text-xs">{event.entity}</span>
					</span>
					<span class="text-muted shrink-0 text-xs">
						{event.actor?.displayName ?? 'Système'}, {formatDate(event.createdAt)}
					</span>
				</li>
			{/each}
		</ListPanel>
	{/if}

	{#if can(data.user, 'survey.read')}
		<ListPanel
			title="Synchronisation Openforms"
			badge={rejectedRows > 0 ? `${formatCount(rejectedRows)} rejetée${rejectedRows > 1 ? 's' : ''}` : undefined}
			rows={data.syncs.length}
			empty="Aucune passe enregistrée."
		>
			{#each data.syncs as pass (pass.status)}
				<li class={ROW}>
					<StatusBadge status={pass.status} />
					<span class="tabular text-muted text-xs">
						{formatCount(pass.passes)} passe{pass.passes > 1 ? 's' : ''}, {formatCount(
							pass.created
						)} reprise{pass.created > 1 ? 's' : ''}{#if pass.rejected > 0}, {formatCount(
								pass.rejected
							)} rejetée{pass.rejected > 1 ? 's' : ''}{/if}
					</span>
				</li>
			{/each}
		</ListPanel>
	{/if}

	{#if can(data.user, 'audit.read')}
		<ListPanel
			title="Équipe, 30 jours"
			rows={data.team.length}
			empty="Aucune action journalisée sur la période."
		>
			{#each data.team as member (member.actor)}
				<li class={ROW}>
					<span class="font-medium">{member.actor}</span>
					<span class="tabular text-muted">{formatCount(member.actions)}</span>
				</li>
			{/each}
		</ListPanel>
	{/if}
</div>
