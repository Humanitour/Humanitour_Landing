import { can, type PermissionHolder } from './permissions';

/** Regles d'acces et lecture des formulaires du terrain, testables sans base. */

export interface Membership {
	readonly userId: string;
	readonly isReferent: boolean;
}

export type Viewer = PermissionHolder & { readonly id: string };

/** Peut-on voir cette equipe : en etre membre, ou gerer tout le terrain. */
export function canSeeTeam(viewer: Viewer, members: readonly Membership[]): boolean {
	return can(viewer, 'field.manage') || members.some((member) => member.userId === viewer.id);
}

/** Peut-on gerer membres et zones : en etre referent, ou gerer tout le terrain. */
export function canRunTeam(viewer: Viewer, members: readonly Membership[]): boolean {
	return (
		can(viewer, 'field.manage') ||
		members.some((member) => member.userId === viewer.id && member.isReferent)
	);
}

export interface Point {
	readonly lat: number;
	readonly lng: number;
}

/** Coordonnees d'un formulaire. Un champ vide n'est PAS le point (0, 0). */
export function parsePoint(form: FormData): Point | null {
	const read = (name: string) => {
		const raw = String(form.get(name) ?? '').trim();
		return raw === '' ? NaN : Number(raw);
	};
	const lat = read('lat');
	const lng = read('lng');

	if (!(Math.abs(lat) <= 90 && Math.abs(lng) <= 180)) return null;
	return { lat, lng };
}
