/**
 * Redirections et adresses superposees, reglees au back-office.
 *
 * `alias` sert la page cible sans changer l'adresse affichee ; les deux autres
 * renvoient le navigateur vers la cible.
 */

export const REDIRECT_KINDS = {
	temporary: { status: 302, label: 'Redirection temporaire (302)' },
	permanent: { status: 301, label: 'Redirection définitive (301)' },
	alias: { status: null, label: 'Même page, adresse conservée' }
} as const;

export type RedirectKind = keyof typeof REDIRECT_KINDS;

export interface RedirectRule {
	readonly from: string;
	readonly to: string;
	readonly kind: RedirectKind;
}

const ORIGIN = 'https://humanitour.fr';

/** Jamais detournables : on s'enfermerait dehors, ou on couperait la collecte. */
const RESERVED = [
	'admin',
	'api',
	'connexion',
	'deconnexion',
	'invitation',
	'televersements',
	'_app'
];

export function isReserved(pathname: string): boolean {
	return RESERVED.includes(pathname.split('/')[1]?.toLowerCase() ?? '');
}

/** La cle de comparaison d'un chemin : sans barre finale. */
export function trimSlash(pathname: string): string {
	return pathname.replace(/(?<=.)\/+$/, '');
}

export function isRedirectKind(value: unknown): value is RedirectKind {
	return typeof value === 'string' && Object.hasOwn(REDIRECT_KINDS, value);
}

/** Saisie libre (« humanitour.fr/a », « /a », « a ») ramenee a une URL. */
function parseAddress(raw: string): URL | null {
	const local = raw.trim().replace(/^(https?:\/\/)?(www\.)?humanitour\.fr(?=[/?#]|$)/i, '');
	if (raw.trim() === '' || local.startsWith('//') || /\s|\\/.test(local)) return null;

	try {
		if (/^[a-z][a-z0-9+.-]*:/i.test(local)) {
			const external = new URL(local);
			return /^https?:$/.test(external.protocol) ? external : null;
		}
		return new URL(local.startsWith('/') ? local : `/${local}`, ORIGIN);
	} catch {
		return null;
	}
}

export type RuleResult =
	| { readonly ok: true; readonly rule: RedirectRule }
	| { readonly ok: false; readonly reason: string };

function checkSource(
	raw: string,
	existing: readonly RedirectRule[]
): { readonly ok: true; readonly from: string } | { readonly ok: false; readonly reason: string } {
	const refuse = (reason: string) => ({ ok: false, reason }) as const;

	const source = parseAddress(raw);
	if (!source || source.origin !== ORIGIN || source.search || source.hash) {
		return refuse('L’adresse de départ doit être un chemin du site, sans « ? » ni « # ».');
	}
	const from = trimSlash(source.pathname);
	if (isReserved(from)) return refuse(`${from} est réservée au fonctionnement du site.`);
	if (from === '/resultats') return refuse('/resultats est déjà fixée dans le code.');
	if (existing.some((rule) => rule.from === from)) {
		return refuse(`${from} a déjà une règle : supprimez-la d’abord.`);
	}
	return { ok: true, from };
}

export function buildRule(
	input: { from: string; to: string; kind: string },
	existing: readonly RedirectRule[]
): RuleResult {
	const refuse = (reason: string): RuleResult => ({ ok: false, reason });

	const { kind } = input;
	if (!isRedirectKind(kind)) return refuse('Type de redirection inconnu.');

	const source = checkSource(input.from, existing);
	if (!source.ok) return source;
	const { from } = source;

	const target = parseAddress(input.to);
	if (!target) return refuse('L’adresse d’arrivée est illisible.');

	const internal = target.origin === ORIGIN;
	const path = trimSlash(target.pathname);
	if (kind === 'alias' && (!internal || target.search || target.hash || isReserved(path))) {
		return refuse('Une même page ne peut viser qu’une page publique du site, sans « ? » ni « # ».');
	}

	// Aucune chaine : c'est ce qui rend une boucle impossible.
	if (internal && (path === from || existing.some((rule) => rule.from === path))) {
		return refuse('L’arrivée est elle-même un départ : visez la page finale.');
	}
	if (existing.some((rule) => rule.to.split(/[?#]/)[0] === from)) {
		return refuse(`Une règle mène déjà à ${from} : elle formerait une chaîne.`);
	}

	const to = internal ? `${path}${target.search}${target.hash}` : target.href;
	return { ok: true, rule: { from, to, kind } };
}
