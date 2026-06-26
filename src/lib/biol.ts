import { toast } from "sonner";

/**
 * Affiche un toast « +X BIOL » lorsqu'une action récompense l'utilisateur.
 * Ne fait rien si aucun jeton n'a été gagné (action plafonnée ou inconnue).
 */
export function notifyBiolEarned(earned?: number | null, label?: string) {
  if (!earned || earned <= 0) return;
  toast.success(`+${earned} BIOL`, {
    description: label || "Récompense ajoutée à votre solde",
    icon: "🪙",
  });
}
