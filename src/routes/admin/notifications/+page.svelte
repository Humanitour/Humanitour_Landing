<script lang="ts">
	import { enhance } from '$app/forms';
	import EmptyState from '$components/admin/EmptyState.svelte';
	import Flash from '$components/admin/Flash.svelte';
	import PageHeader from '$components/admin/PageHeader.svelte';
	import { formatDate } from '$lib/shared/format';
	import type { ActionData, PageData } from './$types';

	let { data, form }: { data: PageData; form: ActionData } = $props();

	const groups = $derived(
		[
			{ title: 'Non lues', items: data.notifications.filter((item) => item.unread) },
			{ title: 'Déjà lues', items: data.notifications.filter((item) => !item.unread) }
		].filter((group) => group.items.length > 0)
	);
</script>

<svelte:head><title>Notifications, back-office</title></svelte:head>

<PageHeader
	title="Notifications"
	description="Ce qui a été publié, importé ou mis en ligne par l'équipe. Vous ne voyez que ce que vos permissions vous laissent déjà consulter."
>
	{#snippet actions()}
		{#if data.notifications.some((notification) => notification.unread)}
			<form method="POST" action="?/markAllRead" use:enhance>
				<button type="submit" class="btn btn-primary min-h-11">Tout marquer comme lu</button>
			</form>
		{/if}
	{/snippet}
</PageHeader>

<Flash message={form?.message} />

{#if data.notifications.length === 0}
	<EmptyState
		title="Rien à signaler"
		description="Les publications, imports et mises en ligne de l'équipe apparaîtront ici."
	/>
{:else}
	{#each groups as group (group.title)}
		<section class="mb-6">
			<h2 class="text-muted mb-2 px-1 text-sm font-semibold">{group.title}</h2>
			<ul class="section-card-flush list-rows">
				{#each group.items as notification (notification.id)}
					<li>
						<a
							href={notification.href}
							class="list-row list-row--pressable flex-col items-start gap-1 sm:flex-row sm:items-center sm:gap-3"
						>
							<span class="min-w-0 break-words">
								<span class="list-row__label {notification.unread ? 'font-bold' : ''}">
									{notification.title}
								</span>
								<span class="list-row__desc">{notification.description}</span>
							</span>
							<span class="text-muted shrink-0 text-xs">
								{#if notification.actor}{notification.actor}, {/if}{formatDate(
									notification.createdAt
								)}
							</span>
						</a>
					</li>
				{/each}
			</ul>
		</section>
	{/each}
{/if}
