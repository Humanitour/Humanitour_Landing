<script lang="ts">
	interface Props {
		status: string;
	}

	let { status }: Props = $props();

	/**
	 * Le statut porte un libelle ET une couleur : la couleur seule ne se lit pas
	 * en niveaux de gris, ni pour une personne daltonienne.
	 *
	 * Le vert et le rouge sont ici des statuts d interface, jamais des opinions
	 * politiques : c est le seul usage que le projet leur autorise.
	 */
	const NEUTRAL = 'badge-neutral';
	const PENDING_STEP = 'badge-warning';
	const DONE = 'badge-success';

	const LABELS: Record<string, { label: string; classes: string }> = {
		DRAFT: { label: 'Brouillon', classes: NEUTRAL },
		SCHEDULED: { label: 'Programmé', classes: PENDING_STEP },
		PUBLISHED: { label: 'Publié', classes: DONE },
		ARCHIVED: { label: 'Archivé', classes: NEUTRAL },
		PENDING: { label: 'En attente', classes: NEUTRAL },
		VALIDATED: { label: 'Vérifié', classes: PENDING_STEP },
		COMMITTED: { label: 'Importé', classes: DONE },
		REJECTED: { label: 'Refusé', classes: 'badge-danger' },
		CONFIRMED: { label: 'Confirmée', classes: DONE },
		UNCONFIRMED: { label: 'À confirmer', classes: PENDING_STEP },
		SENDING: { label: 'Envoi en cours', classes: PENDING_STEP },
		SENT: { label: 'Envoyée', classes: DONE }
	};

	const entry = $derived(LABELS[status] ?? { label: status, classes: NEUTRAL });
</script>

<span class="badge text-xs font-semibold {entry.classes}">
	{entry.label}
</span>
