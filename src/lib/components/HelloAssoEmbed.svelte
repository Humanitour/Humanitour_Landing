<script lang="ts">
	import { LINKS } from '$lib/shared/site';
	import ResizingFrame from './ResizingFrame.svelte';
</script>

<!--
	Cadre direct, sans clic prealable : HelloAsso depose ses cookies des
	l'ouverture de la page (derogation d'AGENTS.md section 6).
-->
<ResizingFrame
	src="{LINKS.helloasso.href}/widget"
	title="Collecte pour le premier institut de sondage citoyen, sur HelloAsso"
	directUrl={LINKS.helloasso.href}
	allow="payment 'self' https://paymenthub.helloassopay.com https://helloasso.com"
/>
