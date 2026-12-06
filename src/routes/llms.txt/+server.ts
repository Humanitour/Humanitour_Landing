import { LICENSES, SITE } from '$shared/site';
import { listPublishedMedia } from '$lib/server/media/queries';
import { listPublishedSurveys } from '$lib/server/survey/queries';
import type { RequestHandler } from './$types';

const ORIGIN = `https://${SITE.domain}`;

/**
 * Index structure pour les assistants et agents IA (convention `llms.txt`).
 *
 * Expose les pages publiques, l'API ouverte et les enquetes publiees afin que
 * toute IA puisse consulter directement les donnees et la methodologie.
 */
export const GET: RequestHandler = async () => {
	const [surveys, media] = await loadPublishedContent();

	const lines: string[] = [
		`# ${SITE.name} — ${SITE.tagline}`,
		'',
		`> ${SITE.description}`,
		'',
		`Données publiées sous licence ${LICENSES.data.name} (${LICENSES.data.url}).`,
		`Code source sous licence ${LICENSES.code.name} (${LICENSES.code.url}).`,
		'',
		'## Pages principales',
		'',
		`- [Accueil](${ORIGIN}/) : Présentation de l'institut de sondage citoyen`,
		`- [Le tour](${ORIGIN}/le-tour) : Parcours et terrain à vélo`,
		`- [Méthodologie](${ORIGIN}/methodologie) : Protocole d'enquête, comptage réel et traitement des non-réponses`,
		`- [Données et résultats](${ORIGIN}/donnees) : Catalogue des sondages et explorateur de croisements`,
		`- [Médiathèque](${ORIGIN}/medias) : Articles, dépêches et analyses publiés`,
		`- [Galerie](${ORIGIN}/galerie) : Photographies et vidéos de terrain`,
		`- [L'institut](${ORIGIN}/a-propos) : Équipe, statuts et financement`,
		`- [Participer](${ORIGIN}/participer) : Répondre, contribuer ou soutenir`,
		'',
		'## API publique et exports ouverts (sans authentification)',
		'',
		`- [Racine API](${ORIGIN}/api/public) : Liste des points d'entrée JSON`,
		`- [Liste des sondages](${ORIGIN}/api/public/sondages) : Enquêtes publiées et effectifs`,
		`- [Détail d'un sondage](${ORIGIN}/api/public/sondages/{slug}) : Questions et modalités`,
		`- [Résultats et croisements](${ORIGIN}/api/public/sondages/{slug}/resultat) : Paramètres x, y, nr, filtre`
	];

	if (surveys.length > 0) {
		lines.push('', '## Enquêtes publiées', '');
		for (const survey of surveys) {
			const summary = survey.subtitle ? ` — ${survey.subtitle}` : '';
			lines.push(
				`- [${survey.title}](${ORIGIN}/donnees/${survey.slug})${summary} (${survey.responseCount} réponses) — [JSON](${ORIGIN}/donnees/${survey.slug}/export.json) · [CSV](${ORIGIN}/donnees/${survey.slug}/export.csv)`
			);
		}
	}

	if (media.length > 0) {
		lines.push('', '## Médiathèque', '');
		for (const item of media) {
			const summary = item.excerpt ? ` — ${item.excerpt}` : '';
			lines.push(`- [${item.title}](${ORIGIN}/medias/${item.slug})${summary}`);
		}
	}

	return new Response(lines.join('\n') + '\n', {
		headers: {
			'content-type': 'text/plain; charset=utf-8',
			'cache-control': 'public, max-age=300'
		}
	});
};

async function loadPublishedContent() {
	try {
		return await Promise.all([listPublishedSurveys(), listPublishedMedia()]);
	} catch (error) {
		console.error('[llms.txt] base injoignable, index limité aux pages statiques :', error);
		return [[], []] as const;
	}
}
