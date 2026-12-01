import type { Reroute } from '@sveltejs/kit';
import { isReserved, trimSlash } from '$lib/shared/redirects';

export const reroute: Reroute = async ({ url, fetch }) => {
	const path = trimSlash(url.pathname);

	/*
	 * Adresse courte envoyee aux medias. L'ancienne reste servie : un lien deja
	 * partage ne se casse pas (AGENTS.md section 1.4).
	 */
	if (path === '/resultats') return '/donnees/tour-de-france-des-opinions';

	// Sans ce retour, la lecture de `/api/alias` se rappellerait elle-meme.
	if (isReserved(path)) return;

	try {
		const response = await fetch('/api/alias');
		if (!response.ok) return;
		const aliases: Record<string, string> = await response.json();
		if (Object.hasOwn(aliases, path)) return aliases[path];
	} catch (error) {
		// Un alias illisible ne doit pas emporter tout le site.
		console.error('[alias] lecture impossible :', error);
	}
};
