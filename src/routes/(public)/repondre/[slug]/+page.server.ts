import { error } from '@sveltejs/kit';
import { prisma } from '$lib/server/db';
import type { PageServerLoad } from './$types';

/**
 * Repondre a une enquete en cours, sans quitter `humanitour.fr`.
 *
 * Le questionnaire est la page `/embed/<slug>` d'Openforms, encadree : c'est
 * Openforms qui l'affiche, le valide et l'enregistre. Ce site ne decide que de
 * l'ouverture de l'enquete.
 */

/** L'enquete, si elle est bien ouverte aux reponses en ce moment. */
async function loadOpenSurvey(slug: string) {
	const survey = await prisma.survey.findUnique({
		where: { slug },
		select: {
			id: true,
			slug: true,
			title: true,
			subtitle: true,
			status: true,
			openformsSlug: true,
			openformsOpen: true,
			opensAt: true,
			closesAt: true
		}
	});

	if (!survey || survey.status !== 'PUBLISHED' || !survey.openformsSlug) {
		error(404, { message: 'Enquête introuvable.' });
	}

	const now = new Date();
	const notYet = survey.opensAt !== null && survey.opensAt > now;
	const over = survey.closesAt !== null && survey.closesAt < now;

	if (!survey.openformsOpen || notYet || over) {
		error(410, {
			message: "Cette enquête n'accepte plus de réponses. Ses résultats restent consultables."
		});
	}

	return { ...survey, openformsSlug: survey.openformsSlug };
}

export const load: PageServerLoad = async ({ params }) => {
	const { slug, title, subtitle, openformsSlug } = await loadOpenSurvey(params.slug);
	return { survey: { slug, title, subtitle, openformsSlug } };
};
