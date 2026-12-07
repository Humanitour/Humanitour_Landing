<script lang="ts">
	import type { Snippet } from 'svelte';
	import EmptyState from './EmptyState.svelte';

	interface Props {
		empty: boolean;
		emptyTitle: string;
		emptyDescription?: string;
		/** Largeur minimale avant defilement horizontal : depend du nombre de colonnes de chaque page. */
		minWidth?: string;
		head: Snippet;
		body: Snippet;
	}

	let { empty, emptyTitle, emptyDescription, minWidth = '40rem', head, body }: Props = $props();
</script>

{#if empty}
	<EmptyState title={emptyTitle} description={emptyDescription} />
{:else}
	<!-- `relative` : sans lui, un `sr-only` de cellule hors champ elargit toute la page. -->
	<div class="section-card-flush relative overflow-x-auto!">
		<table class="data-table text-sm" style:min-width={minWidth}>
			<thead>
				<tr class="text-left">
					{@render head()}
				</tr>
			</thead>
			<tbody>
				{@render body()}
			</tbody>
		</table>
	</div>
{/if}
