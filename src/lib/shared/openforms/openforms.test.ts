import { describe, expect, it } from 'vitest';
import { FIELD_TYPES, getFieldType, requireFieldType } from './fields';
import { parseSchema } from './parse';

describe('registre des types de champ', () => {
	it('expose des cles uniques', () => {
		const keys = FIELD_TYPES.map((type) => type.key);
		expect(new Set(keys).size).toBe(keys.length);
	});

	it('couvre les dix-huit types du builder Openforms', () => {
		// La liste vient de `backend/src/lib/formSchema.ts`. Si Openforms en
		// ajoute un, ce test reste vert mais `requireFieldType` echouera a la
		// liaison, ce qui est le comportement voulu : bruyant, pas silencieux.
		const expected = [
			'short_text',
			'paragraph',
			'email',
			'number',
			'radio',
			'checkbox',
			'select',
			'date',
			'datetime',
			'file',
			'grid',
			'linear_scale',
			'checkbox_grid',
			'section',
			'text_block',
			'signature',
			'address',
			'stripe_payment'
		];

		for (const key of expected) expect(getFieldType(key), key).not.toBeNull();
		expect(FIELD_TYPES).toHaveLength(expected.length);
	});

	it('echoue bruyamment sur un type inconnu', () => {
		expect(() => requireFieldType('hologramme')).toThrow(/hologramme/);
	});

	it('marque identifiants les quatre types a risque, et eux seuls', () => {
		const identifying = FIELD_TYPES.filter((type) => type.identifying).map((type) => type.key);
		expect(identifying.sort()).toEqual(['address', 'email', 'file', 'signature']);
	});
});

describe('parseSchema', () => {
	it('lit un champ complet', () => {
		const [parsed] = parseSchema([
			{
				key: 'priorite',
				type: 'radio',
				label: 'Priorité',
				required: true,
				options: [{ value: 'sante', label: 'La santé' }]
			}
		]);

		expect(parsed?.key).toBe('priorite');
		expect(parsed?.required).toBe(true);
		expect(parsed?.options).toEqual([{ value: 'sante', label: 'La santé', color: undefined }]);
	});

	it('accepte une option ecrite en chaine', () => {
		const [parsed] = parseSchema([{ key: 'q', type: 'radio', options: ['oui', 'non'] }]);
		expect(parsed?.options.map((option) => option.value)).toEqual(['oui', 'non']);
	});

	it('ecarte un champ sans cle exploitable', () => {
		// Fabriquer une cle de remplacement produirait un champ qui ne
		// correspondrait a rien a la soumission.
		expect(parseSchema([{ type: 'radio', label: 'Sans clé' }])).toHaveLength(0);
	});

	it('retombe sur la cle quand le libelle manque', () => {
		const [parsed] = parseSchema([{ key: 'age', type: 'number' }]);
		expect(parsed?.label).toBe('age');
	});

	it('rend une liste vide sur autre chose qu un tableau', () => {
		expect(parseSchema(null)).toHaveLength(0);
		expect(parseSchema({ champs: [] })).toHaveLength(0);
	});
});

describe('aplatissement pour la synchronisation', () => {
	it('rend un choix multiple en liste separee par des points-virgules', () => {
		expect(requireFieldType('checkbox').toCell(['presse', 'radio'])).toBe('presse; radio');
	});

	it('rend une grille en « ligne = reponse », lisible dans un tableur', () => {
		expect(requireFieldType('grid').toCell({ Presse: 'Non', Radio: 'Oui' })).toBe(
			'Presse = Non ; Radio = Oui'
		);
	});

	it('laisse une valeur simple intacte', () => {
		expect(requireFieldType('short_text').toCell('la santé')).toBe('la santé');
		expect(requireFieldType('number').toCell(42)).toBe(42);
	});

	it('ne rend rien pour un champ qui ne porte pas de reponse', () => {
		expect(requireFieldType('section').toCell('quoi que ce soit')).toBeUndefined();
		expect(requireFieldType('email').toCell('a@b.fr')).toBeUndefined();
	});
});
