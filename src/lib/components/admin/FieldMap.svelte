<script lang="ts">
	import 'leaflet/dist/leaflet.css';
	import { onMount } from 'svelte';
	import type * as Leaflet from 'leaflet';
	import type { Point } from '$lib/shared/field';

	/**
	 * Fond Plan IGN (Geoplateforme, sans cle). La carte n'est jamais la seule
	 * lecture : zones et positions sont aussi listees en texte a cote.
	 */
	export interface Mark extends Point {
		readonly kind: 'todo' | 'done' | 'person';
		readonly title: string;
	}

	interface Props {
		marks: Mark[];
		picked: Point | null;
		/** Point a amener au centre, choisi dans les listes. */
		focus: Point | null;
		onPick: (point: Point) => void;
	}

	let { marks, picked, focus, onPick }: Props = $props();

	const TILES =
		'https://data.geopf.fr/wmts?SERVICE=WMTS&REQUEST=GetTile&VERSION=1.0.0' +
		'&LAYER=GEOGRAPHICALGRIDSYSTEMS.PLANIGNV2&STYLE=normal&TILEMATRIXSET=PM' +
		'&TILEMATRIX={z}&TILEROW={y}&TILECOL={x}&FORMAT=image/png';

	const STYLE = {
		todo: { radius: 9, color: '#000', weight: 3, fillColor: '#fff', fillOpacity: 1 },
		done: { radius: 9, color: '#000', weight: 3, fillColor: '#000', fillOpacity: 1 },
		person: { radius: 11, color: '#000', weight: 2, fillColor: '#ff5757', fillOpacity: 1 }
	} as const;

	let node: HTMLDivElement;
	let leaflet = $state.raw<typeof Leaflet | null>(null);
	let failed = $state(false);
	let map: Leaflet.Map;
	let layer: Leaflet.LayerGroup;

	/** Point vise au centre : le clavier deplace la carte mais ne clique pas dedans. */
	function pickCenter() {
		const { lat, lng } = map.getCenter().wrap();
		onPick({ lat, lng });
	}

	onMount(() => {
		let gone = false;
		import('leaflet')
			.then((module) => {
				if (gone) return;
				map = module.map(node).setView([46.6, 2.4], 5);
				module.tileLayer(TILES, { maxZoom: 19, attribution: '© IGN, Géoplateforme' }).addTo(map);
				layer = module.layerGroup().addTo(map);
				map.on('click', (event) => {
					const { lat, lng } = event.latlng.wrap();
					onPick({ lat, lng });
				});
				if (marks.length > 0) {
					map.fitBounds(
						marks.map((mark): [number, number] => [mark.lat, mark.lng]),
						{ padding: [40, 40], maxZoom: 14 }
					);
				}
				leaflet = module;
			})
			.catch(() => (failed = true));
		return () => {
			gone = true;
			map?.remove();
		};
	});

	$effect(() => {
		if (!leaflet) return;
		layer.clearLayers();
		for (const mark of marks) {
			// `textContent` : une infobulle Leaflet interprete une chaine comme du HTML.
			const label = document.createElement('span');
			label.textContent = mark.title;
			leaflet
				.circleMarker([mark.lat, mark.lng], { ...STYLE[mark.kind], bubblingMouseEvents: false })
				.bindTooltip(label)
				.addTo(layer);
		}
		if (picked) {
			leaflet
				.circleMarker([picked.lat, picked.lng], {
					radius: 16,
					color: '#000',
					weight: 3,
					dashArray: '4 5',
					fill: false,
					interactive: false
				})
				.addTo(layer);
		}
	});

	$effect(() => {
		if (leaflet && focus) map.setView([focus.lat, focus.lng], Math.max(map.getZoom(), 14));
	});
</script>

{#if failed}
	<p role="alert" class="text-danger text-sm">
		La carte n’a pas pu se charger. Les listes restent utilisables ; rechargez la page pour
		réessayer.
	</p>
{/if}
<div
	bind:this={node}
	role="application"
	aria-label="Carte du terrain. Flèches pour déplacer, plus et moins pour zoomer."
	class="rounded-panel border-ink/12 relative z-0 h-[45vh] min-h-72 w-full border lg:h-[65vh]"
></div>
<button type="button" class="btn btn-ghost mt-1" onclick={pickCenter} disabled={!leaflet}>
	Choisir le centre de la carte
</button>
