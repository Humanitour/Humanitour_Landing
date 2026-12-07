<script lang="ts">
	import type { Snippet } from 'svelte';
	import { SectionCard } from '@kotbo/ui';

	interface Props {
		title?: string;
		description?: string;
		children: Snippet;
		footer?: Snippet;
	}

	let { title, description, children, footer }: Props = $props();
</script>

<SectionCard {title} {description} flush>
	<div class="p-5">{@render children()}</div>
	{#if footer}
		<footer class="border-ink/10 bg-cream/60 border-t px-5 py-3">{@render footer()}</footer>
	{/if}
</SectionCard>
