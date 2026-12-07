<script lang="ts">
	let { class: className = '' }: { class?: string } = $props();
</script>

<!-- Les sous-titres sont incrustés dans l'image. -->
<!-- svelte-ignore a11y_media_has_caption -->
<video
	class="rounded-panel bg-ink aspect-video w-full {className}"
	src="/videos/humanitour.mp4"
	poster="/videos/humanitour.jpg"
	aria-label="Vidéo de présentation d’Humanitour, sous-titrée"
	controls
	playsinline
	preload="none"
></video>
