<script lang="ts">
	import type { Snippet } from 'svelte';
	import { Modal } from '@kotbo/ui';

	interface Props {
		open: boolean;
		title: string;
		onClose: () => void;
		children: Snippet;
		footer?: Snippet;
	}

	let { open, title, onClose, children, footer }: Props = $props();
</script>

<Modal {open} {title} {onClose} {children} {footer} size="sm" />
