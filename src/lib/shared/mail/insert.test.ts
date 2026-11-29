import { describe, expect, it } from 'vitest';
import { insertAt, snippet } from './insert';
import { parseMarkdown } from './markdown';

describe('snippet', () => {
	it('produit des blocs que le moteur reconnait', () => {
		for (const kind of ['button', 'image', 'video'] as const) {
			const written = snippet(kind, 'Un [titre]', 'https://exemple.fr/a (1)');
			expect(parseMarkdown(written)[0]?.type).toBe(kind);
		}
	});

	it('neutralise ce qui casserait la syntaxe', () => {
		expect(snippet('link', 'a]\nb', ' https://x.fr/(y) ')).toBe('[a b](https://x.fr/%28y%29)');
	});
});

describe('insertAt', () => {
	it('remplace la selection en ligne', () => {
		expect(insertAt('voir ici merci', 5, 8, '[ici](u)', false)).toBe('voir [ici](u) merci');
	});

	it('isole un bloc sur sa ligne', () => {
		expect(insertAt('avant après', 6, 6, 'B', true)).toBe('avant\n\nB\n\naprès');
		expect(insertAt('', 0, 0, 'B', true)).toBe('B');
	});
});
