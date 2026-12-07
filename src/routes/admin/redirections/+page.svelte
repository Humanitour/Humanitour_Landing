<script lang="ts">
	import { enhance } from '$app/forms';
	import Flash from '$components/admin/Flash.svelte';
	import PageHeader from '$components/admin/PageHeader.svelte';
	import Panel from '$components/admin/Panel.svelte';
	import Table from '$components/admin/Table.svelte';
	import type { ActionData, PageData } from './$types';

	let { data, form }: { data: PageData; form: ActionData } = $props();

	const values = $derived(form && 'values' in form ? form.values : undefined);
	const label = (kind: string) => data.kinds.find((entry) => entry.value === kind)?.label;
</script>

<svelte:head><title>Redirections, back-office</title></svelte:head>

<PageHeader
	title="Redirections"
	description="Envoyer une adresse vers une autre, ou servir la même page sous deux adresses."
/>

<Flash message={form?.message} />

<div class="flex flex-col gap-6">
	<Panel
		title="Nouvelle règle"
		description="« Temporaire » en cas de doute : un navigateur garde une redirection définitive en mémoire, même après sa suppression ici. Une règle prend la place de la page qui existait à l’adresse de départ."
	>
		<form method="POST" action="?/create" use:enhance class="flex flex-wrap items-end gap-3">
			<label class="field w-full sm:w-auto sm:flex-1">
				<span class="field-label">Adresse de départ</span>
				<input name="from" required placeholder="/a" value={values?.from ?? ''} class="input" />
			</label>
			<label class="field w-full sm:w-auto sm:flex-1">
				<span class="field-label">Adresse d’arrivée</span>
				<input name="to" required placeholder="/b" value={values?.to ?? ''} class="input" />
			</label>
			<label class="field w-full sm:w-56">
				<span class="field-label">Type</span>
				<select name="kind" class="input">
					{#each data.kinds as kind (kind.value)}
						<option value={kind.value} selected={kind.value === values?.kind}>{kind.label}</option>
					{/each}
				</select>
			</label>
			<button type="submit" class="btn btn-primary">Ajouter</button>
		</form>
	</Panel>

	<Table
		empty={data.rules.length === 0}
		emptyTitle="Aucune règle"
		emptyDescription="Ajoutez la première avec le formulaire ci-dessus."
	>
		{#snippet head()}
			<th scope="col">Départ</th>
			<th scope="col">Arrivée</th>
			<th scope="col">Type</th>
			<th scope="col" class="text-right">Action</th>
		{/snippet}
		{#snippet body()}
			{#each data.rules as rule (rule.from)}
				<tr>
					<td class="break-all">
						<a href={rule.from} target="_blank" rel="noopener" class="font-medium underline">
							{rule.from}
						</a>
					</td>
					<td class="break-all">{rule.to}</td>
					<td class="text-muted">{label(rule.kind)}</td>
					<td class="text-right">
						<details>
							<summary
								class="btn btn-ghost btn-sm list-none"
								aria-label="Supprimer la règle de {rule.from}"
							>
								Supprimer
							</summary>
							<form method="POST" action="?/delete" use:enhance class="mt-2">
								<input type="hidden" name="from" value={rule.from} />
								<button type="submit" class="btn btn-danger btn-sm">Confirmer</button>
							</form>
						</details>
					</td>
				</tr>
			{/each}
		{/snippet}
	</Table>
</div>
