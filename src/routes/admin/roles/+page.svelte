<script lang="ts">
	import { enhance } from '$app/forms';
	import { closeAfter } from '$components/admin/enhance';
	import Dialog from '$components/admin/Dialog.svelte';
	import Flash from '$components/admin/Flash.svelte';
	import PageHeader from '$components/admin/PageHeader.svelte';
	import type { ActionData, PageData } from './$types';

	let { data, form }: { data: PageData; form: ActionData } = $props();

	let deleteTarget: { id: string; name: string } | null = $state(null);
	let deleteForm: HTMLFormElement | undefined = $state();
</script>

<svelte:head><title>Rôles, back-office</title></svelte:head>

<PageHeader
	title="Rôles"
	description="Un rôle est un paquet de permissions. Ouvrez un rôle pour voir et changer ce qu'il autorise."
/>

<Flash message={form?.message} />

<details class="mb-6">
	<summary class="btn btn-primary list-none">Nouveau rôle</summary>
	<form
		method="POST"
		action="?/create"
		use:enhance
		class="section-card mt-3 flex flex-wrap items-end gap-3 p-5"
	>
		<label class="field w-full sm:w-64">
			<span class="field-label">Nom</span>
			<input
				name="name"
				required
				minlength="3"
				placeholder="Bénévole région Sud"
				class="input"
			/>
		</label>
		<label class="field w-full sm:w-auto sm:flex-1">
			<span class="field-label">Description</span>
			<input name="description" class="input" />
		</label>
		<button type="submit" class="btn btn-primary">Créer</button>
	</form>
</details>

<div class="flex flex-col gap-3">
	{#each data.roles as role (role.id)}
		<!-- Un role vide vient d'etre cree : il s'ouvre pour recevoir ses permissions. -->
		<details class="section-card" open={role.permissions.length === 0}>
			<summary class="min-h-14 cursor-pointer px-5 py-3">
				<h2 class="inline text-base font-semibold">{role.name}</h2>
				<span class="text-muted block text-sm">
					{role.userCount} compte(s), {role.permissions.length} permission(s){role.isSystem
						? ', rôle système'
						: ''}
				</span>
			</summary>

			<!-- `reset: false` : le reset du formulaire decocherait les cases enregistrees. -->
			<form
				method="POST"
				action="?/update"
				use:enhance={() =>
					({ update }) =>
						update({ reset: false })}
				class="border-ink/10 flex flex-col gap-5 border-t p-5"
			>
				<input type="hidden" name="id" value={role.id} />

				<div class="grid gap-4 sm:grid-cols-2">
					<label class="field">
						<span class="field-label">Nom</span>
						<input name="name" value={role.name} class="input" />
					</label>
					<label class="field">
						<span class="field-label">Description</span>
						<input name="description" value={role.description ?? ''} class="input" />
					</label>
				</div>

				{#each data.groups as group (group.group)}
					<fieldset class="border-ink/10 min-w-0 border-t pt-3">
						<legend class="pr-2 text-sm font-semibold">{group.group}</legend>
						<div class="grid gap-x-6 gap-y-1 sm:grid-cols-2">
							{#each group.permissions as permission (permission.key)}
								<label class="flex min-h-11 items-start gap-2.5 py-1.5">
									<input
										type="checkbox"
										name="perm:{permission.key}"
										checked={role.permissions.includes(permission.key)}
										class="accent-ink mt-0.5 h-5 w-5 shrink-0"
									/>
									<span class="text-sm">
										<span class="font-medium">{permission.label}</span>
										{#if permission.sensitive}
											<span class="badge badge-warning ml-1">sensible</span>
										{/if}
										<span class="text-muted block text-xs">{permission.description}</span>
									</span>
								</label>
							{/each}
						</div>
					</fieldset>
				{/each}

				<div class="flex flex-wrap items-center justify-between gap-3">
					<button type="submit" class="btn btn-primary">Enregistrer</button>
					{#if !role.isSystem}
						<button
							type="button"
							onclick={() => (deleteTarget = { id: role.id, name: role.name })}
							class="btn btn-danger"
						>
							Supprimer ce rôle
						</button>
					{/if}
				</div>
			</form>
		</details>
	{/each}
</div>

<form
	bind:this={deleteForm}
	method="POST"
	action="?/delete"
	use:enhance={closeAfter(() => (deleteTarget = null))}
	class="hidden"
>
	<input type="hidden" name="id" value={deleteTarget?.id ?? ''} />
</form>

<Dialog
	open={deleteTarget !== null}
	title="Supprimer ce rôle ?"
	onClose={() => (deleteTarget = null)}
>
	<p>
		« {deleteTarget?.name} » sera supprimé. Les comptes qui le portent doivent d'abord recevoir un autre
		rôle.
	</p>
	{#snippet footer()}
		<div class="flex flex-wrap justify-end gap-2">
			<button type="button" onclick={() => (deleteTarget = null)} class="btn btn-ghost">
				Annuler
			</button>
			<button type="button" onclick={() => deleteForm?.requestSubmit()} class="btn btn-danger">
				Supprimer
			</button>
		</div>
	{/snippet}
</Dialog>
