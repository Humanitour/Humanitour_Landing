import type { Reroute } from '@sveltejs/kit';

/*
 * Adresse courte envoyee aux medias. L'ancienne reste servie : un lien deja
 * partage ne se casse pas (AGENTS.md section 1.4).
 */
export const reroute: Reroute = ({ url }) => {
	if (url.pathname === '/resultats') return '/donnees/tour-de-france-des-opinions';
};
