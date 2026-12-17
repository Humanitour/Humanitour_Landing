<script lang="ts">
	import { BANNER_COLORS, type Banner } from '$lib/shared/banners';

	interface Props {
		banner: Banner;
		onClose: () => void;
	}

	let { banner, onClose }: Props = $props();

	const floating = $derived(banner.placement === 'corner');
</script>

<!--
	Une annonce, quel que soit son emplacement : toujours un encart arrondi. En
	haut et en bas il suit la largeur du contenu. Jamais colle en haut : l en-tete
	flottant occupe seul le haut de l ecran au defilement.
-->
<div class={floating ? 'pointer-events-auto' : 'mx-auto w-full max-w-6xl px-4 py-3 sm:px-6'}>
	<aside
		aria-label="Annonce"
		class={[
			'rounded-panel flex items-start gap-2 border py-2 pl-4',
			BANNER_COLORS[banner.color].classes,
			banner.closable ? 'pr-2' : 'pr-4',
			floating && 'shadow-lift'
		]}
	>
		<p class="flex-1 py-2.5 text-xs leading-relaxed sm:text-sm">
			{banner.text}
			{#if banner.linkHref}
				<a
					href={banner.linkHref}
					class="decoration-current/50 hover:decoration-current focus-visible:outline-current ml-1.5 inline-block font-semibold whitespace-nowrap underline underline-offset-4 focus-visible:rounded-xs focus-visible:outline-2 focus-visible:outline-offset-2"
				>
					{banner.linkLabel}
				</a>
			{/if}
		</p>
		{#if banner.closable}
			<button
				type="button"
				onclick={onClose}
				aria-label="Fermer l’annonce"
				class="hover:bg-current/10 focus-visible:outline-current rounded-pill grid size-11 shrink-0 cursor-pointer place-items-center focus-visible:outline-2 focus-visible:-outline-offset-2"
			>
				<svg viewBox="0 0 16 16" class="size-4" aria-hidden="true">
					<path d="M3 3l10 10M13 3L3 13" stroke="currentColor" stroke-width="1.75" />
				</svg>
			</button>
		{/if}
	</aside>
</div>
