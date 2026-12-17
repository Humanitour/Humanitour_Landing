import { describe, expect, it } from 'vitest';
import { parseTheme } from './theme';

describe('parseTheme', () => {
	it('garde les valeurs connues et ramène le reste à auto', () => {
		expect(parseTheme('dark')).toBe('dark');
		expect(parseTheme('light')).toBe('light');
		expect(parseTheme(undefined)).toBe('auto');
		expect(parseTheme('"><script>')).toBe('auto');
	});
});
