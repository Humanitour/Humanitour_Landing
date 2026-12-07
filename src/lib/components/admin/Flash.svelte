<script lang="ts">
	import type { Snippet } from 'svelte';
	import { page } from '$app/state';
	import { Callout } from '@kotbo/ui';

	interface Props {
		message?: string | null;
		children?: Snippet;
	}

	let { message, children }: Props = $props();
</script>

<!-- Retour d'action de formulaire ; `fail()` pose un statut 4xx, avec ou sans JavaScript. -->
{#if message}
	<Callout variant={page.status >= 400 ? 'danger' : undefined} class="mb-5">
		<p>{message}</p>
		{@render children?.()}
	</Callout>
{/if}
