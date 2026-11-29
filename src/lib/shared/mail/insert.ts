/**
 * Ecrit la syntaxe de `markdown.ts` a la place de l'operateur : la barre
 * d'insertion des campagnes passe par ici.
 */

export const INSERT_KINDS = {
	link: { label: 'Lien', text: 'Texte du lien', prefix: '', block: false },
	button: { label: 'Bouton', text: 'Texte du bouton', prefix: '-> ', block: true },
	image: { label: 'Image', text: 'Description de l’image', prefix: '!', block: true },
	video: { label: 'Vidéo', text: 'Titre de la vidéo', prefix: '!video', block: true }
} as const;

export type InsertKind = keyof typeof INSERT_KINDS;

/** Crochets, parentheses et retours a la ligne casseraient la syntaxe. */
export function snippet(kind: InsertKind, text: string, url: string): string {
	const label = text.replace(/[[\]\r\n]+/g, ' ').trim();
	const href = url.trim().replace(/\s/g, '%20').replace(/\(/g, '%28').replace(/\)/g, '%29');
	return `${INSERT_KINDS[kind].prefix}[${label}](${href})`;
}

/** Remplace la selection ; un bloc est isole sur sa propre ligne. */
export function insertAt(
	source: string,
	start: number,
	end: number,
	insertion: string,
	block: boolean
): string {
	const before = source.slice(0, start);
	const after = source.slice(end);
	if (!block) return before + insertion + after;

	return [before.trimEnd(), insertion, after.trimStart()]
		.filter((part) => part !== '')
		.join('\n\n');
}
