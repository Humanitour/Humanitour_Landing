import {
	DEFAULT_BANNERS,
	isBannerColor,
	isBannerPlacement,
	type Banner
} from '$lib/shared/banners';
import { prisma } from './db';

/* shortcut: une ligne JSON dans `AppSetting`, deux editions simultanees s'ecrasent. */
const KEY = 'banners';

export async function readBanners(): Promise<Banner[]> {
	const row = await prisma.appSetting.findUnique({ where: { key: KEY } });
	if (!row) return [...DEFAULT_BANNERS];
	const value: unknown = row.value;
	if (!Array.isArray(value)) return [];

	return (
		value
			.filter(
				(banner): banner is Banner =>
					typeof banner?.id === 'string' &&
					typeof banner.text === 'string' &&
					typeof banner.linkLabel === 'string' &&
					typeof banner.linkHref === 'string' &&
					Array.isArray(banner.paths) &&
					isBannerPlacement(banner.placement)
			)
			// Une ligne enregistree avant le choix des couleurs prend la plus discrete.
			.map((banner) => ({
				...banner,
				color: isBannerColor(banner.color) ? banner.color : 'cream',
				maxViews: Number(banner.maxViews) || 0
			}))
	);
}

/** Lecture publique : une base injoignable ne doit pas faire echouer la page. */
export async function publicBanners(): Promise<Banner[]> {
	try {
		return await readBanners();
	} catch (error) {
		console.error('[bandeaux] base injoignable :', error);
		return [...DEFAULT_BANNERS];
	}
}

export async function writeBanners(banners: Banner[], userId: string): Promise<void> {
	const value = banners.map((banner) => ({ ...banner, paths: [...banner.paths] }));
	await prisma.appSetting.upsert({
		where: { key: KEY },
		create: { key: KEY, value, updatedById: userId },
		update: { value, updatedById: userId }
	});
}
