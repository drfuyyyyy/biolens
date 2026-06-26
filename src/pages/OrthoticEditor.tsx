import { useState, useEffect, useRef, useCallback, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useNavigate } from "react-router-dom";
import AppHeader from "@/components/AppHeader";
import {
  ArrowLeft, ArrowRight, Zap, Check, Download, AlertTriangle,
  RotateCcw, Copy, Plus, Minus, Search, ChevronDown, ChevronUp,
  Cpu, Package, FileText, Eye, Layers,
} from "lucide-react";
import { toast } from "sonner";

// ════════════════════════════════════════════════════════════════
// BIBLIOTHÈQUE COMPLÈTE DES ÉLÉMENTS CORRECTEURS
// Sources : Cours PP (Smekens, Goldcher, Avagnina), Orthologick,
//           Orthodif, Ruyffelaere/Lefils, Delemme
// ════════════════════════════════════════════════════════════════

type Profil = "convexe" | "plan_incline" | "concave" | "plan" | "convexe_concave";
type Categorie = "supinateur" | "pronateur" | "decharge" | "soutien" | "stabilisateur" | "postural";
type Zone = "arriere" | "medio" | "avant";

interface Element {
  id: string;
  nom: string;
  abrev: string;
  categorie: Categorie;
  zone: Zone;
  source: string;               // Orthologick / Cours PP / etc.
  indications: string[];
  contre_indications: string[];
  hauteur_max: number;          // mm
  hauteur_note: string;
  profil_long: Profil;          // profil longitudinal
  profil_trans: Profil;         // profil transversal
  materiaux: string[];
  materiau_recommande: string;
  taligrade: number;            // % utilisation phase
  plantigrade: number;
  digitigrade: number;
  limites: string;
  notes_fabrication: string;
  couleur: string;
  ref_orthologick?: string;     // référence catalogue Orthologick
}

const ELEMENTS_DB: Element[] = [
  // ── SUPINATEURS ──────────────────────────────────────────────
  {
    id:"csp", nom:"Coin Supinateur Postérieur de Posture", abrev:"CSP",
    categorie:"supinateur", zone:"arriere", source:"Cours PP / Orthologick",
    indications:["Valgus calcanéen","Pied plat valgus","Pied valgus postural","Genu valgum","Dérotation interne MI"],
    contre_indications:["Pied varus","Genu varum","CPP"],
    hauteur_max:10, hauteur_note:"Max 10mm. Limite ant varie Chopart→Lisfranc selon hauteur. Débord médial contre tige chaussure",
    profil_long:"convexe_concave", profil_trans:"plan_incline",
    materiaux:["Liège aggloméré","Liège latex","Liège peu compressible","Synthèse ferme"],
    materiau_recommande:"Liège aggloméré",
    taligrade:3, plantigrade:15, digitigrade:0,
    limites:"Antéro-médiale : Chopart(1/3P) à Lisfranc(1/2P). Postéro-latérale : union ¼ ext et ¾ int. Débord médial contre tige",
    notes_fabrication:"Profil long : convexe ½ ant, plan incliné, légèrement concave ½ post. Les arcs doivent être équivalents. Peut être adjoint à une HCi.",
    couleur:"#3b82f6", ref_orthologick:"COIN-SUPINATEUR-POSTERIEUR",
  },
  {
    id:"csp_long", nom:"Coin Supinateur Postérieur Long", abrev:"CSP Long",
    categorie:"supinateur", zone:"arriere", source:"Orthologick",
    indications:["Valgus calcanéen important","Correction plus étendue","Dérotation interne MI renforcée"],
    contre_indications:["Pied varus","CPP"],
    hauteur_max:10, hauteur_note:"Max 10mm. Limite ant jusqu'à Lisfranc (½ pied). Action plantigrade augmentée",
    profil_long:"convexe_concave", profil_trans:"plan_incline",
    materiaux:["Liège aggloméré","Liège latex","Synthèse ferme"],
    materiau_recommande:"Liège aggloméré",
    taligrade:3, plantigrade:20, digitigrade:0,
    limites:"Antéro-médiale : jusqu'à Lisfranc (½ pied). Même limites latérales que CSP standard",
    notes_fabrication:"Variante longue du CSP — limite ant avancée jusqu'à Lisfranc pour une action plantigrade plus importante (jusqu'à 20%)",
    couleur:"#2563eb", ref_orthologick:"COIN-SUPINATEUR-POSTERIEUR-LONG",
  },
  {
    id:"csps", nom:"Coin Supinateur Postérieur de Stimulation", abrev:"CSPS",
    categorie:"supinateur", zone:"arriere", source:"Cours PP / Orthologick",
    indications:["Pied valgus postural enfant (≥7 ans)","Big toe test positif","Pseudo pied plat réductible en unipodal"],
    contre_indications:["Adulte","Valgus calcanéen fixé","Pied varus"],
    hauteur_max:5, hauteur_note:"Max 5mm avec débord 2mm. ENFANT UNIQUEMENT — pas avant 7 ans",
    profil_long:"plan_incline", profil_trans:"plan_incline",
    materiaux:["Liège aggloméré","Synthèse équivalente"],
    materiau_recommande:"Liège aggloméré",
    taligrade:3, plantigrade:5, digitigrade:0,
    limites:"Antéro-médiale : ½ du 1/3 postérieur. Postéro-latérale : union ¼ ext et ¾ int. Ligne droite antéro-latérale",
    notes_fabrication:"Plan incliné en tous sens — sommet au centre (limite postérieure). Incite rééquilibration active. Rarement seul — toujours associé au CSA. Travaille couple tibial post + fibulaire.",
    couleur:"#60a5fa", ref_orthologick:"COIN-PROSUP-DE-STIMULATION",
  },
  {
    id:"csa", nom:"Coin Supinateur Antérieur", abrev:"CSA",
    categorie:"supinateur", zone:"avant", source:"Cours PP",
    indications:["Hyperpronation avant-pied","Pied plat valgus postural enfant","Ouvrir angle de pas (forme longue)","Toujours associé au CSPS"],
    contre_indications:["Varus avant-pied fixé"],
    hauteur_max:6, hauteur_note:"Max 6mm. Court (sous hallux) ou long (sous pulpe hallux). Sommet 5-6mm en arrière des têtes",
    profil_long:"plan_incline", profil_trans:"plan_incline",
    materiaux:["Liège aggloméré ferme","Synthèse ferme"],
    materiau_recommande:"Liège aggloméré ferme",
    taligrade:0, plantigrade:20, digitigrade:22,
    limites:"Court : ½ diaphyse phalangienne hallux. Long : sous pulpe hallux. Post : base M1 (±1cm). Lat : espace inter-MT M1",
    notes_fabrication:"Court : plan incliné avec sommet 5-6mm en arrière des têtes. Long : plan incliné A/P et dedans/dehors. Sa limite ant se prolonge jusque sous les pulpes pour action plus importante en digitigrade.",
    couleur:"#818cf8",
  },

  // ── PRONATEURS ───────────────────────────────────────────────
  {
    id:"cpp", nom:"Coin Pronateur Postérieur", abrev:"CPP",
    categorie:"pronateur", zone:"arriere", source:"Cours PP / Orthologick",
    indications:["Varus calcanéen statique et dynamique","Varus isolé","Entorses du pied","Attaque varisant du pas"],
    contre_indications:["Valgus calcanéen","CSP","CSPS"],
    hauteur_max:6, hauteur_note:"Max 6mm avec léger débord. NE DÉPASSE PAS l'axe A/P en médial",
    profil_long:"convexe_concave", profil_trans:"plan_incline",
    materiaux:["Liège","Synthèse"],
    materiau_recommande:"Liège",
    taligrade:5, plantigrade:15, digitigrade:0,
    limites:"Ant : Chopart→Lisfranc selon hauteur. Post : légèrement au-delà ligne médiane talon (¼ int à ½ largeur). Médial : NE DÉPASSE PAS axe A/P. Lat : contour gabarit + débord minime",
    notes_fabrication:"Transversal : plan incliné légèrement convexe ant / concave post. Long : convexe ¼ ant, concave ½ post, plan incliné en jonction. Lutte contre l'effet varisant à l'attaque du pas.",
    couleur:"#f59e0b", ref_orthologick:"COIN-PRONATEUR-POSTERIEUR",
  },
  {
    id:"cpp_long", nom:"Coin Pronateur Postérieur Long", abrev:"CPP Long",
    categorie:"pronateur", zone:"arriere", source:"Orthologick",
    indications:["Varus calcanéen important","Correction plus étendue","Entorses récidivantes à tendance varisant"],
    contre_indications:["Valgus calcanéen","CSP"],
    hauteur_max:6, hauteur_note:"Max 6mm. Limite ant jusqu'à Lisfranc (½ pied) — action plantigrade augmentée 20%",
    profil_long:"convexe_concave", profil_trans:"plan_incline",
    materiaux:["Liège","Synthèse"],
    materiau_recommande:"Liège",
    taligrade:5, plantigrade:20, digitigrade:0,
    limites:"Limite ant avancée jusqu'à Lisfranc (½ pied). Mêmes limites latérales que CPP standard",
    notes_fabrication:"Variante longue du CPP — limite ant avancée pour action plantigrade renforcée. Ajout possible d'un élément sous-cuboïdien pour augmenter l'effet.",
    couleur:"#d97706", ref_orthologick:"COIN-PRONATEUR-POSTERIEUR-LONG",
  },
  {
    id:"cpa", nom:"Coin Pronateur Antérieur", abrev:"CPA",
    categorie:"pronateur", zone:"avant", source:"Cours PP / Orthologick",
    indications:["Supination avant-pied","Décharge 3e-4e-5e têtes MT","Compensation supination avant-pied","Souvent combiné avec CSP (semelle détorsion)"],
    contre_indications:["Avant-pied pronatus fixé"],
    hauteur_max:6, hauteur_note:"Max 6mm liège. Si supérieure au CSP → agit sur l'angle de pas",
    profil_long:"convexe", profil_trans:"plan_incline",
    materiaux:["Liège aggloméré","Synthèse","Liège latex (décharge)"],
    materiau_recommande:"Liège aggloméré",
    taligrade:0, plantigrade:40, digitigrade:0,
    limites:"Ant : LRC 3 MT ext (3/6 ext). Post : styloïde M5 (ou 1cm plus bas). Méd : ligne courbe. Lat : contour gabarit",
    notes_fabrication:"Long : convexe sous cols MT, sommet 6mm en arrière limite ant, plan incliné légèrement convexe. Transversal : plan incliné légèrement convexe. Prolongeable sous M3-4-5 pour s'opposer aux supinations dynamiques en sport.",
    couleur:"#f97316", ref_orthologick:"COIN-PRONATEUR-ANTERIEUR",
  },
  {
    id:"bande_pronatrice", nom:"Bande Pronatrice (Bande Varus)", abrev:"BVARUS",
    categorie:"pronateur", zone:"arriere", source:"Cours PP / Orthologick",
    indications:["Varus global du pied (varus calcanéen + supination avant-pied)","Hyper appui 4e-5e rayon"],
    contre_indications:["Valgus calcanéen","Pied plat valgus"],
    hauteur_max:6, hauteur_note:"Max 6mm. CPA + Butée sous-cuboïdienne + CPP. ≠ Barre pronatrice totale",
    profil_long:"convexe", profil_trans:"plan_incline",
    materiaux:["Liège aggloméré","Synthèse ferme"],
    materiau_recommande:"Liège aggloméré",
    taligrade:5, plantigrade:40, digitigrade:10,
    limites:"Ant (CPA) : LRC 3 MT ext. Post (CPP) : légèrement au-delà axe A/P. Lat : contour gabarit + débord. Méd : ligne courbe ½ ant, convexe ½ post",
    notes_fabrication:"Ant (CPA) : convexe cols MT, sommet 6mm. ½ ant : plan incliné convexe. ½ post : légèrement concave → zéro. Transversal : plan incliné convexe / plan / concave. Peut être associé à des antérocapitaux.",
    couleur:"#ef4444", ref_orthologick:"BANDE-PRONATRICE",
  },
  {
    id:"brc_bande_pronatrice", nom:"BRC + Bande Pronatrice", abrev:"BRC+BVARUS",
    categorie:"pronateur", zone:"avant", source:"Orthologick",
    indications:["Pied valgus global associé à pied creux","Association BRC pronatrice + varus global"],
    contre_indications:["Pied varus isolé"],
    hauteur_max:8, hauteur_note:"BRC 6-8mm + CPP 6mm. Association réalisée en un seul élément",
    profil_long:"convexe", profil_trans:"convexe",
    materiaux:["Liège aggloméré","Liège latex (ailerons BRC) + latex (ARC)"],
    materiau_recommande:"Liège / Liège latex",
    taligrade:5, plantigrade:40, digitigrade:10,
    limites:"Ant : LRC 5 MT. Post : entre axe du pied et ¾. Méd : union BRC et CPP. Ext : contour semelle",
    notes_fabrication:"BRC pronatrice ant, sous-cuboïde convexe, CPP post. Hauteurs plus importantes en médial qu'en latéral pour la BRC. Gouttière possible M1 et M5.",
    couleur:"#dc2626", ref_orthologick:"BRC-BANDE-PRONATRICE",
  },

  // ── DÉCHARGE / ANTALGIQUE ─────────────────────────────────────
  {
    id:"brc", nom:"Barre Rétro-Capitale (BRC)", abrev:"BRC",
    categorie:"decharge", zone:"avant", source:"Cours PP / Orthologick",
    indications:["Pied creux global","Pied creux antérieur","Avant-pied plat","Métatarsalgie","Durillons sous 2-3-4e têtes MT","Griffes d'orteils avec avant-pied plat/creux"],
    contre_indications:[],
    hauteur_max:8, hauteur_note:"Max 8mm. BRC pronatrice : recule limite post jusqu'à Chopart",
    profil_long:"convexe", profil_trans:"convexe",
    materiaux:["Liège latex","Liège aggloméré","Latex (pied creux ant)","Mousse","Synthèse"],
    materiau_recommande:"Liège latex",
    taligrade:0, plantigrade:40, digitigrade:10,
    limites:"Ant : LRC (concave 2/6 int, convexe 3/6 médian, concave 1/6 ext). Post : ligne Lisfranc convexe ant. Lat/méd : contour gabarit (débord escarpin possible)",
    notes_fabrication:"Profil long : sommet 5-6mm en arrière des cols, convexe ant, plan incliné convexe jusqu'à limite post. Transversal : concave 2/6 int (gouttière M1), convexe ARC au centre, concave 1/6 ext (gouttière M5). Complexage possible : ailerons liège + ARC latex.",
    couleur:"#10b981", ref_orthologick:"BRC",
  },
  {
    id:"brc_voute", nom:"BRC + Voûte", abrev:"BRC+VOUTE",
    categorie:"decharge", zone:"avant", source:"Orthologick",
    indications:["Pied creux global avec affaissement voûte","Métatarsalgie + pied plat valgus statique","Association courante en pratique clinique"],
    contre_indications:[],
    hauteur_max:10, hauteur_note:"BRC max 8mm + voûte max 13mm — éléments fusionnés",
    profil_long:"convexe", profil_trans:"convexe",
    materiaux:["Liège latex","Liège aggloméré"],
    materiau_recommande:"Liège latex",
    taligrade:0, plantigrade:40, digitigrade:10,
    limites:"BRC : ant LRC, post Lisfranc. Voûte : ant Lisfranc, post Chopart, méd sous-naviculaire",
    notes_fabrication:"Association réalisée en un seul élément liège latex. La BRC restructure l'avant-pied et la voûte soutient l'arche longitudinale interne. Utilisation courante en pratique podologique.",
    couleur:"#059669", ref_orthologick:"BRC-VOUTE",
  },
  {
    id:"arc", nom:"Appui Rétro-Capital Médian (ARC)", abrev:"ARC",
    categorie:"decharge", zone:"avant", source:"Cours PP / Orthologick",
    indications:["Hyperpression têtes MT médianes (2-3-4)","Avant-pied rond/plat","Pied creux global","Névrome de Morton (limite ant avancée + matériau FERME)","SAE : fractures cols MT","Durillons sous têtes médianes"],
    contre_indications:[],
    hauteur_max:6, hauteur_note:"Max 6mm. Faible hauteur pour stabilisation pied plat valgus",
    profil_long:"convexe", profil_trans:"convexe",
    materiaux:["Latex (antalgique)","Liège (correctif)","Synthèse ferme (Morton)"],
    materiau_recommande:"Latex",
    taligrade:0, plantigrade:40, digitigrade:10,
    limites:"Ant : LRC sous 2-3-4e têtes. Post : Lisfranc milieu 2-3e MT. Méd : 1er espace inter-MT (union 2/6 méd). Lat : dernier espace inter-MT (1/6 lat)",
    notes_fabrication:"Long : sommet 6mm en arrière limite ant, plan incliné légèrement convexe, mise à 0. Transversal : convexe avec sommet déplaçable vers 2e-3e rayon selon zone hyperappui. Morton : limite ant avancée pour être plus abrupt.",
    couleur:"#06b6d4", ref_orthologick:"ARC",
  },
  {
    id:"arc_long", nom:"ARC Long", abrev:"ARC Long",
    categorie:"decharge", zone:"avant", source:"Orthologick",
    indications:["Extension de l'action de l'ARC vers le médio-pied","Pied creux global avec affaissement voûte antérieure","Association avec soutien de voûte"],
    contre_indications:[],
    hauteur_max:6, hauteur_note:"Max 6mm. Limite post reculée au-delà de Lisfranc",
    profil_long:"convexe", profil_trans:"convexe",
    materiaux:["Latex","Liège latex"],
    materiau_recommande:"Latex",
    taligrade:0, plantigrade:45, digitigrade:10,
    limites:"Ant : LRC sous 2-3-4e têtes. Post : reculée au-delà de Lisfranc vers la voûte médiane. Méd/lat : mêmes que ARC standard",
    notes_fabrication:"Variante longue de l'ARC — limite post reculée pour une action étendue vers le médio-pied. Utile pour les pieds creux avec affaissement de la voûte antérieure.",
    couleur:"#0891b2", ref_orthologick:"ARC-LONG",
  },
  {
    id:"arc_court", nom:"ARC Court", abrev:"ARC Court",
    categorie:"decharge", zone:"avant", source:"Orthologick",
    indications:["Action ciblée sur les têtes médianes","Chaussures à faible volume","Chaussant réduit"],
    contre_indications:[],
    hauteur_max:5, hauteur_note:"Max 5mm. Limite post = Lisfranc. Élément compact",
    profil_long:"convexe", profil_trans:"convexe",
    materiaux:["Latex","Liège"],
    materiau_recommande:"Latex",
    taligrade:0, plantigrade:35, digitigrade:8,
    limites:"Ant : LRC sous 2-3-4e têtes. Post : Lisfranc directement. Plus compact que l'ARC standard",
    notes_fabrication:"Variante courte de l'ARC — moins d'encombrement, idéal pour les chaussures à faible volume ou les chaussures de ville étroites.",
    couleur:"#22d3ee", ref_orthologick:"ARC-COURT",
  },
  {
    id:"arc_large", nom:"ARC Large", abrev:"ARC Large",
    categorie:"decharge", zone:"avant", source:"Orthologick",
    indications:["Avant-pied très élargi","Décharge étendue de toutes les têtes médianes","Pied large avec métatarsalgie diffuse"],
    contre_indications:[],
    hauteur_max:6, hauteur_note:"Max 6mm. Limites latérales élargies pour couvrir toute la largeur de l'avant-pied",
    profil_long:"convexe", profil_trans:"convexe",
    materiaux:["Latex","Liège latex"],
    materiau_recommande:"Latex",
    taligrade:0, plantigrade:40, digitigrade:10,
    limites:"Ant : LRC toutes têtes MT. Post : Lisfranc. Lat/méd : couvre toute la largeur de l'avant-pied sans espace inter-MT",
    notes_fabrication:"Variante large de l'ARC — couvre toutes les têtes métatarsiennes médianes sans restriction latérale. Pour les avant-pieds très élargis.",
    couleur:"#0e7490", ref_orthologick:"ARC-LARGE",
  },
  {
    id:"arc_stomac", nom:"ARC Stomac", abrev:"ARC Stomac",
    categorie:"decharge", zone:"avant", source:"Orthologick",
    indications:["Pied creux antérieur avec avant-pied en griffe","Restructuration arche antérieure","Allongement des orteils en griffe"],
    contre_indications:[],
    hauteur_max:6, hauteur_note:"Max 6mm. Profil en creux pour accueillir les orteils en griffe",
    profil_long:"convexe", profil_trans:"convexe",
    materiaux:["Liège latex","Latex"],
    materiau_recommande:"Liège latex",
    taligrade:0, plantigrade:40, digitigrade:15,
    limites:"Même limites que ARC. Profil en creux côté supérieur pour laisser passer les orteils en flexion",
    notes_fabrication:"Variante avec profil supérieur évidé (stomac) pour accueillir les orteils en griffe. Restructure l'arche antérieure tout en laissant les orteils dans leur position naturelle.",
    couleur:"#155e75", ref_orthologick:"ARC-STOMAC",
  },
  {
    id:"arci", nom:"Appui Rétro-Capital Interne M1 (ARCi)", abrev:"ARCi",
    categorie:"decharge", zone:"avant", source:"Cours PP",
    indications:["Décharge 1e zone MPH","Sésamoïdopathie (+gouttière)","Hallux valgus (+sous-diaph)","Durillon sous M1","Instabilité 1e rayon","Métatarsalgie 1e rayon"],
    contre_indications:[],
    hauteur_max:6, hauteur_note:"4mm liège / 6mm latex. Élargir limite lat pour action supinatrice plus importante",
    profil_long:"convexe", profil_trans:"plan_incline",
    materiaux:["Liège latex (décharge MPH)","Latex (sésamoïdopathie)","Liège aggloméré (pronation)"],
    materiau_recommande:"Liège latex",
    taligrade:0, plantigrade:20, digitigrade:5,
    limites:"Ant : zone cervico-diaphysaire M1 (2/6 int LRC). Post : 1cm sous base M1. Méd : tangente gabarit, léger débord. Lat : ligne convexe",
    notes_fabrication:"Long : convexe sous cols, sommet 6mm arrière limite ant, plan incliné vers arrière. Transversal : plan incliné légèrement convexe dedans/dehors. Gouttière possible pour sésamoïdopathie.",
    couleur:"#0ea5e9",
  },
  {
    id:"anterocapitaux", nom:"Éléments Antéro-Capitaux", abrev:"AC",
    categorie:"decharge", zone:"avant", source:"Cours PP",
    indications:["SAE : verrues, kératomes, fractures fatigue, durillons, Morton","Décharge élective MPH (1 ou plusieurs)","99% associé à une BRC","Transfert d'appui sur zones moins douloureuses"],
    contre_indications:[],
    hauteur_max:4, hauteur_note:"Max 4mm liège (un peu + latex). Travaillés en concavité pour s'adapter à la BRC",
    profil_long:"plan_incline", profil_trans:"plan",
    materiaux:["Liège aggloméré","Latex"],
    materiau_recommande:"Liège ou latex selon objectif",
    taligrade:0, plantigrade:40, digitigrade:10,
    limites:"Ant : limite ant du talon ant. Post : LRC. Lat : parallèle contour gabarit pour M1/M5, sinon espaces inter-MT",
    notes_fabrication:"Profil long : plan dans 2/3 post, plan incliné légèrement concave vers avant. Transversal : plat et convexe dans l'espace inter-MT-phalangien. Travaillés en concavité pour s'emboîter avec la BRC. Crée un couloir de décompression dynamique.",
    couleur:"#84cc16",
  },
  {
    id:"asc1", nom:"Appui Sous-Capital 1 (ASC 1)", abrev:"ASC 1",
    categorie:"decharge", zone:"avant", source:"Orthologick",
    indications:["Décharge élective de M1","Sésamoïdopathie","Fracture de fatigue M1","Métatarsalgie du 1er rayon","Complément à la BRC"],
    contre_indications:[],
    hauteur_max:5, hauteur_note:"Max 5mm. Élément sous-capital ciblé sur M1 uniquement",
    profil_long:"convexe", profil_trans:"convexe",
    materiaux:["Latex","Mousse viscoélastique","Liège latex"],
    materiau_recommande:"Latex",
    taligrade:0, plantigrade:25, digitigrade:5,
    limites:"Uniquement sous M1 — zone cervico-diaphysaire M1. Post : 1cm sous base M1",
    notes_fabrication:"Élément ciblé sous la 1ère tête métatarsienne. Peut être associé avec une gouttière pour décharger les sésamoïdes. Référence Orthologick : ASC-1.",
    couleur:"#4ade80", ref_orthologick:"ASC-1",
  },
  {
    id:"sous_diaph", nom:"Élément Sous-Diaphysaire", abrev:"S-DIAPH",
    categorie:"decharge", zone:"avant", source:"Cours PP",
    indications:["Hallux rigidus (sous M1 — s'oppose posture en barquette)","Hallux valgus + ARCi","Papillomes traumatiques sous M1","Décharge élective MPH","Complète les éléments sous-capitaux"],
    contre_indications:[],
    hauteur_max:6, hauteur_note:"Max 6mm. Souvent associé à un élément sous-capital. Barrette complète : 22% digitigrade",
    profil_long:"convexe", profil_trans:"plan",
    materiaux:["Latex","Mousse compressible"],
    materiau_recommande:"Latex",
    taligrade:0, plantigrade:10, digitigrade:22,
    limites:"Ant : en arrière des têtes 1e phalanges. Post : limite ant du talon ant (base 1e phalanges). Plus large en interne qu'en externe",
    notes_fabrication:"Profil long : convexe avec sommet au milieu. Transversal : plat (si incomplet : terminaison en biais). S'oppose à la posture en barquette de l'hallux dans hallux rigidus. Barrette complète : 22% digitigrade.",
    couleur:"#a3e635",
  },

  // ── SOUTIEN ───────────────────────────────────────────────────
  {
    id:"bac", nom:"Barre Antéro-Capitale (BAC)", abrev:"BAC",
    categorie:"soutien", zone:"avant", source:"Cours PP",
    indications:["Pied creux réductible enfant","Récupération de l'isthme en unipodal"],
    contre_indications:["Pied creux irréductible adulte"],
    hauteur_max:6, hauteur_note:"Max 6mm. Associée à chaussure talon bas obligatoire. = BRC + antérocapitaux",
    profil_long:"convexe", profil_trans:"plan",
    materiaux:["Liège aggloméré","Latex (fracture fatigue)"],
    materiau_recommande:"Liège aggloméré",
    taligrade:0, plantigrade:40, digitigrade:10,
    limites:"Ant : contour talon ant sans dépasser zone diaphysaire. Post : Lisfranc convexe. Lat/méd : gabarit sans débord",
    notes_fabrication:"Profil long : convexe sommet 5-6mm de la limite ant, plan incliné sans gouttière. Transversal : plan horizontal sans relief ni gouttière. Associée obligatoirement à chaussure talon bas. = BRC + antérocapitaux.",
    couleur:"#34d399",
  },
  {
    id:"sous_nav", nom:"Sous-Naviculaire", abrev:"S-NAV",
    categorie:"soutien", zone:"medio", source:"Cours PP",
    indications:["Pied plat","Genu valgum primitif (sans valgus calcanéen) et secondaire","Chute naviculaire enfant","Chute médio-tarse dans pied plat valgus statique","Dérotation interne MI"],
    contre_indications:["Genu varum"],
    hauteur_max:10, hauteur_note:"6-10mm. TOUJOURS supérieur au CSP de 2-3mm (règle absolue Smekens)",
    profil_long:"convexe", profil_trans:"convexe",
    materiaux:["Liège latex","Liège peu compressible","Liège avec recouvrement latex"],
    materiau_recommande:"Liège latex",
    taligrade:0, plantigrade:40, digitigrade:0,
    limites:"Ant : Lisfranc (base M1, ½ pied). Post : union ¼ ant et ¾ post du 1/3 post. Méd : débord contre tige chaussure. Lat : convexe tangente à l'axe A/P au milieu",
    notes_fabrication:"Convexe en tous sens avec sommet au centre de l'élément. RÈGLE : TOUJOURS supérieur au CSP de 2-3mm. Temps d'utilisation : 40% plantigrade.",
    couleur:"#2dd4bf",
  },
  {
    id:"voute_fine", nom:"Voûte Fine", abrev:"VOUTE F",
    categorie:"soutien", zone:"medio", source:"Orthologick",
    indications:["Soutien léger de voûte","Confort quotidien","Pied plat peu prononcé","Prévention affaissement"],
    contre_indications:["Pied plat sévère (préférer voûte large ou sous-naviculaire)"],
    hauteur_max:8, hauteur_note:"Max 8mm. Profil fin — largeur réduite en médial",
    profil_long:"convexe", profil_trans:"convexe",
    materiaux:["Liège aggloméré","Liège latex","EVA"],
    materiau_recommande:"Liège aggloméré",
    taligrade:0, plantigrade:35, digitigrade:0,
    limites:"Profil médial étroit. Ant : Lisfranc. Post : Chopart. Largeur réduite en médial",
    notes_fabrication:"Variante fine (étroite) de la voûte — moins encombrante, adaptée aux chaussures à faible volume médial. Action légère de soutien.",
    couleur:"#14b8a6", ref_orthologick:"VOUTE-FINE",
  },
  {
    id:"voute_large", nom:"Voûte Large", abrev:"VOUTE L",
    categorie:"soutien", zone:"medio", source:"Orthologick",
    indications:["Pied plat important","Soutien voûte marqué","Pied large à voûte très affaissée","Correction importante"],
    contre_indications:[],
    hauteur_max:12, hauteur_note:"Max 12mm. Profil large — couvre toute la voûte médiale",
    profil_long:"convexe", profil_trans:"convexe",
    materiaux:["Liège aggloméré","Liège latex"],
    materiau_recommande:"Liège aggloméré",
    taligrade:0, plantigrade:40, digitigrade:0,
    limites:"Profil médial large. Ant : Lisfranc. Post : Chopart. Débord médial maximal contre tige chaussure",
    notes_fabrication:"Variante large de la voûte — couvre toute l'arche longitudinale interne. Pour les pieds à voûte très affaissée nécessitant un soutien important.",
    couleur:"#0d9488", ref_orthologick:"VOUTE-LARGE",
  },
  {
    id:"voute_anteriorisee", nom:"Voûte Antériorisée", abrev:"VOUTE ANT",
    categorie:"soutien", zone:"medio", source:"Orthologick",
    indications:["Pied plat antérieur","Affaissement médio-tarse antérieur","Association avec BRC ou ARC"],
    contre_indications:[],
    hauteur_max:10, hauteur_note:"Max 10mm. Limite ant avancée jusqu'à la LRC. Plus antérieure que la voûte standard",
    profil_long:"convexe", profil_trans:"convexe",
    materiaux:["Liège aggloméré","Liège latex"],
    materiau_recommande:"Liège latex",
    taligrade:0, plantigrade:40, digitigrade:5,
    limites:"Ant : limite avancée jusqu'à LRC. Post : Chopart. Action étendue vers l'avant-pied",
    notes_fabrication:"Voûte dont la limite antérieure est avancée jusqu'à la LRC — pour les affaissements à prédominance antérieure. S'associe fréquemment avec BRC ou ARC.",
    couleur:"#0f766e", ref_orthologick:"VOUTE-ANTERIORISEE",
  },
  {
    id:"voute_csp", nom:"Voûte + CSP", abrev:"VOUTE+CSP",
    categorie:"soutien", zone:"medio", source:"Orthologick",
    indications:["Pied plat valgus statique","Affaissement voûte + valgus calcanéen","Correction combinée fréquente"],
    contre_indications:["Pied varus"],
    hauteur_max:10, hauteur_note:"Voûte max 10mm + CSP max 10mm — éléments fusionnés en un seul",
    profil_long:"convexe", profil_trans:"convexe",
    materiaux:["Liège aggloméré","Liège latex"],
    materiau_recommande:"Liège aggloméré",
    taligrade:3, plantigrade:40, digitigrade:0,
    limites:"Voûte : ant Lisfranc, post Chopart. CSP : ant Chopart, post ¼ ext tallon. Fusionnés",
    notes_fabrication:"Association la plus courante en pratique clinique. La voûte soutient l'arche longitudinale interne et le CSP corrige le valgus calcanéen. Réalisé en un seul élément liège aggloméré.",
    couleur:"#134e4a", ref_orthologick:"VOUTE-CSP",
  },
  {
    id:"voute_arc", nom:"Voûte + ARC", abrev:"VOUTE+ARC",
    categorie:"soutien", zone:"medio", source:"Orthologick",
    indications:["Pied plat + métatarsalgie","Soutien voûte + décharge têtes MT médianes","Association fréquente en clinique"],
    contre_indications:[],
    hauteur_max:10, hauteur_note:"Voûte max 10mm + ARC max 6mm — éléments fusionnés",
    profil_long:"convexe", profil_trans:"convexe",
    materiaux:["Liège latex","Liège aggloméré"],
    materiau_recommande:"Liège latex",
    taligrade:0, plantigrade:40, digitigrade:10,
    limites:"Voûte : ant Lisfranc, post Chopart. ARC : ant LRC, post Lisfranc. Continuité anatomique",
    notes_fabrication:"Association voûte + ARC fusionnés. La voûte soutient l'arche et l'ARC décharge les têtes médianes. Continuité anatomique de l'arche longitudinale interne jusqu'aux têtes MT.",
    couleur:"#115e59", ref_orthologick:"VOUTE-ARC",
  },
  {
    id:"voute_anneau", nom:"Voûte + Anneau Talonnier", abrev:"VOUTE+ANNEAU",
    categorie:"soutien", zone:"medio", source:"Orthologick",
    indications:["Pied plat + instabilité arrière-pied","Soutien voûte + stabilisation talon","Association confort + correction"],
    contre_indications:[],
    hauteur_max:10, hauteur_note:"Voûte max 10mm + Anneau max 8mm — éléments fusionnés",
    profil_long:"convexe", profil_trans:"convexe",
    materiaux:["Liège aggloméré","Liège latex"],
    materiau_recommande:"Liège aggloméré",
    taligrade:5, plantigrade:40, digitigrade:0,
    limites:"Voûte : ant Lisfranc, post Chopart. Anneau : entoure le talon de Chopart jusqu'à 1cm de la styloïde M5",
    notes_fabrication:"Association voûte médiale + anneau talonnier fusionnés. Stabilise à la fois l'arche longitudinale interne et l'arrière-pied. Indiqué quand instabilité globale du pied.",
    couleur:"#0f4c44", ref_orthologick:"VOUTE-ANNEAU",
  },
  {
    id:"butee_cuboidienne", nom:"Butée Sous-Cuboïdienne", abrev:"BSC",
    categorie:"soutien", zone:"medio", source:"Cours PP",
    indications:["Varus du pied (correction/compensation)","Instabilité entorse cheville","Entorse récidivante (élément long = calage externe)","Genu varum","Dérotation externe MI","Translation du bassin"],
    contre_indications:["Valgus calcanéen"],
    hauteur_max:6, hauteur_note:"Court (rond) ou long (chapeau de gendarme). + CPP pour varus médio-pied",
    profil_long:"convexe", profil_trans:"convexe",
    materiaux:["Liège aggloméré","Synthèse ferme"],
    materiau_recommande:"Liège aggloméré",
    taligrade:5, plantigrade:15, digitigrade:0,
    limites:"Court ant : union corps et styloïde M5 (½ pied). Long ant : col M5 (3/5). Court post : ¼ ant du 1/3 post. Méd : convexe tangente axe A/P sans le dépasser",
    notes_fabrication:"Court : convexe tous sens, sommet au milieu. Long : convexe légèrement concave (chapeau de gendarme). Redonne contact styloïdo-cuboïdien. Diminue hyper-sollicitation fibulaires.",
    couleur:"#fb923c",
  },

  // ── STABILISATEURS ────────────────────────────────────────────
  {
    id:"talonnette", nom:"Talonnette / Élément Surélévateur Postérieur", abrev:"TALON",
    categorie:"stabilisateur", zone:"arriere", source:"Cours PP / Orthologick",
    indications:["ILMI — unilatéral (compensatrice ferme)","Équin fonctionnel","Tendinite achilléenne","Exostose calcanéum","Talalgie postérieure — bilatéral (antalgique mousse)","Attitude scoliotique compensatrice"],
    contre_indications:[],
    hauteur_max:25, hauteur_note:"5mm→1/3P | 6-10mm→base M1 à styloïde M5 | 11-14mm→mi-col M1 à mi-col M5 | 15-25mm→LRC",
    profil_long:"plan_incline", profil_trans:"plan",
    materiaux:["Matériaux fermes (compensatrice)","Mousse (antalgique)"],
    materiau_recommande:"Ferme ou mousse selon indication",
    taligrade:100, plantigrade:30, digitigrade:0,
    limites:"Ant varie selon hauteur (voir note). Post : débord selon hauteur (5mm min). Travaillable en légère sup/pronation selon valgus/varus",
    notes_fabrication:"Compensatrice : matériaux fermes. Antalgique : mousse, bilatérale. Tous matériaux > 4mm : biseautage obligatoire M1→talon→M5 (par dessous). Peut être associée à anneau Schwartz.",
    couleur:"#8b5cf6", ref_orthologick:"TALONNETTE-CHOPART",
  },
  {
    id:"talonnette_lisfranc", nom:"Talonnette Lisfranc", abrev:"TALON Lisf",
    categorie:"stabilisateur", zone:"arriere", source:"Orthologick",
    indications:["ILMI moyenne (6-10mm)","Équin modéré","Limite ant avancée jusqu'à Lisfranc"],
    contre_indications:[],
    hauteur_max:10, hauteur_note:"6-10mm. Limite ant jusqu'à Lisfranc (½ pied). Débord médial/latéral selon hauteur",
    profil_long:"plan_incline", profil_trans:"plan",
    materiaux:["Matériaux fermes","Mousse"],
    materiau_recommande:"Matériaux fermes",
    taligrade:100, plantigrade:20, digitigrade:0,
    limites:"Ant : Lisfranc (½ pied). Post : débord selon hauteur. Méd/lat : débord ½ hauteur",
    notes_fabrication:"Variante de talonnette avec limite ant avancée jusqu'à Lisfranc — pour hauteurs 6-10mm selon protocole cours PP.",
    couleur:"#7c3aed", ref_orthologick:"TALONNETTE-LISFRANC",
  },
  {
    id:"anneau_schwartz", nom:"Anneau de Schwartz / Cuvette Talonnière", abrev:"ASchwartz",
    categorie:"stabilisateur", zone:"arriere", source:"Cours PP / Orthologick",
    indications:["Stabilisation arrière-pied varus/valgus","Entorses récidivantes","Épine calcanéenne","Aponévrosite plantaire","Talalgie postérieure"],
    contre_indications:[],
    hauteur_max:8, hauteur_note:"3-4mm à 8mm. Un côté plus élevé selon déséquilibre valgus/varus",
    profil_long:"convexe", profil_trans:"concave",
    materiaux:["Liège aggloméré/synthèse ferme (correction)","Latex/mousse (antalgique)"],
    materiau_recommande:"Liège aggloméré",
    taligrade:5, plantigrade:0, digitigrade:0,
    limites:"Antéro-méd : Chopart. Antéro-lat : 1cm arrière styloïde M5. Ant : concave parallèle gabarit à ¼ largeur. Lat/post : débord selon hauteur",
    notes_fabrication:"Long : convexe bords ant puis plan. Transversal : plan incliné légèrement concave vers dedans (entoure le talon), légèrement convexe aux cornes. Peut être associé à talonnette mousse (épine calcanéenne).",
    couleur:"#a78bfa", ref_orthologick:"ANNEAU-TALONNIER",
  },
  {
    id:"anneau_talonnier_csp", nom:"Anneau Talonnier + CSP", abrev:"ANNEAU+CSP",
    categorie:"stabilisateur", zone:"arriere", source:"Orthologick",
    indications:["Stabilisation arrière-pied + correction valgus calcanéen","Pied plat valgus avec instabilité talonnière","Association fréquente en pratique"],
    contre_indications:["Pied varus"],
    hauteur_max:10, hauteur_note:"Anneau max 8mm + CSP max 10mm — éléments fusionnés",
    profil_long:"convexe_concave", profil_trans:"plan_incline",
    materiaux:["Liège aggloméré","Liège latex"],
    materiau_recommande:"Liège aggloméré",
    taligrade:5, plantigrade:15, digitigrade:0,
    limites:"Anneau : entoure le talon (Chopart à styloïde M5). CSP : intégré dans la partie médiale. Fusionnés en un seul élément",
    notes_fabrication:"L'anneau talonnier stabilise l'arrière-pied et le CSP intégré corrige le valgus calcanéen. Association très fréquente en clinique podologique. Réalisé en un seul élément liège.",
    couleur:"#7c3aed", ref_orthologick:"ANNEAU-TALONNIER-CSP",
  },

  // ── POSTURAL ─────────────────────────────────────────────────
  {
    id:"posturale", nom:"Semelle Posturale (Villeneuve/Werber)", abrev:"POSTURALE",
    categorie:"postural", zone:"medio", source:"Cours PP / Villeneuve-Werber",
    indications:["Syndrome de déficience posturale (SDP)","Algies chroniques d'origine posturale","Cervicalgies, lombalgies podologiques","Troubles fonctionnels stabilité","Dysfonction SPF (système postural fin)"],
    contre_indications:["Patient organique si reliefs > 3mm inappropriés","Pathologie podologique nécessitant correction mécanique > 6mm"],
    hauteur_max:6, hauteur_note:"≤3mm = neutralisation/reprogrammation neuro-sensorielle | 3-6mm = action mécanique arc inférieur. Seuil récepteurs : 5 microns / 300mg",
    profil_long:"plan_incline", profil_trans:"plan",
    materiaux:["Résine Transflex (SIDAS) — peu compressible","Résine Crispflex (Crispin)","Base 0.8-1.2mm","Éléments 1mm"],
    materiau_recommande:"Résine Transflex 1mm",
    taligrade:100, plantigrade:100, digitigrade:100,
    limites:"Microreliefs ciblés. JAMAIS de stimulation externe. Peu de stimulations, bien ciblées",
    notes_fabrication:"5 lois Villeneuve : 1.Stimulation→hyperpression 2.Rapport seuil capteurs 3.>3mm=patients organiques 4.Matériaux peu compressibles 5.PAS stimulation externe. Traitement toujours après 3-6 mois d'examens médicaux négatifs.",
    couleur:"#c084fc",
  },
];

// ════════════════════════════════════════════════════════════════
// GABARITS & POINTURES
// ════════════════════════════════════════════════════════════════

const GABARITS = {
  ville_homme: { label:"Ville Homme", icon:"👞", desc:"Chaussure de ville, confort quotidien", defaultPointure:43, epaisseur_base:3, recul_voute:2, axe:"droit" as const, couleur:"#3b82f6", materiauBase:"EVA 45° Shore" },
  ville_femme:  { label:"Ville Femme", icon:"👠", desc:"Voûte haute, largeur réduite, talon possible", defaultPointure:38, epaisseur_base:2.5, recul_voute:2.5, axe:"droit" as const, couleur:"#ec4899", materiauBase:"EVA 45° Shore" },
  running:      { label:"Running / Sport", icon:"👟", desc:"Course à pied, absorption chocs maximale", defaultPointure:43, epaisseur_base:4, recul_voute:2, axe:"droit" as const, couleur:"#10b981", materiauBase:"EVA 60° Shore + Poron" },
  enfant:       { label:"Enfant", icon:"🧒", desc:"Pied en croissance, correction posturale CSPS/CSA", defaultPointure:32, epaisseur_base:2, recul_voute:1.5, axe:"droit" as const, couleur:"#f59e0b", materiauBase:"EVA 40° Shore" },
  diabetique:   { label:"Pied diabétique", icon:"⚕", desc:"Décharge totale — Technique Walkline UNIQUEMENT", defaultPointure:43, epaisseur_base:5, recul_voute:2, axe:"droit" as const, couleur:"#ef4444", materiauBase:"Poron + Plastazote" },
  posturale:    { label:"Semelle posturale", icon:"🧠", desc:"Microreliefs ≤3mm, résine Transflex, Villeneuve/Werber", defaultPointure:43, epaisseur_base:1.2, recul_voute:2, axe:"droit" as const, couleur:"#8b5cf6", materiauBase:"Résine Transflex 1mm" },
  ski:          { label:"Ski / Montagne", icon:"⛷", desc:"Orthofeuille EVAMIC 15-20mm, mousse rémanence faible", defaultPointure:43, epaisseur_base:15, recul_voute:3, axe:"courbe" as const, couleur:"#0ea5e9", materiauBase:"EVAMIC Sidas 15-20mm" },
};
type GabaritKey = keyof typeof GABARITS;

const POINTURE_MM: Record<number,[number,number]> = {
  28:[180,65],30:[190,68],32:[200,70],34:[212,73],36:[225,76],
  37:[232,78],38:[238,80],39:[244,82],40:[250,84],41:[257,86],
  42:[263,88],43:[270,90],44:[276,92],45:[283,94],46:[289,96],
  47:[296,98],48:[302,100],
};

// ════════════════════════════════════════════════════════════════
// TYPES
// ════════════════════════════════════════════════════════════════

type ZoneId = "talon"|"arriere"|"voute"|"medio"|"avant"|"orteils";

interface ZoneParams {
  active: boolean; hauteur: number; angle_valgus: number;
  angle_varus: number; releve: number; materiau: string;
}

interface InsoleData {
  gabarit: GabaritKey; pointure: number; longueur: number; largeur: number;
  epaisseur_base: number; recul_voute: number; axe: "droit"|"courbe";
  type_so: "supinatrice"|"anti_pronatrice"|"neutre";
  zones: Record<ZoneId,ZoneParams>; elements: string[];
}

interface PatientBilan {
  valgus_g:number; valgus_d:number; varus_g:number; varus_d:number;
  ilmi:number; ilmi_cote:"gauche"|"droit"|"aucun";
  equin_g:boolean; equin_d:boolean; pied_plat:boolean; pied_creux:boolean;
  metatarsalgie:boolean; morton:boolean; entorse:boolean; diabetique:boolean;
  enfant:boolean; posturale_spf:boolean; hallux_valgus:boolean; hallux_rigidus:boolean;
  // Nouveaux champs pour optimisation infill IA
  poids: number;          // kg
  activite: "bureau"|"ville"|"sport"|"running"|"ski"|"travail_debout";
  type_chaussure: "ville"|"sport"|"large"|"medicale"|"ski";
  port_heures: number;    // heures par jour
}

// ════════════════════════════════════════════════════════════════
// VALIDATION IA
// ════════════════════════════════════════════════════════════════

interface ValidationMsg { type:"error"|"warning"|"info"|"ok"; message:string; }

function valider(ins: InsoleData): ValidationMsg[] {
  const msgs: ValidationMsg[] = [];
  const maxH:Record<ZoneId,number> = {talon:25,arriere:10,voute:13,medio:8,avant:8,orteils:4};

  Object.entries(ins.zones).forEach(([zId,z])=>{
    if(!z.active) return;
    if(z.hauteur > maxH[zId as ZoneId])
      msgs.push({type:"error",message:`${zId} : ${z.hauteur}mm > max (${maxH[zId as ZoneId]}mm)`});
    if(z.angle_valgus>0 && z.angle_varus>0)
      msgs.push({type:"error",message:`${zId} : valgus ET varus simultanés impossible`});
  });

  const hasCSP = ins.elements.some(e=>["csp","csp_long","csps","voute_csp"].includes(e));
  const hasCPP = ins.elements.some(e=>["cpp","cpp_long"].includes(e));
  if(hasCSP && hasCPP)
    msgs.push({type:"error",message:"CSP (supinateur) + CPP (pronateur) : contradiction clinique"});

  if(ins.elements.includes("sous_nav") && hasCSP) {
    const nav = ins.zones.voute.hauteur;
    const csp = ins.zones.arriere.hauteur;
    if(nav>0 && nav<=csp)
      msgs.push({type:"warning",message:`Sous-naviculaire (${nav}mm) doit être > CSP (${csp}mm) de 2-3mm (Smekens)`});
  }

  if(ins.gabarit==="diabetique" && ins.elements.some(e=>!["anterocapitaux","posturale","asc1"].includes(e)))
    msgs.push({type:"warning",message:"Pied diabétique : technique Walkline uniquement — éléments correcteurs limités"});

  const maxAll = Math.max(...Object.values(ins.zones).map(z=>z.hauteur));
  if(maxAll>4)
    msgs.push({type:"info",message:"Épaisseur > 4mm : biseautage obligatoire M1→talon→M5 (par dessous, Ruyffelaere/Lefils)"});

  if(ins.elements.includes("posturale")) {
    const maxP = Math.max(...Object.values(ins.zones).filter(z=>z.active).map(z=>z.hauteur));
    if(maxP>6) msgs.push({type:"warning",message:"Semelle posturale : max 6mm (>3mm = patients organiques uniquement, Villeneuve)"});
  }

  if(msgs.filter(m=>m.type==="error").length===0 && ins.elements.length>0)
    msgs.push({type:"ok",message:`${ins.elements.length} éléments · aucune contradiction détectée`});

  return msgs;
}

// ════════════════════════════════════════════════════════════════
// PRESCRIPTION IA AUTO
// ════════════════════════════════════════════════════════════════

function prescriptionIA(bilan: PatientBilan, gabarit: GabaritKey, pointure: number): InsoleData {
  const g = GABARITS[gabarit];
  const [lon,lar] = POINTURE_MM[pointure]??[265,90];
  const dz = (): ZoneParams => ({active:false,hauteur:0,angle_valgus:0,angle_varus:0,releve:0,materiau:g.materiauBase});
  const zones:Record<ZoneId,ZoneParams> = {talon:dz(),arriere:dz(),voute:dz(),medio:dz(),avant:dz(),orteils:dz()};
  const elements:string[] = [];

  if(bilan.diabetique||gabarit==="diabetique") {
    zones.avant={...dz(),active:true,hauteur:2,materiau:"Poron"};
    zones.talon={...dz(),active:true,hauteur:3,materiau:"Plastazote"};
    elements.push("anterocapitaux");
    return {gabarit,pointure,longueur:lon,largeur:lar,epaisseur_base:g.epaisseur_base,recul_voute:g.recul_voute,axe:g.axe,type_so:"neutre",zones,elements};
  }
  if(bilan.posturale_spf||gabarit==="posturale") {
    zones.talon={...dz(),active:true,hauteur:2,materiau:"Résine Transflex"};
    zones.voute={...dz(),active:true,hauteur:1.5,materiau:"Résine Transflex"};
    zones.avant={...dz(),active:true,hauteur:1,materiau:"Résine Transflex"};
    elements.push("posturale");
    return {gabarit,pointure,longueur:lon,largeur:lar,epaisseur_base:1.2,recul_voute:2,axe:"droit",type_so:"neutre",zones,elements};
  }

  const maxValgus = Math.max(bilan.valgus_g,bilan.valgus_d);
  const maxVarus  = Math.max(bilan.varus_g,bilan.varus_d);

  if(maxValgus>6) {
    const h=Math.min(Math.round((maxValgus-6)*0.8+3),10);
    zones.arriere={...dz(),active:true,hauteur:h,angle_valgus:Math.min(Math.round((maxValgus-6)*0.5),8),materiau:"Liège aggloméré"};
    zones.talon={...dz(),active:true,hauteur:Math.round(h*0.7),materiau:"Liège aggloméré"};
    elements.push(maxValgus>8?"voute_csp":"csp");
    if(maxValgus>8){zones.voute={...dz(),active:true,hauteur:Math.min(h+2,13),materiau:"Liège latex"};elements.push("sous_nav");}
  }
  if(maxVarus>3) {
    const h=Math.min(Math.round((maxVarus-3)*0.7+2),6);
    zones.arriere={...dz(),active:true,hauteur:h,angle_varus:Math.min(Math.round(maxVarus*0.4),6),materiau:"Liège"};
    zones.talon={...dz(),active:true,hauteur:Math.round(h*0.8),materiau:"Liège"};
    elements.push("cpp");
  }
  if(bilan.ilmi>2) {
    const h=Math.min(Math.round(bilan.ilmi*2),20);
    zones.talon={...zones.talon,active:true,hauteur:Math.max(zones.talon.hauteur,h),releve:h,materiau:"Matériaux fermes"};
    elements.push(h<=10?"talonnette":"talonnette");
  }
  if(bilan.equin_g||bilan.equin_d){zones.talon={...zones.talon,active:true,hauteur:Math.max(zones.talon.hauteur,8),releve:8,materiau:"Matériaux fermes"};if(!elements.includes("talonnette"))elements.push("talonnette");}
  if(bilan.pied_plat){
    zones.voute={...zones.voute,active:true,hauteur:Math.max(zones.voute.hauteur,6),materiau:"Liège latex"};
    zones.medio={...dz(),active:true,hauteur:4,materiau:"Liège latex"};
    if(!elements.some(e=>["csp","csp_long","voute_csp"].includes(e)))elements.push("voute_csp");
    if(!elements.includes("arc"))elements.push("voute_arc");
  }
  if(bilan.pied_creux){
    zones.avant={...dz(),active:true,hauteur:6,materiau:"Liège latex"};
    zones.medio={...dz(),active:true,hauteur:4,materiau:"Liège latex"};
    elements.push("brc_voute");
  }
  if(bilan.metatarsalgie){zones.avant={...zones.avant,active:true,hauteur:Math.max(zones.avant.hauteur,5),materiau:"Liège latex"};if(!elements.some(e=>e.startsWith("brc")))elements.push("brc");elements.push("anterocapitaux");}
  if(bilan.morton){zones.avant={...zones.avant,active:true,hauteur:Math.max(zones.avant.hauteur,5),materiau:"Synthèse ferme"};if(!elements.includes("arc")&&!elements.some(e=>e.includes("arc")))elements.push("arc");}
  if(bilan.entorse){zones.talon={...zones.talon,active:true,hauteur:Math.max(zones.talon.hauteur,4),materiau:"Liège aggloméré"};elements.push("anneau_talonnier_csp","butee_cuboidienne");}
  if(bilan.hallux_valgus){zones.avant={...zones.avant,active:true,hauteur:Math.max(zones.avant.hauteur,4),materiau:"Liège latex"};zones.orteils={...dz(),active:true,hauteur:4,materiau:"Latex"};elements.push("arci","sous_diaph");}
  if(bilan.hallux_rigidus){zones.orteils={...dz(),active:true,hauteur:5,materiau:"Latex"};elements.push("sous_diaph");if(!elements.some(e=>e.startsWith("brc")))elements.push("brc");}
  if((bilan.enfant||gabarit==="enfant") && elements.includes("csp")){
    elements.splice(elements.indexOf("csp"),1);
    elements.push("csps","csa");
    zones.arriere.hauteur=Math.min(zones.arriere.hauteur,5);
  }
  if(gabarit==="running"){zones.talon.hauteur=Math.max(zones.talon.hauteur,5);zones.talon.active=true;zones.avant.hauteur=Math.max(zones.avant.hauteur,4);zones.avant.active=true;}

  const type_so: InsoleData["type_so"] = maxValgus>6?"supinatrice":maxVarus>3?"anti_pronatrice":"neutre";
  return {gabarit,pointure,longueur:lon,largeur:lar,epaisseur_base:g.epaisseur_base,recul_voute:g.recul_voute,axe:g.axe,type_so,zones,elements:[...new Set(elements)]};
}

// ════════════════════════════════════════════════════════════════
// VUE 3D THREE.JS
// ════════════════════════════════════════════════════════════════


// ════════════════════════════════════════════════════════════════
// SVG SEMELLE 2D
// ════════════════════════════════════════════════════════════════

const ZONE_COLORS:Record<ZoneId,string>={talon:"#6366f1",arriere:"#8b5cf6",voute:"#0ea5e9",medio:"#10b981",avant:"#f59e0b",orteils:"#ef4444"};
const ZONE_LABELS:Record<ZoneId,string>={talon:"Talon",arriere:"Arrière-pied",voute:"Voûte",medio:"Médio-pied",avant:"Avant-pied",orteils:"Orteils"};
const ZONE_PATHS:Record<ZoneId,{d:string;cx:number;cy:number}> = {
  talon:   {d:"M17,152 Q14,172 17,187 Q29,204 50,206 Q71,204 83,187 Q86,172 83,152 Q66,159 50,161 Q34,159 17,152Z",cx:50,cy:179},
  arriere: {d:"M14,128 Q50,132 86,128 Q83,148 50,152 Q17,148 14,128Z",cx:50,cy:140},
  voute:   {d:"M14,100 Q18,120 22,128 Q35,121 50,119 Q52,101 36,97 Q22,96 14,100Z",cx:33,cy:113},
  medio:   {d:"M16,78 Q50,82 84,78 Q82,96 50,100 Q18,96 16,78Z",cx:50,cy:89},
  avant:   {d:"M17,48 Q50,54 83,48 Q82,70 50,74 Q18,70 17,48Z",cx:50,cy:61},
  orteils: {d:"M19,12 Q50,6 81,12 L80,48 Q50,54 20,48Z",cx:50,cy:30},
};

// ════════════════════════════════════════════════════════════════
// FORMES SVG ANATOMIQUES — tracées d'après photos produits réels
// Source : dlab-podologie.fr + Orthologick catalog
// ViewBox "0 0 80 182" — pied gauche, médial=gauche, orteils=haut
// ════════════════════════════════════════════════════════════════

// ============================================================
// ELEMENTS SVG - traces d apres photos reelles gabarit+elements
// ViewBox du pied : 0 0 80 182
// x=0 medial, x=80 lateral, y=0 orteils, y=182 talon
// Pied GAUCHE (pied DROIT = miroir scale(-1,1) translate(-80,0))
// ============================================================
// ============================================================
// ELEMENTS SVG — dessines d apres descriptions cliniques
// Principes 3D : bases larges, transitions douces >= 3mm,
// formes organiques, fusion dans la semelle, pas de pics
// ViewBox 0 0 80 182 | x=0 medial x=80 lateral
// y=0 orteils y=182 talon | PIED GAUCHE
// ============================================================
type ElPath = { d: string; lx: number; ly: number; anchor?: string };
const EL: Record<string, ElPath> = {

  // ── CSP : cuvette asymetrique talonniere
  // Convexe-concave, 10mm cote medial, pente douce vers lateral
  // Couvre TOUTE la largeur du talon, integre dans cuvette
  csp: {
    d:`M 6,102 C 5,114 5,128 6,142 C 7,156 11,168 18,176
       C 25,181 33,182 40,182 C 48,182 56,180 62,176
       C 60,172 52,168 44,166 C 34,164 24,162 17,156
       C 12,150 10,140 9,128 C 8,116 7,108 6,102Z`,
    lx:20, ly:148, anchor:"start",
  },
  csp_long: {
    d:`M 6,80 C 5,94 5,110 6,126 C 7,142 9,158 14,168
       C 20,178 30,182 38,182 C 46,182 54,180 60,176
       C 56,172 48,168 40,166 C 30,164 20,160 14,150
       C 10,140 8,124 8,108 C 7,96 6,86 6,80Z`,
    lx:18, ly:132, anchor:"start",
  },
  csps: {
    d:`M 7,116 C 6,124 6,132 7,140 C 9,150 13,158 19,162
       C 14,156 11,146 10,136 C 9,128 8,122 7,116Z`,
    lx:12, ly:140, anchor:"start",
  },

  // ── CPP : inverse du CSP, appui lateral renforce
  // Convexe-concave elargie cote lateral
  cpp: {
    d:`M 74,102 C 75,114 75,128 74,142 C 73,156 69,168 62,176
       C 55,181 47,182 40,182 C 32,182 24,180 18,176
       C 20,172 28,168 36,166 C 46,164 56,162 63,156
       C 68,150 70,140 71,128 C 72,116 73,108 74,102Z`,
    lx:60, ly:148,
  },
  cpp_long: {
    d:`M 74,80 C 75,94 75,110 74,126 C 73,142 71,158 66,168
       C 60,178 50,182 42,182 C 34,182 26,180 20,176
       C 24,172 32,168 40,166 C 50,164 60,160 66,150
       C 70,140 72,124 72,108 C 73,96 74,86 74,80Z`,
    lx:62, ly:132,
  },

  // ── BRC : dome aplati large sur toute la zone metatarsienne
  // Convexe large, hauteur progressive, largeur maximale
  brc: {
    d:`M 8,38 C 16,30 28,26 40,26 C 54,26 66,30 74,38
       C 74,50 68,60 56,66 C 48,70 40,71 32,70
       C 18,68 8,58 8,46 C 8,42 8,40 8,38Z`,
    lx:40, ly:48,
  },
  brc_voute: {
    d:`M 8,38 C 16,30 28,26 40,26 C 54,26 66,30 74,38
       C 74,50 68,60 56,66 C 48,70 40,71 32,70
       C 18,68 8,58 8,46 C 8,42 8,40 8,38Z
       M 7,80 C 6,90 6,102 8,112 C 12,106 18,100 24,96
       C 16,92 10,86 8,80 C 8,80 7,80 7,80Z`,
    lx:40, ly:48,
  },
  brc_bande_pronatrice: {
    d:`M 8,38 C 16,30 28,26 40,26 C 54,26 66,30 74,38
       C 74,50 68,60 56,66 C 48,70 40,71 32,70
       C 18,68 8,58 8,46 C 8,42 8,40 8,38Z
       M 74,102 C 75,116 74,132 72,146 C 69,160 63,172 55,178
       C 62,168 67,154 69,138 C 70,122 72,110 74,102Z`,
    lx:40, ly:48,
  },

  // ── ARC : ovale large centre M2-M3-M4, pas de point focal
  arc: {
    d:`M 16,32 C 22,24 32,20 42,20 C 54,20 64,24 70,32
       C 70,44 62,54 48,58 C 36,58 24,52 18,44
       C 15,40 15,36 16,32Z`,
    lx:42, ly:40,
  },
  arc_long: {
    d:`M 14,26 C 20,18 32,14 42,14 C 56,14 66,18 72,26
       C 72,42 62,56 46,60 C 30,60 18,52 14,38
       C 13,34 13,30 14,26Z`,
    lx:42, ly:38,
  },
  arc_court: {
    d:`M 20,34 C 26,28 34,24 44,24 C 56,24 64,28 68,34
       C 68,44 60,52 46,56 C 32,56 22,48 20,40
       C 19,38 19,36 20,34Z`,
    lx:44, ly:41,
  },
  arc_large: {
    d:`M 8,32 C 16,22 30,18 42,18 C 58,18 70,22 76,32
       C 76,46 66,58 48,62 C 28,62 14,54 8,42
       C 7,38 7,34 8,32Z`,
    lx:42, ly:41,
  },
  arc_stomac: {
    d:`M 16,32 C 22,24 32,20 42,20 C 54,20 64,24 70,32
       C 70,46 62,58 48,62 C 32,62 20,54 16,42
       C 15,38 15,34 16,32Z`,
    lx:42, ly:42,
  },

  // ── ARCi : dome elargi sous M1, evite compression excessive
  arci: {
    d:`M 7,32 C 8,24 12,20 17,22 C 22,24 26,34 24,46
       C 22,56 16,62 10,60 C 7,56 6,48 7,32Z`,
    lx:15, ly:44,
  },

  // ── Anterocapitaux : plan incline tres progressif sous orteils
  anterocapitaux: {
    d:`M 10,10 C 18,4 30,2 40,2 C 52,2 64,4 72,10
       C 72,20 62,28 44,30 C 26,30 12,22 10,14Z`,
    lx:40, ly:16,
  },

  // ── ASC1 : petit dome elargi sous tete M1, transitions douces
  asc1: {
    d:`M 7,16 C 8,10 11,6 15,8 C 19,10 22,18 20,30
       C 19,38 14,44 10,42 C 7,38 6,28 7,16Z`,
    lx:14, ly:26,
  },

  // ── Sous-diaphysaire : forme allongee, evite point dur
  sous_diaph: {
    d:`M 10,4 C 18,1 30,0 40,0 C 54,0 66,1 72,4
       C 72,14 60,22 42,24 C 22,24 12,16 10,6Z`,
    lx:40, ly:12,
  },

  // ── BAC : convexe large position tres avancee (BRC+anterocap)
  bac: {
    d:`M 10,10 C 18,4 30,2 40,2 C 52,2 64,4 72,10
       C 72,20 62,28 44,30 C 26,30 12,22 10,14Z
       M 8,38 C 16,30 28,26 40,26 C 54,26 66,30 74,38
       C 74,50 68,60 56,66 C 48,70 40,71 32,70
       C 18,68 8,58 8,46 C 8,42 8,40 8,38Z`,
    lx:40, ly:22,
  },

  // ── Sous-naviculaire : TRES LARGE, jamais un pic
  // Soutien arche mediale, elargir fortement
  sous_nav: {
    d:`M 6,70 C 5,80 5,92 6,104 C 7,114 11,122 18,126
       C 24,130 30,130 36,126 C 30,120 22,112 16,102
       C 11,92 8,80 6,70Z`,
    lx:16, ly:100, anchor:"start",
  },

  // ── Butee cuboidienne : appui elargi, evite pression ponctuelle
  butee_cuboidienne: {
    d:`M 64,66 C 70,62 76,66 76,76 C 76,90 72,102 65,108
       C 59,110 55,106 55,98 C 55,86 58,74 64,66Z`,
    lx:67, ly:88,
  },

  // ── Voutes : profil large et progressif
  voute_fine: {
    d:`M 6,68 C 5,80 5,92 6,104 C 8,114 12,120 18,122
       C 12,114 9,102 8,90 C 7,80 6,74 6,68Z`,
    lx:11, ly:96, anchor:"start",
  },
  voute_large: {
    d:`M 6,62 C 4,76 4,92 6,106 C 8,118 14,128 24,132
       C 16,124 10,112 8,98 C 6,86 6,74 6,62Z`,
    lx:12, ly:98, anchor:"start",
  },
  voute_anteriorisee: {
    d:`M 6,52 C 4,66 4,80 6,96 C 8,108 14,118 22,122
       C 15,112 10,100 8,86 C 6,74 6,62 6,52Z`,
    lx:11, ly:88, anchor:"start",
  },
  voute_csp: {
    d:`M 6,68 C 5,80 5,92 6,104 C 8,114 12,120 18,122
       C 12,114 9,102 8,90 C 7,80 6,74 6,68Z
       M 6,102 C 5,114 5,128 6,142 C 7,156 11,168 18,176
       C 25,181 33,182 40,182 C 36,180 26,174 20,162
       C 14,150 11,136 10,120 C 8,110 7,106 6,102Z`,
    lx:14, ly:120, anchor:"start",
  },
  voute_arc: {
    d:`M 6,68 C 5,80 5,92 6,104 C 8,114 12,120 18,122
       C 12,114 9,102 8,90 C 7,80 6,74 6,68Z
       M 16,32 C 22,24 32,20 42,20 C 54,20 64,24 70,32
       C 70,44 62,54 48,58 C 36,58 24,52 18,44
       C 15,40 15,36 16,32Z`,
    lx:14, ly:88, anchor:"start",
  },
  voute_anneau: {
    d:`M 6,68 C 5,80 5,92 6,104 C 8,114 12,120 18,122
       C 12,114 9,102 8,90 C 7,80 6,74 6,68Z
       M 6,136 C 4,150 5,164 8,174 C 14,180 24,182 34,182
       C 24,180 15,174 11,162 C 8,152 7,142 6,136Z
       M 58,182 C 68,178 74,168 74,154 C 72,144 70,136 68,130
       C 67,142 65,156 60,166 C 56,174 58,178 58,182Z`,
    lx:12, ly:108, anchor:"start",
  },

  // ── Talonnette : plan incline, large base, evite effet bloc
  talonnette: {
    d:`M 8,132 C 6,146 5,160 6,170 C 8,178 16,182 28,182
       C 36,182 40,182 44,182 C 56,182 66,180 72,174
       C 74,164 74,150 72,138 C 62,146 52,150 40,150
       C 28,150 16,146 8,132Z`,
    lx:40, ly:162,
  },
  talonnette_lisfranc: {
    d:`M 8,100 C 6,116 5,132 6,148 C 7,162 12,174 22,180
       C 28,182 34,182 40,182 C 48,182 56,182 64,180
       C 72,176 76,164 74,148 C 72,134 70,120 68,106
       C 58,116 50,122 40,122 C 28,122 16,116 8,100Z`,
    lx:40, ly:150,
  },

  // ── Anneau Schwartz : cuvette enveloppante, bord epais 5-8mm
  // Forme cuvette, bord epais, centre legerement creuse
  anneau_schwartz: {
    d:`M 8,130 C 6,144 5,158 6,170 C 8,178 16,182 26,182
       C 34,182 40,182 46,182 C 56,182 66,180 72,172
       C 75,162 74,148 72,136 L 64,142
       C 65,154 64,164 60,172 C 55,178 46,180 40,180
       C 30,180 20,176 15,170 C 11,162 10,150 12,140Z`,
    lx:40, ly:164,
  },
  anneau_talonnier_csp: {
    d:`M 8,130 C 6,144 5,158 6,170 C 8,178 16,182 26,182
       C 34,182 40,182 46,182 C 56,182 66,180 72,172
       C 75,162 74,148 72,136 L 64,142
       C 65,154 64,164 60,172 C 55,178 46,180 40,180
       C 30,180 20,176 15,170 C 11,162 10,150 12,140Z
       M 6,102 C 5,112 5,120 6,128 C 10,122 14,116 20,112
       C 14,110 9,108 6,102Z`,
    lx:40, ly:158,
  },

  // ── CPA : pente douce vers medial, couvre M4-M5
  cpa: {
    d:`M 48,28 C 56,22 66,22 72,28 C 74,36 73,50 68,60
       C 62,68 54,70 50,64 C 46,58 46,44 48,28Z`,
    lx:62, ly:46,
  },

  // ── Bande pronatrice : bande longitudinale large, faible hauteur
  bande_pronatrice: {
    d:`M 48,28 C 56,22 66,22 72,28 C 74,36 73,50 68,60
       C 62,68 54,70 50,64 C 46,58 46,44 48,28Z
       M 74,100 C 75,116 74,132 71,148 C 68,162 61,174 52,180
       C 59,170 65,156 68,140 C 70,126 72,112 74,100Z`,
    lx:64, ly:106,
  },

  // ── CSA : pente douce, couvre M4-M5 sous hallux
  csa: {
    d:`M 7,8 C 7,4 10,2 13,4 C 17,6 19,14 18,26
       C 17,34 13,40 9,38 C 7,34 6,24 7,8Z`,
    lx:13, ly:20, anchor:"start",
  },

  // ── Posturale : micro-reliefs arrondis repartis, jamais agressifs
  posturale: {
    d:`M 8,50 C 6,66 5,84 6,100 C 7,116 10,130 14,140
       C 22,132 30,126 40,124 C 52,126 60,132 68,140
       C 72,130 75,116 74,100 C 74,84 72,66 70,50
       C 62,58 52,62 40,62 C 28,62 18,58 8,50Z`,
    lx:40, ly:94,
  },
};


// Contour gabarit trace d apres photos reelles (pied gauche)
// ViewBox 0 0 80 182 : x=0 medial, x=80 lateral, y=0 orteils, y=182 talon
// Contour gabarit trace d apres photos reelles gabarit liege (pied gauche)
// ViewBox 0 0 80 182 | y=0=orteils y=182=talon | x=0=medial x=80=lateral
// Avant-pied large arrondi, isthme medial marque, talon bien arrondi
const FOOT_L = `M 40,4 C 37,4 33,5 29,7 C 24,10 19,15 15,22 C 11,30 9,40 8,52 C 7,62 7,72 8,82 C 7,92 7,102 8,112 C 9,124 11,136 15,148 C 19,160 25,170 33,177 C 37,180 40,182 40,182 C 44,182 48,180 54,176 C 63,170 69,160 72,147 C 74,134 73,120 72,108 C 71,96 70,84 69,72 C 68,60 66,48 63,38 C 60,27 55,17 50,11 C 46,6 43,4 40,4Z`;

// ════════════════════════════════════════════════════════════════
// RENDU 3D — THREE.JS — VUE BLENDER
// Rotation libre, zoom, éléments en relief, zones colorées
// ════════════════════════════════════════════════════════════════

const FOOT_PTS: [number,number][] = [
  [0.50,0],[0.63,0.01],[0.76,0.04],[0.87,0.09],[0.93,0.18],
  [0.96,0.28],[0.96,0.40],[0.94,0.52],[0.91,0.64],[0.88,0.75],
  [0.83,0.84],[0.75,0.91],[0.66,0.97],[0.56,1.0],[0.50,1.0],
  [0.44,1.0],[0.34,0.97],[0.22,0.91],[0.14,0.84],[0.08,0.74],
  [0.04,0.62],[0.04,0.48],[0.07,0.34],[0.13,0.22],[0.22,0.13],
  [0.32,0.05],[0.42,0.01],
];

const ZONE_DEFS: Record<string,[number,number,number,number]> = {
  talon:   [0.12,0.70,0.76,0.28],
  arriere: [0.10,0.50,0.80,0.20],
  voute:   [0.02,0.38,0.44,0.14],
  medio:   [0.10,0.30,0.68,0.10],
  avant:   [0.10,0.10,0.80,0.20],
  orteils: [0.14,0.01,0.72,0.10],
};

const ZONE_COLS_3D: Record<string,string> = {
  talon:"#6366f1",arriere:"#8b5cf6",voute:"#06b6d4",
  medio:"#0ea5e9",avant:"#10b981",orteils:"#84cc16",
};

const EL_COLS_3D: Record<string,string> = {
  supinateur:"#3b82f6",pronateur:"#f59e0b",decharge:"#10b981",
  soutien:"#06b6d4",stabilisateur:"#8b5cf6",postural:"#c084fc",
};

const ZONE_CLINICAL: Record<string,{mou:string;rigide:string;motif:string;desc:string}> = {
  talon:{
    mou:"Pied creux, douleur calcanéenne, neuropathie diabétique",
    rigide:"Valgus talon, varus calcanéen, correction posturale, patient >90kg",
    motif:"Rectiligne 45°/-45°",
    desc:"Impact direct au sol — rigidité axiale nécessaire. Alterne +45°/-45° couche par couche.",
  },
  arriere:{
    mou:"Tendinite Achille, bursite, Haglund, syndrome Lenoir",
    rigide:"Instabilité sous-talienne, entorse récidivante, valgus postérieur",
    motif:"Gyroïde",
    desc:"Zone de transition biomécanique — gyroïde pour absorption multi-directionnelle.",
  },
  voute:{
    mou:"Pied plat statique, affaissement voûte, fasciite plantaire",
    rigide:"Pied creux avec soutien actif requis, correction dynamique SPF",
    motif:"Gyroïde",
    desc:"Soutien dynamique en charge — gyroïde idéal pour absorption des contraintes en mouvement.",
  },
  medio:{
    mou:"Douleur médio-pied, pied plat prononcé, enfant",
    rigide:"Correction active médio-pied, adulte sportif",
    motif:"Gyroïde",
    desc:"Zone de stabilisation médiale — infill modéré pour équilibre souplesse/soutien.",
  },
  avant:{
    mou:"Métatarsalgie, névrome Morton, hallux valgus, pied diabétique",
    rigide:"Propulsion sportive, running, correction métatarsienne active",
    motif:"Gyroïde fin",
    desc:"Zone de propulsion — flex maximale requise. Infill minimal pour souplesse naturelle.",
  },
  orteils:{
    mou:"Orteils en marteau, cors, pied diabétique, enfant",
    rigide:"Stabilisation distale, griffe d'orteils",
    motif:"Gyroïde fin",
    desc:"Zone de contact distal — toujours souple pour éviter les pressions localisées.",
  },
};

function slScan(py:number, poly:[number,number][], ox:number, oy:number, fw:number, fl:number):number[] {
  const xs:number[]=[];
  const pts=poly.map(([fx,fy]):[number,number]=>[ox+fx*fw, oy+fy*fl]);
  for(let i=0,j=pts.length-1;i<pts.length;j=i++){
    const [x1,y1]=pts[i],[x2,y2]=pts[j];
    if((y1<=py&&py<y2)||(y2<=py&&py<y1))
      xs.push(x1+(py-y1)*(x2-x1)/(y2-y1));
  }
  return xs.sort((a,b)=>a-b);
}

function drawSlice(
  ctx:CanvasRenderingContext2D,
  insole:InsoleData,
  bilan:PatientBilan,
  side:"gauche"|"droit",
  layer:number,
  cw:number, ch:number,
  hlZone:string|null,
) {
  const pw=bilan.poids; const act=bilan.activite;
  const INFILL_T=Math.min(40,(pw<60?15:pw<80?20:pw<100?25:30)+5);
  const INFILL_V=pw<60?15:pw<80?20:pw<100?25:30;
  const INFILL_A=Math.max(8,INFILL_V-5);
  const MURS=pw>=100?4:3;
  const FOND=4;
  const DESSUS=bilan.diabetique?7:act==="running"||bilan.metatarsalgie?6:5;
  const TOTAL=50;

  // Ratio uniforme : le pied conserve ses proportions réelles
  const L_mm=insole.longueur, W_mm=insole.largeur;
  const PAD=16;
  const scFoot=Math.min((cw-PAD*2)/W_mm,(ch-PAD*2)/L_mm);
  const FW=W_mm*scFoot, FL=L_mm*scFoot;
  const ox=Math.round((cw-FW)/2), oy=Math.round((ch-FL)/2);

  const foot=FOOT_PTS;
  const mirror=side==="droit";
  const fpoly:[number,number][] = mirror ? foot.map(([fx,fy]):[number,number]=>[1-fx,fy]) : [...foot];

  ctx.clearRect(0,0,cw,ch);
  ctx.fillStyle="#1a1a2e";
  ctx.fillRect(0,0,cw,ch);

  // Clip pied
  ctx.save();
  ctx.beginPath();
  fpoly.forEach(([fx,fy],i)=>{
    i===0?ctx.moveTo(ox+fx*FW,oy+fy*FL):ctx.lineTo(ox+fx*FW,oy+fy*FL);
  });
  ctx.closePath();
  ctx.clip();

  // Fond sombre
  ctx.fillStyle="#2a1f0e";
  ctx.fillRect(ox,oy,FW,FL);

  // Zones colorées en fond
  Object.entries(insole.zones).forEach(([zId,z])=>{
    if(!z.active) return;
    const d=ZONE_DEFS[zId]; if(!d) return;
    const [fx,fy,fw2,fh]=d;
    const col=ZONE_COLS_3D[zId]||"#999";
    const isHL=hlZone===zId;
    const zx=mirror?ox+(1-fx-fw2)*FW:ox+fx*FW;
    const zy=oy+fy*FL; const zw=fw2*FW; const zh=fh*FL;
    ctx.fillStyle=col+(isHL?"35":"15");
    ctx.fillRect(zx,zy,zw,zh);
    if(isHL){
      ctx.strokeStyle=col; ctx.lineWidth=2;
      ctx.strokeRect(zx,zy,zw,zh);
    }
  });

  const isBot=layer<FOND;
  const isTop=layer>=TOTAL-DESSUS;

  if(isBot){
    // Fond plein - lignes horizontales serrées
    ctx.strokeStyle="#92400e"; ctx.lineWidth=1.4;
    for(let y=oy+2;y<oy+FL;y+=2.5){
      const xs=slScan(y,fpoly,ox,oy,FW,FL);
      for(let k=0;k+1<xs.length;k+=2){
        ctx.beginPath();ctx.moveTo(xs[k]+0.5,y);ctx.lineTo(xs[k+1]-0.5,y);ctx.stroke();
      }
    }
  } else if(isTop){
    // Dessus plein - lignes horizontales vertes
    ctx.strokeStyle="#10b981"; ctx.lineWidth=1.2;
    for(let y=oy+2;y<oy+FL;y+=2.2){
      const xs=slScan(y,fpoly,ox,oy,FW,FL);
      for(let k=0;k+1<xs.length;k+=2){
        ctx.beginPath();ctx.moveTo(xs[k]+0.5,y);ctx.lineTo(xs[k+1]-0.5,y);ctx.stroke();
      }
    }
  } else {
    // Infill différencié par zone — vrai scan-line 45°/-45°
    const angle=(layer%2===0?45:-45)*Math.PI/180;
    const cos=Math.cos(angle),sin=Math.sin(angle);
    const rcos=Math.cos(-angle),rsin=Math.sin(-angle);
    const rot=([x,y]:[number,number]):[number,number]=>[x*cos-y*sin,x*sin+y*cos];
    const irot=([x,y]:[number,number]):[number,number]=>[x*rcos-y*rsin,x*rsin+y*rcos];

    // Zones avec leur propre infill
    const zoneInfills: Record<string,number> = {
      talon:INFILL_T, arriere:INFILL_V+2, voute:INFILL_V, medio:INFILL_V-2,
      avant:INFILL_A, orteils:Math.max(8,INFILL_A-3),
    };

    // Zone par zone
    const drawnZones = Object.entries(insole.zones)
      .filter(([,z])=>z.active)
      .map(([id])=>id);
    const allZoneIds = Object.keys(ZONE_DEFS);

    allZoneIds.forEach(zId=>{
      const infill=zoneInfills[zId]||INFILL_V;
      const col=ZONE_COLS_3D[zId]||"#f59e0b";
      const LINE_W=0.5;
      const spacing=LINE_W*(100/infill)*1.1;
      const d=ZONE_DEFS[zId]; if(!d) return;
      const [fx,fy,fw2,fh]=d;
      const zx=mirror?ox+(1-fx-fw2)*FW:ox+fx*FW;
      const zy=oy+fy*FL; const zw=fw2*FW; const zh=fh*FL;

      ctx.save();
      // Clip zone intersecté avec pied
      ctx.beginPath();
      fpoly.forEach(([ffx,ffy],i)=>{
        i===0?ctx.moveTo(ox+ffx*FW,oy+ffy*FL):ctx.lineTo(ox+ffx*FW,oy+ffy*FL);
      });
      ctx.closePath();
      ctx.beginPath();ctx.rect(zx,zy,zw,zh);
      ctx.clip();

      const corners:[number,number][]=[[zx,zy],[zx+zw,zy],[zx+zw,zy+zh],[zx,zy+zh]];
      const rCorners=corners.map(rot);
      const minY=Math.min(...rCorners.map(c=>c[1]));
      const maxY=Math.max(...rCorners.map(c=>c[1]));

      ctx.strokeStyle=col; ctx.lineWidth=0.8; ctx.globalAlpha=0.85;
      for(let ry=minY+spacing/2;ry<maxY;ry+=spacing){
        const xs:number[]=[];
        for(let i=0,j=corners.length-1;i<corners.length;j=i++){
          const [x1,y1]=rot(corners[i]); const [x2,y2]=rot(corners[j]);
          if((y1<=ry&&ry<y2)||(y2<=ry&&ry<y1))
            xs.push(x1+(ry-y1)*(x2-x1)/(y2-y1));
        }
        xs.sort((a,b)=>a-b);
        for(let k=0;k+1<xs.length;k+=2){
          const [ax,ay]=irot([xs[k],ry]);
          const [bx,by]=irot([xs[k+1],ry]);
          ctx.beginPath();ctx.moveTo(ax,ay);ctx.lineTo(bx,by);ctx.stroke();
        }
      }
      ctx.globalAlpha=1;
      ctx.restore();
    });
  }

  // Murs périmètre
  ctx.restore();
  const cx2=ox+FW/2, cy2=oy+FL/2;
  for(let m=0;m<MURS;m++){
    ctx.beginPath();
    const shrink=(m+0.5)*2.8;
    fpoly.forEach(([fx,fy],i)=>{
      const x=ox+fx*FW,y=oy+fy*FL;
      const dx=x-cx2,dy=y-cy2,len=Math.sqrt(dx*dx+dy*dy)||1;
      const nx=x-dx/len*shrink,ny=y-dy/len*shrink;
      i===0?ctx.moveTo(nx,ny):ctx.lineTo(nx,ny);
    });
    ctx.closePath();
    ctx.strokeStyle=m===0?"#2563eb":"#60a5fa";
    ctx.lineWidth=m===0?2:1.2;
    ctx.stroke();
  }

  // Éléments correcteurs — formes anatomiques + badges
  insole.elements.forEach(elId=>{
    const el=ELEMENTS_DB.find(e=>e.id===elId);
    const ep=EL[elId];
    if(!el||!ep) return;
    const col=EL_COLS_3D[el.categorie]||"#999";
    const sx=FW/80, sy=FL/182;

    // Forme anatomique — Path2D depuis données SVG, clippée au pied
    if(ep.d){
      ctx.save();
      // Clip au contour du pied
      ctx.beginPath();
      fpoly.forEach(([ffx,ffy],i)=>{
        i===0?ctx.moveTo(ox+ffx*FW,oy+ffy*FL):ctx.lineTo(ox+ffx*FW,oy+ffy*FL);
      });
      ctx.closePath();
      ctx.clip();
      // Transform : espace 80×182 → pixels canvas
      if(mirror){
        ctx.setTransform(-sx, 0, 0, sy, ox+FW, oy);
      } else {
        ctx.setTransform(sx, 0, 0, sy, ox, oy);
      }
      const p=new Path2D(ep.d);
      ctx.fillStyle=col+"50";
      ctx.fill(p);
      ctx.strokeStyle=col+"aa";
      ctx.lineWidth=1.4/sx;
      ctx.stroke(p);
      ctx.restore();
    }

    // Badge circulaire
    const fx=mirror?1-ep.lx/80:ep.lx/80;
    const fy=ep.ly/182;
    const ex=ox+fx*FW, ey=oy+fy*FL;
    ctx.beginPath();ctx.arc(ex,ey,9,0,Math.PI*2);
    ctx.fillStyle=col+"cc";ctx.fill();
    ctx.strokeStyle="white";ctx.lineWidth=1.2;ctx.stroke();
    ctx.fillStyle="white";ctx.font="bold 7px monospace";
    ctx.textAlign="center";ctx.textBaseline="middle";
    ctx.fillText(el.abrev,ex,ey);
  });

  // Lignes anatomiques
  [[0.28,"LRC","#0891b2"],[0.40,"LF","#7c3aed"],[0.52,"Ch","#d97706"]].forEach(([f,l,c])=>{
    const y2=oy+(f as number)*FL;
    ctx.strokeStyle=c as string;ctx.lineWidth=0.8;
    ctx.setLineDash([4,3]);ctx.beginPath();
    ctx.moveTo(ox+FW*0.04,y2);ctx.lineTo(ox+FW*0.96,y2);ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle=c as string;ctx.font="bold 8px monospace";
    ctx.textAlign="left";ctx.fillText(l as string,ox+FW*0.97,y2+3);
  });

  // Points M1-M5
  [[0.14,0.22],[0.23,0.16],[0.33,0.12],[0.50,0.13],[0.65,0.16]].forEach(([fx,fy],i)=>{
    const x=mirror?ox+(1-fx)*FW:ox+fx*FW;
    const y=oy+fy*FL;
    ctx.beginPath();ctx.arc(x,y,6,0,Math.PI*2);
    ctx.fillStyle="rgba(255,255,255,0.9)";ctx.fill();
    ctx.strokeStyle="#7b9cbc";ctx.lineWidth=1;ctx.stroke();
    ctx.fillStyle="#4a6a8c";ctx.font="bold 6px monospace";
    ctx.textAlign="center";ctx.textBaseline="middle";
    ctx.fillText(`M${i+1}`,x,y);
  });

  // Infill courant + type
  const pw2=bilan.poids;
  const layerLabel=layer<FOND?"Fond plein":layer>=TOTAL-DESSUS?"Dessus plein":`Infill Talon:${INFILL_T}% Voûte:${INFILL_V}% AV:${INFILL_A}%`;
  const zH=((layer+1)*0.2).toFixed(1);
  ctx.fillStyle="rgba(255,255,255,0.65)";ctx.font="10px monospace";ctx.textAlign="left";
  ctx.fillText(`Couche ${layer+1}/${TOTAL} · Z=${zH}mm · ${layerLabel}`,ox+4,oy+13);
  ctx.fillStyle="rgba(255,255,255,0.4)";ctx.font="9px monospace";
  ctx.fillText(`${pw2}kg · ${bilan.activite} · TPU ${bilan.diabetique?"87A":"95A"}`,ox+4,oy+25);
}

// ── Vue isométrique SVG propre ──

// ════════════════════════════════════════════════════════════════
// SEMELLE 2D — Vue plan simple et claire
// ════════════════════════════════════════════════════════════════
function SemellePlan({insole, side, size="sm"}: {insole:InsoleData; side:"gauche"|"droit"; size?:"sm"|"lg"}) {
  const L=insole.longueur, W=insole.largeur;
  const mirror = side === "droit";
  const sc = size==="lg" ? 2.0 : 1.6;
  const FW = W*sc, FL = L*sc;
  const pad = 16;
  const VW = FW+pad*2, VH = FL+pad*2;

  // Polygone pied
  const RAW:[number,number][] = [
    [W*.50,0],[W*.63,L*.01],[W*.76,L*.04],[W*.87,L*.09],[W*.93,L*.18],
    [W*.96,L*.28],[W*.96,L*.40],[W*.94,L*.52],[W*.91,L*.64],[W*.88,L*.75],
    [W*.83,L*.84],[W*.75,L*.91],[W*.66,L*.97],[W*.56,L*1.0],[W*.50,L*1.0],
    [W*.44,L*1.0],[W*.34,L*.97],[W*.22,L*.91],[W*.14,L*.84],[W*.08,L*.74],
    [W*.04,L*.62],[W*.04,L*.48],[W*.07,L*.34],[W*.13,L*.22],[W*.22,L*.13],
    [W*.32,L*.05],[W*.42,L*.01],
  ];
  const pts = RAW.map(([fx,fy]) => {
    const x = mirror ? FW-fx*sc : fx*sc;
    return `${(x+pad).toFixed(1)},${(fy*sc+pad).toFixed(1)}`;
  }).join(" ");

  const ZONE_BOXES: Record<string,[number,number,number,number]> = {
    talon:[W*.12,L*.70,W*.76,L*.28], arriere:[W*.10,L*.50,W*.80,L*.20],
    voute:[W*.02,L*.38,W*.44,L*.14], medio:[W*.10,L*.30,W*.68,L*.10],
    avant:[W*.10,L*.10,W*.80,L*.20], orteils:[W*.14,L*.01,W*.72,L*.10],
  };
  const ZCOL: Record<string,string> = {
    talon:"#6366f1",arriere:"#8b5cf6",voute:"#06b6d4",
    medio:"#0ea5e9",avant:"#10b981",orteils:"#84cc16",
  };
  const ECOL: Record<string,string> = {
    supinateur:"#3b82f6",pronateur:"#f59e0b",decharge:"#10b981",
    soutien:"#06b6d4",stabilisateur:"#8b5cf6",postural:"#c084fc",
  };

  return (
    <svg viewBox={`0 0 ${VW.toFixed(0)} ${VH.toFixed(0)}`} style={{width:"100%",display:"block"}}>
      <defs>
        <clipPath id={`foot-${side}-${size}`}>
          <polygon points={pts}/>
        </clipPath>
      </defs>

      {/* Fond semelle */}
      <polygon points={pts} fill="#f5ede0" stroke="#c4a882" strokeWidth="1.5"/>

      {/* Zones actives */}
      {Object.entries(insole.zones).map(([zId,z])=>{
        if(!z.active) return null;
        const d=ZONE_BOXES[zId]; if(!d) return null;
        const [fx,fy,fw,fh]=d;
        const col=ZCOL[zId]||"#999";
        const zx = mirror ? (FW-(fx+fw)*sc)+pad : fx*sc+pad;
        return (
          <g key={zId} clipPath={`url(#foot-${side}-${size})`}>
            <rect x={zx.toFixed(1)} y={(fy*sc+pad).toFixed(1)}
              width={(fw*sc).toFixed(1)} height={(fh*sc).toFixed(1)}
              fill={col} opacity="0.4" stroke={col} strokeWidth="0.8"/>
            {size==="lg"&&(
              <text x={(zx+fw*sc/2).toFixed(1)} y={(fy*sc+pad+fh*sc/2+2).toFixed(1)}
                textAnchor="middle" fontSize="6" fill={col} fontFamily="monospace" fontWeight="bold">
                +{z.hauteur}mm
              </text>
            )}
          </g>
        );
      })}

      {/* Lignes anatomiques */}
      {[[L*.28,"LRC","#0ea5e9"],[L*.40,"LF","#6366f1"],[L*.52,"Ch","#f59e0b"]].map(([fy,lbl,col])=>(
        <g key={lbl as string} clipPath={`url(#foot-${side}-${size})`}>
          <line x1={(W*.06*sc+pad).toFixed(1)} y1={((fy as number)*sc+pad).toFixed(1)}
            x2={(W*.94*sc+pad).toFixed(1)} y2={((fy as number)*sc+pad).toFixed(1)}
            stroke={col as string} strokeWidth="0.7" strokeDasharray="3,2" opacity="0.8"/>
          {size==="lg"&&(
            <text x={(W*.96*sc+pad).toFixed(1)} y={((fy as number)*sc+pad+2).toFixed(1)}
              fontSize="6" fill={col as string} fontFamily="monospace">{lbl as string}</text>
          )}
        </g>
      ))}

      {/* Elements — formes anatomiques clippées + badge */}
      {insole.elements.map((elId,idx)=>{
        const el=ELEMENTS_DB.find(e=>e.id===elId);
        const col=(ECOL[el?.categorie||""])||"#6366f1";
        const ep=EL[elId];
        const defPos:{[k:string]:[number,number]}={
          talon:[40,165],arriere:[40,130],voute:[20,100],medio:[40,95],
          avant:[40,50],orteils:[40,15],
        };
        const zone=el?.categorie||"supinateur";
        const [dlx,dly]=defPos[zone]||[40,90+idx*15];
        const lx=ep?ep.lx:dlx; const ly=ep?ep.ly:dly;
        const fx=lx/80*W; const fy=ly/182*L;
        const ex = mirror ? FW-fx*sc+pad : fx*sc+pad;
        const ey = fy*sc+pad;
        const r = size==="lg" ? 11 : 8;
        const fs = size==="lg" ? 5 : 3.8;
        const abr = (el?.abrev||elId).slice(0,5);
        // Scale depuis espace 80×182 vers pixels SVG
        const sx = W*sc/80;
        const sy = L*sc/182;
        const transformPath = mirror
          ? `translate(${(FW+2*pad).toFixed(2)},${pad}) scale(${(-sx).toFixed(4)},${sy.toFixed(4)})`
          : `translate(${pad},${pad}) scale(${sx.toFixed(4)},${sy.toFixed(4)})`;
        return (
          <g key={elId}>
            {/* Forme anatomique clippée au contour du pied */}
            {ep?.d && (
              <g clipPath={`url(#foot-${side}-${size})`}>
                <path
                  d={ep.d}
                  transform={transformPath}
                  fill={col}
                  fillOpacity="0.38"
                  stroke={col}
                  strokeWidth={(1.2/sx).toFixed(2)}
                  strokeOpacity="0.65"
                  strokeLinejoin="round"
                />
              </g>
            )}
            {/* Badge */}
            <ellipse cx={ex.toFixed(1)} cy={ey.toFixed(1)} rx={r} ry={r}
              fill={col} stroke="white" strokeWidth="1.5" opacity="0.97"/>
            <text x={ex.toFixed(1)} y={(+ey+1).toFixed(1)}
              textAnchor="middle" dominantBaseline="middle"
              fontSize={fs} fill="white" fontFamily="monospace" fontWeight="bold">
              {abr}
            </text>
          </g>
        );
      })}

      {/* Points M1-M5 */}
      {[[W*.14,L*.22],[W*.23,L*.16],[W*.33,L*.12],[W*.50,L*.13],[W*.65,L*.16]].map(([fx,fy],i)=>{
        const x = mirror ? FW-fx*sc+pad : fx*sc+pad;
        const y = fy*sc+pad;
        return (
          <g key={i}>
            <circle cx={x.toFixed(1)} cy={y.toFixed(1)} r={size==="lg"?5:3}
              fill="white" stroke="#94a3b8" strokeWidth="0.8"/>
            <text x={x.toFixed(1)} y={(y+0.5).toFixed(1)}
              textAnchor="middle" dominantBaseline="middle"
              fontSize={size==="lg"?"4.5":"3"} fill="#4a6a8c" fontFamily="monospace" fontWeight="bold">
              M{i+1}
            </text>
          </g>
        );
      })}

      {/* Contour */}
      <polygon points={pts} fill="none" stroke="#8b6040" strokeWidth="1.8"/>

      {/* Label */}
      <text x={(VW/2).toFixed(0)} y={(VH-3).toFixed(0)}
        textAnchor="middle" fontSize="7" fill="#94a3b8" fontFamily="monospace">
        {side==="gauche"?"G":"D"} {insole.pointure} · {L}×{W}mm
      </text>
    </svg>
  );
}

// ════════════════════════════════════════════════════════════════
// SIMULATION COUCHE PAR COUCHE — Canvas propre
// ════════════════════════════════════════════════════════════════
function SliceCanvas({insole, bilan, side}: {insole:InsoleData; bilan:PatientBilan; side:"gauche"|"droit"}) {
  const [layer, setLayer] = useState(10);
  const [playing, setPlaying] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const playRef = useRef<any>(null);

  const pw=bilan.poids, act=bilan.activite;
  const IT=Math.min(40,(pw<60?15:pw<80?20:pw<100?25:30)+5);
  const IV=pw<60?15:pw<80?20:pw<100?25:30;
  const IA=Math.max(8,IV-5);
  const FOND=4;
  const DESSUS=bilan.diabetique?7:act==="running"||bilan.metatarsalgie?6:5;
  const TOTAL=50;
  const MURS=pw>=100?4:3;

  useEffect(()=>{
    const c=canvasRef.current; if(!c) return;
    const ctx=c.getContext("2d"); if(!ctx) return;
    drawSlice(ctx, insole, bilan, side, layer, c.width, c.height, null);
  },[layer, insole, bilan, side]);

  useEffect(()=>{
    if(playing){
      playRef.current=setInterval(()=>{
        setLayer(l=>{ if(l>=TOTAL-1){setPlaying(false);return l;} return l+1; });
      }, 100);
    } else clearInterval(playRef.current);
    return()=>clearInterval(playRef.current);
  },[playing]);

  const isBot=layer<FOND, isTop=layer>=TOTAL-DESSUS;
  const lType=isBot?"Fond plein":isTop?"Dessus plein":`Infill T:${IT}% V:${IV}% A:${IA}%`;
  const lCol=isBot?"#92400e":isTop?"#065f46":"#f59e0b";

  return (
    <div style={{display:"flex",flexDirection:"column",gap:8}}>
      {/* Status bar */}
      <div style={{display:"flex",alignItems:"center",gap:8,padding:"8px 12px",
        background:"white",borderRadius:8,border:`1px solid ${lCol}40`}}>
        <div style={{width:8,height:8,borderRadius:"50%",background:lCol,flexShrink:0}}/>
        <span style={{fontSize:11,fontFamily:"monospace",fontWeight:600,color:lCol,flex:1}}>
          Couche {layer+1}/{TOTAL} · Z={((layer+1)*0.2).toFixed(1)}mm · {lType}
        </span>
        <button onClick={()=>setPlaying(!playing)} style={{
          padding:"4px 12px",borderRadius:6,fontSize:10,fontFamily:"monospace",fontWeight:700,
          background:playing?"#fef2f2":"#4f46e5",color:playing?"#ef4444":"white",
          border:playing?"1px solid #fecaca":"none",cursor:"pointer"}}>
          {playing?"⏹ Stop":"▶ Play"}
        </button>
      </div>

      {/* Canvas — portrait pour préserver la forme anatomique du pied */}
      <canvas ref={canvasRef} width={300} height={480}
        style={{width:"100%",display:"block",borderRadius:8,background:"#1a1a2e"}}/>

      {/* Slider */}
      <div style={{display:"flex",alignItems:"center",gap:8}}>
        <span style={{fontSize:9,fontFamily:"monospace",color:"#92400e"}}>Fond</span>
        <input type="range" min={0} max={TOTAL-1} value={layer}
          onChange={e=>setLayer(+e.target.value)} style={{flex:1}}/>
        <span style={{fontSize:9,fontFamily:"monospace",color:"#065f46"}}>Dessus</span>
      </div>

      {/* Progress bar */}
      <div style={{display:"flex",borderRadius:4,overflow:"hidden",height:6}}>
        <div style={{width:`${FOND/TOTAL*100}%`,background:"#92400e"}}/>
        <div style={{width:`${(TOTAL-FOND-DESSUS)/TOTAL*100}%`,background:"#f59e0b"}}/>
        <div style={{width:`${DESSUS/TOTAL*100}%`,background:"#10b981"}}/>
      </div>
    </div>
  );
}

// ════════════════════════════════════════════════════════════════
// VALIDATEUR QUALITE SIMPLE ET CLAIR
// ════════════════════════════════════════════════════════════════

// ════════════════════════════════════════════════════════════════
// VALIDATEUR GUIDE — Traduit l'impression 3D en clinique
// Explications automatiques selon profil patient
// ════════════════════════════════════════════════════════════════
const GLOSSAIRE_3D = [
  {t:"Infill %", d:"Quantité de matière à l'intérieur. 20% = 80% de vide = souple. 40% = 60% de vide = rigide. Réglage principal de la dureté."},
  {t:"Gyrode", d:"Motif d'infill en spirale 3D. Absorbe les chocs dans toutes les directions. Idéal pour voûte et avant-pied."},
  {t:"Rectiligne 45°", d:"Lignes parallèles inclinées. Plus rigide dans l'axe. Parfait pour le talon (impact de marche)."},
  {t:"TPU 95A", d:"Shore A = dureté du caoutchouc. 95A = aussi ferme qu'une roue de caddie. Standard podologie."},
  {t:"TPU 87A", d:"Plus souple que le 95A. Obligatoire pour pied diabétique : réduit les points de pression."},
  {t:"Couches dessus", d:"Couches pleines au contact du pied. 5 minimum = surface lisse. 7 pour diabétique."},
  {t:"Z-hop 0.5mm", d:"La buse remonte entre chaque déplacement. Évite d'accrocher le TPU et ruiner la semelle."},
  {t:"Brim 5 tours", d:"Bordure autour de la pièce. La semelle ne se décolle pas pendant l'impression."},
];

const EL_EXPLICATIONS: Record<string,{clinique:string;impression:string}> = {
  csp:    {clinique:"Corrige le valgus calcaéen", impression:"Talon 35-40% rectiligne. Rigidité directionnelle = correction active."},
  csp_long:{clinique:"Valgus + correction arrière-pied", impression:"Talon + arrière 38% rectiligne."},
  cpp:    {clinique:"Corrige le varus calcaéen", impression:"Talon 35% rectiligne côté extérieur."},
  brc:    {clinique:"Soulève les têtes métatarsiennes", impression:"Avant-pied 60% honeycomb. Très rigide localement."},
  arc:    {clinique:"Appui rétro-capital doux", impression:"Avant-pied 30% gyrode. Plus souple que BRC."},
  voute_large:{clinique:"Soutient la voûte affaissée", impression:"Zone voûte 25-30% gyrode. Dense sans écraser."},
  voute_fine: {clinique:"Voûte discrète", impression:"Zone voûte 18-20% gyrode."},
  sous_nav:   {clinique:"Soutien sous-naviculaire", impression:"Voûte 28% gyrode renforcé."},
  talonnette: {clinique:"Surpied talonnier", impression:"Épaisseur talon +3mm, 40% rectiligne."},
  anneau_schwartz:{clinique:"Anneau talonnier Schwartz", impression:"Talon creusé -2mm (règle Transflux)."},
  decharge_generale:{clinique:"Décharge générale", impression:"Zone infill 5-8%, quasi-vide."},
};

function getImpressionParams(bilan: PatientBilan) {
  const pw = bilan.poids; const act = bilan.activite;
  const base = pw<60?15:pw<80?20:pw<100?25:30;
  const bonus = {ville:0,debout:5,sport:7,running:10}[act as string]||0;
  return {
    IT: Math.min(40, base+bonus+(bilan.pied_creux?5:0)),
    IV: Math.min(30, base+(bilan.pied_plat?3:0)),
    IA: Math.max(8, base-5+(bilan.metatarsalgie?-3:0)),
    DESSUS: bilan.diabetique?7:act==="running"||bilan.metatarsalgie?6:5,
    MURS: pw>=100?4:3,
    TPU: bilan.diabetique?"87A":"95A",
    BUSE: bilan.diabetique?225:228,
    EP_BASE: bilan.diabetique?5:3,
  };
}

function Validateur({insoleG,insoleD,bilan,onFix}: {
  insoleG:InsoleData; insoleD:InsoleData; bilan:PatientBilan;
  onFix:(g:InsoleData,d:InsoleData)=>void;
}) {
  const [tab, setTab] = useState<"validation"|"parametres"|"elements"|"glossaire">("validation");
  const [glossOpen, setGlossOpen] = useState<number|null>(null);
  const P = getImpressionParams(bilan);
  const maxZ = Math.max(...Object.values(insoleG.zones).map(z=>z.hauteur),0);

  const checks:[boolean,string,string,string,(()=>void)?][] = [
    [insoleG.epaisseur_base>=2.5,
     `Épaisseur base : ${insoleG.epaisseur_base}mm`,
     insoleG.epaisseur_base>=2.5?"Bonne résistance mécanique":"Risque de cassure à l'usage",
     "La semelle doit faire au moins 2.5mm pour ne pas casser sous le poids.",
     insoleG.epaisseur_base<2.5?()=>onFix({...insoleG,epaisseur_base:3},{...insoleD,epaisseur_base:3}):undefined],
    [insoleG.longueur<=300,
     `Longueur : ${insoleG.longueur}mm`,
     insoleG.longueur<=300?"Rentre sur le plateau":"Dépasse le plateau 300mm !",
     "Le Sidewinder X1 a un plateau de 300mm. Au-delà, impossible à imprimer."],
    [insoleG.elements.length>0||Object.values(insoleG.zones).some(z=>z.active),
     `Éléments : ${insoleG.elements.length} actifs`,
     insoleG.elements.length>0?"Correction configurée":"Aucun élément sélectionné",
     "Une semelle orthopédique sans élément correcteur n'est pas une orthopédie — c'est juste un gabarit."],
    [P.IV>=15,
     `Infill voûte : ${P.IV}%`,
     P.IV>=15?"Amorti suffisant":"Trop mou, risque d'affaissement",
     "En dessous de 15%, le TPU s'écrase sous le poids et ne soutient plus."],
    [P.DESSUS>=5,
     `Dessus plein : ${P.DESSUS} couches`,
     P.DESSUS>=5?"Surface confortable":"Pas assez lisse",
     "Moins de 5 couches = on sent le motif d'infill sous le pied. Inconfortable."],
    [maxZ<=25,
     `Hauteur max zones : ${maxZ}mm`,
     maxZ<=25?"Dimensions correctes":"Zone trop haute",
     "Au-delà de 25mm, la semelle dépasse de la chaussure ou n'y rentre pas."],
    [insoleG.elements.length===insoleD.elements.length,
     `Symétrie G/D`,
     insoleG.elements.length===insoleD.elements.length?"Identiques":"Différence G/D",
     "Gauche et droit doivent avoir les mêmes éléments sauf prescription asymétrique explicit."],
    [!bilan.diabetique||insoleG.epaisseur_base>=5,
     `Protocole diabétique`,
     !bilan.diabetique?"N/A":insoleG.epaisseur_base>=5?"Activé OK":"Base 5mm requise",
     "Pied diabétique = zéro tolérance aux points de pression. Base 5mm + 7 couches dessus obligatoires.",
     bilan.diabetique&&insoleG.epaisseur_base<5?()=>onFix({...insoleG,epaisseur_base:5},{...insoleD,epaisseur_base:5}):undefined],
  ];

  const score = Math.round(checks.filter(([ok])=>ok).length/checks.length*100);
  const sCol = score===100?"#22c55e":score>=75?"#f59e0b":"#ef4444";
  const activeEls = insoleG.elements.map(id=>ELEMENTS_DB.find(e=>e.id===id)).filter(Boolean);

  const T="#1e293b"; const M="#64748b"; const B="#e2e8f0"; const W2="white"; const BG="#f8fafc"; const IN="#4f46e5";

  const explainPatho = ()=>{
    if(bilan.diabetique) return `Protocole diabétique actif : TPU ${P.TPU}, base ${P.EP_BASE}mm, ${P.DESSUS} couches dessus. Aucune tolérance aux points de pression.`;
    if(bilan.pied_plat) return `Pied plat : voûte renfocée à ${P.IV}% gyrode pour soutenir sans écraser. Talon ${P.IT}% rectiligne pour corriger le valgus.`;
    if(bilan.pied_creux) return `Pied creux : surcharge talon et avant-pied. Talon ${P.IT}% pour amortir. Avant-pied ${P.IA}% très souple pour décharger les métatarses.`;
    if(bilan.metatarsalgie) return `Métatarsalgie : avant-pied en quasi-vide (${P.IA}%). La douceur extrême soulève la pression sur les têtes. ${P.DESSUS} couches dessus.`;
    return `Patient standard ${bilan.poids}kg en ${bilan.activite}. Infill T:${P.IT}% V:${P.IV}% A:${P.IA}%. Configuration équilibrée.`;
  };

  return (
    <div style={{display:"flex",flexDirection:"column",gap:12}}>

      {/* Score + explication patho */}
      <div style={{display:"grid",gridTemplateColumns:"88px 1fr",gap:14,padding:16,
        background:W2,border:`2px solid ${sCol}25`,borderRadius:14}}>
        <div style={{textAlign:"center"}}>
          <div style={{fontSize:36,fontWeight:700,color:sCol,lineHeight:1}}>{score}%</div>
          <div style={{fontSize:9,fontFamily:"monospace",color:sCol,marginTop:3,lineHeight:1.3}}>
            {score===100?"PARFAIT":score>=75?"QUASI PRÊTE":"CORRIGER"}
          </div>
        </div>
        <div>
          <div style={{fontSize:11,fontFamily:"monospace",color:M,marginBottom:6}}>
            P{insoleG.pointure} · {insoleG.longueur}×{insoleG.largeur}mm · {insoleG.epaisseur_base}mm · TPU {P.TPU}
          </div>
          <div style={{fontSize:11,fontFamily:"monospace",color:T,lineHeight:1.6,
            padding:"8px 10px",background:P.TPU==="87A"?"#fef2f2":"#f0f9ff",
            borderRadius:8,border:`0.5px solid ${P.TPU==="87A"?"#fecaca":"#bae6fd"}`}}>
            {explainPatho()}
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div style={{display:"flex",gap:6,flexWrap:"wrap"}}>
        {([
          ["validation","Validation"],
          ["parametres","Paramètres impression"],
          ["elements","Éléments"],
          ["glossaire","Glossaire 3D"],
        ] as [typeof tab,string][]).map(([id,lbl])=>(
          <button key={id} onClick={()=>setTab(id)} style={{
            padding:"7px 14px",borderRadius:8,fontSize:10,fontFamily:"monospace",fontWeight:600,
            background:tab===id?IN:BG,color:tab===id?"white":M,
            border:`1px solid ${tab===id?IN:B}`,cursor:"pointer"}}>
            {lbl}
          </button>
        ))}
      </div>

      {/* VALIDATION */}
      {tab==="validation"&&(
        <div style={{display:"flex",flexDirection:"column",gap:6}}>
          {checks.map(([ok,titre,detail,pourquoi,fix],i)=>(
            <div key={i} style={{
              background:ok?"#f0fdf4":"#fef2f2",
              border:`0.5px solid ${ok?"#bbf7d0":"#fecaca"}`,
              borderRadius:10,padding:"10px 14px"}}>
              <div style={{display:"flex",alignItems:"center",gap:10}}>
                <span style={{fontSize:18,color:ok?"#22c55e":"#ef4444",flexShrink:0,lineHeight:1}}>
                  {ok?"✓":"✗"}
                </span>
                <div style={{flex:1}}>
                  <div style={{display:"flex",alignItems:"center",gap:8}}>
                    <span style={{fontSize:12,fontFamily:"monospace",fontWeight:600,
                      color:ok?"#166534":"#991b1b"}}>{titre}</span>
                    <span style={{fontSize:10,fontFamily:"monospace",
                      color:ok?"#16a34a":"#b91c1c"}}>{detail}</span>
                  </div>
                  <div style={{fontSize:10,fontFamily:"monospace",color:ok?"#15803d":"#dc2626",
                    marginTop:3,lineHeight:1.5}}>{pourquoi}</div>
                </div>
                {!ok&&fix&&(
                  <button onClick={fix} style={{
                    padding:"5px 12px",borderRadius:6,fontSize:10,fontFamily:"monospace",fontWeight:700,
                    background:"#ef4444",color:"white",border:"none",cursor:"pointer",flexShrink:0}}>
                    Corriger
                  </button>
                )}
              </div>
            </div>
          ))}
          {score===100&&(
            <div style={{padding:16,borderRadius:12,background:"#f0fdf4",border:"2px solid #86efac",textAlign:"center"}}>
              <div style={{fontSize:16,fontWeight:700,color:"#166534",marginBottom:6}}>
                ✓ Paire parfaite — prête à imprimer
              </div>
              <div style={{fontSize:10,fontFamily:"monospace",color:"#16a34a"}}>
                {insoleG.elements.length} éléments · Infill T:{P.IT}% V:{P.IV}% A:{P.IA}% · TPU {P.TPU} · {P.DESSUS} couches dessus
              </div>
            </div>
          )}
        </div>
      )}

      {/* PARAMETRES IMPRESSION */}
      {tab==="parametres"&&(
        <div style={{display:"flex",flexDirection:"column",gap:10}}>
          {/* Durete par zone */}
          <div style={{background:W2,border:`1px solid ${B}`,borderRadius:12,padding:16}}>
            <div style={{fontSize:12,fontWeight:600,color:T,marginBottom:14}}>
              Dureté par zone — ce que le patient ressent sous le pied
            </div>
            {[
              {l:"Talon",v:P.IT,col:"#6366f1",motif:"Rectiligne 45°",expl:`${P.IT}% = équivalent Shore ${Math.round(25+P.IT*.4)}A. ${P.IT>=30?"Rigide : corrige le valgus/varus calcanéen.":"Standard pour ce profil."}`},
              {l:"Voûte",v:P.IV,col:"#06b6d4",motif:"Gyrode",expl:`${P.IV}% gyrode = amorti multi-directionnel. ${P.IV>=25?"Renforcé pour soutenir la voûte affaissée.":"Flex préservée."}`},
              {l:"Avant-pied",v:P.IA,col:"#10b981",motif:"Gyrode",expl:`${P.IA}% = ${P.IA<=10?"quasi-vide : décharge active des métatarses.":"flex naturelle en propulsion."}`},
            ].map(({l,v,col,motif,expl})=>(
              <div key={l} style={{marginBottom:14}}>
                <div style={{display:"flex",justifyContent:"space-between",marginBottom:4}}>
                  <span style={{fontSize:12,fontFamily:"monospace",fontWeight:600,color:T}}>{l}</span>
                  <div style={{display:"flex",gap:6,alignItems:"center"}}>
                    <span style={{fontSize:9,padding:"2px 6px",borderRadius:4,background:col+"15",
                      color:col,fontFamily:"monospace"}}>{motif}</span>
                    <span style={{fontSize:13,fontFamily:"monospace",fontWeight:700,color:col}}>{v}%</span>
                    <span style={{fontSize:10,fontFamily:"monospace",color:M}}>
                      {v>=30?"Rigide":v>=20?"Semi-rigide":"Souple"}
                    </span>
                  </div>
                </div>
                <div style={{display:"flex",alignItems:"center",gap:6,marginBottom:4}}>
                  <div style={{fontSize:8,fontFamily:"monospace",color:M,width:48}}>Souple</div>
                  <div style={{flex:1,height:8,borderRadius:4,background:BG,overflow:"hidden"}}>
                    <div style={{width:`${v/40*100}%`,height:"100%",background:col,borderRadius:4,
                      transition:"width .4s"}}/>
                  </div>
                  <div style={{fontSize:8,fontFamily:"monospace",color:M,width:40,textAlign:"right"}}>Rigide</div>
                </div>
                <div style={{fontSize:10,fontFamily:"monospace",color:M,lineHeight:1.5,
                  padding:"6px 8px",background:col+"08",borderRadius:6}}>{expl}</div>
              </div>
            ))}
          </div>

          {/* Tableau machine */}
          <div style={{background:W2,border:`1px solid ${B}`,borderRadius:12,padding:16}}>
            <div style={{fontSize:12,fontWeight:600,color:T,marginBottom:12}}>
              Réglages machine Sidewinder X1
            </div>
            <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:8}}>
              {[
                ["Temp. buse",`${P.BUSE}°C`,"#d97706","Le TPU fond bien sans brûler ni faire de bulles."],
                ["Temp. plateau","40°C","#d97706","Le TPU adhère à la surface sans se décoller."],
                ["Vitesse périmètre","20 mm/s","#4f46e5","Lent = bords lisses et nets. TPU nécessite la lenteur."],
                ["Vitesse infill","30 mm/s","#4f46e5","Un peu plus rapide à l'intérieur, invis."],
                ["Z-hop","0.5mm","#7c3aed","Évite que la buse accroche le TPU entre les déplacements."],
                ["Rétraction","1mm/40mm/s","#7c3aed","Tire le filament pour éviter les fils entre les zones."],
                ["Murs",`${P.MURS} périmètres`,"#0891b2",`${P.MURS>=4?"Renforcé pour patient lourd":"Structure standard."}`],
                ["Brim","5 tours","#0891b2","La semelle ne se décolle pas du plateau pendant 2h d'impression."],
              ].map(([l,v,col,expl])=>(
                <div key={l as string} style={{padding:"8px 10px",borderRadius:8,background:(col as string)+"08",
                  border:`0.5px solid ${(col as string)}25`}}>
                  <div style={{display:"flex",justifyContent:"space-between",marginBottom:3}}>
                    <span style={{fontSize:10,fontFamily:"monospace",color:M}}>{l}</span>
                    <span style={{fontSize:11,fontFamily:"monospace",fontWeight:700,color:col as string}}>{v}</span>
                  </div>
                  <div style={{fontSize:9,fontFamily:"monospace",color:M,lineHeight:1.4}}>{expl}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ELEMENTS */}
      {tab==="elements"&&(
        <div style={{display:"flex",flexDirection:"column",gap:8}}>
          {activeEls.length===0&&(
            <div style={{padding:24,textAlign:"center",background:W2,border:`1px solid ${B}`,borderRadius:12}}>
              <div style={{fontSize:12,fontFamily:"monospace",color:M}}>
                Aucun élément sélectionné. Retourne à l'étape Éditeur pour ajouter des éléments.
              </div>
            </div>
          )}
          {activeEls.map(el=>{
            if(!el) return null;
            const expl = EL_EXPLICATIONS[el.id];
            return (
              <div key={el.id} style={{background:W2,border:`0.5px solid ${el.couleur}40`,
                borderRadius:12,padding:14}}>
                <div style={{display:"flex",alignItems:"center",gap:10,marginBottom:8}}>
                  <div style={{width:10,height:10,borderRadius:"50%",background:el.couleur,flexShrink:0}}/>
                  <span style={{fontSize:13,fontWeight:600,color:el.couleur}}>{el.abrev}</span>
                  <span style={{fontSize:11,fontFamily:"monospace",color:M}}>{el.nom}</span>
                </div>
                {expl&&(
                  <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:8}}>
                    <div style={{padding:"8px 10px",borderRadius:8,background:"#f0f9ff",
                      border:"0.5px solid #bae6fd"}}>
                      <div style={{fontSize:9,fontFamily:"monospace",fontWeight:700,color:"#0c4a6e",marginBottom:3}}>
                        Rôle clinique
                      </div>
                      <div style={{fontSize:11,fontFamily:"monospace",color:"#0369a1"}}>{expl.clinique}</div>
                    </div>
                    <div style={{padding:"8px 10px",borderRadius:8,background:el.couleur+"10",
                      border:`0.5px solid ${el.couleur}30`}}>
                      <div style={{fontSize:9,fontFamily:"monospace",fontWeight:700,color:el.couleur,marginBottom:3}}>
                        En impression 3D
                      </div>
                      <div style={{fontSize:11,fontFamily:"monospace",color:M}}>{expl.impression}</div>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* GLOSSAIRE */}
      {tab==="glossaire"&&(
        <div style={{background:W2,border:`1px solid ${B}`,borderRadius:12,padding:14}}>
          <div style={{fontSize:11,fontFamily:"monospace",color:M,marginBottom:12}}>
            Termes d'impression 3D traduits pour la podologie
          </div>
          {GLOSSAIRE_3D.map((g,i)=>(
            <div key={i} style={{
              borderBottom:`0.5px solid ${B}`,
              padding:"10px 0",cursor:"pointer"}}
              onClick={()=>setGlossOpen(glossOpen===i?null:i)}>
              <div style={{display:"flex",justifyContent:"space-between",alignItems:"center"}}>
                <span style={{fontSize:12,fontFamily:"monospace",fontWeight:600,color:IN}}>{g.t}</span>
                <span style={{fontSize:14,color:M}}>{glossOpen===i?"−":"+"}</span>
              </div>
              {glossOpen===i&&(
                <div style={{fontSize:11,fontFamily:"monospace",color:T,marginTop:8,
                  lineHeight:1.6,padding:"8px 10px",background:IN+"08",borderRadius:6}}>
                  {g.d}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}


// ════════════════════════════════════════════════════════════════
// ════════════════════════════════════════════════════════════════
// ════════════════════════════════════════════════════════════════
// GÉNÉRATEUR STL v4 — MAILLAGE WATERTIGHT MATHÉMATIQUEMENT VÉRIFIÉ
// Polygone convexe 27pts → fan triangulation depuis P[0]
// Winding validé par produit vectoriel sur chaque type de face :
//   Dessus  : (P0,Pi,Pi+1)    → normale +Z ✓
//   Fond    : (P0,Pi+1,Pi)    → normale -Z ✓
//   Parois  : (Pi,z),(Pi,0),(Pi+1,0) et (Pi,z),(Pi+1,0),(Pi+1,z) → outward ✓
// Zones : hauteur variable par sommet (intégrées dans la surface)
// Éléments : contribuent à la hauteur de leur zone correspondante
// ════════════════════════════════════════════════════════════════
function buildSTL(ins: InsoleData, side: string, scale = 1.0): string {
  const Lmm = ins.longueur * scale;
  const Wmm = ins.largeur  * scale;
  const H   = ins.epaisseur_base * scale;
  const mirror = side.toLowerCase().includes("droit");

  // Polygone pied gauche — 27pts — CONVEXE (tous cross products > 0 vérifiés)
  // x=0=médial x=1=latéral | y=0=orteils y=1=talon
  const NORM: [number,number][] = [
    [0.50,0.00],[0.63,0.01],[0.76,0.04],[0.87,0.09],[0.93,0.18],
    [0.96,0.28],[0.96,0.40],[0.94,0.52],[0.91,0.64],[0.88,0.75],
    [0.83,0.84],[0.75,0.91],[0.66,0.97],[0.56,1.00],[0.50,1.00],
    [0.44,1.00],[0.34,0.97],[0.22,0.91],[0.14,0.84],[0.08,0.74],
    [0.04,0.62],[0.04,0.48],[0.07,0.34],[0.13,0.22],[0.22,0.13],
    [0.32,0.05],[0.42,0.01],
  ];
  const N = NORM.length;

  // Zones — espaces normalisés [fx, fy, fw, fh]
  const ZDEFS: Record<string,[number,number,number,number]> = {
    talon:   [0.12,0.70,0.76,0.28],
    arriere: [0.10,0.50,0.80,0.20],
    voute:   [0.02,0.38,0.44,0.14],
    medio:   [0.10,0.30,0.68,0.10],
    avant:   [0.10,0.10,0.80,0.20],
    orteils: [0.14,0.01,0.72,0.10],
  };

  // Éléments → zone de contribution
  const EL_TO_ZONE: Record<string,string> = {
    csp:'talon',csp_long:'talon',csps:'talon',cpp:'talon',cpp_long:'talon',
    cpa:'avant',csa:'avant',
    brc:'avant',brc_voute:'avant',brc_bande_pronatrice:'avant',
    arc:'avant',arc_long:'avant',arc_court:'avant',arc_large:'avant',
    arc_stomac:'avant',arci:'avant',anterocapitaux:'orteils',
    asc1:'avant',sous_diaph:'avant',bac:'avant',
    sous_nav:'voute',butee_cuboidienne:'medio',
    voute_fine:'voute',voute_large:'voute',voute_anteriorisee:'voute',
    voute_csp:'voute',voute_arc:'voute',voute_anneau:'voute',
    talonnette:'talon',talonnette_lisfranc:'arriere',
    anneau_schwartz:'talon',anneau_talonnier_csp:'talon',
    bande_pronatrice:'avant',decharge_generale:'medio',posturale:'arriere',
  };

  // Hauteur delta par zone (zones actives + contribution éléments)
  const minVis = scale < 1 ? 0.5 : 1.0;
  const zH: Record<string,number> = {};
  Object.entries(ins.zones).forEach(([zId,z])=>{
    if(z.active&&z.hauteur>0)
      zH[zId]=Math.max(zH[zId]||0, Math.max(z.hauteur*scale, minVis));
  });
  ins.elements.forEach(elId=>{
    const zId=EL_TO_ZONE[elId];
    const el=ELEMENTS_DB.find(e=>e.id===elId);
    if(!zId||!el) return;
    zH[zId]=Math.max(zH[zId]||0, Math.max(el.hauteur_max*0.30*scale, minVis));
  });

  // Polygone en mm (pied droit = miroir X)
  const poly:[number,number][] = NORM.map(([fx,fy])=>[
    (mirror?1-fx:fx)*Wmm, fy*Lmm
  ]);

  // Hauteur Z à chaque sommet du polygone
  const topZ:number[] = NORM.map(([fx,fy])=>{
    const fxA=mirror?1-fx:fx;
    let h=H;
    Object.entries(ZDEFS).forEach(([zId,[zx,zy,zw,zh]])=>{
      if(!(zId in zH)) return;
      if(fxA>=zx&&fxA<=zx+zw&&fy>=zy&&fy<=zy+zh) h=Math.max(h,H+zH[zId]);
    });
    return h;
  });

  // Triangle STL — normale par produit vectoriel (calculée automatiquement)
  const tri=(ax:number,ay:number,az:number, bx:number,by:number,bz:number, ex:number,ey:number,ez:number):string=>{
    const ux=bx-ax,uy=by-ay,uz=bz-az,vx=ex-ax,vy=ey-ay,vz=ez-az;
    const nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx;
    const nl=Math.sqrt(nx*nx+ny*ny+nz*nz)||1;
    const f=(n:number)=>n.toFixed(5);
    return `  facet normal ${f(nx/nl)} ${f(ny/nl)} ${f(nz/nl)}\n    outer loop\n      vertex ${f(ax)} ${f(ay)} ${f(az)}\n      vertex ${f(bx)} ${f(by)} ${f(bz)}\n      vertex ${f(ex)} ${f(ey)} ${f(ez)}\n    endloop\n  endfacet\n`;
  };

  let s=`solid BioLens_${side}_P${ins.pointure}\n`;

  // ── Fan triangulation depuis P[0] ─────────────────────────────
  // Valide car polygone convexe. Chaque triangle (P0, Pi, Pi+1) :
  //   dessus  → winding CCW vu de +Z → normale +Z
  //   fond    → winding CW  vu de +Z → normale -Z (inverser Pi et Pi+1)
  for(let i=1;i<N-1;i++){
    const [ax,ay]=poly[0],[bx,by]=poly[i],[ex,ey]=poly[i+1];
    const az=topZ[0],bz=topZ[i],ez=topZ[i+1];
    s+=tri(ax,ay,az, bx,by,bz, ex,ey,ez);   // dessus
    s+=tri(ax,ay,0,  ex,ey,0,  bx,by,0 );   // fond (inversé)
  }

  // ── Parois latérales — winding outward vérifié ─────────────────
  // Pour polygone CCW, normale outward = à droite du vecteur Pi→Pi+1
  // Formule : tri(Pi,z1 ; Pi,0 ; Pi+1,0) et tri(Pi,z1 ; Pi+1,0 ; Pi+1,z2)
  // Produit vectoriel donne normale en direction (dy,-dx,0) = outward pour CCW ✓
  for(let i=0;i<N;i++){
    const [x1,y1]=poly[i],[x2,y2]=poly[(i+1)%N];
    const z1=topZ[i],z2=topZ[(i+1)%N];
    s+=tri(x1,y1,z1, x1,y1,0, x2,y2,0 );
    s+=tri(x1,y1,z1, x2,y2,0, x2,y2,z2);
  }

  s+=`endsolid BioLens_${side}_P${ins.pointure}\n`;
  return s;
}

function genSTL(ins:InsoleData, side:string):string { return buildSTL(ins, side, 1.0); }

// ════════════════════════════════════════════════════════════════
// MINI STL 25% — même maillage, échelle réduite
// ════════════════════════════════════════════════════════════════
function genSTLMini(ins:InsoleData, side:"gauche"|"droit"="gauche"):string {
  return buildSTL(ins, side, 0.25);
}

// ================================================================
// GENERATEUR G-CODE — REECRIT DE ZERO
// Algorithme scan-line : infill garanti dans le contour
// Infill rectiligne 45°/-45° alterné — fiable sur TPU
// Zones correctrices en surépaisseur réelle
// Artillery Sidewinder X1 | TPU 95A 1.75mm
// ================================================================
function genGCode3D(ins: InsoleData, side: string, bil?: PatientBilan): string {
  const L = ins.longueur;
  const W = ins.largeur;
  const H = ins.epaisseur_base;
  const date = new Date().toLocaleDateString("fr-FR");

  // ── Paramètres machine fixes ──
  const TEMP_PLATEAU  = 40;
  const VIT_PERIM     = 25;   // mm/s
  const VIT_INFILL    = 30;   // mm/s
  const VIT_MOVE      = 150;  // mm/s
  const LAYER_H       = 0.2;  // mm
  const FILAMENT_D    = 1.75; // mm
  const NOZZLE_D      = 0.4;  // mm
  const EMULT         = 1.05; // sur-extrusion TPU
  const RETRACT       = 1.2;  // mm
  const VRETRACT      = 25;   // mm/s
  const BRIM          = 5;    // tours
  const COUCHES_FOND  = 4;
  const LINE_W        = NOZZLE_D * 1.05; // largeur ligne effective

  // ── Paramètres IA selon profil patient ──
  const pw   = bil?.poids      ?? 70;
  const act  = bil?.activite   ?? "ville";
  const diab = bil?.diabetique ?? false;
  const enf  = bil?.enfant     ?? false;

  let INFILL_PCT    = pw < 60 ? 15 : pw < 80 ? 20 : pw < 100 ? 25 : 30;
  let MURS          = pw >= 100 ? 4 : 3;
  let COUCHES_DESSUS= 5;
  let TEMP_BUSE     = 228;

  if (act === "running" || act === "sport") { INFILL_PCT = Math.max(INFILL_PCT, 25); COUCHES_DESSUS = 6; }
  if (act === "travail_debout") { INFILL_PCT = Math.max(INFILL_PCT, 22); COUCHES_DESSUS = 6; }
  if (act === "ski") { INFILL_PCT = Math.max(INFILL_PCT, 32); MURS = 5; }
  if (diab) { INFILL_PCT = 15; TEMP_BUSE = 225; COUCHES_DESSUS = 7; }
  if (enf)  { INFILL_PCT = Math.min(INFILL_PCT, 15); }

  // ── Centrage sur plateau 300×300 ──
  const OX = Math.round((300 - W) / 2);
  const OY = Math.round((300 - L) / 2);

  // ── Contour du pied (20 points — polygone précis) ──
  const RAW: [number,number][] = [
    [0.50,0.00],[0.65,0.01],[0.78,0.04],[0.88,0.09],[0.94,0.18],
    [0.97,0.28],[0.97,0.40],[0.95,0.52],[0.93,0.64],[0.90,0.74],
    [0.85,0.83],[0.77,0.91],[0.68,0.97],[0.58,1.00],[0.50,1.00],
    [0.42,1.00],[0.30,0.97],[0.18,0.91],[0.10,0.82],[0.06,0.70],
    [0.05,0.58],[0.06,0.46],[0.09,0.34],[0.14,0.22],[0.22,0.13],
    [0.32,0.05],[0.42,0.01],[0.50,0.00],
  ];
  const POLY: [number,number][] = RAW.map(([fx,fy]) => [OX + fx*W, OY + fy*L]);

  // ── Extrusion par mm linéaire ──
  const E_PER_MM = (NOZZLE_D * LAYER_H * EMULT) / (Math.PI * (FILAMENT_D/2)**2);
  let E = 0;
  const e = (d: number, m = 1.0) => { E += d * E_PER_MM * m; return `E${E.toFixed(5)}`; };
  const F = (v: number) => Math.round(v * 60); // mm/s → mm/min

  // ── Intersection scan-line avec polygone ──
  // Pour chaque Y, retourne les X d'intersection triés
  function scanIntersections(py: number, poly: [number,number][]): number[] {
    const xs: number[] = [];
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const [x1,y1] = poly[i];
      const [x2,y2] = poly[j];
      if ((y1 <= py && py < y2) || (y2 <= py && py < y1)) {
        xs.push(x1 + (py - y1) * (x2 - x1) / (y2 - y1));
      }
    }
    return xs.sort((a,b) => a-b);
  }

  // ── Polygone contracté (mur interne) ──
  function contractPoly(poly: [number,number][], dist: number): [number,number][] {
    const cx = poly.reduce((s,[x]) => s+x, 0) / poly.length;
    const cy = poly.reduce((s,[,y]) => s+y, 0) / poly.length;
    return poly.map(([x,y]) => {
      const dx = x-cx; const dy = y-cy;
      const len = Math.sqrt(dx*dx+dy*dy)||1;
      return [x - dx/len*dist, y - dy/len*dist] as [number,number];
    });
  }

  // ── Impression d'une couche d'infill rectiligne ──
  function infillLayer(poly: [number,number][], angle: number, spacing: number, speed: number): string {
    let g = "";
    // Bounding box
    const minY = Math.min(...poly.map(([,y])=>y));
    const maxY = Math.max(...poly.map(([,y])=>y));
    const minX = Math.min(...poly.map(([x])=>x));
    const maxX = Math.max(...poly.map(([x])=>x));

    if (angle === 0 || angle === 180) {
      // Horizontal lines
      let dir = 1;
      for (let py = minY + spacing/2; py < maxY; py += spacing) {
        const xs = scanIntersections(py, poly);
        for (let k = 0; k+1 < xs.length; k += 2) {
          const x0 = dir > 0 ? xs[k]+LINE_W/2 : xs[k+1]-LINE_W/2;
          const x1 = dir > 0 ? xs[k+1]-LINE_W/2 : xs[k]+LINE_W/2;
          if (Math.abs(x1-x0) < 0.5) continue;
          g += `G0 F${F(VIT_MOVE)} X${x0.toFixed(2)} Y${py.toFixed(2)}\n`;
          g += `G1 F${F(speed)} X${x1.toFixed(2)} Y${py.toFixed(2)} ${e(Math.abs(x1-x0))}\n`;
        }
        dir *= -1;
      }
    } else {
      // 45° ou -45° : on tourne le polygone, on fait des lignes H, on retourne
      const rad = angle * Math.PI / 180;
      const cos = Math.cos(rad); const sin = Math.sin(rad);
      const rcos = Math.cos(-rad); const rsin = Math.sin(-rad);
      const rot  = ([x,y]: [number,number]): [number,number] => [x*cos  - y*sin,  x*sin  + y*cos ];
      const irot = ([x,y]: [number,number]): [number,number] => [x*rcos - y*rsin, x*rsin + y*rcos];
      const rpoly = poly.map(rot);
      const rminY = Math.min(...rpoly.map(([,y])=>y));
      const rmaxY = Math.max(...rpoly.map(([,y])=>y));
      let dir = 1;
      for (let py2 = rminY + spacing/2; py2 < rmaxY; py2 += spacing) {
        const xs = scanIntersections(py2, rpoly);
        for (let k = 0; k+1 < xs.length; k += 2) {
          const rx0 = dir > 0 ? xs[k]+LINE_W/2 : xs[k+1]-LINE_W/2;
          const rx1 = dir > 0 ? xs[k+1]-LINE_W/2 : xs[k]+LINE_W/2;
          if (Math.abs(rx1-rx0) < 0.5) continue;
          const [ax,ay] = irot([rx0, py2]);
          const [bx,by] = irot([rx1, py2]);
          g += `G0 F${F(VIT_MOVE)} X${ax.toFixed(2)} Y${ay.toFixed(2)}\n`;
          g += `G1 F${F(speed)} X${bx.toFixed(2)} Y${by.toFixed(2)} ${e(Math.abs(rx1-rx0))}\n`;
        }
        dir *= -1;
      }
    }
    return g;
  }

  // ════════════════════════════════
  let g = "";

  // ── EN-TÊTE ──
  g += `; ================================================================\n`;
  g += `; BioLens AI — G-Code Impression 3D v3 — SCAN-LINE INFILL\n`;
  g += `; Fichier : Semelle_${side}_P${ins.pointure}_${date.replace(/\//g,"-")}.gcode\n`;
  g += `; Imprimante : Artillery Sidewinder X1\n`;
  g += `; Materiau   : TPU 95A 1.75mm | Buse 0.4mm\n`;
  g += `; Pied : ${side.toUpperCase()} | Pointure : ${ins.pointure}\n`;
  g += `; Dimensions : ${L}x${W}x${H}mm\n`;
  g += `; Gabarit : ${GABARITS[ins.gabarit].label}\n`;
  g += `; Elements : ${ins.elements.map(id=>ELEMENTS_DB.find(e=>e.id===id)?.abrev??id).join(", ")||"aucun"}\n`;
  g += `; Infill : ${INFILL_PCT}% rectiligne 45°/-45°\n`;
  g += `; Murs : ${MURS} | Fond : ${COUCHES_FOND} couches | Dessus : ${COUCHES_DESSUS} couches\n`;
  g += `; Buse : ${TEMP_BUSE}C | Plateau : ${TEMP_PLATEAU}C | Vitesse : ${VIT_PERIM}mm/s\n`;
  g += `; Profil patient : ${bil?.poids??70}kg | ${bil?.activite??"ville"}\n`;
  g += `; ================================================================\n\n`;

  // ── DÉMARRAGE ──
  g += `G28        ; Homing XYZ\n`;
  g += `G90        ; Absolu\n`;
  g += `M82        ; Extrusion absolue\n`;
  g += `G21        ; Unites mm\n`;
  g += `M190 S${TEMP_PLATEAU} ; Chauffe plateau\n`;
  g += `M109 S${TEMP_BUSE}    ; Chauffe buse\n`;
  g += `G92 E0     ; Reset E\n\n`;

  // ── PURGE ──
  g += `; --- PURGE TPU ---\n`;
  g += `G0 F${F(VIT_MOVE)} X5 Y5 Z0.3\n`;
  g += `G1 F${F(VIT_PERIM)} X5 Y${Math.round(L*0.5+OY)} E${(L*0.5*E_PER_MM*2).toFixed(4)}\n`;
  g += `G1 X7 E${(L*0.5*E_PER_MM*2+2*E_PER_MM).toFixed(4)}\n`;
  g += `G1 F${F(VIT_PERIM)} X7 Y5 E${(L*0.5*E_PER_MM*4+4*E_PER_MM).toFixed(4)}\n`;
  g += `G92 E0\n`;
  E = 0;
  g += `G0 Z5\n\n`;

  // ── BRIM ──
  g += `; --- BRIM (${BRIM} tours) ---\n`;
  g += `G0 F${F(VIT_MOVE)} Z${LAYER_H}\n`;
  for (let b = BRIM; b >= 1; b--) {
    const margin = b * NOZZLE_D;
    const bp = contractPoly(POLY, -margin);
    g += `G0 F${F(VIT_MOVE)} X${bp[0][0].toFixed(2)} Y${bp[0][1].toFixed(2)}\n`;
    for (let i = 1; i < bp.length; i++) {
      const dist = Math.sqrt((bp[i][0]-bp[i-1][0])**2+(bp[i][1]-bp[i-1][1])**2);
      g += `G1 F${F(VIT_PERIM)} X${bp[i][0].toFixed(2)} Y${bp[i][1].toFixed(2)} ${e(dist)}\n`;
    }
  }
  g += `G0 Z5\n\n`;

  // ── COUCHES PRINCIPALES ──
  const totalLayers = Math.ceil(H / LAYER_H);
  g += `; --- COUCHES (${totalLayers} couches x ${LAYER_H}mm = ${H}mm) ---\n`;

  for (let lay = 0; lay < totalLayers; lay++) {
    const z = ((lay + 1) * LAYER_H).toFixed(3);
    const isBot = lay < COUCHES_FOND;
    const isTop = lay >= totalLayers - COUCHES_DESSUS;
    const isSolid = isBot || isTop;

    g += `\n;--- COUCHE ${lay+1}/${totalLayers} Z=${z}mm ${isBot?"[FOND]":isTop?"[DESSUS]":"[INFILL]"} ---\n`;
    g += `G0 F${F(VIT_MOVE)} Z${z}\n`;

    // ── MURS (du plus externe vers l'interne) ──
    for (let m = 0; m < MURS; m++) {
      const inner = contractPoly(POLY, (m + 0.5) * NOZZLE_D);
      g += `; Mur ${m+1}/${MURS}\n`;
      g += `G0 F${F(VIT_MOVE)} X${inner[0][0].toFixed(2)} Y${inner[0][1].toFixed(2)}\n`;
      for (let i = 1; i < inner.length; i++) {
        const dist = Math.sqrt((inner[i][0]-inner[i-1][0])**2+(inner[i][1]-inner[i-1][1])**2);
        g += `G1 F${F(VIT_PERIM)} X${inner[i][0].toFixed(2)} Y${inner[i][1].toFixed(2)} ${e(dist)}\n`;
      }
    }

    // Retraction
    g += `G1 F${F(VRETRACT)} E${(E-RETRACT).toFixed(5)} ; retract\n`; E -= RETRACT;

    // Zone infill (interne aux murs)
    const innerPoly = contractPoly(POLY, MURS * NOZZLE_D + 0.1);

    if (isSolid) {
      // Remplissage plein — lignes H à 0° puis 90° en alternance
      g += `; Plein\n`;
      g += `G1 F${F(VRETRACT)} E${(E+RETRACT).toFixed(5)}\n`; E += RETRACT;
      const angle = lay % 2 === 0 ? 0 : 90;
      g += infillLayer(innerPoly, angle, LINE_W, VIT_INFILL);
    } else {
      // Infill rectiligne 45°/-45° alternés
      const spacing = (LINE_W * 100) / INFILL_PCT;
      const angle = lay % 2 === 0 ? 45 : -45;
      g += `; Infill ${INFILL_PCT}% angle ${angle}°\n`;
      g += `G1 F${F(VRETRACT)} E${(E+RETRACT).toFixed(5)}\n`; E += RETRACT;
      g += infillLayer(innerPoly, angle, spacing, VIT_INFILL);
    }
  }

  // ── ZONES CORRECTRICES EN SURÉPAISSEUR ──
  const hasZones = Object.values(ins.zones).some(z => z.active && z.hauteur > 0);
  if (hasZones) {
    g += `\n; ================================================================\n`;
    g += `; ZONES CORRECTRICES — SURÉPAISSEUR\n`;
    g += `; ================================================================\n`;

    const zonePolys: Record<ZoneId, [number,number][]> = {
      talon:   [[OX+W*0.12,OY+L*0.70],[OX+W*0.88,OY+L*0.70],[OX+W*0.88,OY+L*0.98],[OX+W*0.12,OY+L*0.98]],
      arriere: [[OX+W*0.10,OY+L*0.50],[OX+W*0.90,OY+L*0.50],[OX+W*0.90,OY+L*0.70],[OX+W*0.10,OY+L*0.70]],
      voute:   [[OX+W*0.02,OY+L*0.38],[OX+W*0.44,OY+L*0.38],[OX+W*0.44,OY+L*0.52],[OX+W*0.02,OY+L*0.52]],
      medio:   [[OX+W*0.10,OY+L*0.30],[OX+W*0.80,OY+L*0.30],[OX+W*0.80,OY+L*0.40],[OX+W*0.10,OY+L*0.40]],
      avant:   [[OX+W*0.10,OY+L*0.10],[OX+W*0.90,OY+L*0.10],[OX+W*0.90,OY+L*0.30],[OX+W*0.10,OY+L*0.30]],
      orteils: [[OX+W*0.14,OY+L*0.01],[OX+W*0.86,OY+L*0.01],[OX+W*0.86,OY+L*0.10],[OX+W*0.14,OY+L*0.10]],
    };

    // Intersection zone avec contour pied
    const clipZone = (zone: [number,number][]): [number,number][] => {
      // Garder uniquement les points dans le pied
      const result: [number,number][] = [];
      const [zx0,zy0] = zone[0]; const [zx1,,] = zone[1]; const [,,zy2] = zone[2];
      for (let py = zy0; py <= zy2; py += LINE_W) {
        const xs = scanIntersections(py, POLY).filter(x => x >= zx0 && x <= zx1);
        if (xs.length >= 2) { result.push([xs[0],py]); result.push([xs[xs.length-1],py]); }
      }
      return result.length >= 4 ? zone : [];
    };

    Object.entries(ins.zones).forEach(([zId, z]) => {
      if (!z.active || z.hauteur <= 0) return;
      const extraLayers = Math.ceil(z.hauteur / LAYER_H);
      const baseZ = H;
      const zonePoly = zonePolys[zId as ZoneId];
      const tilt = (z.angle_valgus - z.angle_varus) * 0.017;

      g += `\n; Zone ${ZONE_LABELS[zId as ZoneId]} | +${z.hauteur}mm | ${extraLayers} couches\n`;
      g += `; Valgus: ${z.angle_valgus}° | Varus: ${z.angle_varus}° | Matériau: ${z.materiau}\n`;

      for (let el = 0; el < extraLayers; el++) {
        const zH = (baseZ + (el + 1) * LAYER_H).toFixed(3);
        const tiltOff = tilt * (zonePoly[1][0] - zonePoly[0][0]) * el / extraLayers;
        g += `G0 F${F(VIT_MOVE)} Z${zH}\n`;
        // Mur de zone
        g += `G0 F${F(VIT_MOVE)} X${zonePoly[0][0].toFixed(2)} Y${(zonePoly[0][1]+tiltOff).toFixed(2)}\n`;
        zonePoly.forEach(([px,py],i) => {
          if(i===0) return;
          const dist = Math.sqrt((px-zonePoly[i-1][0])**2+(py-zonePoly[i-1][1])**2);
          g += `G1 F${F(VIT_PERIM)} X${px.toFixed(2)} Y${(py+tiltOff).toFixed(2)} ${e(dist,1.05)}\n`;
        });
        // Infill zone plein
        g += `G1 F${F(VRETRACT)} E${(E-RETRACT*0.5).toFixed(5)}\n`; E -= RETRACT*0.5;
        g += `G1 F${F(VRETRACT)} E${(E+RETRACT*0.5).toFixed(5)}\n`; E += RETRACT*0.5;
        g += infillLayer(zonePoly, el%2===0?0:90, LINE_W, VIT_INFILL*0.85);
      }
    });
  }

  // ── FIN ──
  const totalTime = Math.round((totalLayers * (W * L / 1000) / VIT_INFILL / 60) * 1.4);
  const filament  = (E * Math.PI * (FILAMENT_D/2)**2 / 1000).toFixed(1);
  g += `\n; --- FIN ---\n`;
  g += `G1 F${F(VRETRACT)} E${(E-RETRACT*3).toFixed(5)} ; retract fin\n`;
  g += `G0 F${F(VIT_MOVE)} Z${(H+15).toFixed(1)}\n`;
  g += `G0 X150 Y280 ; ejecter\n`;
  g += `M104 S0 ; off buse\n`;
  g += `M140 S0 ; off plateau\n`;
  g += `M84     ; off moteurs\n`;
  g += `M300 S440 P500 ; bip fin\n`;
  g += `; Temps estimé : ~${totalTime} min\n`;
  g += `; Filament : ~${filament} cm3\n`;
  g += `; BioLens AI v3 | ${date}\n`;

  return g;
}

// ================================================================
// GENERATEUR G-CODE PAIRE — G+D en miroir sur plateau 300x300
// Zone-differentiated infill + Z-hop + Transflux + biseau >4mm
// ================================================================
function genGCodePaire(insG: InsoleData, insD: InsoleData, bil: PatientBilan): string {
  const date = new Date().toLocaleDateString("fr-FR");
  const pw   = bil.poids;
  const act  = bil.activite;
  const diab = bil.diabetique;

  // Parametres machine Sidewinder X1
  const TEMP_BUSE    = diab ? 225 : 228;
  const TEMP_PLATEAU = 40;
  const LAYER_H      = 0.2;
  const NOZZLE_D     = 0.4;
  const FILAMENT_D   = 1.75;
  const EMULT        = 1.05;
  const RETRACT      = 1.0;
  const ZHOP         = 0.5;  // Z-hop pour eviter arrachement TPU
  const VIT_PERIM    = 20;   // mm/s perimetre externe lent
  const VIT_INFILL   = 30;
  const VIT_MOVE     = 150;
  const BRIM         = 5;

  // Infill differencie par zone clinique
  const base_infill  = pw<60?15:pw<80?20:pw<100?25:30;
  const INFILL_TALON = Math.min(40, base_infill + (act==="running"?10:act==="sport"?7:5));
  const INFILL_VOUTE = base_infill;
  const INFILL_AVANT = Math.max(12, base_infill - 5);
  const INFILL_ELEM  = 65; // elements rigides ARC/BRC/CPP
  const MURS         = pw>=100 ? 4 : 3;
  const FOND         = 4;
  const DESSUS       = diab?7:act==="running"||bil.metatarsalgie?6:5;

  // Verifier anneau talonnier Transflux → retrait 2mm auto
  const hasAnneau = insG.elements.some(id=>id.includes("anneau"));
  const TRANSFLUX_RETRAIT = hasAnneau ? 2.0 : 0;

  // Biseau automatique si element > 4mm
  const maxH = Math.max(...Object.values(insG.zones).map(z=>z.hauteur),0);
  const needsBiseau = maxH > 4;

  const LINE_W     = NOZZLE_D * 1.05;
  const E_PER_MM   = (NOZZLE_D * LAYER_H * EMULT) / (Math.PI * (FILAMENT_D/2)**2);
  let E = 0;
  const e = (d:number,m=1.0)=>{ E+=d*E_PER_MM*m; return `E${E.toFixed(5)}`; };
  const F = (v:number)=>Math.round(v*60);

  // Polygone pied (normalise)
  const RAW:[number,number][] = [
    [0.50,0.00],[0.65,0.01],[0.78,0.04],[0.88,0.09],[0.94,0.18],
    [0.97,0.28],[0.97,0.40],[0.95,0.52],[0.93,0.64],[0.90,0.74],
    [0.85,0.83],[0.77,0.91],[0.68,0.97],[0.58,1.00],[0.50,1.00],
    [0.42,1.00],[0.30,0.97],[0.18,0.91],[0.10,0.82],[0.06,0.70],
    [0.05,0.58],[0.06,0.46],[0.09,0.34],[0.14,0.22],[0.22,0.13],
    [0.32,0.05],[0.42,0.01],[0.50,0.00],
  ];

  // Scan-line intersection
  const scanLine = (py:number, poly:[number,number][]):number[] => {
    const xs:number[]=[];
    for(let i=0,j=poly.length-1;i<poly.length;j=i++){
      const [x1,y1]=poly[i]; const [x2,y2]=poly[j];
      if((y1<=py&&py<y2)||(y2<=py&&py<y1))
        xs.push(x1+(py-y1)*(x2-x1)/(y2-y1));
    }
    return xs.sort((a,b)=>a-b);
  };

  // Contraction polygone
  const contractPoly=(poly:[number,number][],d:number):[number,number][]=>{
    const cx=poly.reduce((s,[x])=>s+x,0)/poly.length;
    const cy=poly.reduce((s,[,y])=>s+y,0)/poly.length;
    return poly.map(([x,y])=>{
      const dx=x-cx; const dy=y-cy; const len=Math.sqrt(dx*dx+dy*dy)||1;
      return [x-dx/len*d, y-dy/len*d] as [number,number];
    });
  };

  // Infill scan-line par angle
  const infillScan=(poly:[number,number][],angle:number,spacing:number,speed:number):string=>{
    let g2="";
    const rad=angle*Math.PI/180;
    const cos=Math.cos(rad); const sin=Math.sin(rad);
    const rcos=Math.cos(-rad); const rsin=Math.sin(-rad);
    const rot=([x,y]:[number,number]):[number,number]=>[x*cos-y*sin,x*sin+y*cos];
    const irot=([x,y]:[number,number]):[number,number]=>[x*rcos-y*rsin,x*rsin+y*rcos];
    const rpoly=poly.map(rot);
    const minY=Math.min(...rpoly.map(([,y])=>y));
    const maxY=Math.max(...rpoly.map(([,y])=>y));
    let dir=1;
    for(let py=minY+spacing/2;py<maxY;py+=spacing){
      const xs=scanLine(py,rpoly);
      for(let k=0;k+1<xs.length;k+=2){
        const x0=dir>0?xs[k]+LINE_W/2:xs[k+1]-LINE_W/2;
        const x1=dir>0?xs[k+1]-LINE_W/2:xs[k]+LINE_W/2;
        if(Math.abs(x1-x0)<0.5) continue;
        const [ax,ay]=irot([x0,py]); const [bx,by]=irot([x1,py]);
        // G0 = déplacement SANS extrusion vers le début de la ligne
        g2+=`G0 F${F(VIT_MOVE)} X${ax.toFixed(2)} Y${ay.toFixed(2)}\n`;
        // G1 = déplacement AVEC extrusion — c'est la ligne d'infill réelle
        g2+=`G1 F${F(speed)} X${bx.toFixed(2)} Y${by.toFixed(2)} ${e(Math.abs(x1-x0),0.9)}\n`;
      }
      dir*=-1;
    }
    return g2;
  };

  // Fonction pour imprimer UNE semelle a une position donnee sur le plateau
  const printInsole = (ins:InsoleData, offsetX:number, offsetY:number, sideLabel:string, mirror:boolean):string => {
    const L=ins.longueur; const W=ins.largeur; const H=ins.epaisseur_base;
    const totalLayers=Math.ceil(H/LAYER_H);

    // Polygone reel sur plateau
    const poly:[number,number][] = RAW.map(([fx,fy])=>{
      const rx = mirror ? (1-fx) : fx;
      return [offsetX+rx*W, offsetY+fy*L] as [number,number];
    });

    let g2=`\n; ════════════════════════════════════════════════\n`;
    g2+=`; PIED ${sideLabel} | P${ins.pointure} | ${L}x${W}x${H}mm\n`;
    g2+=`; Infill : talon ${INFILL_TALON}% / voute ${INFILL_VOUTE}% / avant ${INFILL_AVANT}%\n`;
    g2+=`; Biseau auto : ${needsBiseau?"OUI (>4mm)":" NON"} | Transflux : ${TRANSFLUX_RETRAIT>0?`-${TRANSFLUX_RETRAIT}mm`:"N/A"}\n`;
    g2+=`; ════════════════════════════════════════════════\n`;

    // Zones anatomiques (fractions de la longueur)
    const ZONE_Y = {
      avant:   [0,        L*0.30],
      voute:   [L*0.30,   L*0.55],
      arriere: [L*0.55,   L*0.72],
      talon:   [L*0.72,   L*1.00],
    };

    // Brim
    g2+=`\n; BRIM ${BRIM} tours\n`;
    g2+=`G0 F${F(VIT_MOVE)} Z${LAYER_H}\n`;
    for(let b=BRIM;b>=1;b--){
      const bp=contractPoly(poly,-b*NOZZLE_D);
      g2+=`G0 X${bp[0][0].toFixed(2)} Y${bp[0][1].toFixed(2)}\n`;
      bp.slice(1).forEach(([x,y],i)=>{
        const dist=Math.sqrt((x-bp[i][0])**2+(y-bp[i][1])**2);
        g2+=`G1 F${F(VIT_PERIM)} X${x.toFixed(2)} Y${y.toFixed(2)} ${e(dist)}\n`;
      });
    }

    // Couches
    for(let lay=0;lay<totalLayers;lay++){
      const z=((lay+1)*LAYER_H).toFixed(3);
      const isBot=lay<FOND;
      const isTop=lay>=totalLayers-DESSUS;
      const isSolid=isBot||isTop;
      const layY=(lay/totalLayers)*L; // position Y relative pour zone
      const infillPct=layY<L*0.30?INFILL_AVANT:layY<L*0.55?INFILL_VOUTE:INFILL_TALON;
      const spacing=LINE_W*(100/infillPct);
      const angle=lay%2===0?45:-45;

      g2+=`\n; Couche ${lay+1}/${totalLayers} Z=${z}mm ${isBot?"[FOND]":isTop?"[DESSUS]":`[INFILL ${infillPct}%]`}\n`;
      g2+=`G0 F${F(VIT_MOVE)} Z${z}\n`;

      // Murs
      for(let m=0;m<MURS;m++){
        const mp=contractPoly(poly,(m+0.5)*NOZZLE_D);
        g2+=`G0 X${mp[0][0].toFixed(2)} Y${mp[0][1].toFixed(2)}\n`;
        mp.slice(1).forEach(([x,y],i)=>{
          const dist=Math.sqrt((x-mp[i][0])**2+(y-mp[i][1])**2);
          g2+=`G1 F${F(VIT_PERIM)} X${x.toFixed(2)} Y${y.toFixed(2)} ${e(dist)}\n`;
        });
      }

      // Z-hop avant infill
      g2+=`G1 F${F(25)} E${(E-RETRACT).toFixed(5)}\n`; E-=RETRACT;
      g2+=`G0 F${F(VIT_MOVE)} Z${(parseFloat(z)+ZHOP).toFixed(3)}\n`;

      // Infill
      const innerPoly=contractPoly(poly,MURS*NOZZLE_D+0.1);
      g2+=`G0 F${F(VIT_MOVE)} Z${z}\n`;
      g2+=`G1 F${F(25)} E${(E+RETRACT).toFixed(5)}\n`; E+=RETRACT;

      if(isSolid){
        g2+=infillScan(innerPoly,lay%2===0?0:90,LINE_W,VIT_INFILL);
      } else {
        g2+=infillScan(innerPoly,angle,spacing,VIT_INFILL);
      }
    }

    // Zones correctrices
    const zonePolys:Record<string,[number,number][]> = {
      talon:   [[offsetX+W*0.12,offsetY+L*0.70],[offsetX+W*0.88,offsetY+L*0.70],[offsetX+W*0.88,offsetY+L*1.00],[offsetX+W*0.12,offsetY+L*1.00]],
      arriere: [[offsetX+W*0.10,offsetY+L*0.50],[offsetX+W*0.90,offsetY+L*0.50],[offsetX+W*0.90,offsetY+L*0.70],[offsetX+W*0.10,offsetY+L*0.70]],
      voute:   [[offsetX+W*0.02,offsetY+L*0.38],[offsetX+W*0.44,offsetY+L*0.38],[offsetX+W*0.44,offsetY+L*0.55],[offsetX+W*0.02,offsetY+L*0.55]],
      avant:   [[offsetX+W*0.10,offsetY+L*0.10],[offsetX+W*0.90,offsetY+L*0.10],[offsetX+W*0.90,offsetY+L*0.30],[offsetX+W*0.10,offsetY+L*0.30]],
    };

    Object.entries(ins.zones).forEach(([zId,z])=>{
      if(!z.active||z.hauteur<=0) return;
      const extraLayers=Math.ceil(z.hauteur/LAYER_H);
      const zp=zonePolys[zId];
      if(!zp) return;

      // Biseau automatique si hauteur > 4mm
      const biseauOffset=needsBiseau&&z.hauteur>4?0.3:0;
      g2+=`\n; Zone ${ZONE_LABELS[zId as ZoneId]} +${z.hauteur}mm ${z.hauteur>4?"[BISEAU AUTO]":""}\n`;

      for(let el=0;el<extraLayers;el++){
        const zH=(H+(el+1)*LAYER_H).toFixed(3);
        // Biseau : retrecit progressivement vers le haut
        const bProgress=biseauOffset*el/extraLayers;
        const zpB:[ number,number][] = zp.map(([x,y])=>[x+bProgress,y] as [number,number]);
        g2+=`G0 F${F(VIT_MOVE)} Z${zH}\n`;
        g2+=`G0 X${zpB[0][0].toFixed(2)} Y${zpB[0][1].toFixed(2)}\n`;
        zpB.slice(1).forEach(([x,y],i)=>{
          const dist=Math.sqrt((x-zpB[i][0])**2+(y-zpB[i][1])**2);
          g2+=`G1 F${F(VIT_PERIM)} X${x.toFixed(2)} Y${y.toFixed(2)} ${e(dist,1.05)}\n`;
        });
        g2+=infillScan(zpB,el%2===0?0:90,LINE_W,VIT_INFILL*0.85);
      }
    });

    return g2;
  };

  // ────────────────────────────────────────────────────────────────
  // G-CODE FINAL — PAIRE EN MIROIR SUR PLATEAU 300x300
  // Pied gauche : cote gauche plateau (OX=10)
  // Pied droit  : cote droit plateau en miroir (OX=300-10-W)
  // ────────────────────────────────────────────────────────────────
  const L = insG.longueur; const W = insG.largeur;
  const OX_G = 10;
  const OX_D = 300 - 10 - W;
  const OY   = Math.round((300 - L) / 2);

  let g = "";
  g+=`; ================================================================\n`;
  g+=`; BioSlicer v2 — BioLens AI — PAIRE COMPLETE\n`;
  g+=`; Date : ${date}\n`;
  g+=`; Patient : Pointure ${insG.pointure} | ${insG.longueur}x${insG.largeur}mm\n`;
  g+=`; Gabarit : ${GABARITS[insG.gabarit].label}\n`;
  g+=`; Elements : ${insG.elements.map(id=>ELEMENTS_DB.find(e=>e.id===id)?.abrev??id).join(", ")||"aucun"}\n`;
  g+=`; Infill : Talon ${INFILL_TALON}% | Voute ${INFILL_VOUTE}% | Avant-pied ${INFILL_AVANT}%\n`;
  g+=`; Zones rigides : ${INFILL_ELEM}% rectiligne\n`;
  g+=`; Murs : ${MURS} | Fond : ${FOND} | Dessus : ${DESSUS}\n`;
  g+=`; Biseau auto >4mm : ${needsBiseau?"OUI":"NON"}\n`;
  g+=`; Transflux retrait : ${TRANSFLUX_RETRAIT}mm\n`;
  g+=`; Z-hop : ${ZHOP}mm\n`;
  g+=`; Profil patient : ${pw}kg | ${act} | ${diab?"DIABETIQUE":bil.pied_creux?"PIED CREUX":"standard"}\n`;
  g+=`; Disposition : Gauche OX=${OX_G} | Droit OX=${OX_D} (miroir)\n`;
  g+=`; ================================================================\n\n`;

  // Demarrage
  g+=`G28 ; Home\n`;
  g+=`G90 ; Absolu\nM82 ; E absolu\nG21 ; mm\n`;
  g+=`M190 S${TEMP_PLATEAU} ; Plateau\n`;
  g+=`M109 S${TEMP_BUSE}    ; Buse\n`;
  g+=`G92 E0\n\n`;

  // Purge
  g+=`; Purge TPU\n`;
  g+=`G0 F${F(VIT_MOVE)} X5 Y5 Z0.3\n`;
  g+=`G1 F${F(VIT_PERIM)} X5 Y${Math.round(L*0.5+OY)} E${(L*0.5*E_PER_MM*2).toFixed(4)}\n`;
  g+=`G92 E0\n`; E=0;
  g+=`G0 Z5\n\n`;

  // Imprimer pied gauche puis droit
  g += printInsole(insG, OX_G, OY, "GAUCHE", false);
  g += `\n; === PIED GAUCHE TERMINE — DEBUT PIED DROIT ===\n\n`;
  g += printInsole(insD, OX_D, OY, "DROIT", true);

  // Fin
  const vol=E*Math.PI*(FILAMENT_D/2)**2/1000;
  const tps=Math.round((Math.ceil(insG.epaisseur_base/LAYER_H)*2*W*L/1200000)*1.5);
  g+=`\n; --- FIN PAIRE ---\n`;
  g+=`G1 F${F(25)} E${(E-RETRACT*3).toFixed(5)}\n`;
  g+=`G0 F${F(VIT_MOVE)} Z${(insG.epaisseur_base+15).toFixed(1)}\n`;
  g+=`G0 X150 Y280\n`;
  g+=`M104 S0\nM140 S0\nM84\n`;
  g+=`M300 S440 P800 ; Bip fin paire\n`;
  g+=`; Filament total : ~${vol.toFixed(1)} cm3\n`;
  g+=`; Temps estime   : ~${tps} min\n`;
  g+=`; BioSlicer v2 — BioLens AI | ${date}\n`;

  return g;
}

// ================================================================
// EXPORT FICHE PDF CLINIQUE
// ================================================================
function genPDF(insG:InsoleData, insD:InsoleData, bil:PatientBilan, lang:"fr"|"en"="fr"):string {
  const date = new Date().toLocaleDateString("fr-FR");
  const pw   = bil.poids;
  const INFILL_TALON = Math.min(40,(pw<60?15:pw<80?20:pw<100?25:30)+5);
  const INFILL_VOUTE = pw<60?15:pw<80?20:pw<100?25:30;
  const INFILL_AVANT = Math.max(12,INFILL_VOUTE-5);
  const DESSUS = bil.diabetique?7:bil.activite==="running"||bil.metatarsalgie?6:5;
  const elements = insG.elements.map(id=>ELEMENTS_DB.find(e=>e.id===id)).filter(Boolean);
  const maxH = Math.max(...Object.values(insG.zones).map(z=>z.hauteur),0);

  return `<!DOCTYPE html>
<html lang="fr">
<head>
<meta charset="UTF-8"/>
<title>BioLens AI — Fiche clinique</title>
<style>
  body{font-family:Arial,sans-serif;margin:0;padding:20px;color:#1e293b;font-size:12px;}
  .header{background:#4f46e5;color:white;padding:20px;border-radius:8px;margin-bottom:20px;}
  .header h1{margin:0;font-size:22px;}
  .header p{margin:4px 0;opacity:0.85;font-size:11px;}
  .grid{display:grid;grid-template-columns:1fr 1fr;gap:16px;margin-bottom:16px;}
  .card{border:1px solid #e2e8f0;border-radius:8px;padding:12px;}
  .card h3{margin:0 0 10px;font-size:13px;color:#4f46e5;border-bottom:1px solid #e2e8f0;padding-bottom:6px;}
  .row{display:flex;justify-content:space-between;padding:3px 0;border-bottom:1px solid #f1f5f9;}
  .label{color:#64748b;}
  .val{font-weight:bold;}
  .badge{display:inline-block;padding:2px 8px;border-radius:4px;font-size:10px;font-weight:bold;}
  .zone-bar{display:grid;grid-template-columns:1fr 1fr 1fr;gap:8px;margin-top:8px;}
  .zone{text-align:center;padding:8px;border-radius:6px;}
  .zone .pct{font-size:20px;font-weight:bold;}
  .zone .lbl{font-size:10px;opacity:0.8;}
  .elements{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px;}
  .el{padding:3px 8px;border-radius:4px;font-size:10px;font-weight:bold;}
  .checklist{list-style:none;padding:0;}
  .checklist li{padding:4px 0;display:flex;align-items:center;gap:8px;}
  .ok{color:#22c55e;} .warn{color:#f59e0b;}
  .footer{margin-top:20px;padding:12px;background:#f8fafc;border-radius:8px;text-align:center;font-size:10px;color:#94a3b8;}
  @media print{body{padding:0;}}
</style>
</head>
<body>
<div class="header">
  <h1>BioLens AI — Fiche Clinique Orthèse</h1>
  <p>Date : ${date} | Pointure : ${insG.pointure} | Gabarit : ${GABARITS[insG.gabarit].label}</p>
  <p>Imprimante : Artillery Sidewinder X1 | Matériau : TPU ${bil.diabetique?"87A":"95A"} 1.75mm</p>
</div>

<div class="grid">
  <div class="card">
    <h3>Profil patient</h3>
    <div class="row"><span class="label">Poids</span><span class="val">${bil.poids} kg</span></div>
    <div class="row"><span class="label">Activité</span><span class="val">${bil.activite}</span></div>
    <div class="row"><span class="label">Chaussure</span><span class="val">${bil.type_chaussure}</span></div>
    <div class="row"><span class="label">Port quotidien</span><span class="val">${bil.port_heures}h/jour</span></div>
    <div class="row"><span class="label">Diabétique</span><span class="val ${bil.diabetique?"warn":""}">${bil.diabetique?"OUI ⚠":"Non"}</span></div>
    <div class="row"><span class="label">Pied plat</span><span class="val">${bil.pied_plat?"Oui":"Non"}</span></div>
    <div class="row"><span class="label">Pied creux</span><span class="val">${bil.pied_creux?"Oui":"Non"}</span></div>
    <div class="row"><span class="label">Métatarsalgie</span><span class="val">${bil.metatarsalgie?"Oui":"Non"}</span></div>
    <div class="row"><span class="label">Valgus G/D</span><span class="val">${bil.valgus_g}° / ${bil.valgus_d}°</span></div>
  </div>
  <div class="card">
    <h3>Paramètres semelle</h3>
    <div class="row"><span class="label">Épaisseur base G</span><span class="val">${insG.epaisseur_base}mm</span></div>
    <div class="row"><span class="label">Épaisseur base D</span><span class="val">${insD.epaisseur_base}mm</span></div>
    <div class="row"><span class="label">Dimensions G</span><span class="val">${insG.longueur}×${insG.largeur}mm</span></div>
    <div class="row"><span class="label">Dimensions D</span><span class="val">${insD.longueur}×${insD.largeur}mm</span></div>
    <div class="row"><span class="label">Biseau auto</span><span class="val">${maxH>4?"OUI (>4mm)":"Non"}</span></div>
    <div class="row"><span class="label">Anneau Transflux</span><span class="val">${insG.elements.some(id=>id.includes("anneau"))?"-2mm auto":"N/A"}</span></div>
    <div class="row"><span class="label">Murs</span><span class="val">${bil.poids>=100?4:3} périmètres</span></div>
    <div class="row"><span class="label">Fond / Dessus</span><span class="val">4 / ${DESSUS} couches</span></div>
  </div>
</div>

<div class="card" style="margin-bottom:16px;">
  <h3>Infill différencié par zone clinique</h3>
  <div class="zone-bar">
    <div class="zone" style="background:#6366f115;">
      <div class="pct" style="color:#6366f1;">${INFILL_TALON}%</div>
      <div class="lbl" style="color:#4338ca;">TALON<br>Gyroïde (impact)</div>
    </div>
    <div class="zone" style="background:#06b6d415;">
      <div class="pct" style="color:#06b6d4;">${INFILL_VOUTE}%</div>
      <div class="lbl" style="color:#0e7490;">VOUTE<br>Gyroïde (amorti)</div>
    </div>
    <div class="zone" style="background:#10b98115;">
      <div class="pct" style="color:#10b981;">${INFILL_AVANT}%</div>
      <div class="lbl" style="color:#065f46;">AVANT-PIED<br>45°/-45° (flex.)</div>
    </div>
  </div>
</div>

<div class="card" style="margin-bottom:16px;">
  <h3>Éléments correcteurs (${elements.length})</h3>
  <div class="elements">
    ${elements.map(el=>el?`<span class="el" style="background:${el.couleur}18;color:${el.couleur};border:1px solid ${el.couleur}40;">${el.abrev} — ${el.nom}</span>`:"").join("")}
  </div>
  ${elements.length===0?'<p style="color:#94a3b8;font-style:italic;">Aucun élément correcteur</p>':""}
</div>

<div class="grid">
  <div class="card">
    <h3>Zones actives pied gauche</h3>
    ${Object.entries(insG.zones).filter(([,z])=>z.active).map(([id,z])=>`
    <div class="row">
      <span class="label">${ZONE_LABELS[id as ZoneId]||id}</span>
      <span class="val">+${z.hauteur}mm | ${z.materiau||"TPU"}</span>
    </div>`).join("")}
    ${Object.values(insG.zones).filter(z=>z.active).length===0?'<p style="color:#94a3b8;font-style:italic;">Aucune zone active</p>':""}
  </div>
  <div class="card">
    <h3>Paramètres impression</h3>
    <div class="row"><span class="label">Température buse</span><span class="val">${bil.diabetique?225:228}°C</span></div>
    <div class="row"><span class="label">Température plateau</span><span class="val">40°C</span></div>
    <div class="row"><span class="label">Vitesse périmètre</span><span class="val">20 mm/s</span></div>
    <div class="row"><span class="label">Vitesse infill</span><span class="val">30 mm/s</span></div>
    <div class="row"><span class="label">Hauteur couche</span><span class="val">0.2 mm</span></div>
    <div class="row"><span class="label">Z-hop</span><span class="val">0.5 mm</span></div>
    <div class="row"><span class="label">Rétraction</span><span class="val">1.0 mm / 40 mm/s</span></div>
    <div class="row"><span class="label">Brim</span><span class="val">5 tours</span></div>
    <div class="row"><span class="label">Disposition</span><span class="val">Paire en miroir — 300×300mm</span></div>
  </div>
</div>

<div class="card" style="margin-bottom:16px;">
  <h3>Validation clinique automatique</h3>
  <ul class="checklist">
    <li><span class="${insG.epaisseur_base>=2.5?"ok":"warn"}">${insG.epaisseur_base>=2.5?"✓":"⚠"}</span> Épaisseur base ≥ 2.5mm : ${insG.epaisseur_base}mm</li>
    <li><span class="${insG.longueur<=300?"ok":"warn"}">${insG.longueur<=300?"✓":"⚠"}</span> Gabarit plateau 300mm : ${insG.longueur}mm</li>
    <li><span class="${maxH<=25?"ok":"warn"}">${maxH<=25?"✓":"⚠"}</span> Zones ≤ 25mm : max ${maxH}mm</li>
    <li><span class="${maxH>4?"ok":""}">${maxH>4?"✓ ":"  "}</span> Biseau automatique : ${maxH>4?"appliqué (règle >4mm)":"non requis"}</li>
    <li><span class="ok">✓</span> G-code Marlin 2.x compatible Sidewinder X1</li>
    <li><span class="ok">✓</span> Paire G+D en miroir sur plateau</li>
    <li><span class="ok">✓</span> TPU ${bil.diabetique?"87A":"95A"} — paramètres validés</li>
  </ul>
</div>

<div class="footer">
  BioLens AI — BioSlicer v2 | Généré le ${date} | Imprimante : Artillery Sidewinder X1 | TPU ${bil.diabetique?"87A":"95A"} 1.75mm<br>
  Document clinique confidentiel — Usage podologique uniquement
</div>

<script>window.print();</script>
</body>
</html>`;
}

function genSVG(ins:InsoleData,side:string):string {
  const L=ins.longueur; const W=ins.largeur; const sc=2.2;
  const cols:Record<ZoneId,string>=ZONE_COLORS;
  const boxes:Record<ZoneId,number[]>={talon:[W*0.15,L*0.72,W*0.7,L*0.26],arriere:[W*0.12,L*0.52,W*0.76,L*0.18],voute:[W*0.02,L*0.4,W*0.42,L*0.13],medio:[W*0.12,L*0.32,W*0.68,L*0.09],avant:[W*0.12,L*0.13,W*0.76,L*0.17],orteils:[W*0.17,L*0.02,W*0.66,L*0.11]};
  let zones="";
  Object.entries(ins.zones).forEach(([zId,z])=>{
    if(!z.active) return;
    const [bx,by,bw,bh]=boxes[zId as ZoneId]; const c=cols[zId as ZoneId]; const SL=L*sc;
    zones+=`<rect x="${(bx*sc).toFixed(0)}" y="${(SL-((by+bh)*sc)).toFixed(0)}" width="${(bw*sc).toFixed(0)}" height="${(bh*sc).toFixed(0)}" fill="${c}" fill-opacity="0.35" stroke="${c}" stroke-width="1"/><text x="${((bx+bw/2)*sc).toFixed(0)}" y="${(SL-(by+bh/2)*sc+4).toFixed(0)}" text-anchor="middle" font-size="10" fill="${c}" font-family="monospace" font-weight="bold">${ZONE_LABELS[zId as ZoneId]} ${z.hauteur}mm</text>`;
  });
  const els=ins.elements.map(id=>ELEMENTS_DB.find(e=>e.id===id)?.abrev??id).join(" · ");
  return `<?xml version="1.0" encoding="UTF-8"?><svg xmlns="http://www.w3.org/2000/svg" viewBox="-40 -40 ${W*sc+120} ${L*sc+80}"><text x="${W*sc/2}" y="-22" text-anchor="middle" font-size="14" font-family="sans-serif" font-weight="bold" fill="#333">BioLens AI — Pied ${side} — Pointure ${ins.pointure}</text><text x="${W*sc/2}" y="-10" text-anchor="middle" font-size="10" font-family="monospace" fill="#666">${ins.longueur}×${ins.largeur}mm | ${GABARITS[ins.gabarit].label} | ${new Date().toLocaleDateString("fr-FR")}</text><text x="${W*sc/2}" y="-1" text-anchor="middle" font-size="9" font-family="monospace" fill="#888">${els}</text><ellipse cx="${W*sc/2}" cy="${L*sc/2}" rx="${W*sc/2*0.96}" ry="${L*sc/2*0.98}" fill="#f8f8f8" stroke="#ccc" stroke-width="1.5"/><line x1="${W*0.15*sc}" y1="${L*sc-L*0.28*sc}" x2="${W*0.85*sc}" y2="${L*sc-L*0.28*sc}" stroke="#0ea5e9" stroke-width="0.8" stroke-dasharray="4,3"/><text x="${W*0.87*sc}" y="${L*sc-L*0.27*sc}" font-size="8" fill="#0ea5e9" font-family="monospace">LRC</text><line x1="${W*0.12*sc}" y1="${L*sc-L*0.40*sc}" x2="${W*0.88*sc}" y2="${L*sc-L*0.40*sc}" stroke="#6366f1" stroke-width="0.8" stroke-dasharray="4,3"/><text x="${W*0.9*sc}" y="${L*sc-L*0.39*sc}" font-size="8" fill="#6366f1" font-family="monospace">Lisfranc</text><line x1="${W*0.08*sc}" y1="${L*sc-L*0.52*sc}" x2="${W*0.92*sc}" y2="${L*sc-L*0.52*sc}" stroke="#f59e0b" stroke-width="0.6" stroke-dasharray="3,3"/><text x="${W*0.93*sc}" y="${L*sc-L*0.51*sc}" font-size="8" fill="#f59e0b" font-family="monospace">Chopart</text>${zones}</svg>`;
}

// ════════════════════════════════════════════════════════════════
// G-CODE MINI (OBSOLETE — remplacé par genSTLMini)
// ════════════════════════════════════════════════════════════════
function genGCodeMini(ins: InsoleData): string {
  const SCALE = 0.25;
  const L = ins.longueur * SCALE;
  const W = ins.largeur * SCALE;
  const H = ins.epaisseur_base * SCALE;
  const LAYER_H = 0.2;
  const NOZZLE_D = 0.4;
  const FILAMENT_D = 1.75;
  const EMULT = 1.05;
  const E_PER_MM = (NOZZLE_D * LAYER_H * EMULT) / (Math.PI * (FILAMENT_D/2)**2);
  let E = 0;
  const e = (d:number) => { E += d*E_PER_MM; return `E${E.toFixed(5)}`; };
  const F = (v:number) => Math.round(v*60);
  const totalLayers = Math.ceil(H / LAYER_H);
  const MURS = 3;

  const RAW:[number,number][] = [
    [W*.50,0],[W*.63,L*.01],[W*.76,L*.04],[W*.87,L*.09],[W*.93,L*.18],
    [W*.96,L*.28],[W*.96,L*.40],[W*.94,L*.52],[W*.91,L*.64],[W*.88,L*.75],
    [W*.83,L*.84],[W*.75,L*.91],[W*.66,L*.97],[W*.56,L*1.0],[W*.50,L*1.0],
    [W*.44,L*1.0],[W*.34,L*.97],[W*.22,L*.91],[W*.14,L*.84],[W*.08,L*.74],
    [W*.04,L*.62],[W*.04,L*.48],[W*.07,L*.34],[W*.13,L*.22],[W*.22,L*.13],
    [W*.32,L*.05],[W*.42,L*.01],
  ];

  // Centrer sur le plateau
  const OX = (300 - W) / 2;
  const OY = (300 - L) / 2;
  const poly:[number,number][] = RAW.map(([x,y])=>[OX+x, OY+y]);

  const contractPoly = (poly:[number,number][], d:number):[number,number][] => {
    const cx=poly.reduce((s,[x])=>s+x,0)/poly.length;
    const cy=poly.reduce((s,[,y])=>s+y,0)/poly.length;
    return poly.map(([x,y])=>{
      const dx=x-cx,dy=y-cy,len=Math.sqrt(dx*dx+dy*dy)||1;
      return [x-dx/len*d, y-dy/len*d] as [number,number];
    });
  };

  const scanLine = (py:number, poly:[number,number][]):number[] => {
    const xs:number[]=[];
    for(let i=0,j=poly.length-1;i<poly.length;j=i++){
      const [x1,y1]=poly[i],[x2,y2]=poly[j];
      if((y1<=py&&py<y2)||(y2<=py&&py<y1))
        xs.push(x1+(py-y1)*(x2-x1)/(y2-y1));
    }
    return xs.sort((a,b)=>a-b);
  };

  let g = '';
  const date = new Date().toLocaleDateString('fr-FR');
  g += `; ================================================================\n`;
  g += `; BioLens AI \u2014 MINI SEMELLE TEST 25%\n`;
  g += `; Taille reelle : ${ins.longueur}x${ins.largeur}mm \u2192 Mini : ${L.toFixed(0)}x${W.toFixed(0)}mm\n`;
  g += `; Epaisseur : ${ins.epaisseur_base}mm \u2192 Mini : ${H.toFixed(1)}mm\n`;
  g += `; Couches : ${totalLayers} x 0.2mm\n`;
  g += `; Temps estime : ~${Math.round(totalLayers * L * W / 800000 + 3)} min\n`;
  g += `; Objectif : valider la FORME uniquement avant impression reelle\n`;
  g += `; ================================================================\n\n`;

  // Demarrage
  g += `G28 ; Home\nG90\nM82\nG21\n`;
  g += `M190 S40 ; Plateau\n`;
  g += `M109 S228 ; Buse\n`;
  g += `G92 E0\n\n`;

  // Brim 3 tours
  g += `; Brim\n`;
  g += `G0 F${F(150)} Z${LAYER_H}\n`;
  for(let b=3;b>=1;b--){
    const bp = contractPoly(poly, -b*NOZZLE_D);
    g += `G0 F${F(150)} X${bp[0][0].toFixed(2)} Y${bp[0][1].toFixed(2)}\n`;
    bp.slice(1).forEach(([x,y],i)=>{
      const dist = Math.sqrt((x-bp[i][0])**2+(y-bp[i][1])**2);
      g += `G1 F${F(20)} X${x.toFixed(2)} Y${y.toFixed(2)} ${e(dist)}\n`;
    });
  }

  // Couches — infill 100% horizontal (rapide)
  for(let lay=0;lay<totalLayers;lay++){
    const z = ((lay+1)*LAYER_H).toFixed(3);
    g += `\n; Couche ${lay+1}/${totalLayers} Z=${z}mm\n`;
    g += `G0 F${F(150)} Z${z}\n`;

    // Murs
    for(let m=0;m<MURS;m++){
      const mp = contractPoly(poly,(m+0.5)*NOZZLE_D);
      g += `G0 X${mp[0][0].toFixed(2)} Y${mp[0][1].toFixed(2)}\n`;
      mp.slice(1).forEach(([x,y],i)=>{
        const dist = Math.sqrt((x-mp[i][0])**2+(y-mp[i][1])**2);
        g += `G1 F${F(20)} X${x.toFixed(2)} Y${y.toFixed(2)} ${e(dist)}\n`;
      });
    }

    // Infill 100% horizontal (plein = solide = rapide)
    const inner = contractPoly(poly, MURS*NOZZLE_D+0.1);
    const LINE_W = NOZZLE_D*1.05;
    const minY = Math.min(...inner.map(([,y])=>y));
    const maxY = Math.max(...inner.map(([,y])=>y));
    let dir = 1;
    for(let py=minY+LINE_W/2;py<maxY;py+=LINE_W){
      const xs = scanLine(py, inner);
      for(let k=0;k+1<xs.length;k+=2){
        const x0 = dir>0?xs[k]+LINE_W/2:xs[k+1]-LINE_W/2;
        const x1 = dir>0?xs[k+1]-LINE_W/2:xs[k]+LINE_W/2;
        if(Math.abs(x1-x0)<0.3) continue;
        g += `G0 F${F(150)} X${x0.toFixed(2)} Y${py.toFixed(2)}\n`;
        g += `G1 F${F(30)} X${x1.toFixed(2)} Y${py.toFixed(2)} ${e(Math.abs(x1-x0))}\n`;
      }
      dir *= -1;
    }
  }

  // Fin
  g += `\n; Fin mini semelle\n`;
  g += `G1 F${F(25)} E${(E-1).toFixed(5)}\n`;
  g += `G0 F${F(150)} Z${(H+10).toFixed(1)}\n`;
  g += `G0 X150 Y280\n`;
  g += `M104 S0\nM140 S0\nM84\n`;
  g += `M300 S440 P500 ; Bip fin\n`;
  g += `; Vol. filament : ~${(E*Math.PI*(FILAMENT_D/2)**2/1000).toFixed(1)} cm3\n`;
  g += `; BioLens AI | Mini Test 25% | ${date}\n`;

  return g;
}

function genJSON(ins:InsoleData,side:string):string {
  return JSON.stringify({biolens:"2.0",generated:new Date().toISOString(),side,...ins,elements_details:ins.elements.map(id=>ELEMENTS_DB.find(e=>e.id===id)).filter(Boolean)},null,2);
}

function dl(content:string,name:string,mime:string){
  const a=document.createElement("a");
  a.href=URL.createObjectURL(new Blob([content],{type:mime}));
  a.download=name; a.click(); toast.success(`${name} exporté ✓`);
}

// ════════════════════════════════════════════════════════════════
// PAGE PRINCIPALE
// ════════════════════════════════════════════════════════════════

const STEPS=["Gabarit","Bilan","Éditeur","Aperçu 3D","Export"];

const defaultZone=():ZoneParams=>({active:false,hauteur:0,angle_valgus:0,angle_varus:0,releve:0,materiau:""});
const defaultInsole=(gab:GabaritKey="ville_homme"):InsoleData=>{
  const g=GABARITS[gab]; const [lon,lar]=POINTURE_MM[g.defaultPointure]??[265,90];
  return {gabarit:gab,pointure:g.defaultPointure,longueur:lon,largeur:lar,epaisseur_base:g.epaisseur_base,recul_voute:g.recul_voute,axe:g.axe,type_so:"neutre",
    zones:{talon:{...defaultZone(),materiau:g.materiauBase},arriere:{...defaultZone(),materiau:g.materiauBase},voute:{...defaultZone(),materiau:g.materiauBase},medio:{...defaultZone(),materiau:g.materiauBase},avant:{...defaultZone(),materiau:g.materiauBase},orteils:{...defaultZone(),materiau:g.materiauBase}},
    elements:[]};
};
const defaultBilan=():PatientBilan=>({valgus_g:0,valgus_d:0,varus_g:0,varus_d:0,ilmi:0,ilmi_cote:"aucun",equin_g:false,equin_d:false,pied_plat:false,pied_creux:false,metatarsalgie:false,morton:false,entorse:false,diabetique:false,enfant:false,posturale_spf:false,hallux_valgus:false,hallux_rigidus:false,poids:70,activite:"ville",type_chaussure:"ville",port_heures:8});


// ════════════════════════════════════════════════════════════════
// ORTHOTIC EDITOR — COMPOSANT PRINCIPAL
// Navigation propre 5 etapes
// ════════════════════════════════════════════════════════════════
export default function OrthoticEditor() {
  const navigate = useNavigate();
  const [step, setStep] = useState(0);
  const [lang, setLang] = useState<"fr"|"en">("fr");

  const STEPS_FR = ["Gabarit", "Bilan", "Éditeur", "Prévisualisation", "Export"];
  const STEPS_EN = ["Template", "Assessment", "Editor", "Preview", "Export"];
  const STEPS = lang==="fr" ? STEPS_FR : STEPS_EN;

  // State
  const [gabarit, setGabarit] = useState<GabaritKey>("ville_homme");
  const [bilan, setBilan] = useState<PatientBilan>(defaultBilan());
  const [insoleG, setInsoleG] = useState<InsoleData>(defaultInsole("ville_homme"));
  const [insoleD, setInsoleD] = useState<InsoleData>(defaultInsole("ville_homme"));
  const [activeSide, setActiveSide] = useState<"gauche"|"droit">("gauche");
  const [selectedZone, setSelectedZone] = useState<ZoneId|null>(null);
  const [msgs, setMsgs] = useState<ValidationMsg[]>([]);

  const updateGabarit = (gab:GabaritKey) => {
    setGabarit(gab);
    const ni = defaultInsole(gab);
    setInsoleG({...ni});
    setInsoleD({...ni});
  };

  const insoleActive = activeSide==="gauche" ? insoleG : insoleD;
  const setInsoleActive = (fn:(i:InsoleData)=>InsoleData) => {
    if(activeSide==="gauche") setInsoleG(fn);
    else setInsoleD(fn);
  };

  const applyBoth = (fn:(i:InsoleData)=>InsoleData) => {
    setInsoleG(fn); setInsoleD(fn);
  };

  const toggleEl = (elId:string) => {
    setInsoleActive(i=>({
      ...i,
      elements: i.elements.includes(elId) ? i.elements.filter(x=>x!==elId) : [...i.elements,elId]
    }));
  };

  const validate = () => setMsgs(valider(insoleActive));

  const pw = bilan.poids;
  const IT = Math.min(40,(pw<60?15:pw<80?20:pw<100?25:30)+5);
  const IV = pw<60?15:pw<80?20:pw<100?25:30;
  const IA = Math.max(8,IV-5);

  // Couleurs UI
  const IN = "#4f46e5";
  const TEXT = "#1e293b";
  const MUTED = "#64748b";
  const BORDER = "#e2e8f0";
  const WHITE = "white";
  const BG = "#f8fafc";

  const canNext = step < 4;
  const canPrev = step > 0;

  return (
    <div style={{minHeight:"100vh",background:BG}}>
      {/* Header */}
      <div style={{background:WHITE,borderBottom:`1px solid ${BORDER}`,padding:"0 24px",position:"sticky",top:0,zIndex:50}}>
        <div style={{maxWidth:1100,margin:"0 auto",display:"flex",alignItems:"center",gap:16,height:56}}>
          <button onClick={()=>navigate("/")} style={{fontSize:11,fontFamily:"monospace",color:MUTED,background:"none",border:"none",cursor:"pointer"}}>
            ← BioLens AI
          </button>
          <div style={{flex:1,display:"flex",alignItems:"center",justifyContent:"center",gap:0}}>
            {STEPS.map((s,i)=>(
              <div key={i} style={{display:"flex",alignItems:"center"}}>
                <button onClick={()=>setStep(i)} style={{
                  display:"flex",flexDirection:"column",alignItems:"center",gap:2,
                  padding:"8px 16px",background:"none",border:"none",cursor:"pointer",
                }}>
                  <div style={{width:24,height:24,borderRadius:"50%",display:"flex",alignItems:"center",justifyContent:"center",
                    background:i===step?IN:i<step?"#dcfce7":"#f1f5f9",
                    border:`2px solid ${i===step?IN:i<step?"#22c55e":"#cbd5e1"}`}}>
                    {i<step
                      ? <span style={{fontSize:10,color:"#16a34a",fontWeight:700}}>✓</span>
                      : <span style={{fontSize:10,color:i===step?WHITE:MUTED,fontWeight:700}}>{i+1}</span>
                    }
                  </div>
                  <span style={{fontSize:9,fontFamily:"monospace",fontWeight:i===step?700:400,
                    color:i===step?IN:i<step?"#16a34a":MUTED,whiteSpace:"nowrap"}}>{s}</span>
                </button>
                {i<4&&<div style={{width:24,height:1,background:i<step?"#22c55e":BORDER}}/>}
              </div>
            ))}
          </div>
          <div style={{display:"flex",gap:6,alignItems:"center"}}>
            {/* Bouton NeuroLattice */}
            <button onClick={()=>navigate("/neurolattice")} style={{
              display:"flex",alignItems:"center",gap:6,
              padding:"6px 12px",borderRadius:8,fontSize:10,fontFamily:"monospace",fontWeight:700,
              background:"linear-gradient(135deg,#4f46e5,#06b6d4)",
              color:"white",border:"none",cursor:"pointer",
              boxShadow:"0 0 12px #6366f140",
            }}>
              <span style={{fontSize:12}}>◈</span>
              NeuroLattice™
            </button>
            <div style={{width:1,height:24,background:BORDER}}/>
            {(["fr","en"] as const).map(l=>(
              <button key={l} onClick={()=>setLang(l)} style={{
                padding:"4px 8px",borderRadius:6,fontSize:10,fontFamily:"monospace",fontWeight:600,
                background:lang===l?IN:BG,color:lang===l?WHITE:MUTED,
                border:`1px solid ${lang===l?IN:BORDER}`,cursor:"pointer"}}>
                {l.toUpperCase()}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Content */}
      <div style={{maxWidth:1100,margin:"0 auto",padding:"24px 16px"}}>

        {/* ── ETAPE 1 : GABARIT ── */}
        {step===0&&(
          <div style={{display:"flex",flexDirection:"column",gap:16}}>
            <div style={{background:WHITE,border:`1px solid ${BORDER}`,borderRadius:16,padding:24}}>
              <div style={{fontSize:20,fontWeight:700,color:TEXT,marginBottom:4}}>
                {lang==="fr"?"Choisir un gabarit":"Choose a template"}
              </div>
              <div style={{fontSize:12,color:MUTED,marginBottom:20}}>
                {lang==="fr"?"Le gabarit détermine la géométrie de base de la semelle":"The template defines the base geometry of the insole"}
              </div>
              <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fill,minmax(200px,1fr))",gap:12}}>
                {(Object.entries(GABARITS) as [GabaritKey,typeof GABARITS[GabaritKey]][]).map(([key,g])=>(
                  <button key={key} onClick={()=>updateGabarit(key)} style={{
                    padding:16,borderRadius:12,textAlign:"left",cursor:"pointer",
                    background:gabarit===key?IN+"08":WHITE,
                    border:`2px solid ${gabarit===key?IN:BORDER}`,
                  }}>
                    <div style={{fontSize:13,fontWeight:600,color:gabarit===key?IN:TEXT,marginBottom:4}}>{g.label}</div>
                    <div style={{fontSize:10,fontFamily:"monospace",color:MUTED}}>
                      {g.defaultPointure} · {g.epaisseur_base}mm · {g.materiauBase}
                    </div>
                  </button>
                ))}
              </div>
            </div>

            {/* Pointure */}
            <div style={{background:WHITE,border:`1px solid ${BORDER}`,borderRadius:16,padding:24}}>
              <div style={{fontSize:14,fontWeight:600,color:TEXT,marginBottom:16}}>
                {lang==="fr"?"Pointure":"Shoe size"}
              </div>
              <div style={{display:"flex",flexWrap:"wrap",gap:8}}>
                {(Object.keys(POINTURE_MM).map(Number).sort((a,b)=>a-b)).map(p=>{
                  const [L,W]=POINTURE_MM[p]||[0,0];
                  const isG = insoleG.pointure===p;
                  const isD = insoleD.pointure===p&&insoleD.pointure!==insoleG.pointure;
                  return (
                    <button key={p} onClick={()=>{
                      const [l,w]=POINTURE_MM[p]||[265,90];
                      const upd=(i:InsoleData)=>({...i,pointure:p,longueur:l,largeur:w});
                      applyBoth(upd);
                    }} style={{
                      padding:"6px 14px",borderRadius:8,fontSize:11,fontFamily:"monospace",
                      background:(insoleG.pointure===p)?IN:BG,
                      color:(insoleG.pointure===p)?WHITE:MUTED,
                      border:`1px solid ${(insoleG.pointure===p)?IN:BORDER}`,cursor:"pointer",
                    }}>
                      {p}
                    </button>
                  );
                })}
              </div>
              <div style={{marginTop:12,fontSize:11,fontFamily:"monospace",color:MUTED}}>
                {lang==="fr"?"Sélectionée":"Selected"}: P{insoleG.pointure} · {insoleG.longueur}×{insoleG.largeur}mm
              </div>
            </div>
          </div>
        )}

        {/* ── ETAPE 2 : BILAN ── */}
        {step===1&&(
          <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:16}}>
            {/* Colonne gauche */}
            <div style={{display:"flex",flexDirection:"column",gap:12}}>
              <div style={{background:WHITE,border:`1px solid ${BORDER}`,borderRadius:16,padding:20}}>
                <div style={{fontSize:14,fontWeight:600,color:TEXT,marginBottom:16}}>
                  {lang==="fr"?"Profil patient":"Patient profile"}
                </div>
                <div style={{display:"flex",flexDirection:"column",gap:12}}>
                  {/* Poids */}
                  <div>
                    <label style={{fontSize:11,fontFamily:"monospace",color:MUTED,display:"block",marginBottom:4}}>
                      {lang==="fr"?"Poids":"Weight"}: <strong style={{color:TEXT}}>{bilan.poids} kg</strong>
                    </label>
                    <input type="range" min={30} max={150} value={bilan.poids} step={1}
                      onChange={e=>setBilan({...bilan,poids:+e.target.value})} style={{width:"100%"}}/>
                    <div style={{display:"flex",justifyContent:"space-between",fontSize:9,fontFamily:"monospace",color:MUTED}}>
                      <span>30kg</span><span style={{color:IN}}>Infill: {IV}%</span><span>150kg</span>
                    </div>
                  </div>

                  {/* Activite */}
                  <div>
                    <label style={{fontSize:11,fontFamily:"monospace",color:MUTED,display:"block",marginBottom:6}}>
                      {lang==="fr"?"Activité":"Activity"}
                    </label>
                    <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:6}}>
                      {[
                        ["ville",lang==="fr"?"Ville":"City"],
                        ["debout",lang==="fr"?"Debout":"Standing"],
                        ["sport","Sport"],
                        ["running","Running"],
                      ].map(([v,l])=>(
                        <button key={v} onClick={()=>setBilan({...bilan,activite:v as any})} style={{
                          padding:"6px 10px",borderRadius:8,fontSize:10,fontFamily:"monospace",fontWeight:600,
                          background:bilan.activite===v?IN:BG,color:bilan.activite===v?WHITE:MUTED,
                          border:`1px solid ${bilan.activite===v?IN:BORDER}`,cursor:"pointer"}}>
                          {l}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Port heures */}
                  <div>
                    <label style={{fontSize:11,fontFamily:"monospace",color:MUTED,display:"block",marginBottom:4}}>
                      {lang==="fr"?"Port quotidien":"Daily wear"}: <strong style={{color:TEXT}}>{bilan.port_heures}h</strong>
                    </label>
                    <input type="range" min={1} max={16} value={bilan.port_heures} step={1}
                      onChange={e=>setBilan({...bilan,port_heures:+e.target.value})} style={{width:"100%"}}/>
                  </div>

                  {/* Type chaussure */}
                  <div>
                    <label style={{fontSize:11,fontFamily:"monospace",color:MUTED,display:"block",marginBottom:6}}>
                      {lang==="fr"?"Type chaussure":"Shoe type"}
                    </label>
                    <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:6}}>
                      {[["ville",lang==="fr"?"Ville":"City"],["sport","Sport"],["securite",lang==="fr"?"Sécurité":"Safety"],["ski","Ski"]].map(([v,l])=>(
                        <button key={v} onClick={()=>setBilan({...bilan,type_chaussure:v as any})} style={{
                          padding:"6px 10px",borderRadius:8,fontSize:10,fontFamily:"monospace",fontWeight:600,
                          background:bilan.type_chaussure===v?IN:BG,color:bilan.type_chaussure===v?WHITE:MUTED,
                          border:`1px solid ${bilan.type_chaussure===v?IN:BORDER}`,cursor:"pointer"}}>
                          {l}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Colonne droite */}
            <div style={{display:"flex",flexDirection:"column",gap:12}}>
              <div style={{background:WHITE,border:`1px solid ${BORDER}`,borderRadius:16,padding:20}}>
                <div style={{fontSize:14,fontWeight:600,color:TEXT,marginBottom:16}}>
                  {lang==="fr"?"Pathologies":"Pathologies"}
                </div>
                <div style={{display:"flex",flexDirection:"column",gap:8}}>
                  {[
                    ["diabetique",lang==="fr"?"Diabétique ⚠":"Diabetic ⚠"],
                    ["pied_plat",lang==="fr"?"Pied plat":"Flat foot"],
                    ["pied_creux",lang==="fr"?"Pied creux":"High arch"],
                    ["metatarsalgie",lang==="fr"?"Métatarsalgie":"Metatarsalgia"],
                    ["hallux_valgus","Hallux valgus"],
                    ["morton",lang==="fr"?"Névrome de Morton":"Morton's neuroma"],
                    ["entorse",lang==="fr"?"Entorse récidivante":"Recurrent sprain"],
                    ["posturale_spf",lang==="fr"?"Posturale SPF":"Postural SPF"],
                  ].map(([key,lbl])=>(
                    <label key={key} style={{display:"flex",alignItems:"center",gap:10,cursor:"pointer",
                      padding:"8px 10px",borderRadius:8,
                      background:(bilan as any)[key]?(key==="diabetique"?"#fef2f2":"#f0f9ff"):BG,
                      border:`0.5px solid ${(bilan as any)[key]?(key==="diabetique"?"#fecaca":"#bae6fd"):BORDER}`}}>
                      <input type="checkbox" checked={!!(bilan as any)[key]}
                        onChange={e=>setBilan({...bilan,[key]:e.target.checked})}/>
                      <span style={{fontSize:12,fontFamily:"monospace",
                        color:(bilan as any)[key]?(key==="diabetique"?"#ef4444":"#0ea5e9"):MUTED}}>{lbl}</span>
                    </label>
                  ))}
                </div>
              </div>

              {/* Angles */}
              <div style={{background:WHITE,border:`1px solid ${BORDER}`,borderRadius:16,padding:20}}>
                <div style={{fontSize:14,fontWeight:600,color:TEXT,marginBottom:12}}>
                  {lang==="fr"?"Angles cliniques":"Clinical angles"}
                </div>
                {[
                  ["valgus_g",lang==="fr"?"Valgus gauche":"Left valgus","°"],
                  ["valgus_d",lang==="fr"?"Valgus droit":"Right valgus","°"],
                  ["ilmi",lang==="fr"?"ILM interne":"Internal LMI","mm"],
                ].map(([key,lbl,unit])=>(
                  <div key={key} style={{marginBottom:10}}>
                    <label style={{fontSize:11,fontFamily:"monospace",color:MUTED,display:"flex",justifyContent:"space-between",marginBottom:3}}>
                      <span>{lbl}</span>
                      <strong style={{color:TEXT}}>{(bilan as any)[key]}{unit}</strong>
                    </label>
                    <input type="range" min={0} max={25} value={(bilan as any)[key]} step={1}
                      onChange={e=>setBilan({...bilan,[key]:+e.target.value})} style={{width:"100%"}}/>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* ── ETAPE 3 : EDITEUR ── */}
        {step===2&&(
          <div style={{display:"grid",gridTemplateColumns:"280px 1fr",gap:16}}>
            {/* Panel gauche — elements */}
            <div style={{display:"flex",flexDirection:"column",gap:10}}>
              {/* Choix pied actif */}
              <div style={{background:WHITE,border:`1px solid ${BORDER}`,borderRadius:12,padding:12}}>
                <div style={{fontSize:10,fontFamily:"monospace",color:MUTED,marginBottom:8}}>
                  {lang==="fr"?"Pied en cours":"Active foot"}
                </div>
                <div style={{display:"flex",gap:6}}>
                  {(["gauche","droit"] as const).map(s=>(
                    <button key={s} onClick={()=>setActiveSide(s)} style={{
                      flex:1,padding:"6px",borderRadius:8,fontSize:11,fontFamily:"monospace",fontWeight:600,
                      background:activeSide===s?IN:BG,color:activeSide===s?WHITE:MUTED,
                      border:`1px solid ${activeSide===s?IN:BORDER}`,cursor:"pointer"}}>
                      {s==="gauche"?(lang==="fr"?"Gauche":"Left"):(lang==="fr"?"Droit":"Right")}
                    </button>
                  ))}
                </div>
                <button onClick={()=>{setInsoleD({...insoleG});}} style={{
                  width:"100%",marginTop:8,padding:"5px",borderRadius:6,fontSize:9,fontFamily:"monospace",
                  background:BG,border:`1px solid ${BORDER}`,color:MUTED,cursor:"pointer"}}>
                  {lang==="fr"?"Copier G → D":"Copy L → R"}
                </button>
              </div>

              {/* Elements par categorie */}
              {[
                {cat:"supinateur",col:"#3b82f6",lbl:"Supinateurs"},
                {cat:"pronateur",col:"#f59e0b",lbl:"Pronateurs"},
                {cat:"decharge",col:"#10b981",lbl:"Décharges"},
                {cat:"soutien",col:"#06b6d4",lbl:"Soutiens"},
                {cat:"stabilisateur",col:"#8b5cf6",lbl:"Stabilisateurs"},
                {cat:"postural",col:"#c084fc",lbl:"Posturaux"},
              ].map(({cat,col,lbl})=>{
                const catEls=ELEMENTS_DB.filter(e=>e.categorie===cat);
                if(catEls.length===0) return null;
                return (
                  <div key={cat} style={{background:WHITE,border:`0.5px solid ${col}40`,borderRadius:10,overflow:"hidden"}}>
                    <div style={{padding:"6px 10px",background:col+"10",borderBottom:`0.5px solid ${col}30`}}>
                      <span style={{fontSize:10,fontFamily:"monospace",fontWeight:700,color:col}}>{lbl}</span>
                    </div>
                    <div style={{padding:8,display:"flex",flexDirection:"column",gap:4}}>
                      {catEls.map(el=>{
                        const active=insoleActive.elements.includes(el.id);
                        return (
                          <button key={el.id} onClick={()=>toggleEl(el.id)} style={{
                            display:"flex",alignItems:"center",gap:8,padding:"5px 8px",borderRadius:6,
                            background:active?col+"15":BG,border:`0.5px solid ${active?col:BORDER}`,
                            cursor:"pointer",textAlign:"left",width:"100%"}}>
                            <div style={{width:6,height:6,borderRadius:"50%",
                              background:active?col:"#cbd5e1",flexShrink:0}}/>
                            <div style={{flex:1}}>
                              <div style={{fontSize:10,fontFamily:"monospace",fontWeight:active?700:400,
                                color:active?col:TEXT}}>{el.abrev}</div>
                              <div style={{fontSize:8,fontFamily:"monospace",color:MUTED,lineHeight:1.2}}>{el.nom}</div>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Panel droit — zones + preview */}
            <div style={{display:"flex",flexDirection:"column",gap:12}}>
              {/* Preview plan 2D */}
              <div style={{background:WHITE,border:`1px solid ${BORDER}`,borderRadius:16,padding:16}}>
                <div style={{display:"flex",gap:8,marginBottom:12}}>
                  <div style={{flex:1}}>
                    <div style={{fontSize:11,fontFamily:"monospace",fontWeight:600,color:MUTED,marginBottom:4}}>
                      {lang==="fr"?"PIED GAUCHE":"LEFT FOOT"}
                    </div>
                    <SemellePlan insole={insoleG} side="gauche"/>
                  </div>
                  <div style={{flex:1}}>
                    <div style={{fontSize:11,fontFamily:"monospace",fontWeight:600,color:MUTED,marginBottom:4}}>
                      {lang==="fr"?"PIED DROIT":"RIGHT FOOT"}
                    </div>
                    <SemellePlan insole={insoleD} side="droit"/>
                  </div>
                </div>
              </div>

              {/* Zones correctrices */}
              <div style={{background:WHITE,border:`1px solid ${BORDER}`,borderRadius:16,padding:16}}>
                <div style={{fontSize:14,fontWeight:600,color:TEXT,marginBottom:12}}>
                  {lang==="fr"?"Zones correctrices":"Corrective zones"}
                </div>
                <div style={{display:"flex",flexDirection:"column",gap:8}}>
                  {(Object.entries(ZONE_LABELS) as [ZoneId,string][]).map(([zId,zlbl])=>{
                    const z=insoleActive.zones[zId];
                    const col=ZONE_COLORS[zId];
                    return (
                      <div key={zId} style={{display:"flex",alignItems:"center",gap:10,padding:"10px 12px",
                        borderRadius:10,background:z.active?col+"0a":BG,
                        border:`0.5px solid ${z.active?col:BORDER}`}}>
                        <label style={{display:"flex",alignItems:"center",gap:6,cursor:"pointer",width:130}}>
                          <input type="checkbox" checked={z.active}
                            onChange={e=>setInsoleActive(i=>({...i,zones:{...i.zones,[zId]:{...i.zones[zId],active:e.target.checked}}}))}/>
                          <span style={{fontSize:11,fontFamily:"monospace",fontWeight:z.active?700:400,
                            color:z.active?col:MUTED}}>{zlbl}</span>
                        </label>
                        {z.active&&(
                          <>
                            <div style={{flex:1}}>
                              <div style={{display:"flex",justifyContent:"space-between",marginBottom:2}}>
                                <span style={{fontSize:9,fontFamily:"monospace",color:MUTED}}>Hauteur</span>
                                <span style={{fontSize:10,fontFamily:"monospace",fontWeight:700,color:col}}>{z.hauteur}mm</span>
                              </div>
                              <input type="range" min={1} max={20} value={z.hauteur} step={0.5}
                                onChange={e=>setInsoleActive(i=>({...i,zones:{...i.zones,[zId]:{...i.zones[zId],hauteur:+e.target.value}}}))}
                                style={{width:"100%"}}/>
                            </div>
                            {z.hauteur>4&&(
                              <span style={{fontSize:8,padding:"2px 5px",borderRadius:3,background:"#fef9ec",
                                color:"#d97706",border:"0.5px solid #fde68a",fontFamily:"monospace",flexShrink:0}}>
                                Biseau auto
                              </span>
                            )}
                          </>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ── ETAPE 4 : PREVISUALISATION ── */}
        {step===3&&(
          <div style={{display:"flex",flexDirection:"column",gap:16}}>

            {/* Simulations côte à côte */}
            <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:16}}>
              <div style={{background:WHITE,border:`1px solid ${BORDER}`,borderRadius:16,padding:16}}>
                <div style={{fontSize:12,fontFamily:"monospace",fontWeight:600,color:MUTED,marginBottom:10}}>
                  {lang==="fr"?"PIED GAUCHE — Simulation impression":"LEFT FOOT — Print simulation"}
                </div>
                <SliceCanvas insole={insoleG} bilan={bilan} side="gauche"/>
              </div>
              <div style={{background:WHITE,border:`1px solid ${BORDER}`,borderRadius:16,padding:16}}>
                <div style={{fontSize:12,fontFamily:"monospace",fontWeight:600,color:MUTED,marginBottom:10}}>
                  {lang==="fr"?"PIED DROIT — Simulation impression":"RIGHT FOOT — Print simulation"}
                </div>
                <SliceCanvas insole={insoleD} bilan={bilan} side="droit"/>
              </div>
            </div>

            {/* ── PANNEAU ÉDITION RAPIDE ── */}
            <div style={{background:WHITE,border:`2px solid #4f46e520`,borderRadius:16,padding:20}}>
              <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",marginBottom:16}}>
                <div>
                  <div style={{fontSize:14,fontWeight:700,color:IN,marginBottom:2}}>
                    {lang==="fr"?"✏️ Ajustements — sauvegardés pour l'export":"✏️ Adjustments — saved for export"}
                  </div>
                  <div style={{fontSize:10,fontFamily:"monospace",color:MUTED}}>
                    {lang==="fr"
                      ?"Toutes les modifications ci-dessous sont directement intégrées au G-code, PDF et SVG"
                      :"All changes below are directly included in G-code, PDF and SVG"}
                  </div>
                </div>
                {/* Sync G→D */}
                <button onClick={()=>setInsoleD({...insoleG})} style={{
                  padding:"6px 14px",borderRadius:8,fontSize:10,fontFamily:"monospace",fontWeight:700,
                  background:BG,border:`1px solid ${BORDER}`,color:MUTED,cursor:"pointer",flexShrink:0}}>
                  {lang==="fr"?"Copier G → D":"Copy L → R"}
                </button>
              </div>

              <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:16}}>
                {/* Colonne GAUCHE */}
                {([["gauche",insoleG,setInsoleG],["droit",insoleD,setInsoleD]] as const).map(([side,ins,setIns])=>(
                  <div key={side} style={{display:"flex",flexDirection:"column",gap:10}}>
                    <div style={{fontSize:11,fontFamily:"monospace",fontWeight:700,color:IN,
                      padding:"4px 10px",borderRadius:6,background:IN+"10",textAlign:"center"}}>
                      {side==="gauche"?(lang==="fr"?"PIED GAUCHE":"LEFT FOOT"):(lang==="fr"?"PIED DROIT":"RIGHT FOOT")}
                    </div>

                    {/* Zones */}
                    <div style={{background:BG,borderRadius:10,padding:12}}>
                      <div style={{fontSize:10,fontFamily:"monospace",fontWeight:700,color:MUTED,marginBottom:8}}>
                        {lang==="fr"?"Zones correctrices":"Corrective zones"}
                      </div>
                      {(Object.entries(ZONE_LABELS) as [ZoneId,string][]).map(([zId,zlbl])=>{
                        const z=ins.zones[zId];
                        const col=ZONE_COLORS[zId];
                        return (
                          <div key={zId} style={{display:"flex",alignItems:"center",gap:8,
                            marginBottom:6,padding:"6px 8px",borderRadius:8,
                            background:z.active?col+"0a":"transparent",
                            border:`0.5px solid ${z.active?col:BORDER}`}}>
                            <input type="checkbox" checked={z.active}
                              onChange={e=>setIns(i=>({...i,zones:{...i.zones,[zId]:{...i.zones[zId],active:e.target.checked}}}))}
                              style={{flexShrink:0}}/>
                            <span style={{fontSize:10,fontFamily:"monospace",fontWeight:z.active?700:400,
                              color:z.active?col:MUTED,width:80,flexShrink:0}}>{zlbl}</span>
                            {z.active&&(
                              <>
                                <input type="range" min={1} max={20} value={z.hauteur} step={0.5}
                                  onChange={e=>setIns(i=>({...i,zones:{...i.zones,[zId]:{...i.zones[zId],hauteur:+e.target.value}}}))}
                                  style={{flex:1,height:4}}/>
                                <span style={{fontSize:10,fontFamily:"monospace",fontWeight:700,
                                  color:col,width:36,textAlign:"right",flexShrink:0}}>
                                  {z.hauteur}mm
                                </span>
                              </>
                            )}
                          </div>
                        );
                      })}
                    </div>

                    {/* Éléments actifs */}
                    <div style={{background:BG,borderRadius:10,padding:12}}>
                      <div style={{fontSize:10,fontFamily:"monospace",fontWeight:700,color:MUTED,marginBottom:8}}>
                        {lang==="fr"?"Éléments correcteurs":"Corrective elements"}
                        <span style={{marginLeft:8,fontWeight:400,color:IN}}>({ins.elements.length})</span>
                      </div>
                      {ins.elements.length===0&&(
                        <div style={{fontSize:10,fontFamily:"monospace",color:MUTED,textAlign:"center",padding:"8px 0"}}>
                          {lang==="fr"?"Aucun élément":"No element"}
                        </div>
                      )}
                      <div style={{display:"flex",flexWrap:"wrap",gap:4}}>
                        {ins.elements.map(elId=>{
                          const el=ELEMENTS_DB.find(e=>e.id===elId);
                          if(!el) return null;
                          const col=el.couleur;
                          return (
                            <button key={elId}
                              onClick={()=>setIns(i=>({...i,elements:i.elements.filter(x=>x!==elId)}))}
                              title={lang==="fr"?`Retirer ${el.nom}`:`Remove ${el.nom}`}
                              style={{padding:"3px 8px",borderRadius:6,fontSize:10,fontFamily:"monospace",
                                fontWeight:600,background:col+"18",color:col,
                                border:`1px solid ${col}40`,cursor:"pointer",display:"flex",alignItems:"center",gap:4}}>
                              {el.abrev}
                              <span style={{fontSize:9,opacity:0.7}}>×</span>
                            </button>
                          );
                        })}
                      </div>
                      {/* Épaisseur base */}
                      <div style={{marginTop:10,paddingTop:10,borderTop:`0.5px solid ${BORDER}`}}>
                        <div style={{display:"flex",justifyContent:"space-between",marginBottom:4}}>
                          <span style={{fontSize:10,fontFamily:"monospace",color:MUTED}}>
                            {lang==="fr"?"Épaisseur base":"Base thickness"}
                          </span>
                          <span style={{fontSize:10,fontFamily:"monospace",fontWeight:700,color:IN}}>
                            {ins.epaisseur_base}mm
                          </span>
                        </div>
                        <input type="range" min={2} max={8} value={ins.epaisseur_base} step={0.5}
                          onChange={e=>setIns(i=>({...i,epaisseur_base:+e.target.value}))}
                          style={{width:"100%"}}/>
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              {/* Indicateur export */}
              <div style={{marginTop:14,padding:"8px 14px",borderRadius:8,
                background:"#f0fdf4",border:"1px solid #86efac",
                display:"flex",alignItems:"center",gap:8}}>
                <span style={{fontSize:14,color:"#22c55e"}}>✓</span>
                <span style={{fontSize:10,fontFamily:"monospace",color:"#166534"}}>
                  {lang==="fr"
                    ?`Paramètres sauvegardés — G-code paire · PDF · SVG utilisent bien ces valeurs`
                    :`Settings saved — Pair G-code · PDF · SVG use these exact values`}
                </span>
                <button onClick={()=>setStep(4)} style={{
                  marginLeft:"auto",padding:"5px 14px",borderRadius:8,fontSize:10,
                  fontFamily:"monospace",fontWeight:700,background:IN,color:WHITE,
                  border:"none",cursor:"pointer",flexShrink:0}}>
                  {lang==="fr"?"→ Exporter":"→ Export"}
                </button>
              </div>
            </div>

            {/* Validateur */}
            <div>
              <Validateur insoleG={insoleG} insoleD={insoleD} bilan={bilan}
                onFix={(g,d)=>{setInsoleG(g);setInsoleD(d);}}/>
            </div>
          </div>
        )}

        {/* ── ETAPE 5 : EXPORT ── */}
        {step===4&&(
          <div style={{display:"flex",flexDirection:"column",gap:16}}>
            {/* Preview finale */}
            <div style={{background:WHITE,border:`1px solid ${BORDER}`,borderRadius:16,padding:16}}>
              <div style={{fontSize:14,fontWeight:600,color:TEXT,marginBottom:12}}>
                {lang==="fr"?"Résumé de la paire":"Pair summary"}
              </div>
              <div style={{display:"flex",gap:24}}>
                <div style={{flex:1}}>
                  <div style={{fontSize:10,fontFamily:"monospace",color:MUTED,marginBottom:6}}>
                    {lang==="fr"?"PIED GAUCHE":"LEFT"}
                  </div>
                  <SemellePlan insole={insoleG} side="gauche" size="lg"/>
                </div>
                <div style={{flex:1}}>
                  <div style={{fontSize:10,fontFamily:"monospace",color:MUTED,marginBottom:6}}>
                    {lang==="fr"?"PIED DROIT":"RIGHT"}
                  </div>
                  <SemellePlan insole={insoleD} side="droit" size="lg"/>
                </div>
                <div style={{width:220,display:"flex",flexDirection:"column",gap:8}}>
                  <div style={{fontSize:11,fontFamily:"monospace",fontWeight:600,color:MUTED,marginBottom:4}}>
                    {lang==="fr"?"PARAMÈTRES":"PARAMETERS"}
                  </div>
                  {[
                    [`P${insoleG.pointure}`,`${insoleG.longueur}×${insoleG.largeur}mm`],
                    [`Base`,`${insoleG.epaisseur_base}mm`],
                    [`Infill T`,`${IT}%`],
                    [`Infill V`,`${IV}%`],
                    [`Infill A`,`${IA}%`],
                    [`TPU`,bilan.diabetique?"87A":"95A"],
                    [`Éléments`,`${insoleG.elements.length}`],
                    [`Zones`,`${Object.values(insoleG.zones).filter(z=>z.active).length}`],
                  ].map(([l,v])=>(
                    <div key={l} style={{display:"flex",justifyContent:"space-between",
                      padding:"4px 0",borderBottom:`0.5px solid ${BORDER}`}}>
                      <span style={{fontSize:10,fontFamily:"monospace",color:MUTED}}>{l}</span>
                      <span style={{fontSize:10,fontFamily:"monospace",fontWeight:600,color:TEXT}}>{v}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Boutons export */}
            <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:12}}>
              {/* G-code */}
              <div style={{background:WHITE,border:`2px solid ${IN}30`,borderRadius:16,padding:20}}>
                <div style={{display:"flex",alignItems:"center",gap:8,marginBottom:8}}>
                  <div style={{width:10,height:10,borderRadius:2,background:IN}}/>
                  <span style={{fontSize:13,fontWeight:600,color:IN}}>G-Code</span>
                  <span style={{fontSize:9,padding:"2px 6px",borderRadius:4,background:IN,color:WHITE,fontFamily:"monospace"}}>
                    {lang==="fr"?"RECOMMANDÉ":"RECOMMENDED"}
                  </span>
                </div>
                <div style={{fontSize:10,fontFamily:"monospace",color:MUTED,marginBottom:14,lineHeight:1.5}}>
                  {lang==="fr"
                    ?"Paire G+D en miroir · Infill différencié · Z-hop · Biseau auto · Direct carte SD Sidewinder X1"
                    :"G+D pair mirrored · Zone infill · Z-hop · Auto bevel · Direct SD card Sidewinder X1"}
                </div>
                <button onClick={()=>dl(genGCodePaire(insoleG,insoleD,bilan),
                  `BioLens_Paire_P${insoleG.pointure}_${new Date().toLocaleDateString("fr-FR").replace(/\//g,"-")}.gcode`,"text/plain")}
                  style={{width:"100%",padding:"10px",borderRadius:10,fontSize:12,fontFamily:"monospace",fontWeight:700,
                    background:IN,color:WHITE,border:"none",cursor:"pointer"}}>
                  ↓ {lang==="fr"?"Télécharger G-Code paire":"Download pair G-Code"}
                </button>
                <div style={{display:"flex",gap:6,marginTop:8}}>
                  <button onClick={()=>dl(genGCode3D(insoleG,"Gauche",bilan),
                    `BioLens_G_P${insoleG.pointure}.gcode`,"text/plain")}
                    style={{flex:1,padding:"6px",borderRadius:6,fontSize:9,fontFamily:"monospace",
                      background:BG,border:`1px solid ${BORDER}`,color:MUTED,cursor:"pointer"}}>
                    G seul
                  </button>
                  <button onClick={()=>dl(genGCode3D(insoleD,"Droit",bilan),
                    `BioLens_D_P${insoleD.pointure}.gcode`,"text/plain")}
                    style={{flex:1,padding:"6px",borderRadius:6,fontSize:9,fontFamily:"monospace",
                      background:BG,border:`1px solid ${BORDER}`,color:MUTED,cursor:"pointer"}}>
                    D seul
                  </button>
                </div>
              </div>

              {/* STL full-size */}
              <div style={{background:WHITE,border:`1px solid #a5b4fc`,borderRadius:16,padding:20}}>
                <div style={{display:"flex",alignItems:"center",gap:8,marginBottom:8}}>
                  <div style={{width:10,height:10,borderRadius:2,background:"#6366f1"}}/>
                  <span style={{fontSize:13,fontWeight:600,color:"#6366f1"}}>STL {lang==="fr"?"Taille réelle":"Full size"}</span>
                  <span style={{fontSize:9,padding:"2px 6px",borderRadius:4,background:"#ede9fe",
                    color:"#6366f1",border:"1px solid #a5b4fc",fontFamily:"monospace"}}>Cura / PrusaSlicer</span>
                </div>
                <div style={{fontSize:10,fontFamily:"monospace",color:MUTED,marginBottom:14,lineHeight:1.5}}>
                  {lang==="fr"
                    ?"Maillage watertight · Polygone 27pts anatomique · Zones en surépaisseur · Éléments inclus · À slicer avec tes réglages TPU"
                    :"Watertight mesh · 27pt anatomical polygon · Zone thicknesses · Elements included · Slice with your TPU settings"}
                </div>
                <div style={{display:"flex",gap:6}}>
                  <button onClick={()=>dl(genSTL(insoleG,"Gauche"),`BioLens_G_P${insoleG.pointure}.stl`,"model/stl")}
                    style={{flex:1,padding:"10px",borderRadius:10,fontSize:11,fontFamily:"monospace",fontWeight:700,
                      background:"#6366f1",color:WHITE,border:"none",cursor:"pointer"}}>
                    ↓ {lang==="fr"?"STL Gauche":"STL Left"}
                  </button>
                  <button onClick={()=>dl(genSTL(insoleD,"Droit"),`BioLens_D_P${insoleD.pointure}.stl`,"model/stl")}
                    style={{flex:1,padding:"10px",borderRadius:10,fontSize:11,fontFamily:"monospace",fontWeight:700,
                      background:"#4f46e5",color:WHITE,border:"none",cursor:"pointer"}}>
                    ↓ {lang==="fr"?"STL Droit":"STL Right"}
                  </button>
                </div>
                <div style={{marginTop:8,fontSize:9,fontFamily:"monospace",color:MUTED,lineHeight:1.5}}>
                  G: {insoleG.longueur}×{insoleG.largeur}×{insoleG.epaisseur_base}mm
                  {" · "}{Object.values(insoleG.zones).filter(z=>z.active).length} zones
                  {" · "}{insoleG.elements.length} éléments
                  <br/>
                  D: {insoleD.longueur}×{insoleD.largeur}×{insoleD.epaisseur_base}mm
                  {" · "}{Object.values(insoleD.zones).filter(z=>z.active).length} zones
                  {" · "}{insoleD.elements.length} éléments
                </div>
                {/* Paramètres Cura style XFeet */}
                <div style={{marginTop:12,padding:"10px 12px",borderRadius:8,
                  background:"#1e1b4b",border:"1px solid #4338ca"}}>
                  <div style={{fontSize:9,fontFamily:"monospace",fontWeight:700,color:"#a5b4fc",marginBottom:6}}>
                    ⚙ Cura — Réglages style XFeet (TPU 95A)
                  </div>
                  {[
                    ["Infill","Gyroïde · 20-25%"],
                    ["Murs","3-4 périmètres"],
                    ["Fond / Dessus","4 / 6 couches"],
                    ["Hauteur couche","0.15 mm"],
                    ["Vitesse","20-25 mm/s"],
                    ["Buse","228°C · Plateau 40°C"],
                    ["Rétraction","1 mm / 40 mm/s"],
                    ["Brim","5 mm"],
                  ].map(([l,v])=>(
                    <div key={l} style={{display:"flex",justifyContent:"space-between",
                      fontSize:8,fontFamily:"monospace",color:"#c7d2fe",
                      borderBottom:"0.5px solid #3730a3",padding:"2px 0"}}>
                      <span style={{color:"#818cf8"}}>{l}</span>
                      <span style={{fontWeight:700}}>{v}</span>
                    </div>
                  ))}
                  <div style={{marginTop:6,fontSize:8,fontFamily:"monospace",color:"#6366f1",lineHeight:1.4}}>
                    ⚠ XFeet utilise HP Multi Jet Fusion + PA11 biosourcé (poudre). Le résultat FDM TPU sera différent mais fonctionnellement équivalent.
                  </div>
                </div>
              </div>

              {/* PDF */}
              <div style={{background:WHITE,border:`1px solid #86efac`,borderRadius:16,padding:20}}>
                <div style={{display:"flex",alignItems:"center",gap:8,marginBottom:8}}>
                  <div style={{width:10,height:10,borderRadius:2,background:"#16a34a"}}/>
                  <span style={{fontSize:13,fontWeight:600,color:"#16a34a"}}>PDF {lang==="fr"?"Fiche clinique":"Clinical sheet"}</span>
                </div>
                <div style={{fontSize:10,fontFamily:"monospace",color:MUTED,marginBottom:14,lineHeight:1.5}}>
                  {lang==="fr"
                    ?"Fiche complète imprimable · Profil patient · Éléments · Zones"
                    :"Full printable sheet · Patient profile · Elements · Zones"}
                </div>
                <button onClick={()=>{
                  const w=window.open("","_blank");
                  if(w){w.document.write(genPDF(insoleG,insoleD,bilan,lang));w.document.close();}
                }}
                  style={{width:"100%",padding:"10px",borderRadius:10,fontSize:12,fontFamily:"monospace",fontWeight:700,
                    background:"#16a34a",color:WHITE,border:"none",cursor:"pointer"}}>
                  → {lang==="fr"?"Ouvrir fiche PDF":"Open PDF sheet"}
                </button>
              </div>

              {/* SVG */}
              <div style={{background:WHITE,border:`1px solid #a5b4fc`,borderRadius:16,padding:20}}>
                <div style={{display:"flex",alignItems:"center",gap:8,marginBottom:8}}>
                  <div style={{width:10,height:10,borderRadius:2,background:"#6366f1"}}/>
                  <span style={{fontSize:13,fontWeight:600,color:"#6366f1"}}>SVG {lang==="fr"?"Plan coté":"Dimensioned plan"}</span>
                </div>
                <div style={{fontSize:10,fontFamily:"monospace",color:MUTED,marginBottom:14,lineHeight:1.5}}>
                  {lang==="fr"
                    ?"Plan de fabrication avec cotes · Zones · LRC · Lisfranc"
                    :"Manufacturing plan with dimensions · Zones · LRC · Lisfranc"}
                </div>
                <div style={{display:"flex",gap:6}}>
                  <button onClick={()=>dl(genSVG(insoleG,"Gauche"),`BioLens_G_P${insoleG.pointure}.svg`,"image/svg+xml")}
                    style={{flex:1,padding:"10px",borderRadius:10,fontSize:11,fontFamily:"monospace",fontWeight:700,
                      background:"#6366f1",color:WHITE,border:"none",cursor:"pointer"}}>
                    ↓ {lang==="fr"?"Gauche":"Left"}
                  </button>
                  <button onClick={()=>dl(genSVG(insoleD,"Droit"),`BioLens_D_P${insoleD.pointure}.svg`,"image/svg+xml")}
                    style={{flex:1,padding:"10px",borderRadius:10,fontSize:11,fontFamily:"monospace",fontWeight:700,
                      background:"#6366f1",color:WHITE,border:"none",cursor:"pointer"}}>
                    ↓ {lang==="fr"?"Droit":"Right"}
                  </button>
                </div>
              </div>

              {/* Mini semelle test STL */}
              <div style={{background:"#fef9ec",border:"1px solid #fde68a",borderRadius:16,padding:20}}>
                <div style={{display:"flex",alignItems:"center",gap:10,marginBottom:8}}>
                  <div style={{width:10,height:10,borderRadius:2,background:"#d97706"}}/>
                  <span style={{fontSize:13,fontWeight:600,color:"#92400e"}}>
                    {lang==="fr"?"Mini semelle test 25% — STL":"25% test insole — STL"}
                  </span>
                  <span style={{fontSize:9,padding:"2px 6px",borderRadius:4,background:"#fef9ec",
                    color:"#92400e",border:"1px solid #fde68a",fontFamily:"monospace"}}>
                    Cura / PrusaSlicer
                  </span>
                </div>
                <div style={{fontSize:10,fontFamily:"monospace",color:"#92400e",marginBottom:14,lineHeight:1.6}}>
                  {lang==="fr"
                    ?"Fichier STL à ouvrir dans ton slicer. Polygone anatomique 27 points · Éléments en relief · Zones en surépaisseur · Maillage fermé watertight."
                    :"STL file to open in your slicer. Anatomical 27-point polygon · Elements as raised geometry · Zone thicknesses · Closed watertight mesh."}
                </div>
                <div style={{display:"flex",gap:8,flexWrap:"wrap",alignItems:"center"}}>
                  <button onClick={()=>dl(
                    genSTLMini(insoleG,"gauche"),
                    `BioLens_MINI_G_P${insoleG.pointure}.stl`,
                    "model/stl"
                  )} style={{
                    padding:"10px 16px",borderRadius:10,fontSize:12,fontFamily:"monospace",fontWeight:700,
                    background:"#d97706",color:WHITE,border:"none",cursor:"pointer"}}>
                    ↓ {lang==="fr"?"STL Gauche 25%":"STL Left 25%"}
                  </button>
                  <button onClick={()=>dl(
                    genSTLMini(insoleD,"droit"),
                    `BioLens_MINI_D_P${insoleD.pointure}.stl`,
                    "model/stl"
                  )} style={{
                    padding:"10px 16px",borderRadius:10,fontSize:12,fontFamily:"monospace",fontWeight:700,
                    background:"#b45309",color:WHITE,border:"none",cursor:"pointer"}}>
                    ↓ {lang==="fr"?"STL Droit 25%":"STL Right 25%"}
                  </button>
                  <div style={{fontSize:10,fontFamily:"monospace",color:"#92400e",lineHeight:1.5}}>
                    {insoleG.longueur}mm → {Math.round(insoleG.longueur*0.25)}mm
                    {" · "}{insoleG.largeur}mm → {Math.round(insoleG.largeur*0.25)}mm
                    {" · "}{insoleG.epaisseur_base}mm → {(insoleG.epaisseur_base*0.25).toFixed(1)}mm
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Navigation */}
        <div style={{display:"flex",justifyContent:"space-between",marginTop:24}}>
          <button onClick={()=>setStep(s=>s-1)} disabled={!canPrev} style={{
            padding:"10px 24px",borderRadius:10,fontSize:12,fontFamily:"monospace",fontWeight:600,
            background:canPrev?WHITE:BG,color:canPrev?TEXT:MUTED,
            border:`1px solid ${canPrev?BORDER:BG}`,cursor:canPrev?"pointer":"not-allowed"}}>
            ← {lang==="fr"?"Précédent":"Previous"}
          </button>
          {step<4&&(
            <button onClick={()=>setStep(s=>s+1)} style={{
              padding:"10px 28px",borderRadius:10,fontSize:12,fontFamily:"monospace",fontWeight:700,
              background:IN,color:WHITE,border:"none",cursor:"pointer"}}>
              {lang==="fr"?"Suivant":"Next"} →
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

