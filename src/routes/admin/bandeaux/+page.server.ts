import { fail } from '@sveltejs/kit';
import { recordAudit } from '$lib/server/audit';
import { readBanners, writeBanners } from '$lib/server/banners';
import { readCheckbox, readText } from '$lib/server/forms';
import { requirePermission } from '$lib/server/rbac/guard';
import {
	BANNER_COLORS,
	BANNER_PLACEMENTS,
	BANNER_TEXT_MAX,
	buildBanner
} from '$lib/shared/banners';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals }) => {
	requirePermission(locals.user, 'content.publish');

	return {
		banners: await readBanners(),
		placements: Object.entries(BANNER_PLACEMENTS).map(([value, label]) => ({ value, label })),
		colors: Object.entries(BANNER_COLORS).map(([value, { label }]) => ({ value, label })),
		textMax: BANNER_TEXT_MAX
	};
};

async function audit(actorId: string, action: string, bannerId: string): Promise<void> {
	await recordAudit({
		actorId,
		action,
		entity: 'AppSetting',
		entityId: 'banners',
		metadata: { bannerId }
	});
}

export const actions: Actions = {
	/** Sans identifiant, le formulaire cree ; avec, il modifie. */
	save: async ({ request, locals }) => {
		const user = requirePermission(locals.user, 'content.publish');
		const form = await request.formData();
		const id = readText(form, 'id');

		const banners = await readBanners();
		const index = banners.findIndex((banner) => banner.id === id);
		if (id !== '' && index === -1) return fail(404, { message: 'Bandeau introuvable.' });

		const result = buildBanner(id || crypto.randomUUID(), {
			text: readText(form, 'text'),
			linkLabel: readText(form, 'linkLabel'),
			linkHref: readText(form, 'linkHref'),
			placement: readText(form, 'placement'),
			color: readText(form, 'color'),
			paths: readText(form, 'paths'),
			closable: readCheckbox(form, 'closable'),
			maxViews: readText(form, 'maxViews'),
			active: readCheckbox(form, 'active')
		});
		if (!result.ok) return fail(400, { message: result.reason });

		if (index === -1) banners.push(result.banner);
		else banners[index] = result.banner;
		await writeBanners(banners, user.id);
		await audit(user.id, id ? 'banner.update' : 'banner.create', result.banner.id);

		return { message: id ? 'Bandeau enregistré.' : 'Bandeau créé.' };
	},

	toggle: async ({ request, locals }) => {
		const user = requirePermission(locals.user, 'content.publish');
		const id = readText(await request.formData(), 'id');

		const banners = await readBanners();
		const index = banners.findIndex((banner) => banner.id === id);
		const banner = banners[index];
		if (!banner) return fail(404, { message: 'Bandeau introuvable.' });

		banners[index] = { ...banner, active: !banner.active };
		await writeBanners(banners, user.id);
		await audit(user.id, 'banner.update', id);

		return { message: banner.active ? 'Bandeau masqué.' : 'Bandeau affiché.' };
	},

	delete: async ({ request, locals }) => {
		const user = requirePermission(locals.user, 'content.publish');
		const id = readText(await request.formData(), 'id');

		const banners = await readBanners();
		const remaining = banners.filter((banner) => banner.id !== id);
		if (remaining.length === banners.length) {
			return fail(404, { message: 'Bandeau introuvable.' });
		}

		await writeBanners(remaining, user.id);
		await audit(user.id, 'banner.delete', id);

		return { message: 'Bandeau supprimé.' };
	}
};
