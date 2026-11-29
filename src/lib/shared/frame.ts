/** Au-dela, le message n'est pas une hauteur de formulaire. */
const MAX_HEIGHT = 20_000;

/**
 * La hauteur annoncee par une page encadree (Openforms et HelloAsso postent
 * tous deux `{ height }`), ou `null` si le message dit autre chose.
 */
export function frameHeight(data: unknown): number | null {
	const height = (data as { height?: unknown } | null | undefined)?.height;
	if (typeof height !== 'number' || !(height > 0) || height > MAX_HEIGHT) return null;
	return Math.ceil(height);
}
