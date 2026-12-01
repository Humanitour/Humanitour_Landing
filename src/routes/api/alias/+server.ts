import { json } from '@sveltejs/kit';
import { cachedRules } from '$lib/server/redirects';
import type { RequestHandler } from './$types';

/** Lu par `reroute` (`src/hooks.ts`), cote serveur comme cote navigateur. */
export const GET: RequestHandler = async () => {
	const rules = await cachedRules();
	return json(
		Object.fromEntries(
			rules.filter((rule) => rule.kind === 'alias').map((rule) => [rule.from, rule.to])
		)
	);
};
