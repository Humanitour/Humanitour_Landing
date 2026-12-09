<script lang="ts">
	import { SURVEY_NOTICE } from '$lib/shared/site';
</script>

<!--
	Bandeau d avertissement methodologique en tete des pages publiques.
	Non colle : il reste visible a l arrivee sur le site et laisse l en-tete
	flottant occuper le haut de l ecran au defilement.
-->
<aside
	aria-label="Précision méthodologique"
	class="bg-ink text-paper border-paper/15 border-b"
>
	<div class="mx-auto max-w-6xl px-4 py-2.5 sm:px-6">
		<p class="text-xs leading-relaxed sm:text-sm">
			{SURVEY_NOTICE.text}
			<a
				href={SURVEY_NOTICE.linkHref}
				class="decoration-paper/65 hover:decoration-paper focus-visible:outline-paper ml-1.5 inline-block font-semibold whitespace-nowrap underline underline-offset-4 focus-visible:rounded-xs focus-visible:outline-2 focus-visible:outline-offset-2"
			>
				{SURVEY_NOTICE.linkLabel}
			</a>
		</p>
	</div>
</aside>
