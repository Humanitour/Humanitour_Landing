import { describe, expect, it } from 'vitest';
import { canRunTeam, canSeeTeam, parsePoint } from './field';

const members = [
	{ userId: 'ref', isReferent: true },
	{ userId: 'vol', isReferent: false }
];
const viewer = (id: string, permissions: string[] = ['field.use']) => ({ id, permissions });

function form(lat: string, lng: string): FormData {
	const data = new FormData();
	data.set('lat', lat);
	data.set('lng', lng);
	return data;
}

describe('acces aux equipes', () => {
	it('ferme une equipe a qui n en est pas membre', () => {
		expect(canSeeTeam(viewer('other'), members)).toBe(false);
		expect(canRunTeam(viewer('other'), members)).toBe(false);
	});

	it('laisse un benevole voir sans gerer', () => {
		expect(canSeeTeam(viewer('vol'), members)).toBe(true);
		expect(canRunTeam(viewer('vol'), members)).toBe(false);
	});

	it('laisse le referent gerer son equipe', () => {
		expect(canRunTeam(viewer('ref'), members)).toBe(true);
	});

	it('ouvre tout a qui gere le terrain', () => {
		expect(canRunTeam(viewer('other', ['field.manage']), members)).toBe(true);
	});
});

describe('parsePoint', () => {
	it('lit des coordonnees', () => {
		expect(parsePoint(form('48.5', '-2.6'))).toEqual({ lat: 48.5, lng: -2.6 });
	});

	it('refuse le vide, le texte et le hors bornes', () => {
		expect(parsePoint(form('', ''))).toBeNull();
		expect(parsePoint(form('nord', '2'))).toBeNull();
		expect(parsePoint(form('91', '2'))).toBeNull();
		expect(parsePoint(form('45', '181'))).toBeNull();
	});
});
