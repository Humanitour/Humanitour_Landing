import { pageBlocks } from '$lib/server/content/queries';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async () => ({ blocks: await pageBlocks('PARTICIPATE') });
