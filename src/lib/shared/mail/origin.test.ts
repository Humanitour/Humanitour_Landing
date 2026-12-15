import { describe, expect, it } from 'vitest';
import { safeUrl } from './markdown';
import { normalizeOrigin } from './origin';

describe('normalizeOrigin', () => {
	it.each(['humanitour.fr', '"https://humanitour.fr"', ' https://humanitour.fr/ '])(
		'rend %s cliquable dans un courriel',
		(raw) => {
			const url = `${normalizeOrigin(raw)}/infolettre/confirmer/x`;
			expect(safeUrl(url)).toBe('https://humanitour.fr/infolettre/confirmer/x');
		}
	);

	it('garde le http du developpement et laisse le vide vide', () => {
		expect(normalizeOrigin('http://localhost:5173')).toBe('http://localhost:5173');
		expect(normalizeOrigin('""')).toBe('');
	});

	it('répare un schéma mal saisi, sans le coller devant https', () => {
		expect(normalizeOrigin('httpz://humanitour.fr')).toBe('https://humanitour.fr');
		expect(normalizeOrigin('https://humanitour.fr')).toBe('https://humanitour.fr');
	});
});
