import { describe, expect, it } from 'vitest';
import { frameHeight } from './frame';

describe('frameHeight', () => {
	it('lit une hauteur, arrondie au pixel superieur', () => {
		expect(frameHeight({ type: 'openforms:resize', height: 812.2 })).toBe(813);
	});

	it('ignore tout le reste', () => {
		for (const data of [null, 'x', {}, { height: '900' }, { height: 0 }, { height: NaN }, { height: 1e9 }])
			expect(frameHeight(data)).toBeNull();
	});
});
