import { SITE } from '$shared/site';
import { listPublishedMedia } from '$lib/server/media/queries';
import { listPublishedSurveys } from '$lib/server/survey/queries';
import type { RequestHandler } from './$types';

const ORIGIN = `https://${SITE.domain}`;

const STATIC_PATHS = [
	'/',
	'/le-tour',
	'/methodologie',
	'/donnees',
	'/medias',
	'/galerie',
	'/a-propos',
	'/participer',
	'/repondre',
	'/infolettre'
] as const;

function escapeXml(value: string): string {
	return value
		.replaceAll('&', '&amp;')
		.replaceAll('<', '&lt;')
		.replaceAll('>', '&gt;')
		.replaceAll('"', '&quot;')
		.replaceAll("'", '&apos;');
}

function urlEntry(path: string, lastmod?: Date | null): string {
	const loc = `<loc>${escapeXml(`${ORIGIN}${path}`)}</loc>`;
	const mod = lastmod ? `<lastmod>${lastmod.toISOString()}</lastmod>` : '';
	return `<url>${loc}${mod}</url>`;
}

/**
 * Plan du site XML pour les moteurs de recherche et les crawlers IA.
 */
export const GET: RequestHandler = async () => {
	const [surveys, media] = await loadPublishedContent();

	const entries: string[] = STATIC_PATHS.map((path) => urlEntry(path));

	for (const survey of surveys) {
		entries.push(urlEntry(`/donnees/${survey.slug}`, survey.publishedAt));
	}

	for (const item of media) {
		entries.push(urlEntry(`/medias/${item.slug}`, item.publishedAt));
	}

	const xml = [
		'<?xml version="1.0" encoding="UTF-8"?>',
		'<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
		...entries,
		'</urlset>'
	].join('\n');

	return new Response(xml, {
		headers: {
			'content-type': 'application/xml; charset=utf-8',
			'cache-control': 'public, max-age=300'
		}
	});
};

async function loadPublishedContent() {
	try {
		return await Promise.all([listPublishedSurveys(), listPublishedMedia()]);
	} catch (error) {
		console.error('[sitemap.xml] base injoignable, plan limité aux pages statiques :', error);
		return [[], []] as const;
	}
}
