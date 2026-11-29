<script lang="ts">
	import { LINKS } from '$lib/shared/site';
	import ResizingFrame from './ResizingFrame.svelte';
</script>

<!--
	Cadre direct, sans clic prealable : HelloAsso depose donc ses cookies des
	l'ouverture de la page (derogation d'AGENTS.md section 6).
-->
<ResizingFrame
	src="{LINKS.helloasso.href}/widget"
	title="Formulaire de don à Humanitour, sur HelloAsso"
	directUrl={LINKS.helloasso.href}
/>
