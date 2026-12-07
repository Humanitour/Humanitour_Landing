<script lang="ts">
	import { enhance } from '$app/forms';
	import Flash from '$components/admin/Flash.svelte';
	import PageHeader from '$components/admin/PageHeader.svelte';
	import Panel from '$components/admin/Panel.svelte';
	import Table from '$components/admin/Table.svelte';
	import { formatDate } from '$lib/shared/format';
	import { can } from '$lib/shared/permissions';
	import type { ActionData, PageData } from './$types';

	let { data, form }: { data: PageData; form: ActionData } = $props();

	const manager = $derived(can(data.user, 'user.manage'));
</script>

<svelte:head><title>Équipe, back-office</title></svelte:head>

<PageHeader
	title="Équipe"
	description="Il n'y a pas d'inscription publique : on rejoint la plateforme par invitation."
/>

<Flash message={form?.message}>
	{#if form?.invitationUrl}
		<p class="mt-2 text-xs">Lien d'invitation, valable sept jours :</p>
		<code class="bg-paper mt-1 block rounded px-2 py-1.5 text-xs break-all select-all">
			{form.invitationUrl}
		</code>
	{/if}
</Flash>

<div class="flex flex-col gap-6">
	{#if manager}
		<Panel
			title="Inviter un membre"
			description="Le lien est affiché une seule fois. Aucun courriel n'est envoyé : transmettez-le par le canal que vous jugez sûr."
		>
			<form method="POST" action="?/invite" use:enhance class="flex flex-wrap items-end gap-3">
				<label class="field w-full sm:w-auto sm:flex-1">
					<span class="field-label">Adresse électronique</span>
					<input type="email" name="email" required class="input" />
				</label>
				<label class="field w-full sm:w-56">
					<span class="field-label">Rôle</span>
					<select name="roleId" class="input">
						{#each data.roles as role (role.id)}
							<option value={role.id}>{role.name}</option>
						{/each}
					</select>
				</label>
				<button type="submit" class="btn btn-primary">Inviter</button>
			</form>
		</Panel>
	{/if}

	{#if data.invitations.length > 0}
		<Panel title="Invitations en attente">
			<ul class="divide-ink/10 divide-y">
				{#each data.invitations as invitation (invitation.id)}
					<li class="flex flex-wrap items-center justify-between gap-3 py-2 first:pt-0 last:pb-0">
						<div class="min-w-0">
							<p class="text-sm font-medium break-all">{invitation.email}</p>
							<p class="text-muted text-xs">
								{invitation.role.name}, expire le {formatDate(invitation.expiresAt)}
							</p>
						</div>
						{#if manager}
							<form method="POST" action="?/revokeInvitation" use:enhance>
								<input type="hidden" name="id" value={invitation.id} />
								<button
									type="submit"
									class="btn btn-danger btn-sm"
									aria-label="Révoquer l'invitation de {invitation.email}"
								>
									Révoquer
								</button>
							</form>
						{/if}
					</li>
				{/each}
			</ul>
		</Panel>
	{/if}

	<section aria-labelledby="comptes">
		<h2 id="comptes" class="mb-3 text-base font-semibold">Comptes</h2>
		<Table empty={data.users.length === 0} emptyTitle="Aucun compte" minWidth="44rem">
			{#snippet head()}
				<th scope="col">Membre</th>
				<th scope="col">Rôle</th>
				<th scope="col">Dernière connexion</th>
				<th scope="col">État</th>
				{#if manager}
					<th scope="col" class="text-right">Actions</th>
				{/if}
			{/snippet}
			{#snippet body()}
				{#each data.users as member (member.id)}
					<tr>
						<td>
							<p class="font-medium">{member.displayName}</p>
							<p class="text-muted text-xs">{member.email}</p>
						</td>
						<td>
							{#if manager}
								<!-- `reset: false` : le reset du formulaire ramenerait l'ancien role a l'ecran. -->
								<form
									method="POST"
									action="?/setRole"
									use:enhance={() =>
										({ update }) =>
											update({ reset: false })}
									class="flex gap-2"
								>
									<input type="hidden" name="id" value={member.id} />
									<select
										name="roleId"
										class="input w-44"
										aria-label="Rôle de {member.displayName}"
										onchange={(event) => event.currentTarget.form?.requestSubmit()}
									>
										{#each data.roles as role (role.id)}
											<option value={role.id} selected={role.id === member.role.id}>
												{role.name}
											</option>
										{/each}
									</select>
									<noscript>
										<button type="submit" class="btn btn-tonal btn-sm">Changer</button>
									</noscript>
								</form>
							{:else}
								{member.role.name}
							{/if}
						</td>
						<td class="text-muted">
							{member.lastLoginAt ? formatDate(member.lastLoginAt) : 'jamais'}
						</td>
						<td>
							<span class="badge {member.isActive ? 'badge-success' : 'badge-neutral'}">
								{member.isActive ? 'Actif' : 'Désactivé'}
							</span>
						</td>
						{#if manager}
							<td>
								{#if member.id !== data.user.id}
									<div class="flex flex-wrap items-start justify-end gap-2">
										<form method="POST" action="?/toggleActive" use:enhance>
											<input type="hidden" name="id" value={member.id} />
											<button type="submit" class="btn btn-tonal btn-sm">
												{member.isActive ? 'Désactiver' : 'Réactiver'}
											</button>
										</form>
										<details class="text-right">
											<summary class="btn btn-ghost btn-sm list-none">Supprimer</summary>
											<form method="POST" action="?/deleteAccount" use:enhance class="mt-2">
												<input type="hidden" name="id" value={member.id} />
												<button type="submit" class="btn btn-danger btn-sm">
													Supprimer le compte
												</button>
											</form>
										</details>
									</div>
								{:else}
									<p class="text-muted text-right text-xs">Votre compte</p>
								{/if}
							</td>
						{/if}
					</tr>
				{/each}
			{/snippet}
		</Table>
	</section>
</div>
