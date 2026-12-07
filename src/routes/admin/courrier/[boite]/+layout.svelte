<script lang="ts">
	import { onMount, type Snippet } from 'svelte';
	import { invalidate } from '$app/navigation';
	import { page } from '$app/state';
	import { Callout } from '@kotbo/ui';
	import { formatCount } from '$lib/shared/format';
	import { DEFAULT_VIEW, FOLDER_VIEWS } from '$lib/shared/mail/folders';
	import type { LayoutData } from './$types';

	let { data, children }: { data: LayoutData; children: Snippet } = $props();

	const base = $derived(`/admin/courrier/${data.mailbox.id}`);

	// Flux temps reel de la boite : un courriel arrive, la liste et les compteurs
	// se rechargent sans action. Le navigateur se reconnecte seul ; a chaque
	// reconnexion on recharge, pour rattraper ce qui a pu arriver entre-temps.
	onMount(() => {
		const source = new EventSource(`${base}/evenements`);
		let opened = false;
		let timer: ReturnType<typeof setTimeout> | undefined;
		const refresh = () => {
			clearTimeout(timer);
			timer = setTimeout(() => invalidate('mail:live'), 150);
		};

		source.addEventListener('mail', refresh);
		source.addEventListener('open', () => {
			if (opened) refresh();
			opened = true;
		});

		return () => {
			clearTimeout(timer);
			source.close();
		};
	});

	/** La vue en cours, seulement sur la liste : dans un fil, aucun dossier n'est « ouvert ». */
	const onList = $derived(page.url.pathname === base);
	const currentView = $derived(
		onList ? (page.url.searchParams.get('dossier') ?? DEFAULT_VIEW) : null
	);
	const unread = $derived(
		data.mailboxes.find((mailbox) => mailbox.id === data.mailbox.id)?.unread ?? 0
	);
	const unreadElsewhere = $derived(
		data.mailboxes.reduce((sum, mailbox) => sum + mailbox.unread, 0) - unread
	);
</script>

{#snippet boxes()}
	<ul class="flex flex-col gap-1">
		{#each data.mailboxes as mailbox (mailbox.id)}
			{@const current = mailbox.id === data.mailbox.id}
			<li>
				<a
					href="/admin/courrier/{mailbox.id}"
					aria-current={current ? 'true' : undefined}
					class="rounded-field flex min-h-11 flex-col justify-center px-3 py-1.5 text-sm {current
						? 'bg-coral-wash'
						: 'hover:bg-paper'}"
				>
					<span class="flex items-center justify-between gap-2">
						<span class="truncate font-semibold">{mailbox.displayName}</span>
						{#if mailbox.unread > 0}
							<span class="tab-badge">
								{formatCount(mailbox.unread)}<span class="sr-only"> non lus</span>
							</span>
						{/if}
					</span>
					<span class="text-muted truncate text-xs">
						{mailbox.address}{mailbox.kind === 'PERSONAL' ? ' · personnelle' : ''}
					</span>
				</a>
			</li>
		{/each}
	</ul>
	{#if data.canManage}
		<a href="/admin/courrier/boites" class="btn btn-ghost mt-1 min-h-11">Gérer les boîtes</a>
	{/if}
{/snippet}

<!--
	Sur telephone, la lecture et la redaction prennent tout l'ecran : la colonne
	des boites et dossiers n'accompagne que la liste.
-->
<div class="grid gap-4 lg:grid-cols-[15rem_minmax(0,1fr)] lg:items-start lg:gap-6">
	<aside
		class="min-w-0 flex-col gap-3 lg:flex lg:gap-5 {onList ? 'flex' : 'hidden'}"
		aria-label="Boîtes et dossiers"
	>
		<a href="{base}/nouveau" class="btn btn-primary min-h-11">Nouveau message</a>

		<details class="section-card px-2 py-1 lg:hidden">
			<summary class="flex min-h-11 cursor-pointer items-center gap-2 px-1 text-sm">
				<span class="min-w-0 flex-1 truncate font-semibold">{data.mailbox.address}</span>
				<span class="text-muted shrink-0 text-xs">
					{unreadElsewhere > 0
						? `${formatCount(unreadElsewhere)} non lu${unreadElsewhere > 1 ? 's' : ''} ailleurs`
						: 'Changer de boîte'}
				</span>
			</summary>
			<nav aria-label="Boîtes" class="pb-2">{@render boxes()}</nav>
		</details>

		<nav aria-label="Dossiers de {data.mailbox.address}">
			<ul class="flex gap-1 overflow-x-auto p-1 lg:flex-col lg:overflow-visible lg:p-0">
				{#each FOLDER_VIEWS as view (view.key)}
					{@const current = currentView === view.key}
					<li class="shrink-0">
						<a
							href="{base}?dossier={view.key}"
							aria-current={current ? 'page' : undefined}
							class="rounded-pill lg:rounded-field flex min-h-11 items-center justify-between gap-3 px-3 py-2 text-sm whitespace-nowrap {current
								? 'bg-ink text-paper font-semibold'
								: 'hover:bg-paper'}"
						>
							<span>{view.label}</span>
							{#if view.key === 'reception' && unread > 0}
								<span class="text-xs font-semibold">
									{formatCount(unread)}<span class="sr-only"> non lus</span>
								</span>
							{/if}
						</a>
					</li>
				{/each}
			</ul>
		</nav>

		<nav aria-label="Boîtes" class="hidden lg:block">
			<h2 class="text-muted mb-1 px-3 text-xs font-semibold">Boîtes</h2>
			{@render boxes()}
		</nav>
	</aside>

	<div class="min-w-0">
		{#if !data.mailConfigured}
			<Callout variant="warning" class="mb-4">
				L'envoi n'est pas configuré : <code class="font-mono text-xs">RESEND_TOKEN</code> manque. Le
				courrier reçu s'affiche, mais rien ne partira d'ici.
			</Callout>
		{/if}
		{@render children()}
	</div>
</div>
