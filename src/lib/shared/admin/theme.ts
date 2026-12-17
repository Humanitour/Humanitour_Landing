export const THEME_COOKIE = 'humanitour_theme';

/** Le cookie finit dans le HTML : seules ces trois valeurs passent. */
export function parseTheme(value: string | null | undefined): 'auto' | 'light' | 'dark' {
	return value === 'light' || value === 'dark' ? value : 'auto';
}
