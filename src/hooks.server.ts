import { redirect, text, type Handle } from '@sveltejs/kit';
import { SESSION_COOKIE, validateSession } from '$lib/server/auth/session';
import { isForbiddenCrossSiteForm } from '$lib/server/csrf';
import { startSyncSchedule } from '$lib/server/openforms/schedule';
import { cachedRules } from '$lib/server/redirects';
import { parseTheme, THEME_COOKIE } from '$lib/shared/admin/theme';
import { isReserved, REDIRECT_KINDS, trimSlash } from '$lib/shared/redirects';

/*
 * Au chargement du module, donc une fois par processus serveur.
 *
 * SvelteKit n'offre pas de crochet de demarrage : ce fichier est le seul point
 * garanti d'etre evalue une fois, avant la premiere requete. La fonction est
 * elle-meme idempotente, ce qui la rend sans danger si le rechargement a chaud
 * du developpement reevalue le module.
 */
startSyncSchedule();

/**
 * Resout la session a chaque requete et la depose dans `locals`.
 *
 * C est le seul endroit qui lit le cookie de session : les routes lisent
 * `locals.user`, jamais le cookie.
 */
export const handle: Handle = async ({ event, resolve }) => {
	// Le controle d'origine de SvelteKit est desactive dans `svelte.config.js`
	// et refait ici, avant toute lecture de session : voir `server/csrf.ts`.
	if (isForbiddenCrossSiteForm(event.request, event.url)) {
		return text(`Cross-site ${event.request.method} form submissions are forbidden`, {
			status: 403
		});
	}

	/*
	 * Redirections du back-office.
	 * shortcut: une navigation interne vers une page sans chargement serveur ne
	 * passe pas ici ; a revoir si l'on redirige une telle page encore liee.
	 */
	const { pathname, search } = event.url;
	if (['GET', 'HEAD'].includes(event.request.method) && !isReserved(pathname)) {
		const rules = await cachedRules();
		const rule = rules.find((candidate) => candidate.from === trimSlash(pathname));
		const status = rule ? REDIRECT_KINDS[rule.kind].status : null;
		// La requete d'origine suit, sauf si la cible porte la sienne.
		if (rule && status) {
			const target = rule.to.includes('?') || rule.to.includes('#') ? rule.to : rule.to + search;
			redirect(status, target);
		}
	}

	event.locals.user = await resolveUser(event.cookies.get(SESSION_COOKIE));

	// Pose avant le premier rendu, sinon un ecran sombre clignote en clair.
	const response = await resolve(event, {
		transformPageChunk: pathname.startsWith('/admin')
			? ({ html }) =>
					html.replace(
						'data-theme="light"',
						`data-theme="${parseTheme(event.cookies.get(THEME_COOKIE))}"`
					)
			: undefined
	});

	// En-tetes de securite. Pas de CSP ici : elle est definie dans la
	// configuration du serveur, ou elle peut evoluer sans redeploiement.
	response.headers.set('X-Content-Type-Options', 'nosniff');
	response.headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
	response.headers.set('X-Frame-Options', 'DENY');

	return response;
};

/**
 * Resout la session en tolerant une base injoignable.
 *
 * La lecture de session est la SEULE requete que font les pages d argument du
 * site public (accueil, le tour, a propos) : elles n affichent aucune donnee
 * stockee. Laisser remonter l erreur transformait donc une base indisponible en
 * 500 sur la TOTALITE du site, pages statiques comprises.
 *
 * On degrade en visiteur anonyme. C est sans risque : echouer ici n accorde
 * aucun droit, il en retire. Les routes d administration redirigent alors vers
 * la connexion au lieu de rendre une erreur, et la connexion echouera a son
 * tour, ce qui est le comportement attendu quand la base est en panne.
 *
 * L erreur est journalisee et non avalee : une base injoignable reste un
 * incident, elle ne doit simplement pas emporter les pages qui n en ont pas
 * besoin.
 */
async function resolveUser(token: string | undefined) {
	try {
		return await validateSession(token);
	} catch (error) {
		console.error('[session] base injoignable, visiteur traité comme anonyme :', error);
		return null;
	}
}
