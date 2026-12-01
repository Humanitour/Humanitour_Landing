import { DONATE_PATH, LINKS, SITE } from '../../site';
import type { ContentTemplate } from './types';

/** La page « Participer » : la video, la campagne, puis les trois facons d'agir. */
export const participateTemplate: ContentTemplate = {
	key: 'PARTICIPATE',
	blocks: [
		{
			type: 'cover',
			data: {
				title: `Participer à ${SITE.name}`,
				intro:
					"Un institut de sondage citoyen ne vit pas sans les citoyen·ne·s. Trois manières simples de prendre part au projet, selon le temps et l'énergie que vous souhaitez y consacrer.",
				fullHeight: 'contenu',
				surface: 'mesh',
				spacing: 'compact'
			}
		},
		{
			type: 'embed',
			data: {
				title: 'Soutenir la campagne',
				content: 'video',
				secondContent: 'aucune',
				surface: 'cream',
				spacing: 'compact'
			}
		},
		{
			type: 'embed',
			data: { content: 'don', secondContent: 'aucune', surface: 'cream', spacing: 'suite' }
		},
		{
			type: 'actions',
			data: {
				items: [
					{
						eyebrow: '01 · S’exprimer',
						title: 'Répondre aux sondages',
						body: 'Participez aux enquêtes citoyennes en cours en quelques minutes, sans créer de compte. Vos réponses alimentent les résultats publiés en données brutes.',
						label: 'Répondre aux enquêtes',
						href: '/repondre',
						variant: 'primary'
					},
					{
						eyebrow: '02 · Soutenir',
						title: 'Donner ou adhérer',
						body: 'Aucun milliardaire ne nous finance. Votre don ou adhésion sur HelloAsso finance les prochaines enquêtes de terrain et garantit notre indépendance.',
						label: 'Donner ou adhérer',
						href: DONATE_PATH,
						variant: 'brand'
					},
					{
						eyebrow: '03 · S’impliquer',
						title: 'Nous rejoindre',
						body: 'Proposez les prochaines questions sur Discord, suivez les coulisses sur Instagram ou recevez les résultats par courriel dès leur sortie.',
						label: 'Rejoindre le Discord',
						href: LINKS.discord.href,
						variant: 'outline',
						secondLabel: 'Infolettre',
						secondHref: '/infolettre'
					}
				],
				surface: 'cream',
				spacing: 'ample'
			}
		}
	]
};
