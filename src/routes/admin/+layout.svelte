<script lang="ts">
	import { untrack, type Snippet } from 'svelte';
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { DashboardShell } from '@kotbo/ui';
	import CommandPalette from '$components/admin/CommandPalette.svelte';
	import NotificationBell from '$components/admin/NotificationBell.svelte';
	import { currentLink, visibleNavigation } from '$lib/shared/admin/navigation';
	import { initialsAvatar } from '$lib/shared/admin/avatar';
	import { SITE } from '$lib/shared/site';
	import { THEME_COOKIE } from '$lib/shared/admin/theme';
	import type { LayoutData } from './$types';
	import './admin.css';

	let { data, children }: { data: LayoutData; children: Snippet } = $props();

	let logoutForm: HTMLFormElement | undefined = $state();

	let theme = $state(untrack(() => data.theme));

	// Le site public reste clair : on le remet en quittant le back-office.
	$effect(() => {
		document.documentElement.dataset.theme = theme;
		return () => void (document.documentElement.dataset.theme = 'light');
	});

	function setTheme(mode: typeof theme) {
		theme = mode;
		document.cookie = `${THEME_COOKIE}=${mode}; path=/; max-age=31536000; samesite=lax`;
	}

	/**
	 * Deux niveaux : la barre porte les rubriques, les onglets en tete de page
	 * portent leurs ecrans. Le plan vient de `shared/admin/navigation.ts`, deja
	 * filtre par permission.
	 */
	const sections = $derived(visibleNavigation(data.user));
	const active = $derived(currentLink(page.url.pathname));
	const section = $derived(sections.find((s) => s.links.some((l) => l.href === active?.href)));
	const atHome = $derived(page.url.pathname === '/admin');
	/** Les deux ecrans hors du plan, atteints par la barre du haut. */
	const offMenu: Record<string, string> = {
		'/admin/notifications': 'Notifications',
		'/admin/recherche': 'Recherche'
	};

	const primaryNav = $derived([
		{
			id: 'accueil',
			label: 'Tableau de bord',
			shortLabel: 'Accueil',
			icon: 'dashboard',
			href: '/admin',
			active: atHome,
			onSelect: () => void goto('/admin')
		},
		...sections.map(({ links, ...s }) => ({
			href: links[0]?.href ?? '/admin',
			id: s.label,
			label: s.label,
			shortLabel: s.shortLabel,
			icon: s.icon,
			active: s.label === section?.label,
			onSelect: () => void goto(links[0]?.href ?? '/admin')
		}))
	]);
</script>

<svelte:head>
	<meta name="robots" content="noindex" />
</svelte:head>

<CommandPalette />

<form bind:this={logoutForm} method="POST" action="/deconnexion" hidden></form>

<DashboardShell
	brandName={SITE.name}
	brandLogo="/logo-badge.png"
	brandHref="/admin"
	storageKey="humanitour_admin_sidebar"
	sectionLabel="Back-office"
	activeTitle={active?.label ?? offMenu[page.url.pathname] ?? 'Tableau de bord'}
	{primaryNav}
	secondaryNav={[
		{ id: 'site', label: 'Voir le site public', icon: 'link', href: '/', external: true }
	]}
	userMenuLinks={[
		{ id: 'recherche', label: 'Rechercher', icon: 'search', href: '/admin/recherche' }
	]}
	username={data.user.displayName}
	userRoleLabel={data.user.role.name}
	avatarUrl={initialsAvatar(data.user.displayName)}
	themeMode={theme}
	onThemeChange={setTheme}
	onNavigate={(path) => void goto(path)}
	onLogout={() => logoutForm?.requestSubmit()}
>
	{#snippet topbarRight()}
		<!-- Formulaire GET : le resultat est une adresse partageable. -->
		<form method="GET" action="/admin/recherche" class="hidden md:block">
			<label class="sr-only" for="recherche-admin">Rechercher</label>
			<input
				id="recherche-admin"
				type="search"
				name="q"
				placeholder="Rechercher   Ctrl+K"
				class="input w-44 lg:w-56"
			/>
		</form>
		<NotificationBell initial={data.unreadNotifications} />
	{/snippet}

	<div class="mx-auto w-full max-w-7xl">
		{#if section && section.links.length > 1}
			<nav class="tab-group mb-6" aria-label={section.label}>
				{#each section.links as link (link.href)}
					{@const current = link.href === active?.href}
					<a
						href={link.href}
						title={link.description}
						aria-current={current ? 'page' : undefined}
						class="tab-button"
						class:active={current}
					>
						{link.label}
					</a>
				{/each}
			</nav>
		{/if}

		{@render children()}
	</div>
</DashboardShell>
