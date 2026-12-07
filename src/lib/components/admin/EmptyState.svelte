<script lang="ts">
	import type { Snippet } from 'svelte';
	import { EmptyState } from '@kotbo/ui';

	interface Props {
		title: string;
		description?: string;
		action?: Snippet;
	}

	let { title, description, action }: Props = $props();
</script>

<div class="section-card">
	<EmptyState icon="inbox" {title} {description} {action} />
</div>
