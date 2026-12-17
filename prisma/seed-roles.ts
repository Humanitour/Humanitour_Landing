import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../src/lib/server/prisma-client/client';
import type { Permission } from '../src/lib/shared/permissions';

/**
 * Roles de l'association, repris de ceux de son Discord.
 *
 * Ne cree QUE les roles absents : un role deja present (meme slug) garde ce que
 * l'equipe lui a donne au back-office. Aucun compte, aucune donnee de demo.
 *
 * « Administrateur » est le role systeme existant ; « Adherent » et le robot
 * n'ont pas de compte, le back-office etant reserve a l'equipe.
 */
const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
	throw new Error('DATABASE_URL est absente. Copiez .env.example vers .env.');
}

const TEAM: Permission[] = ['planning.read'];
const FIELD: Permission[] = ['field.use', 'planning.read', 'survey.read'];
const REFERENT: Permission[] = [...FIELD, 'planning.write', 'mail.use'];

const ROLES: [slug: string, name: string, description: string, permissions: Permission[]][] = [
	[
		'coordination',
		'Coordination',
		'Coordonne l’association : publie, organise les équipes et invite les membres.',
		[
			'survey.read',
			'survey.write',
			'survey.publish',
			'card.write',
			'card.publish',
			'media.read',
			'media.write',
			'media.publish',
			'content.read',
			'content.write',
			'content.publish',
			'newsletter.read',
			'newsletter.send',
			'mail.use',
			'mail.admin',
			'planning.read',
			'planning.write',
			'field.use',
			'field.manage',
			'user.read',
			'user.manage',
			'audit.read'
		]
	],
	['referent', 'Référent', 'Encadre son équipe de terrain et son planning.', REFERENT],
	['referent-regional', 'Référent régional', 'Encadre l’équipe de sa région.', REFERENT],
	[
		'responsable-numerique',
		'Responsable numérique',
		'Le site, les réglages techniques et les boîtes mail.',
		[
			'content.read',
			'content.write',
			'content.publish',
			'media.read',
			'settings.manage',
			'audit.read',
			'user.read',
			'mail.use',
			'mail.admin',
			'planning.read',
			'planning.write'
		]
	],
	[
		'responsable-sondage',
		'Responsable sondage',
		'Les enquêtes et toutes les équipes de terrain.',
		[
			'survey.read',
			'survey.write',
			'survey.sync',
			'survey.publish',
			'card.write',
			'card.publish',
			'field.use',
			'field.manage',
			'planning.read',
			'planning.write',
			'mail.use'
		]
	],
	[
		'responsable-data',
		'Responsable data analyse',
		'Questionnaires, synchronisation, redressement et graphiques.',
		[
			'survey.read',
			'survey.write',
			'survey.sync',
			'survey.weight',
			'card.write',
			'card.publish',
			'planning.read',
			'mail.use'
		]
	],
	[
		'responsable-communication',
		'Responsable communication',
		'Médias, pages du site et infolettre.',
		[
			'media.read',
			'media.write',
			'media.publish',
			'media.delete',
			'content.read',
			'content.write',
			'content.publish',
			'newsletter.read',
			'newsletter.manage',
			'newsletter.send',
			'planning.read',
			'planning.write',
			'mail.use'
		]
	],
	[
		'responsable-audiovisuel',
		'Responsable audiovisuel',
		'Vidéos, podcasts et photos.',
		['media.read', 'media.write', 'media.publish', 'planning.read', 'planning.write', 'mail.use']
	],
	[
		'responsable-anthropologie',
		'Responsable anthropologie',
		'Questionnaires, méthodologie et articles.',
		[
			'survey.read',
			'survey.write',
			'media.read',
			'media.write',
			'planning.read',
			'planning.write',
			'mail.use'
		]
	],
	[
		'communicant',
		'Communicant',
		'Prépare médias et pages, sans les publier.',
		['media.read', 'media.write', 'content.read', 'content.write', 'planning.read', 'mail.use']
	],
	['sondeur-terrain', 'Sondeur terrain', 'Interroge sur le terrain.', FIELD],
	['benevole', 'Bénévole', 'Participe au terrain et au planning.', ['field.use', 'planning.read']],
	['staff', 'Staff', 'Suit l’activité sans rien modifier.', [...TEAM, 'survey.read', 'media.read']],
	['animateur', 'Animateur', 'Anime la communauté.', TEAM],
	['moderateur', 'Modérateur', 'Modère la communauté.', TEAM],
	['helper', 'Helper', 'Aide les nouveaux venus.', TEAM]
];

const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString }) });

const { count } = await prisma.role.createMany({
	data: ROLES.map(([slug, name, description, permissions]) => ({
		slug,
		name,
		description,
		permissions
	})),
	skipDuplicates: true
});

console.warn(`roles crees : ${count}, deja presents : ${ROLES.length - count}`);

await prisma.$disconnect();
