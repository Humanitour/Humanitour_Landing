<script lang="ts">
	import type { Snippet } from 'svelte';
	import { Callout } from '@kotbo/ui';

	interface Props {
		message?: string | null;
		children?: Snippet;
	}

	let { message, children }: Props = $props();
</script>

<!-- Retour d'action de formulaire ; `children` porte le complement propre a une page. -->
{#if message}
	<Callout class="mb-5">
		<p>{message}</p>
		{@render children?.()}
	</Callout>
{/if}
