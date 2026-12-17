import { safeHref } from './content/richtext';
import { NAV, SURVEY_NOTICE } from './site';

/** Bandeaux d'annonce du site public, regles au back-office. */

export const BANNER_PLACEMENTS = {
	corner: 'Encart discret, en bas à droite',
	top: 'Bandeau en haut de page',
	bottom: 'Bandeau au-dessus du pied de page'
} as const;

export type BannerPlacement = keyof typeof BANNER_PLACEMENTS;

/** Couleurs de la charte. Sur le degrade, le texte reste noir (DESIGN.md). */
export const BANNER_COLORS = {
	cream: { label: 'Crème', classes: 'bg-cream text-ink border-ink/15' },
	paper: { label: 'Blanc', classes: 'bg-paper text-ink border-ink/15' },
	ink: { label: 'Noir', classes: 'bg-ink text-paper border-ink' },
	brand: {
		label: 'Dégradé corail et orange',
		classes: 'bg-[image:var(--gradient-brand-dense)] text-ink border-transparent'
	}
} as const;

export type BannerColor = keyof typeof BANNER_COLORS;

export function isBannerColor(value: unknown): value is BannerColor {
	return typeof value === 'string' && Object.hasOwn(BANNER_COLORS, value);
}

export const BANNER_TEXT_MAX = 400;

/** Les pages proposees au choix : le menu du site, puis celles qui n'y sont pas. */
export const BANNER_PAGES: readonly { href: string; label: string }[] = [
	...NAV,
	{ href: '/medias', label: 'Médias' },
	{ href: '/galerie', label: 'Galerie' },
	{ href: '/le-tour', label: 'Le tour' },
	{ href: '/repondre', label: 'Répondre' },
	{ href: '/infolettre', label: 'Infolettre' }
];

export function pageLabel(path: string): string {
	return BANNER_PAGES.find((page) => page.href === path)?.label ?? path;
}

export interface Banner {
	readonly id: string;
	readonly text: string;
	readonly linkLabel: string;
	readonly linkHref: string;
	readonly placement: BannerPlacement;
	readonly color: BannerColor;
	/** Chemins ou il s'affiche ; vide = tout le site. */
	readonly paths: readonly string[];
	readonly closable: boolean;
	/** Disparait apres ce nombre de pages vues par le visiteur ; 0 = jamais. */
	readonly maxViews: number;
	readonly active: boolean;
}

/** Servi tant que rien n'a ete enregistre : la precision methodologique ne disparait pas. */
export const DEFAULT_BANNERS: readonly Banner[] = [
	{
		id: 'methodologie',
		...SURVEY_NOTICE,
		placement: 'corner',
		color: 'cream',
		paths: [],
		closable: true,
		maxViews: 0,
		active: true
	}
];

export function isBannerPlacement(value: unknown): value is BannerPlacement {
	return typeof value === 'string' && Object.hasOwn(BANNER_PLACEMENTS, value);
}

/** `/` vise l'accueil seul ; les autres chemins couvrent aussi leurs sous-pages. */
export function bannersFor(banners: readonly Banner[], pathname: string): Banner[] {
	const under = (path: string) =>
		pathname === path || (path !== '/' && pathname.startsWith(`${path}/`));

	return banners.filter(
		(banner) => banner.active && (banner.paths.length === 0 || banner.paths.some(under))
	);
}

/** La cle memorisee par le visiteur : un texte modifie se remontre. */
export function dismissKey(banner: Banner): string {
	return `${banner.id}:${banner.text}`;
}

/** La saisie du formulaire : emplacement et pages sont encore du texte libre. */
export type BannerInput = Omit<Banner, 'id' | 'placement' | 'color' | 'paths' | 'maxViews'> & {
	readonly maxViews: string;
	readonly placement: string;
	readonly color: string;
	readonly paths: string;
};

export type BannerResult =
	{ readonly ok: true; readonly banner: Banner } | { readonly ok: false; readonly reason: string };

export function buildBanner(id: string, input: BannerInput): BannerResult {
	const refuse = (reason: string): BannerResult => ({ ok: false, reason });

	const text = input.text.trim();
	if (text === '') return refuse('Le texte est obligatoire.');
	if (text.length > BANNER_TEXT_MAX) {
		return refuse(`Le texte dépasse ${BANNER_TEXT_MAX} caractères.`);
	}

	const { placement } = input;
	if (!isBannerPlacement(placement)) return refuse('Emplacement inconnu.');

	const { color } = input;
	if (!isBannerColor(color)) return refuse('Couleur inconnue.');

	const linkLabel = input.linkLabel.trim();
	const rawHref = input.linkHref.trim();
	if ((linkLabel === '') !== (rawHref === '')) {
		return refuse('Un lien demande à la fois un intitulé et une adresse.');
	}
	const linkHref = rawHref === '' ? '' : safeHref(rawHref);
	if (linkHref === null) {
		return refuse('Adresse du lien refusée : seuls http, https, mailto et les chemins du site.');
	}

	const maxViews = Number(input.maxViews.trim() || 0);
	if (!Number.isInteger(maxViews) || maxViews < 0 || maxViews > 100) {
		return refuse('La limite est un nombre de pages entre 1 et 100, ou rien.');
	}

	const paths = input.paths.split(/[\s,]+/).filter(Boolean);
	if (paths.some((path) => !path.startsWith('/'))) {
		return refuse('Chaque page s’écrit comme un chemin commençant par « / ».');
	}

	return {
		ok: true,
		banner: {
			id,
			text,
			linkLabel,
			linkHref,
			placement,
			color,
			paths: paths.map((path) => path.replace(/(?<=.)\/+$/, '')),
			maxViews,
			// Un encart flottant non fermable masquerait la page a demeure.
			closable: input.closable || placement === 'corner',
			active: input.active
		}
	};
}
