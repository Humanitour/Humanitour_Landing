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
	const field = 'border-ink/20 bg-paper rounded-field border px-3 py-2 min-h-11';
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
			<label class="flex min-w-56 flex-1 flex-col gap-1.5">
				<span class="text-sm font-semibold">Adresse de départ</span>
				<input name="from" required placeholder="/a" value={values?.from ?? ''} class={field} />
			</label>
			<label class="flex min-w-56 flex-1 flex-col gap-1.5">
				<span class="text-sm font-semibold">Adresse d’arrivée</span>
				<input name="to" required placeholder="/b" value={values?.to ?? ''} class={field} />
			</label>
			<label class="flex flex-col gap-1.5">
				<span class="text-sm font-semibold">Type</span>
				<select name="kind" class={field}>
					{#each data.kinds as kind (kind.value)}
						<option value={kind.value} selected={kind.value === values?.kind}>{kind.label}</option>
					{/each}
				</select>
			</label>
			<button
				type="submit"
				class="bg-ink text-paper press rounded-pill px-5 py-2.5 text-sm font-semibold min-h-11 inline-flex items-center justify-center"
			>
				Ajouter
			</button>
		</form>
	</Panel>

	<Table empty={data.rules.length === 0} emptyTitle="Aucune règle">
		{#snippet head()}
			<th scope="col" class="px-3 py-2 font-semibold">Départ</th>
			<th scope="col" class="px-3 py-2 font-semibold">Arrivée</th>
			<th scope="col" class="px-3 py-2 font-semibold">Type</th>
			<th scope="col" class="px-3 py-2 text-right font-semibold">Action</th>
		{/snippet}
		{#snippet body()}
			{#each data.rules as rule (rule.from)}
				<tr class="border-ink/12 border-b last:border-0">
					<td class="px-3 py-2.5 break-all">
						<a href={rule.from} target="_blank" rel="noopener" class="font-medium underline">
							{rule.from}
						</a>
					</td>
					<td class="px-3 py-2.5 break-all">{rule.to}</td>
					<td class="text-muted px-3 py-2.5 text-xs">{label(rule.kind)}</td>
					<td class="px-3 py-2.5 text-right">
						<form method="POST" action="?/delete" use:enhance>
							<input type="hidden" name="from" value={rule.from} />
							<button
								type="submit"
								aria-label="Supprimer la règle de {rule.from}"
								class="border-ink/25 text-danger bg-paper press rounded-pill border px-3 py-1.5 text-xs min-h-11 inline-flex items-center justify-center"
							>
								Supprimer
							</button>
						</form>
					</td>
				</tr>
			{/each}
		{/snippet}
	</Table>
</div>
