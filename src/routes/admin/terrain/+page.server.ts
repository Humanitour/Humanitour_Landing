import { error, fail } from '@sveltejs/kit';
import { recordAudit } from '$lib/server/audit';
import { prisma } from '$lib/server/db';
import { readText } from '$lib/server/forms';
import { requirePermission } from '$lib/server/rbac/guard';
import { canRunTeam, canSeeTeam, parsePoint, type Viewer } from '$lib/shared/field';
import { can } from '$lib/shared/permissions';
import { parisDay, parisInstant } from '$lib/shared/planning/calendar';
import type { Actions, PageServerLoad } from './$types';

/**
 * Le terrain : equipes par enquete, zones a couvrir, positions du jour.
 *
 * Chaque action relit l'equipe visee et verifie le droit sur CETTE equipe :
 * l'identifiant recu du formulaire ne prouve rien.
 */

const TEXT_MAX = 200;
const person = { select: { displayName: true } };

/** Les equipes visibles d'une enquete, reduites a ce que l'ecran affiche. */
async function teamViews(surveyId: string, user: Viewer) {
	const mine = { members: { some: { userId: user.id } } };
	const manager = can(user, 'field.manage');
	const teams = await prisma.fieldTeam.findMany({
		where: { surveyId, ...(manager ? {} : mine) },
		orderBy: { name: 'asc' },
		include: {
			members: { include: { user: person }, orderBy: { user: { displayName: 'asc' } } },
			zones: { include: { assignee: person }, orderBy: { createdAt: 'asc' } },
			checkins: { include: { user: person }, orderBy: { at: 'desc' } }
		}
	});

	return teams.map((team) => ({
		id: team.id,
		name: team.name,
		canRun: canRunTeam(user, team.members),
		isMember: team.members.some((member) => member.userId === user.id),
		members: team.members.map((member) => ({
			userId: member.userId,
			name: member.user.displayName,
			isReferent: member.isReferent
		})),
		zones: team.zones.map((zone) => ({
			id: zone.id,
			label: zone.label,
			note: zone.note,
			lat: zone.lat,
			lng: zone.lng,
			assigneeId: zone.assigneeId,
			assigneeName: zone.assignee?.displayName ?? null,
			done: zone.doneAt !== null
		})),
		checkins: team.checkins.map((checkin) => ({
			userId: checkin.userId,
			name: checkin.user.displayName,
			activity: checkin.activity,
			lat: checkin.lat,
			lng: checkin.lng,
			time: checkin.at.toLocaleTimeString('fr-FR', {
				timeZone: 'Europe/Paris',
				hour: '2-digit',
				minute: '2-digit'
			})
		}))
	}));
}

export const load: PageServerLoad = async ({ locals, url }) => {
	const user = requirePermission(locals.user, 'field.use');
	const manager = can(user, 'field.manage');
	const mine = { members: { some: { userId: user.id } } };

	// La veille n'a plus a etre connue.
	await prisma.fieldCheckin.deleteMany({
		where: { at: { lt: parisInstant(parisDay(new Date()), '00:00') } }
	});

	const surveys = await prisma.survey.findMany({
		where: { status: { not: 'ARCHIVED' }, ...(manager ? {} : { teams: { some: mine } }) },
		orderBy: { createdAt: 'desc' },
		select: { id: true, title: true }
	});

	const surveyId =
		surveys.find((survey) => survey.id === url.searchParams.get('sondage'))?.id ??
		surveys[0]?.id ??
		null;

	const views = surveyId ? await teamViews(surveyId, user) : [];

	// L'equipe demandee, sinon la sienne, sinon la seule. `null` : vue d'ensemble.
	const wanted = url.searchParams.get('equipe');
	const teamId =
		wanted === 'toutes'
			? null
			: (views.find((team) => team.id === wanted)?.id ??
				views.find((team) => team.isMember)?.id ??
				(views.length === 1 ? views[0]!.id : null));

	// La liste des comptes ne part qu'a ceux qui peuvent ajouter quelqu'un.
	const candidates = views.some((team) => team.canRun)
		? await prisma.user.findMany({
				where: { isActive: true, role: { permissions: { has: 'field.use' } } },
				orderBy: { displayName: 'asc' },
				select: { id: true, displayName: true }
			})
		: [];

	return { surveys, surveyId, teamId, teams: views, candidates, manager };
};

/** L'equipe visee, ou 404 si elle n'existe pas ou n'est pas visible du compte. */
async function teamFor(locals: App.Locals, teamId: string) {
	const user = requirePermission(locals.user, 'field.use');
	const team = await prisma.fieldTeam.findUnique({
		where: { id: teamId },
		include: { members: true }
	});
	if (!team || !canSeeTeam(user, team.members)) error(404, { message: 'Équipe introuvable.' });
	return { user, team, isMember: team.members.some((member) => member.userId === user.id) };
}

async function runnableTeam(locals: App.Locals, teamId: string) {
	const found = await teamFor(locals, teamId);
	if (!canRunTeam(found.user, found.team.members)) {
		error(403, { message: 'Réservé au référent de cette équipe.', code: 'forbidden' });
	}
	return found;
}

async function zoneFor(locals: App.Locals, zoneId: string) {
	const zone = await prisma.fieldZone.findUnique({ where: { id: zoneId } });
	if (!zone) error(404, { message: 'Cette zone n’existe plus.' });
	return { zone, ...(await teamFor(locals, zone.teamId)) };
}

export const actions: Actions = {
	createTeam: async ({ request, locals }) => {
		const user = requirePermission(locals.user, 'field.manage');
		const form = await request.formData();
		const surveyId = readText(form, 'surveyId');
		const name = readText(form, 'name').slice(0, TEXT_MAX);
		if (name === '') return fail(400, { message: 'Donnez un nom à l’équipe.' });

		if (!(await prisma.survey.findUnique({ where: { id: surveyId }, select: { id: true } }))) {
			return fail(404, { message: 'Ce sondage n’existe plus.' });
		}
		if (await prisma.fieldTeam.findUnique({ where: { surveyId_name: { surveyId, name } } })) {
			return fail(400, { message: 'Une équipe porte déjà ce nom sur ce sondage.' });
		}

		const team = await prisma.fieldTeam.create({ data: { surveyId, name } });
		await recordAudit({
			actorId: user.id,
			action: 'field.team.create',
			entity: 'FieldTeam',
			entityId: team.id,
			metadata: { name, surveyId }
		});
		return {
			message: 'Équipe créée. Ajoutez-lui des membres et désignez un référent.',
			teamId: team.id
		};
	},

	deleteTeam: async ({ request, locals }) => {
		const user = requirePermission(locals.user, 'field.manage');
		const { team } = await teamFor(locals, readText(await request.formData(), 'teamId'));

		await prisma.fieldTeam.delete({ where: { id: team.id } });
		await recordAudit({
			actorId: user.id,
			action: 'field.team.delete',
			entity: 'FieldTeam',
			entityId: team.id,
			metadata: { name: team.name }
		});
		return { message: 'Équipe supprimée.' };
	},

	/** Ajoute un membre, ou change son statut de referent (gestion globale seulement). */
	saveMember: async ({ request, locals }) => {
		const form = await request.formData();
		const { user, team } = await runnableTeam(locals, readText(form, 'teamId'));
		const userId = readText(form, 'userId');

		const account = await prisma.user.findFirst({
			where: { id: userId, isActive: true, role: { permissions: { has: 'field.use' } } },
			select: { id: true }
		});
		if (!account) return fail(400, { message: 'Choisissez un compte actif.' });

		// Un referent ne nomme ni ne destitue : sans quoi il etendrait son propre pouvoir.
		const current = team.members.find((entry) => entry.userId === userId);
		const isReferent = can(user, 'field.manage')
			? form.get('isReferent') === 'on'
			: (current?.isReferent ?? false);

		await prisma.fieldTeamMember.upsert({
			where: { teamId_userId: { teamId: team.id, userId } },
			create: { teamId: team.id, userId, isReferent },
			update: { isReferent }
		});
		await recordAudit({
			actorId: user.id,
			action: 'field.member.save',
			entity: 'FieldTeam',
			entityId: team.id,
			metadata: { userId, isReferent }
		});
		return { message: 'Équipe mise à jour.' };
	},

	removeMember: async ({ request, locals }) => {
		const form = await request.formData();
		const { user, team } = await runnableTeam(locals, readText(form, 'teamId'));
		const userId = readText(form, 'userId');

		const target = team.members.find((entry) => entry.userId === userId);
		if (!target) return fail(404, { message: 'Cette personne n’est plus dans l’équipe.' });
		if (target.isReferent && !can(user, 'field.manage')) {
			return fail(403, { message: 'Seul un responsable du terrain peut retirer un référent.' });
		}

		const where = { teamId: team.id, userId };
		await prisma.$transaction([
			prisma.fieldCheckin.deleteMany({ where }),
			prisma.fieldZone.updateMany({
				where: { teamId: team.id, assigneeId: userId, doneAt: null },
				data: { assigneeId: null }
			}),
			prisma.fieldTeamMember.deleteMany({ where })
		]);
		await recordAudit({
			actorId: user.id,
			action: 'field.member.remove',
			entity: 'FieldTeam',
			entityId: team.id,
			metadata: { userId }
		});
		return { message: 'Membre retiré de l’équipe.' };
	},

	createZone: async ({ request, locals }) => {
		const form = await request.formData();
		const { user, team } = await runnableTeam(locals, readText(form, 'teamId'));
		const label = readText(form, 'label').slice(0, TEXT_MAX);
		const point = parsePoint(form);
		if (label === '') return fail(400, { message: 'Nommez la zone.' });
		if (!point) return fail(400, { message: 'Placez la zone : touchez la carte.' });

		const zone = await prisma.fieldZone.create({
			data: {
				teamId: team.id,
				label,
				note: readText(form, 'note').slice(0, TEXT_MAX) || null,
				...point
			}
		});
		await recordAudit({
			actorId: user.id,
			action: 'field.zone.create',
			entity: 'FieldZone',
			entityId: zone.id,
			metadata: { label, teamId: team.id }
		});
		return { message: `Zone « ${label} » ajoutée.` };
	},

	deleteZone: async ({ request, locals }) => {
		const { zone } = await zoneFor(locals, readText(await request.formData(), 'zoneId'));
		const { user } = await runnableTeam(locals, zone.teamId);

		await prisma.fieldZone.delete({ where: { id: zone.id } });
		await recordAudit({
			actorId: user.id,
			action: 'field.zone.delete',
			entity: 'FieldZone',
			entityId: zone.id,
			metadata: { label: zone.label }
		});
		return { message: 'Zone supprimée.' };
	},

	assignZone: async ({ request, locals }) => {
		const form = await request.formData();
		const { zone } = await zoneFor(locals, readText(form, 'zoneId'));
		const { team } = await runnableTeam(locals, zone.teamId);
		const assigneeId = readText(form, 'assigneeId') || null;

		if (assigneeId && !team.members.some((member) => member.userId === assigneeId)) {
			return fail(400, { message: 'Cette personne n’est pas dans l’équipe.' });
		}
		await prisma.fieldZone.update({ where: { id: zone.id }, data: { assigneeId } });
		return { message: assigneeId ? 'Zone attribuée.' : 'Zone libérée.' };
	},

	/** Un membre prend une zone libre, rend la sienne ou la marque faite. */
	moveZone: async ({ request, locals }) => {
		const form = await request.formData();
		const { zone, user, team, isMember } = await zoneFor(locals, readText(form, 'zoneId'));
		const step = readText(form, 'step');

		if (step === 'take') {
			if (!isMember) {
				return fail(403, { message: 'Il faut être dans l’équipe pour prendre une zone.' });
			}
			// La condition est dans l'ecriture : deux clics simultanes, un seul preneur.
			const taken = await prisma.fieldZone.updateMany({
				where: { id: zone.id, assigneeId: null },
				data: { assigneeId: user.id }
			});
			return taken.count === 1
				? { message: 'La zone est à vous.' }
				: fail(409, { message: 'Quelqu’un vient de la prendre.' });
		}

		if (zone.assigneeId !== user.id && !canRunTeam(user, team.members)) {
			error(403, { message: 'Cette zone est confiée à quelqu’un d’autre.', code: 'forbidden' });
		}
		if (step === 'release') {
			await prisma.fieldZone.update({ where: { id: zone.id }, data: { assigneeId: null } });
			return { message: 'Zone libérée.' };
		}
		if (step !== 'done' && step !== 'reopen') return fail(400, { message: 'Action inconnue.' });

		await prisma.fieldZone.update({
			where: { id: zone.id },
			data: { doneAt: step === 'done' ? new Date() : null }
		});
		return { message: step === 'done' ? 'Zone faite.' : 'Zone rouverte.' };
	},

	/* Les positions ne vont pas au journal d'audit : il les garderait apres le jour meme. */
	checkIn: async ({ request, locals }) => {
		const form = await request.formData();
		const { user, team, isMember } = await teamFor(locals, readText(form, 'teamId'));
		if (!isMember) return fail(403, { message: 'Il faut être dans l’équipe pour pointer.' });

		const activity = readText(form, 'activity').slice(0, TEXT_MAX);
		const point = parsePoint(form);
		if (activity === '') return fail(400, { message: 'Dites ce que vous faites.' });
		if (!point) return fail(400, { message: 'Indiquez où vous êtes : GPS ou carte.' });

		const data = { activity, ...point, at: new Date() };
		await prisma.fieldCheckin.upsert({
			where: { teamId_userId: { teamId: team.id, userId: user.id } },
			create: { teamId: team.id, userId: user.id, ...data },
			update: data
		});
		return { message: 'Votre équipe voit où vous êtes.' };
	},

	checkOut: async ({ request, locals }) => {
		const { user, team } = await teamFor(locals, readText(await request.formData(), 'teamId'));
		await prisma.fieldCheckin.deleteMany({ where: { teamId: team.id, userId: user.id } });
		return { message: 'Position effacée.' };
	}
};
