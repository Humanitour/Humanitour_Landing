import { fail } from '@sveltejs/kit';
import { recordAudit } from '$lib/server/audit';
import { readText } from '$lib/server/forms';
import { requirePermission } from '$lib/server/rbac/guard';
import { readRules, writeRules } from '$lib/server/redirects';
import { buildRule, REDIRECT_KINDS } from '$lib/shared/redirects';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals }) => {
	requirePermission(locals.user, 'settings.manage');

	return {
		rules: await readRules(),
		kinds: Object.entries(REDIRECT_KINDS).map(([value, { label }]) => ({ value, label }))
	};
};

export const actions: Actions = {
	create: async ({ request, locals }) => {
		const user = requirePermission(locals.user, 'settings.manage');
		const form = await request.formData();
		const values = {
			from: readText(form, 'from'),
			to: readText(form, 'to'),
			kind: readText(form, 'kind')
		};

		const rules = await readRules();
		const result = buildRule(values, rules);
		if (!result.ok) return fail(400, { message: result.reason, values });

		await writeRules([...rules, result.rule], user.id);
		await recordAudit({
			actorId: user.id,
			action: 'redirect.create',
			entity: 'AppSetting',
			entityId: 'redirects',
			metadata: { ...result.rule }
		});

		return { message: `Règle ajoutée pour ${result.rule.from}.` };
	},

	delete: async ({ request, locals }) => {
		const user = requirePermission(locals.user, 'settings.manage');
		const from = readText(await request.formData(), 'from');

		const rules = await readRules();
		const rule = rules.find((candidate) => candidate.from === from);
		if (!rule) return fail(404, { message: 'Règle introuvable.' });

		await writeRules(
			rules.filter((candidate) => candidate !== rule),
			user.id
		);
		await recordAudit({
			actorId: user.id,
			action: 'redirect.delete',
			entity: 'AppSetting',
			entityId: 'redirects',
			metadata: { ...rule }
		});

		return { message: `Règle de ${from} supprimée.` };
	}
};
