import { describe, expect, it } from 'vitest';
import { initialsAvatar } from './avatar';

const decode = (url: string) => decodeURIComponent(url.slice(url.indexOf(',') + 1));

describe('initialsAvatar', () => {
	it('garde deux initiales en capitales', () => {
		expect(decode(initialsAvatar('jeanne marie tardivel'))).toContain('>JM</text>');
	});

	it('ne laisse pas un nom injecter du balisage', () => {
		expect(decode(initialsAvatar('<script> &'))).toContain('></text>');
	});
});
