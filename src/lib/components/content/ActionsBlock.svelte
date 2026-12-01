<script lang="ts">
	import { SPACING_KEYS, SURFACE_KEYS } from '$lib/shared/content/blocks/common';
	import Buttons from './Buttons.svelte';
	import { getContentContext } from './context';
	import { sectionReader } from './read';
	import Section from './Section.svelte';
	import { mutedClass } from './surfaces';

	interface Props {
		id: string;
		data: Readonly<Record<string, unknown>>;
	}

	let { id, data }: Props = $props();

	const page = getContentContext();
	const read = $derived(sectionReader(data, page.tokens));

	const surface = $derived(read.choice('surface', SURFACE_KEYS, 'cream'));
	const spacing = $derived(read.choice('spacing', SPACING_KEYS, 'ample'));

	const title = $derived(read.text('title'));
	const intro = $derived(read.text('intro'));
	const items = $derived(read.list('items'));

	const GRID: Record<number, string> = {
		1: '',
		2: 'md:grid-cols-2',
		3: 'lg:grid-cols-3',
		4: 'sm:grid-cols-2 lg:grid-cols-4'
	};

	function buttons(item: Readonly<Record<string, unknown>>) {
		return [
			{ label: item.label, href: item.href, variant: item.variant },
			{ label: item.secondLabel, href: item.secondHref, variant: 'ghost' }
		];
	}
</script>

<Section {surface} {spacing} labelledby={title ? id : undefined}>
	{#if title}<h2 {id} class="max-w-3xl" data-field="title">{title}</h2>{/if}
	{#if intro}
		<p class="measure mt-6 text-lg leading-relaxed {mutedClass(surface)}" data-field="intro">
			{intro}
		</p>
	{/if}

	<ul class="grid gap-6 {title || intro ? 'mt-14' : ''} {GRID[items.length] ?? GRID[3]}">
		{#each items as item, index (index)}
			<li
				class="flex flex-col justify-between p-7 sm:p-8 {surface === 'ink'
					? 'rounded-block border border-white/12 bg-white/[0.04]'
					: 'block-card'}"
			>
				<div>
					{#if read.itemText(item, 'eyebrow')}
						<p
							class="text-sm font-semibold tracking-wide uppercase {surface === 'ink'
								? 'text-coral'
								: 'text-coral-ink'}"
							data-field="items.{index}.eyebrow"
						>{read.itemText(item, 'eyebrow')}</p>
					{/if}
					<h3 class="mt-3 text-2xl" data-field="items.{index}.title">{read.itemText(item, 'title')}</h3>
					<p
						class="mt-4 leading-relaxed {mutedClass(surface)}"
						data-field="items.{index}.body"
					>{read.itemText(item, 'body')}</p>
				</div>
				<Buttons items={buttons(item)} {surface} size="md" />
			</li>
		{/each}
	</ul>
</Section>
