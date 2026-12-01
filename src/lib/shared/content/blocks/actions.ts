import { defineBlockType } from '../types';
import { introField, spacingField, surfaceField, titleField } from './common';

/**
 * Des facons d'agir, cote a cote : chaque carte porte son titre et son bouton.
 *
 * Elle differe des cartes chiffrees, qui argumentent sans rien proposer, et de
 * la cloture, qui ne porte qu'une phrase pour tous ses boutons.
 */
export const actionsType = defineBlockType({
	key: 'actions',
	label: 'Cartes d’action',
	description: 'Un à quatre choix côte à côte, chacun avec son texte et ses boutons.',
	group: 'action',

	fields: [
		titleField(),
		introField(),
		{
			name: 'items',
			label: 'Cartes',
			type: 'list',
			required: true,
			itemLabel: 'une carte',
			max: 4,
			item: [
				{ name: 'eyebrow', label: 'Surtitre', type: 'text', required: false },
				{ name: 'title', label: 'Titre', type: 'text', required: true },
				{ name: 'body', label: 'Texte', type: 'textarea', required: true },
				{ name: 'label', label: 'Libellé du bouton', type: 'text', required: true },
				{
					name: 'href',
					label: 'Adresse du bouton',
					help: 'Une page du site (/donnees) ou une adresse complète (https://…).',
					type: 'url',
					required: true
				},
				{
					name: 'variant',
					label: 'Apparence du bouton',
					type: 'choice',
					required: false,
					options: [
						{ value: 'primary', label: 'Plein noir' },
						{ value: 'brand', label: 'Dégradé de marque' },
						{ value: 'outline', label: 'Contour noir' }
					],
					fallback: 'primary'
				},
				{ name: 'secondLabel', label: 'Libellé du lien secondaire', type: 'text', required: false },
				{ name: 'secondHref', label: 'Adresse du lien secondaire', type: 'url', required: false }
			]
		},
		surfaceField('cream'),
		spacingField('ample')
	],

	starter: {
		items: [{ title: 'Une façon d’agir', body: 'Ce qu’elle apporte.', label: 'Agir', href: '/' }],
		surface: 'cream',
		spacing: 'ample'
	}
});
