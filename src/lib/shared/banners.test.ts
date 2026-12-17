import { describe, expect, it } from 'vitest';
import { bannersFor, buildBanner, DEFAULT_BANNERS, type BannerInput } from './banners';

const input: BannerInput = {
	text: 'Bonjour',
	linkLabel: '',
	linkHref: '',
	placement: 'top',
	color: 'ink',
	paths: '',
	closable: false,
	maxViews: '',
	active: true
};

const build = (patch: Partial<BannerInput> = {}) => buildBanner('a', { ...input, ...patch });

describe('buildBanner', () => {
	it('normalise les chemins', () => {
		expect(build({ paths: '/, /donnees/\n/medias' })).toMatchObject({
			ok: true,
			banner: { paths: ['/', '/donnees', '/medias'] }
		});
	});

	it('rend l’encart flottant toujours fermable', () => {
		expect(build({ placement: 'corner' })).toMatchObject({ banner: { closable: true } });
	});

	it.each([
		{ text: ' ' },
		{ text: 'x'.repeat(401) },
		{ placement: 'milieu' },
		{ color: 'vert' },
		{ maxViews: '-1' },
		{ maxViews: '2.5' },
		{ linkLabel: 'Lire' },
		{ linkLabel: 'Lire', linkHref: 'javascript:alert(1)' },
		{ paths: 'donnees' }
	])('refuse %o', (patch) => {
		expect(build(patch).ok).toBe(false);
	});
});

describe('bannersFor', () => {
	const [base] = DEFAULT_BANNERS;
	const shown = (paths: string[], pathname: string, active = true) =>
		bannersFor([{ ...base!, paths, active }], pathname).length === 1;

	it('filtre par page', () => {
		expect(shown([], '/medias')).toBe(true);
		expect(shown(['/'], '/medias')).toBe(false);
		expect(shown(['/donnees'], '/donnees/tour')).toBe(true);
		expect(shown(['/donnees'], '/donnees-bis')).toBe(false);
		expect(shown([], '/', false)).toBe(false);
	});
});
