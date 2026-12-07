/**
 * Avatar en `data:` URL. Sans lui, la coque Kotbo charge un avatar par defaut
 * depuis le CDN de Discord : un tiers que le projet refuse (RGPD).
 */
export function initialsAvatar(name: string): string {
	const initials = name
		.split(/\s+/)
		.filter(Boolean)
		.slice(0, 2)
		.map((word) => word.charAt(0).toUpperCase())
		.join('')
		.replace(/[<>&]/g, '');
	const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 40"><rect width="40" height="40" fill="#000"/><text x="20" y="21" fill="#fff" font-family="sans-serif" font-size="16" font-weight="600" text-anchor="middle" dominant-baseline="middle">${initials}</text></svg>`;

	return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}
