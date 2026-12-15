/**
 * Une origine utilisable dans un courriel, a partir d'une variable saisie a la
 * main. Sans schema, ou avec des guillemets gardes par le fichier
 * d'environnement, le rendu ecarte le lien et le bouton devient du texte.
 */
export function normalizeOrigin(raw: string): string {
	const value = raw.replace(/["'\s]/g, '').replace(/\/+$/, '');
	if (!value) return '';
	if (/^https?:\/\//i.test(value)) return value;
	// shortcut: un schéma mal saisi (httpz://) est remplacé par https, à corriger dans PUBLIC_SITE_URL
	return `https://${value.replace(/^[a-z][a-z0-9+.-]*:\/\//i, '')}`;
}
