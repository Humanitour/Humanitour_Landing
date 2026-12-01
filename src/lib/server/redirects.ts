import { isRedirectKind, type RedirectRule } from '$lib/shared/redirects';
import { prisma } from './db';

/*
 * shortcut: une seule ligne JSON dans `AppSetting`, relue au plus toutes les
 * 30 s par processus. Une table dediee le jour ou les regles se comptent par
 * centaines ou s'editent a plusieurs en meme temps.
 */
const KEY = 'redirects';
const TTL_MS = 30_000;

let cache: { rules: RedirectRule[]; until: number } | null = null;

export async function readRules(): Promise<RedirectRule[]> {
	const row = await prisma.appSetting.findUnique({ where: { key: KEY } });
	const value: unknown = row?.value;
	if (!Array.isArray(value)) return [];

	return value.filter(
		(rule): rule is RedirectRule =>
			typeof rule?.from === 'string' &&
			typeof rule.to === 'string' &&
			isRedirectKind(rule.kind)
	);
}

/** Lecture servie a chaque requete publique : elle ne doit jamais la faire echouer. */
export async function cachedRules(): Promise<RedirectRule[]> {
	if (cache && cache.until > Date.now()) return cache.rules;

	let rules = cache?.rules ?? [];
	try {
		rules = await readRules();
	} catch (error) {
		console.error('[redirections] base injoignable :', error);
	}
	cache = { rules, until: Date.now() + TTL_MS };
	return rules;
}

export async function writeRules(rules: RedirectRule[], userId: string): Promise<void> {
	const value = rules.map(({ from, to, kind }) => ({ from, to, kind }));
	await prisma.appSetting.upsert({
		where: { key: KEY },
		create: { key: KEY, value, updatedById: userId },
		update: { value, updatedById: userId }
	});
	cache = null;
}
