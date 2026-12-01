<script lang="ts">
	import { frameHeight } from '$lib/shared/frame';

	interface Props {
		src: string;
		title: string;
		/** La meme page hors du cadre, si celui-ci reste vide. */
		directUrl: string;
		/** Hauteur tant que la page encadree n'a pas annonce la sienne. */
		initialHeight?: number;
		/** Permissions deleguees au cadre, `payment` pour un paiement. */
		allow?: string;
	}

	let { src, title, directUrl, initialHeight = 750, allow }: Props = $props();

	let frame: HTMLIFrameElement | undefined = $state();
	let announced: number | null = $state(null);

	function onMessage(event: MessageEvent) {
		// Seul le cadre lui-meme peut le redimensionner.
		if (!frame || event.source !== frame.contentWindow) return;
		if (event.data?.type === 'openforms:scroll') {
			frame.scrollIntoView({ block: 'start' });
			return;
		}
		announced = frameHeight(event.data) ?? announced;
	}
</script>

<svelte:window onmessage={onMessage} />

<iframe
	bind:this={frame}
	{src}
	{title}
	{allow}
	class="rounded-panel bg-paper block w-full scroll-mt-24 border-0"
	style:height="{announced ?? initialHeight}px"
></iframe>
<p class="mt-3 text-sm">
	Le formulaire ne s'affiche pas ?
	<a
		href={directUrl}
		target="_blank"
		rel="noopener noreferrer"
		class="underline decoration-2 underline-offset-2"
	>
		L'ouvrir dans un nouvel onglet
	</a>
</p>
