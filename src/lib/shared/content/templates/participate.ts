import { DONATE_PATH, LINKS, SITE } from '../../site';
import type { ContentTemplate } from './types';

/** La page « Participer » : trois boutons d'entree, puis un parcours en trois temps. */
export const participateTemplate: ContentTemplate = {
	key: 'PARTICIPATE',
	blocks: [
		{
			type: 'cover',
			data: {
				title: `Participer à ${SITE.name}`,
				highlight: 'Participer',
				intro:
					'Pour enquêter sur le terrain, votre institut de sondage a besoin de votre soutien. Merci pour votre engagement citoyen.',
				buttons: [
					{ label: 'Répondre aux enquêtes', href: '/repondre', variant: 'primary' },
					{ label: 'Soutenir la campagne', href: DONATE_PATH, variant: 'brand' },
					{ label: 'Nous rejoindre', href: '/participer#rejoindre', variant: 'outline' }
				],
				decor: 'aplats',
				surface: 'cream',
				spacing: 'normal'
			}
		},
		{
			type: 'split',
			data: {
				title: 'Répondre aux enquêtes',
				intro:
					'Quelques minutes suffisent. Vos réponses rejoignent les résultats publiés, que chacun peut vérifier.',
				buttons: [{ label: 'Voir les enquêtes ouvertes', href: '/repondre', variant: 'primary' }],
				aside: 'liste',
				items: [
					{ term: 'Compte', value: 'Aucun à créer' },
					{ term: 'Résultats', value: 'Publiés avec leurs données brutes' },
					{ term: 'Anonymat', value: 'Un chiffre portant sur moins de {seuil} personnes est masqué' },
					{ term: 'Identité', value: 'Ni nom ni courriel repris sur ce site' }
				],
				surface: 'paper',
				spacing: 'ample'
			}
		},
		{
			type: 'split',
			data: {
				title: 'Pour la démocratie !',
				intro:
					'Nous vous invitons à la création démocratique du premier institut de sondage 100 % citoyen, à but non lucratif.\nDonnez vie à votre propre institut et aidez-nous à enquêter sur le terrain, dès 1€. Et partagez l’information partout autour de vous !\nEn 2027, faisons gagner la démocratie.',
				aside: 'don',
				surface: 'ink',
				spacing: 'ample'
			}
		},
		{
			type: 'cta',
			data: {
				title: 'Rejoindre la communauté',
				highlight: 'communauté',
				highlightStyle: 'ink',
				intro:
					'Proposez les prochaines questions sur Discord, suivez les coulisses sur Instagram ou recevez les résultats par courriel dès leur sortie.',
				buttons: [
					{ label: 'Rejoindre le Discord', href: LINKS.discord.href, variant: 'primary' },
					{ label: 'Suivre sur Instagram', href: LINKS.instagram.href, variant: 'outline' },
					{ label: "S'abonner à l'infolettre", href: '/infolettre', variant: 'outline' }
				],
				anchor: 'rejoindre',
				surface: 'brand',
				spacing: 'ample'
			}
		}
	]
};
