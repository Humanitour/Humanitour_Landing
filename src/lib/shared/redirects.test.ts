import { describe, expect, it } from 'vitest';
import { buildRule, type RedirectRule } from './redirects';

const rule = (from: string, to: string, kind = 'alias', existing: RedirectRule[] = []) =>
	buildRule({ from, to, kind }, existing);

describe('buildRule', () => {
	it('ramene une saisie libre a des chemins', () => {
		expect(rule('humanitour.fr/a/', 'https://www.humanitour.fr/b')).toEqual({
			ok: true,
			rule: { from: '/a', to: '/b', kind: 'alias' }
		});
	});

	it('accepte une redirection vers un autre site, pas un alias', () => {
		expect(rule('a', 'https://example.org/x', 'temporary').ok).toBe(true);
		expect(rule('a', 'https://example.org/x').ok).toBe(false);
	});

	it('refuse les adresses reservees, illisibles ou dangereuses', () => {
		for (const from of ['/admin', '/api/x', '/connexion', '//evil.org', '/a?x=1', '/resultats', '']) {
			expect(rule(from, '/b').ok, from).toBe(false);
		}
		expect(rule('/a', 'javascript:alert(1)', 'temporary').ok).toBe(false);
		expect(rule('/a', '//evil.org', 'temporary').ok).toBe(false);
		expect(rule('/a', '/admin').ok).toBe(false);
		expect(rule('/a', '/b', '304').ok).toBe(false);
	});

	it('refuse doublons, boucles et chaines', () => {
		const existing: RedirectRule[] = [{ from: '/a', to: '/b', kind: 'alias' }];
		expect(rule('/a', '/c', 'alias', existing).ok).toBe(false);
		expect(rule('/b', '/a', 'alias', existing).ok).toBe(false);
		expect(rule('/c', '/a', 'alias', existing).ok).toBe(false);
		expect(rule('/c', '/c').ok).toBe(false);
		expect(rule('/c', '/b', 'alias', existing).ok).toBe(true);
	});
});
