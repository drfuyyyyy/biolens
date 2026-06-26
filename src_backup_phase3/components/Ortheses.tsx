import { useState, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useNavigate } from "react-router-dom";
import AppHeader from "@/components/AppHeader";
import { ArrowLeft, ArrowRight, Zap, Check, FileText, Printer, Info, Plus, X, AlertTriangle } from "lucide-react";
import { toast } from "sonner";

// ════════════════════════════════════════════════════════════════
// BASE CLINIQUE — 20 ÉLÉMENTS CORRECTEURS
// Sources : cours PP, Smekens, Goldcher, Avagnina, Villeneuve
// ════════════════════════════════════════════════════════════════

interface ElementCorrecteur {
  id: string; nom: string; abrev: string;
  categorie: "supinateur"|"pronateur"|"decharge"|"soutien"|"stabilisateur"|"postural";
  indications: string[]; zone: "arriere"|"milieu"|"avant"|"global";
  hauteur_max: number; hauteur_note: string;
  materiaux: string[]; materiau_principal: string;
  taligrade: number; plantigrade: number; digitigrade: number;
  profil: string; limites_note: string;
  associations: string[]; couleur: string;
}

const ELEMENTS: Record<string, ElementCorrecteur> = {
  csp: { id:"csp", nom:"Coin Supinateur Postérieur de Posture", abrev:"CSP", categorie:"supinateur",
    indications:["Valgus calcanéen","Pied plat","Pied valgus postural","Genu valgum","Dérotation interne MI"],
    zone:"arriere", hauteur_max:10, hauteur_note:"Max 10mm. Limite ant varie Chopart→Lisfranc selon hauteur",
    materiaux:["Liège aggloméré","Liège latex","Synthèse ferme"], materiau_principal:"Liège aggloméré",
    taligrade:3, plantigrade:15, digitigrade:0,
    profil:"Long : convexe ant, plan incliné, concave post. Transversal : plan incliné avec débord",
    limites_note:"Antéro-médiale : Chopart(1/3P) à Lisfranc(1/2P). Postéro-latérale : ¼ ext et ¾ int. Débord médial contre tige chaussure",
    associations:["sous_nav","hci"], couleur:"#3b82f6" },
  csps: { id:"csps", nom:"Coin Supinateur Postérieur de Stimulation", abrev:"CSPS", categorie:"supinateur",
    indications:["Pied valgus postural enfant (≥ 7 ans)","Big toe test positif","Pseudo pied plat réductible"],
    zone:"arriere", hauteur_max:5, hauteur_note:"Max 5mm, débord 2mm. ENFANT UNIQUEMENT",
    materiaux:["Liège aggloméré"], materiau_principal:"Liège aggloméré",
    taligrade:3, plantigrade:5, digitigrade:0,
    profil:"Plan incliné en tous sens, sommet au centre (limite postérieure)",
    limites_note:"Antéro-médiale : ½ du 1/3 post. Postéro-latérale : ¼ ext et ¾ int",
    associations:["csa"], couleur:"#60a5fa" },
  csa: { id:"csa", nom:"Coin Supinateur Antérieur", abrev:"CSA", categorie:"supinateur",
    indications:["Pronation métatarse/tarse antérieur","Pied plat valgus postural enfant","Ouvrir angle de pas (forme longue)"],
    zone:"avant", hauteur_max:6, hauteur_note:"Max 6mm. Court ou long (sous pulpe hallux)",
    materiaux:["Liège aggloméré ferme"], materiau_principal:"Liège aggloméré ferme",
    taligrade:0, plantigrade:20, digitigrade:22,
    profil:"Long : plan incliné A/P et dedans/dehors. Court : plan incliné, sommet 5-6mm en arrière têtes",
    limites_note:"Court : ½ diaphyse phalangienne hallux. Long : sous pulpe hallux. Post : base M1",
    associations:["csps"], couleur:"#818cf8" },
  cpp: { id:"cpp", nom:"Coin Pronateur Postérieur", abrev:"CPP", categorie:"pronateur",
    indications:["Varus calcanéen statique et dynamique","Varus isolé","Entorses du pied","Attaque varisant du pas"],
    zone:"arriere", hauteur_max:6, hauteur_note:"Max 6mm. Ne dépasse pas l'axe A/P en médial",
    materiaux:["Liège","Synthèse"], materiau_principal:"Liège",
    taligrade:5, plantigrade:15, digitigrade:0,
    profil:"Transversal : plan incliné convexe ant / concave post. Long : convexe ¼ ant, concave ½ post",
    limites_note:"Ant : Chopart→Lisfranc selon hauteur. Post : légèrement au-delà ligne médiane talon (¼ int à ½ largeur). Médial : NE DÉPASSE PAS axe A/P",
    associations:["butee_cuboidienne","cpa"], couleur:"#f59e0b" },
  cpa: { id:"cpa", nom:"Coin Pronateur Antérieur", abrev:"CPA", categorie:"pronateur",
    indications:["Supination avant-pied","Décharge 3e-4e-5e têtes MT","Compensation supination avant-pied"],
    zone:"avant", hauteur_max:6, hauteur_note:"Max 6mm liège. Supérieure au CSP si action angle de pas",
    materiaux:["Liège aggloméré","Synthèse","Liège latex (décharge)"], materiau_principal:"Liège aggloméré",
    taligrade:0, plantigrade:40, digitigrade:0,
    profil:"Long : convexe sous cols, sommet 6mm en arrière limite ant, plan incliné convexe. Transversal : plan incliné légèrement convexe",
    limites_note:"Ant : LRC 3 MT ext (3/6 ext). Post : styloïde M5. Médiale : ligne courbe. Lat : contour gabarit",
    associations:["cpp","butee_cuboidienne"], couleur:"#f97316" },
  talonnette: { id:"talonnette", nom:"Talonnette / Élément Surélévateur Postérieur", abrev:"TALON", categorie:"stabilisateur",
    indications:["ILMI — unilatéral (compensatrice)","Équin fonctionnel","Tendinite achilléenne","Exostose calcanéum","Talalgie postérieure — bilatéral (antalgique)","Scoliose attitude compensatrice","Amputation trans-métatarsienne (+ CPP varus calca)"],
    zone:"arriere", hauteur_max:25, hauteur_note:"5mm→1/3P | 6-10mm→base M1 à styloïde M5 | 11-14mm→mi-col M1 à mi-col M5 | 15-25mm→LRC",
    materiaux:["Ferme (compensatrice)","Mousse (antalgique)"], materiau_principal:"Ferme ou mousse selon indication",
    taligrade:100, plantigrade:30, digitigrade:0,
    profil:"Progressif selon hauteur. Débord = ½ hauteur min en médial. Biseautage M1→M5 si > 4mm",
    limites_note:"Ant varie selon hauteur. Post : débord 5mm min (15mm max). Travaillable en supination/pronation selon valgus/varus",
    associations:["anneau_schwartz"], couleur:"#8b5cf6" },
  brc: { id:"brc", nom:"Barre Rétro-Capitale", abrev:"BRC", categorie:"decharge",
    indications:["Pied creux global","Pied creux antérieur","Avant-pied plat","Avant-pied rond","Métatarsalgie","Durillons sous 2-3-4e têtes"],
    zone:"avant", hauteur_max:8, hauteur_note:"Max 8mm. BRC pronatrice : limite post jusqu'à Chopart",
    materiaux:["Liège latex","Liège aggloméré","Latex (pied creux ant)"], materiau_principal:"Liège latex",
    taligrade:0, plantigrade:40, digitigrade:10,
    profil:"Long : sommet 5-6mm arrière des cols, convexe ant, plan incliné convexe. Transversal : concave 2/6 int, convexe ARC, concave 1/6 ext. Gouttière M1/M5 possible",
    limites_note:"Ant : LRC (concave 2/6 int, convexe 3/6 médian, concave 1/6 ext). Post : Lisfranc convexe ant. Lat/méd : contour gabarit (débord escarpin possible)",
    associations:["arc","arci","anterocapitaux"], couleur:"#10b981" },
  arc: { id:"arc", nom:"Appui Rétro-Capital Médian", abrev:"ARC", categorie:"decharge",
    indications:["Hyperpression têtes MT médianes","Avant-pied rond/plat","Pied creux global","Névrome de Morton (limite ant avancée + matériau FERME)","SAE","Durillons sous têtes médianes"],
    zone:"avant", hauteur_max:6, hauteur_note:"Max 6mm. Faible hauteur pied plat valgus pour stabilisation",
    materiaux:["Latex (antalgique)","Liège (correctif)","Ferme pour Morton"], materiau_principal:"Latex",
    taligrade:0, plantigrade:40, digitigrade:10,
    profil:"Long : sommet 6mm arrière limite ant, plan incliné légèrement convexe, mise à 0. Transversal : convexe, sommet déplaçable vers 2e-3e rayon",
    limites_note:"Ant : LRC sous 2-3-4e têtes. Post : Lisfranc milieu 2-3e MT. Méd : 1er espace inter-MT (2/6 méd). Lat : dernier espace (1/6 lat)",
    associations:["brc","anterocapitaux"], couleur:"#06b6d4" },
  arci: { id:"arci", nom:"Appui Rétro-Capital Interne (M1)", abrev:"ARCi", categorie:"decharge",
    indications:["Décharge 1e zone MPH","Sésamoïdopathie (+gouttière)","Hallux valgus (+sous-diaph)","Durillon sous M1","Instabilité 1e rayon","Métatarsalgie 1e rayon"],
    zone:"avant", hauteur_max:6, hauteur_note:"4mm liège / 6mm latex. Élargir limite lat pour + d'action supinatrice",
    materiaux:["Liège latex (décharge MPH)","Latex (sésamoïdopathie)","Liège aggloméré (pronation)"], materiau_principal:"Liège latex",
    taligrade:0, plantigrade:20, digitigrade:5,
    profil:"Long : convexe, sommet 6mm arrière limite ant, plan incliné vers arrière. Transversal : plan incliné légèrement convexe dedans/dehors",
    limites_note:"Ant : zone cervico-diaphysaire M1 (2/6 int LRC). Post : 1cm sous base M1. Méd : tangente gabarit, léger débord",
    associations:["brc","sous_diaph"], couleur:"#0ea5e9" },
  bac: { id:"bac", nom:"Barre Antéro-Capitale", abrev:"BAC", categorie:"soutien",
    indications:["Pied creux réductible enfant","Récupération isthme en unipodal"],
    zone:"avant", hauteur_max:6, hauteur_note:"Max 6mm. Chaussure à talon bas obligatoire. = BRC + antérocapitaux",
    materiaux:["Liège aggloméré","Latex (fracture fatigue)"], materiau_principal:"Liège aggloméré",
    taligrade:0, plantigrade:40, digitigrade:10,
    profil:"Long : convexe sommet 5-6mm de la limite ant, plan incliné. Transversal : plan horizontal sans gouttière",
    limites_note:"Ant : contour talon ant sans dépasser zone diaphysaire. Post : Lisfranc convexe. Lat/méd : gabarit sans débord",
    associations:[], couleur:"#34d399" },
  anneau_schwartz: { id:"anneau_schwartz", nom:"Anneau de Schwartz / Cuvette Talonnière", abrev:"ASchwartz", categorie:"stabilisateur",
    indications:["Stabilisation arrière-pied varus/valgus","Entorses récidivantes","Épine calcanéenne","Aponévrosite plantaire","Talalgie postérieure"],
    zone:"arriere", hauteur_max:8, hauteur_note:"3-4mm à 8mm. Un côté plus élevé selon déséquilibre valgus/varus",
    materiaux:["Liège aggloméré/synthèse ferme (correction)","Latex/mousse (épine calcanéenne)"], materiau_principal:"Liège aggloméré",
    taligrade:5, plantigrade:0, digitigrade:0,
    profil:"Long : convexe bords ant puis plan. Transversal : plan incliné légèrement concave vers dedans, légèrement convexe aux cornes",
    limites_note:"Antéro-méd : Chopart. Antéro-lat : 1cm arrière styloïde M5. Ant : concave parallèle gabarit à ¼ largeur",
    associations:["talonnette","sous_nav","butee_cuboidienne"], couleur:"#a78bfa" },
  sous_nav: { id:"sous_nav", nom:"Sous-Naviculaire", abrev:"S-NAV", categorie:"soutien",
    indications:["Pied plat","Genu valgum primitif ou secondaire insuffisamment corrigé","Chute naviculaire enfant","Dérotation interne MI"],
    zone:"milieu", hauteur_max:10, hauteur_note:"6-10mm. TOUJOURS supérieur au CSP de 2-3mm",
    materiaux:["Liège latex","Liège peu compressible"], materiau_principal:"Liège latex",
    taligrade:0, plantigrade:40, digitigrade:0,
    profil:"Convexe en tous sens, sommet au centre de l'élément",
    limites_note:"Ant : Lisfranc (base M1, ½ pied). Post : ¼ ant + ¾ post du 1/3 post. Méd : débord contre tige. Lat : convexe tangente à l'axe A/P",
    associations:["csp"], couleur:"#2dd4bf" },
  butee_cuboidienne: { id:"butee_cuboidienne", nom:"Butée Sous-Cuboïdienne", abrev:"BSC", categorie:"pronateur",
    indications:["Varus du pied","Instabilité entorse cheville","Entorse récidivante (élément long)","Genu varum","Dérotation externe MI"],
    zone:"milieu", hauteur_max:6, hauteur_note:"Court (rond) ou long (chapeau de gendarme). + CPP pour varus médio-pied",
    materiaux:["Liège aggloméré","Synthèse ferme"], materiau_principal:"Liège aggloméré",
    taligrade:5, plantigrade:15, digitigrade:0,
    profil:"Court : convexe tous sens, sommet au milieu. Long : convexe légèrement concave",
    limites_note:"Court ant : union corps et styloïde M5 (½ pied). Long ant : col M5 (3/5). Méd : convexe tangente axe A/P sans le dépasser",
    associations:["cpp","cpa"], couleur:"#fb923c" },
  barre_pronatrice: { id:"barre_pronatrice", nom:"Barre Pronatrice Totale", abrev:"BPT", categorie:"pronateur",
    indications:["Pied valgus global associé à pied creux"],
    zone:"global", hauteur_max:8, hauteur_note:"BRC 6-8mm + CPP 6mm = BRC pronatrice + sous-cuboïdien + CPP",
    materiaux:["Liège","BRC en liège ailerons + latex ARC"], materiau_principal:"Liège / Liège latex",
    taligrade:5, plantigrade:40, digitigrade:0,
    profil:"BRC pronatrice ant, sous-cuboïde convexe, CPP post. Hauteurs plus importantes en médial",
    limites_note:"Ant : LRC 5 MT. Post : entre axe du pied et ¾. Méd : union BRC et CPP",
    associations:[], couleur:"#ef4444" },
  bande_varus: { id:"bande_varus", nom:"Bande Varus (Élément Pronateur Total)", abrev:"BVARUS", categorie:"pronateur",
    indications:["Varus global (varus calcanéen + supination avant-pied)","Hyper appui 4e-5e rayon"],
    zone:"global", hauteur_max:6, hauteur_note:"Max 6mm. CPA + butée sous-cuboïdienne + CPP. ≠ Barre pronatrice totale",
    materiaux:["Liège aggloméré","Synthèse ferme"], materiau_principal:"Liège aggloméré",
    taligrade:5, plantigrade:40, digitigrade:10,
    profil:"Ant (CPA) : convexe cols MT, sommet 6mm. ½ ant : plan incliné convexe. ½ post : légèrement concave → zéro",
    limites_note:"Ant (CPA) : LRC 3 MT ext. Post (CPP) : légèrement au-delà axe A/P. Lat : contour gabarit avec débord",
    associations:["anterocapitaux"], couleur:"#f43f5e" },
  anterocapitaux: { id:"anterocapitaux", nom:"Éléments Antéro-Capitaux", abrev:"AC", categorie:"decharge",
    indications:["SAE : verrues, kératomes, fractures fatigue, durillons, Morton","Décharge élective MPH","99% associé à une BRC"],
    zone:"avant", hauteur_max:4, hauteur_note:"Max 4mm liège (un peu + en latex). Travaillés en concavité pour s'adapter à la BRC",
    materiaux:["Liège aggloméré","Latex"], materiau_principal:"Liège ou latex selon objectif",
    taligrade:0, plantigrade:40, digitigrade:10,
    profil:"Long : plan dans les 2/3 post, plan incliné légèrement concave vers avant. Transversal : plat et convexe dans l'espace inter-MT-phalangien",
    limites_note:"Ant : limite ant du talon ant. Post : LRC. Lat : parallèle contour gabarit pour M1/M5",
    associations:["brc","arc"], couleur:"#84cc16" },
  sous_diaph: { id:"sous_diaph", nom:"Élément Sous-Diaphysaire", abrev:"S-DIAPH", categorie:"decharge",
    indications:["Hallux rigidus (sous M1 — s'oppose à posture en barquette)","Hallux valgus (+ ARCi)","Papillomes traumatiques sous M1","Complète les éléments sous-capitaux"],
    zone:"avant", hauteur_max:6, hauteur_note:"Max 6mm. Souvent associé à un élément sous-capital. Barrette complète : 22% digitigrade",
    materiaux:["Latex","Mousse compressible"], materiau_principal:"Latex",
    taligrade:0, plantigrade:10, digitigrade:22,
    profil:"Long : convexe, sommet au milieu. Transversal : plat (si incomplet : terminaison en biais). Plus large en interne qu'en externe",
    limites_note:"Ant : en arrière des têtes 1e phalanges. Post : limite ant du talon ant. Lat/méd : selon MT considérés",
    associations:["arci","anterocapitaux"], couleur:"#a3e635" },
  posturale: { id:"posturale", nom:"Semelle Posturale (Villeneuve/Werber)", abrev:"POSTURALE", categorie:"postural",
    indications:["Syndrome de déficience posturale (SDP)","Algies chroniques d'origine posturale","Cervicalgies, lombalgies d'origine podologique","Troubles fonctionnels de stabilité","Dysfonction du système postural fin (SPF)"],
    zone:"global", hauteur_max:6, hauteur_note:"≤3mm = neutralisation/reprogrammation neuro-sensorielle | 3-6mm = action mécanique arc inférieur. Seuil récepteurs : 5 microns / 300mg / 2-4mm. JAMAIS de stimulation externe",
    materiaux:["Résine peu compressible (Transflex SIDAS / Crispflex Crispin)","Base 0.8 ou 1.2mm","Éléments 1mm"], materiau_principal:"Résine peu compressible",
    taligrade:100, plantigrade:100, digitigrade:100,
    profil:"Microreliefs ciblés ≤3mm. Stimulation vers hyperpression. Peu de stimulations, bien ciblées. Capitonnage mousse sur zones nociceptives",
    limites_note:"Lois Villeneuve : 1. Stimulation→hyperpression 2. Rapport seuil capteurs 3. >3mm = patients organiques 4. Matériaux peu compressibles 5. PAS stimulation externe 6. Peu de stimulations",
    associations:[], couleur:"#c084fc" },
};

// ════════════════════════════════════════════════════════════════
// BASE DE PATHOLOGIES AVEC PRESCRIPTIONS SPÉCIFIQUES
// ════════════════════════════════════════════════════════════════

interface Pathologie {
  id: string; nom: string; categorie: string;
  description: string;
  elements_g: string[]; elements_d: string[];
  note_clinique: string; source: string;
  alerte?: string;
}

const PATHOLOGIES: Record<string, Pathologie> = {
  pied_plat_valgus_postural: {
    id:"pied_plat_valgus_postural", nom:"Pied plat valgus postural", categorie:"Pied plat",
    description:"Se corrige en décharge et en unipodal (big toe test positif)",
    elements_g:["csps","csa"], elements_d:["csps","csa"],
    note_clinique:"Semelle de dérotation interne. CSPS + CSA ouvre l'angle du pas. CSPS max 5mm, enfant ≥ 7 ans uniquement",
    source:"Cours PP — Pied plat valgus ch.4"
  },
  pied_plat_valgus_statique: {
    id:"pied_plat_valgus_statique", nom:"Pied plat valgus statique", categorie:"Pied plat",
    description:"Reste plat en décharge — déformation fixée",
    elements_g:["csp","sous_nav","arc"], elements_d:["csp","sous_nav","arc"],
    note_clinique:"CSP + Sous-naviculaire (TOUJOURS > CSP de 2-3mm) + ARC. Hauteur déterminée par big toe test. But : détendre l'aponévrose plantaire",
    source:"Cours PP — Pied plat valgus ch.4 + Delemme"
  },
  pied_creux_global: {
    id:"pied_creux_global", nom:"Pied creux global", categorie:"Pied creux",
    description:"Abaissement global de tous les métatarsiens",
    elements_g:["brc","arc"], elements_d:["brc","arc"],
    note_clinique:"BRC restructure la voûte antérieure + ARC décharge les têtes médianes (2-3-4e rayon). Liège latex ou latex pur si douleur avant-pied",
    source:"Cours PP — Pied creux ch.5"
  },
  pied_creux_anterieur_interne: {
    id:"pied_creux_anterieur_interne", nom:"Pied creux antéro-interne", categorie:"Pied creux",
    description:"Varus arrière-pied compensatoire — 1er métatarsien plus vertical",
    elements_g:["brc","arci","cpp"], elements_d:["brc","arci","cpp"],
    note_clinique:"BRC + ARCi (décharge M1) + CPP (corriger varus calcanéen). Latex BRC pour pied creux antérieur",
    source:"Cours PP — Pied creux ch.5"
  },
  hallux_valgus: {
    id:"hallux_valgus", nom:"Hallux valgus", categorie:"Avant-pied",
    description:"Angulation > 20° entre M1 et 1e phalange. Subluxation sésamoïdes",
    elements_g:["arci","sous_diaph"], elements_d:["arci","sous_diaph"],
    note_clinique:"ARCi classique + gouttière bien marquée (canalise M1 dans l'axe) + sous-diaphysaire. Aileron latéral contre l'exostose (en arrière, pas par-dessus). Densité moyenne ~40 shores. Prise d'empreinte recouvre l'exostose en avant de TM1",
    source:"Cours PP ch.8 + Thermoformage P3"
  },
  hallux_rigidus: {
    id:"hallux_rigidus", nom:"Hallux rigidus", categorie:"Avant-pied",
    description:"Perte de la dorsiflexion de l'hallux. 2 stades : douloureux → ankylose",
    elements_g:["sous_diaph","brc"], elements_d:["sous_diaph","brc"],
    note_clinique:"Sous-diaphysaire sous M1 (s'oppose à la posture en barquette de l'hallux) + BRC. Éviter tout ce qui surcharge le 1er rayon. Chaussure adaptée pied égyptien",
    source:"Cours PP ch.9 + Orthèse Ruyffelaere"
  },
  nevrome_morton: {
    id:"nevrome_morton", nom:"Névrome de Morton (syndrome Thomas Morton)", categorie:"Avant-pied",
    description:"Souffrance nerf digital plantaire en 2e-3e espace. Douleurs paroxystiques",
    elements_g:["arc","brc"], elements_d:["arc","brc"],
    note_clinique:"ARC avec LIMITE ANT AVANCÉE + matériau FERME (pour séparer les espaces inter-MT et décomprimer). + BRC. Priorité : écarter les têtes métatarsiennes",
    source:"Cours PP ch.7"
  },
  talalgie_epine: {
    id:"talalgie_epine", nom:"Talalgie / Épine calcanéenne / Aponévrosite", categorie:"Talon",
    description:"Douleur plantar heel. Impact talonnier = 110% poids du corps",
    elements_g:["anneau_schwartz","talonnette"], elements_d:["anneau_schwartz","talonnette"],
    note_clinique:"Anneau de Schwartz en latex/mousse (antalgique) + talonnette mousse bilatérale. Creuser l'évidement au niveau du point douloureux (podian+). Strapping postural en complément",
    source:"Cours PP ch.6 + Thermoformage"
  },
  sesamoidopathie: {
    id:"sesamoidopathie", nom:"Sésamoïdopathie / Métatarsalgie M1", categorie:"Avant-pied",
    description:"Douleur à la pression de TM1, augmente en extension de la MPH",
    elements_g:["arci"], elements_d:["arci"],
    note_clinique:"Décharge du 1er rayon. Hémi-semelle M2-3-4-5 + semelle complète sous M1. EVA Ortholiègeair 4-5mm. T° 70-80°C. Big toe test sur baudruche pour marquer saillance sous M1. Pastille amortissante possible",
    source:"Orthèse Ruyffelaere + Thermoformage P1"
  },
  ilmi_vraie: {
    id:"ilmi_vraie", nom:"ILMI vraie", categorie:"Bassin / Rachis",
    description:"Longueur réelle des segments osseux différente. Bascule bassin, attitude scoliotique",
    elements_g:[], elements_d:[],
    note_clinique:"Talonnette COMPENSATRICE (ferme) unilatérale côté MI court. Épaisseur = mesure de l'inégalité. Peut entraîner attitude scoliotique → corriger aussi. Concordance décalages : plis sous-fessiers + EIAS + crêtes iliaques",
    source:"Cours PP ILMI ch.2 + ch.3"
  },
  scoliose_attitude: {
    id:"scoliose_attitude", nom:"Attitude scoliotique fonctionnelle", categorie:"Bassin / Rachis",
    description:"Disparaît avec correction de la cause. ≠ Scoliose vraie (structurale irréductible)",
    elements_g:[], elements_d:[],
    note_clinique:"Corriger la cause (souvent ILMI ou valgus calcanéen) → attitude scoliotique disparaît. Talonnette si ILMI sous-jacente. CSP si valgus calcanéen. Vérifier concordance des repères osseux",
    source:"Cours PP ch.1 Scoliose"
  },
  pied_diabetique: {
    id:"pied_diabetique", nom:"Pied diabétique / Pied à risque", categorie:"Pied à risque",
    description:"Triopathie : neurologique + vasculaire + infectieuse. Risque amputation × 10-30",
    elements_g:[], elements_d:[],
    note_clinique:"TECHNIQUE WALKLINE UNIQUEMENT (jamais traumatisant) : vide d'air dans chaussure du patient. Pas d'action mécanique — juste répartition des appuis. Pas de compression. Idéal : EVA Ortholiégère 4-5mm. PAS de déformée. Surveiller zones d'hyperpression",
    source:"Cours PP ch.6 Pied diabétique + Thermoformage P2",
    alerte:"⚠ JAMAIS de technique déformée sur pied diabétique — risque de nécrose"
  },
  entorse_recidivante: {
    id:"entorse_recidivante", nom:"Entorse récidivante / Instabilité cheville", categorie:"Cheville",
    description:"Séquelle d'entorse, instabilité chronique, risque de récidive",
    elements_g:["anneau_schwartz","butee_cuboidienne"], elements_d:["anneau_schwartz","butee_cuboidienne"],
    note_clinique:"Anneau de Schwartz stabilise l'arrière-pied + Butée sous-cuboïdienne LONGUE (chapeau de gendarme) = calage externe du pied. Strapping postural en complément thérapeutique",
    source:"Cours PP + Strapping postural"
  },
};

// ════════════════════════════════════════════════════════════════
// ASSOCIATIONS PRÉDÉFINIES
// ════════════════════════════════════════════════════════════════

const ASSOCIATIONS = [
  { id:"bande_varus_assoc", nom:"Bande Varus", elements:["cpa","butee_cuboidienne","cpp"], indication:"Varus global du pied", note:"CPA + Butée sous-cuboïdienne + CPP. ≠ Barre pronatrice totale !" },
  { id:"barre_pronatrice_assoc", nom:"Barre Pronatrice Totale", elements:["brc","butee_cuboidienne","cpp"], indication:"Pied valgus global + pied creux", note:"BRC pronatrice + sous-cuboïdien + CPP" },
  { id:"detorsion_interne", nom:"Semelle Dérotation Interne", elements:["csps","csa"], indication:"Pied valgus postural enfant — ouvre l'angle du pas", note:"CSPS + CSA. Dérotation interne du MI" },
  { id:"pied_plat_complet", nom:"Pied Plat Valgus Complet", elements:["csp","sous_nav","arc"], indication:"Pied plat valgus statique avec affaissement voûte", note:"CSP + Sous-naviculaire (> CSP de 2-3mm) + ARC" },
  { id:"pied_creux_complet", nom:"Pied Creux Global", elements:["brc","arc"], indication:"Pied creux global avec métatarsalgie", note:"BRC restructure + ARC décharge têtes médianes" },
  { id:"hv_complet", nom:"Hallux Valgus Complet", elements:["arci","sous_diaph"], indication:"Hallux valgus avec décharge M1 et réalignement", note:"ARCi + gouttière + sous-diaphysaire. Aileron latéral en arrière de l'exostose" },
];

// ════════════════════════════════════════════════════════════════
// PROTOCOLES TECHNIQUES DÉTAILLÉS
// ════════════════════════════════════════════════════════════════

const PROTOCOLES = {
  thermoformage: {
    titre: "Thermoformage (EVA/Résine)",
    materiaux: [
      { nom:"EVA Ortholiégère 4mm", temp:"50-80°C", temps:"15 sec", shores:"~45", usage:"SO standard, pied creux, pied plat" },
      { nom:"Résine Transflex/Crispflex", temp:"70°C", temps:"5-6min à 100°C", shores:"variable", usage:"Semelles de posture, base fine 0.8-1.2mm" },
      { nom:"Orthomique (SIDAS)", temp:"70°C", temps:"selon épaisseur", shores:"40", usage:"SO thermoformées standard" },
      { nom:"EVA rémanence faible (Evamic/Sidas)", temp:"70°C", temps:"variable", shores:"faible", usage:"Recouvrement, amortissement" },
    ],
    params_cnc: {
      hauteur_bords: "6-9mm selon chaussant (ville, sécurité, sport)",
      epaisseur_min: "1-2mm", epaisseur_moy: "1-3mm",
      hauteur_arc: "12-13mm (normal ou concave)",
      code_couleur: "Au + bleu = + épais | Au + rouge = + fin",
      logiciel: "Easycad (CAO) + Freemed Freestep (baropodométrie)",
      plateforme: "Freemed 40×40cm, 1600 capteurs résistifs",
    },
    recul_voute: [
      { label:"Standard", valeur:"-2cm", indication:"Pied standard" },
      { label:"Reculée", valeur:"-3cm", indication:"PPV, pied supinaté" },
      { label:"Très reculée", valeur:"-3 à -5cm", indication:"Pied supinaté — inhibe la voûte" },
    ],
    types_so: [
      { type:"SO supinatrice", regle:"TM1 + basse que TM5 dans le moulage. Arrière-pied + haut en DD qu'en DH. 80% des pieds = pronateurs", note:"Toutes SO supinatrices sont anti-pronatrices. Pas l'inverse" },
      { type:"SO anti-pronatrice", regle:"TM dans le même plan. Matériau + dur en DD qu'en DH. TM5 + basse que TM1 si SO pronatrice", note:"Annuler la composante d'arrière-pied via 3 tests (giration, poussée malléolaire, Jack)" },
    ],
    techniques: [
      { nom:"Walkline", desc:"Vide d'air dans chaussure du patient. Pas d'action mécanique. Idéal diabétiques et pieds sensibles", indic:"Pied diabétique, pieds sensibles, répartition simple des appuis" },
      { nom:"Déformée", desc:"Correction en décharge hors chaussure. Vide d'air + correction manuelle. ++ action. + utilisée aujourd'hui. EVA pas trop thermocollant (Podiaflex)", indic:"PPV statique, toutes corrections. CONTRE-INDIQUÉ pied diabétique et œdème" },
      { nom:"Polyuréthane (PU)", desc:"Mélange 2 liquides (120g A + 0.45×A de B). Gonfle sous le pied. Conditions : 20°C, hygrométrie < 60%", indic:"Pieds polytraumatisés, grosses pathologies, décharges importantes" },
    ],
    biseau: "Tous matériaux > 4mm doivent être biseautés de M1 à M5 en passant par le talon (par dessous)",
  },
};

// ════════════════════════════════════════════════════════════════
// ALGORITHME PRESCRIPTION AUTO
// ════════════════════════════════════════════════════════════════

interface PatientData {
  valgus_g: number; valgus_d: number; varus_g: number; varus_d: number;
  ilmi: number; ilmi_cote: "gauche"|"droit"|"aucun";
  equin_g: boolean; equin_d: boolean;
  pied_creux_g: boolean; pied_creux_d: boolean;
  pied_plat_g: boolean; pied_plat_d: boolean;
  genu_valgum: boolean; genu_varum: boolean;
  metatarsalgie: boolean; nevrome_morton: boolean;
  entorse_recidivante: boolean; enfant: boolean;
  posturale: boolean; diabetique: boolean;
  voute_g: number; voute_d: number;
  pathologies_selectionnees: string[];
}

interface PrescriptionResult {
  elements_g: string[]; elements_d: string[];
  justifications: string[];
  niveau_urgence: "preventif"|"recommande"|"urgent";
  alertes: string[];
}

function genererPrescription(data: PatientData): PrescriptionResult {
  const elG: string[] = []; const elD: string[] = [];
  const justifs: string[] = []; const alertes: string[] = [];
  let urgence: PrescriptionResult["niveau_urgence"] = "preventif";

  const addG = (id: string) => { if (!elG.includes(id)) elG.push(id); };
  const addD = (id: string) => { if (!elD.includes(id)) elD.push(id); };
  const addBoth = (id: string) => { addG(id); addD(id); };

  // Pathologies sélectionnées directement
  data.pathologies_selectionnees.forEach(pid => {
    const p = PATHOLOGIES[pid];
    if (p) {
      p.elements_g.forEach(addG);
      p.elements_d.forEach(addD);
      justifs.push(`${p.nom} → ${p.note_clinique}`);
      if (p.alerte) alertes.push(p.alerte);
      if (pid === "pied_diabetique") urgence = "urgent";
      else if (pid !== "scoliose_attitude") urgence = "recommande";
    }
  });

  // Mesures biomécaniques
  if (data.valgus_g > 6) { addG("csp"); if (data.valgus_g > 8) { addG("sous_nav"); urgence = "urgent"; } justifs.push(`Valgus calcanéen G ${data.valgus_g}° → CSP${data.valgus_g > 8 ? " + Sous-naviculaire (> CSP de 2-3mm, Smekens)" : ""}`); urgence = urgence === "preventif" ? "recommande" : urgence; }
  if (data.valgus_d > 6) { addD("csp"); if (data.valgus_d > 8) { addD("sous_nav"); urgence = "urgent"; } justifs.push(`Valgus calcanéen D ${data.valgus_d}° → CSP${data.valgus_d > 8 ? " + Sous-naviculaire" : ""}`); }
  if (data.varus_g > 3) { addG("cpp"); justifs.push(`Varus calcanéen G ${data.varus_g}° → CPP`); urgence = urgence === "preventif" ? "recommande" : urgence; }
  if (data.varus_d > 3) { addD("cpp"); justifs.push(`Varus calcanéen D ${data.varus_d}° → CPP`); }
  if (data.equin_g) { addG("talonnette"); justifs.push("Équin G → Talonnette compensatrice (dorsiflexion < 10°, Avagnina)"); urgence = "recommande"; }
  if (data.equin_d) { addD("talonnette"); justifs.push("Équin D → Talonnette compensatrice"); }
  if (data.ilmi > 2) { if (data.ilmi_cote === "gauche") addG("talonnette"); else if (data.ilmi_cote === "droit") addD("talonnette"); justifs.push(`ILMI ${data.ilmi.toFixed(1)}% côté ${data.ilmi_cote} plus court → Talonnette compensatrice FERME (Avagnina)`); if (data.ilmi > 3) urgence = "urgent"; else urgence = "recommande"; }
  if (data.pied_plat_g) { addG("csp"); if (data.voute_g < 15) addG("sous_nav"); addG("arc"); justifs.push("Pied plat G → CSP + ARC" + (data.voute_g < 15 ? " + Sous-naviculaire (voûte < 15%, Goldcher)" : "")); urgence = "recommande"; }
  if (data.pied_plat_d) { addD("csp"); if (data.voute_d < 15) addD("sous_nav"); addD("arc"); justifs.push("Pied plat D → CSP + ARC" + (data.voute_d < 15 ? " + Sous-naviculaire" : "")); }
  if (data.pied_creux_g) { addG("brc"); addG("arc"); justifs.push("Pied creux G → BRC (restructure voûte ant) + ARC (décharge têtes médianes)"); urgence = "recommande"; }
  if (data.pied_creux_d) { addD("brc"); addD("arc"); justifs.push("Pied creux D → BRC + ARC"); }
  if (data.metatarsalgie) { addBoth("brc"); addBoth("anterocapitaux"); justifs.push("Métatarsalgie → BRC + Éléments antéro-capitaux (décharge élective têtes MT)"); urgence = "recommande"; }
  if (data.nevrome_morton) { addBoth("arc"); justifs.push("Névrome de Morton → ARC limite ant avancée + matériau FERME (séparer espaces inter-MT)"); urgence = "urgent"; }
  if (data.entorse_recidivante) { addBoth("anneau_schwartz"); addBoth("butee_cuboidienne"); justifs.push("Entorse récidivante → Anneau de Schwartz + Butée sous-cuboïdienne LONGUE (calage externe)"); urgence = "recommande"; }
  if (data.genu_valgum) { addBoth("csp"); justifs.push("Genu valgum → CSP bilatéral (dérotation interne MI)"); urgence = "recommande"; }
  if (data.genu_varum) { addBoth("cpp"); addBoth("butee_cuboidienne"); justifs.push("Genu varum → CPP + Butée sous-cuboïdienne (dérotation externe MI)"); urgence = "recommande"; }
  if (data.enfant && (data.valgus_g > 3 || data.pied_plat_g)) { addG("csps"); addG("csa"); justifs.push("Enfant pied valgus postural → CSPS + CSA (semelle dérotation interne, ouvre angle du pas)"); }
  if (data.posturale) { addBoth("posturale"); justifs.push("Syndrome déficience posturale → Semelle posturale Villeneuve/Werber (résine, reliefs ≤ 3mm)"); }
  if (data.diabetique) { alertes.push("⚠ PIED DIABÉTIQUE — Technique Walkline UNIQUEMENT. Jamais de technique déformée. Priorité : répartition des appuis sans traumatisme"); urgence = "urgent"; }

  return { elements_g:[...new Set(elG)], elements_d:[...new Set(elD)], justifications:justifs, niveau_urgence:urgence, alertes };
}

// ════════════════════════════════════════════════════════════════
// SVG SEMELLE AVEC LIGNES ANATOMIQUES
// ════════════════════════════════════════════════════════════════

function InsoleSVG({ elementIds, side, onZoneClick, selectedElement }: {
  elementIds: string[]; side:"gauche"|"droit";
  onZoneClick?: (id: string) => void; selectedElement?: string|null;
}) {
  const flip = side === "droit" ? "scale(-1,1) translate(-100,0)" : "";
  return (
    <div className="flex flex-col items-center gap-1">
      <div className="text-[10px] font-mono font-semibold" style={{color:"hsl(245 58% 51%)"}}>
        PIED {side.toUpperCase()}
      </div>
      <svg viewBox="0 0 100 210" width="108" height="225" style={{filter:"drop-shadow(0 2px 8px rgba(99,102,241,0.12))"}}>
        <g transform={flip}>
          <path d="M50,5 C65,5 80,15 85,35 C90,55 88,90 85,120 C82,148 78,170 70,185 C62,198 50,205 50,205 C50,205 38,198 30,185 C22,170 18,148 15,120 C12,90 10,55 15,35 C20,15 35,5 50,5Z"
            fill="white" stroke="#e0e0e0" strokeWidth="0.8"/>
          <path d="M18,125 Q50,120 82,128" fill="none" stroke="#6366f1" strokeWidth="0.6" strokeDasharray="3 2" opacity="0.6"/>
          <text x="84" y="124" fontSize="3.5" fill="#6366f1" opacity="0.8">Lisfranc</text>
          <path d="M20,95 Q35,88 50,86 Q65,88 80,95" fill="none" stroke="#0ea5e9" strokeWidth="0.6" strokeDasharray="3 2" opacity="0.6"/>
          <text x="82" y="92" fontSize="3.5" fill="#0ea5e9" opacity="0.8">LRC</text>
          <path d="M15,148 Q50,144 85,148" fill="none" stroke="#f59e0b" strokeWidth="0.5" strokeDasharray="2 2" opacity="0.5"/>
          <text x="10" y="145" fontSize="3.5" fill="#f59e0b" opacity="0.7">Chopart</text>
          <line x1="50" y1="5" x2="50" y2="205" stroke="#e0e0e0" strokeWidth="0.4" strokeDasharray="4 3"/>
          {[24,31,38,52,65].map((x,i)=>(
            <text key={i} x={x} y={99} textAnchor="middle" fontSize="4" fill="#bbb">M{i+1}</text>
          ))}
          {elementIds.map(id=>{
            const el = ELEMENTS[id]; if (!el) return null;
            const isSelected = selectedElement === id;
            const positions: Record<string,(typeof ELEMENTS)[string] extends infer E ? {d:string;cx:number;cy:number} : never> = {
              csp:{d:"M15,148 Q20,128 30,118 Q40,112 50,110 Q60,112 70,118 Q80,128 85,148 Q65,155 50,157 Q35,155 15,148Z",cx:50,cy:132},
              csps:{d:"M22,148 Q28,138 40,130 Q50,126 85,148 Q65,153 50,155 Q35,153 22,148Z",cx:52,cy:140},
              cpp:{d:"M25,165 Q15,158 15,148 Q35,155 50,157 Q65,155 85,148 Q85,158 75,165 Q62,173 50,175 Q38,173 25,165Z",cx:50,cy:160},
              talonnette:{d:"M28,168 Q15,162 15,150 Q35,157 50,159 Q65,157 85,150 Q85,162 72,168 Q60,177 50,179 Q40,177 28,168Z",cx:50,cy:167},
              anneau_schwartz:{d:"M15,148 Q15,168 30,176 Q40,181 50,182 Q60,181 70,176 Q85,168 85,148 Q85,157 50,159 Q15,157 15,148Z",cx:50,cy:167},
              brc:{d:"M20,95 Q35,88 50,86 Q65,88 80,95 L82,125 Q50,118 18,125Z",cx:50,cy:107},
              arc:{d:"M30,92 Q40,86 50,84 Q60,86 70,92 Q65,105 50,107 Q35,105 30,92Z",cx:50,cy:95},
              arci:{d:"M18,92 Q26,86 34,84 Q40,86 42,93 Q38,101 27,103 Q18,101 18,92Z",cx:30,cy:93},
              bac:{d:"M20,95 Q35,88 50,86 Q65,88 80,95 Q70,80 50,76 Q30,80 20,95Z",cx:50,cy:87},
              anterocapitaux:{d:"M25,75 Q38,68 50,66 Q62,68 75,75 Q65,86 50,88 Q35,86 25,75Z",cx:50,cy:77},
              sous_diaph:{d:"M28,65 Q40,58 50,56 Q60,58 72,65 Q62,74 50,76 Q38,74 28,65Z",cx:50,cy:66},
              sous_nav:{d:"M15,135 Q20,122 28,116 Q38,110 50,108 Q60,110 65,118 Q62,132 50,134 Q35,136 15,135Z",cx:41,cy:122},
              butee_cuboidienne:{d:"M66,118 Q76,112 82,120 Q84,133 80,142 Q72,138 65,128 Q64,122 66,118Z",cx:74,cy:128},
              barre_pronatrice:{d:"M20,95 Q50,86 80,95 L82,125 Q50,118 18,125Z M62,125 Q78,120 82,128 L80,145 Q65,140 60,132Z",cx:55,cy:112},
              bande_varus:{d:"M62,92 Q72,88 80,95 L82,126 Q72,122 64,116 Q61,107 62,92Z M62,126 Q72,122 82,128 L80,148 Q65,143 58,137Z",cx:70,cy:116},
              csa:{d:"M18,78 Q26,68 36,64 Q40,68 39,80 Q31,86 20,84Z",cx:30,cy:75},
              posturale:{d:"M20,95 Q50,86 80,95 Q82,128 85,148 Q65,157 50,159 Q35,157 15,148 Q18,128 20,95Z",cx:50,cy:122},
            } as any;
            const pos = (positions as any)[id]; if (!pos) return null;
            return (
              <g key={id} onClick={()=>onZoneClick?.(id)} style={{cursor:"pointer"}}>
                <path d={pos.d} fill={el.couleur+(isSelected?"ee":"55")} stroke={el.couleur} strokeWidth={isSelected?1.5:0.8}/>
                <text x={pos.cx} y={pos.cy+1} textAnchor="middle" fontSize="4.5" fill={isSelected?"white":el.couleur}
                  fontFamily="monospace" fontWeight="bold" style={{pointerEvents:"none"}}>
                  {el.abrev}
                </text>
              </g>
            );
          })}
        </g>
      </svg>
      <div className="flex flex-wrap gap-1 justify-center mt-1" style={{maxWidth:120}}>
        {elementIds.map(id=>(
          <span key={id} className="text-[8px] font-mono px-1 py-0.5 rounded"
            style={{background:ELEMENTS[id]?.couleur+"22",color:ELEMENTS[id]?.couleur,border:`0.5px solid ${ELEMENTS[id]?.couleur}55`}}>
            {ELEMENTS[id]?.abrev}
          </span>
        ))}
      </div>
    </div>
  );
}

// ════════════════════════════════════════════════════════════════
// PAGE PRINCIPALE
// ════════════════════════════════════════════════════════════════

const STEPS = ["Bilan", "Prescription", "Éléments", "Associations", "Fabrication", "Export"];

const defaultPatient = (): PatientData => ({
  valgus_g:0, valgus_d:0, varus_g:0, varus_d:0,
  ilmi:0, ilmi_cote:"aucun",
  equin_g:false, equin_d:false, pied_creux_g:false, pied_creux_d:false,
  pied_plat_g:false, pied_plat_d:false, genu_valgum:false, genu_varum:false,
  metatarsalgie:false, nevrome_morton:false, entorse_recidivante:false,
  enfant:false, posturale:false, diabetique:false,
  voute_g:20, voute_d:20, pathologies_selectionnees:[],
});

export default function Ortheses() {
  const navigate = useNavigate();
  const [step, setStep] = useState(0);
  const [patient, setPatient] = useState<PatientData>(defaultPatient());
  const [prescription, setPrescription] = useState<PrescriptionResult|null>(null);
  const [elementsG, setElementsG] = useState<string[]>([]);
  const [elementsD, setElementsD] = useState<string[]>([]);
  const [selectedEl, setSelectedEl] = useState<string|null>(null);
  const [selectedAssoc, setSelectedAssoc] = useState<string[]>([]);
  const [notes, setNotes] = useState("");
  const [fabMode, setFabMode] = useState<"cnc"|"3dprint"|"thermo"|"moulage">("cnc");
  const [showFiche, setShowFiche] = useState(false);
  const [activeThermo, setActiveThermo] = useState<string|null>(null);

  const setPat = (k: keyof PatientData, v: any) => setPatient(prev=>({...prev,[k]:v}));
  const togglePathologie = (pid: string) => {
    setPat("pathologies_selectionnees",
      patient.pathologies_selectionnees.includes(pid)
        ? patient.pathologies_selectionnees.filter(x=>x!==pid)
        : [...patient.pathologies_selectionnees, pid]
    );
  };

  const lancerPrescription = () => {
    const res = genererPrescription(patient);
    setPrescription(res);
    setElementsG(res.elements_g);
    setElementsD(res.elements_d);
    setStep(1);
    toast.success("Prescription générée ✓");
  };

  const toggleElement = (id: string, side:"g"|"d") => {
    if (side==="g") setElementsG(prev=>prev.includes(id)?prev.filter(x=>x!==id):[...prev,id]);
    else setElementsD(prev=>prev.includes(id)?prev.filter(x=>x!==id):[...prev,id]);
  };

  const appliquerAssoc = (assoc: typeof ASSOCIATIONS[0]) => {
    if (selectedAssoc.includes(assoc.id)) {
      setSelectedAssoc(prev=>prev.filter(x=>x!==assoc.id));
    } else {
      setSelectedAssoc(prev=>[...prev,assoc.id]);
      setElementsG(prev=>[...new Set([...prev,...assoc.elements])]);
      setElementsD(prev=>[...new Set([...prev,...assoc.elements])]);
      toast.success(`"${assoc.nom}" appliquée bilatéralement ✓`);
    }
  };

  const genFiche = () => {
    const fabLabels = {cnc:"Fraisage CNC / CFAO (Easycad + Freemed)",  "3dprint":"Impression 3D",thermo:"Thermoformage",moulage:"Moulage Smekens"};
    const allG = elementsG.map(id=>ELEMENTS[id]).filter(Boolean);
    const allD = elementsD.map(id=>ELEMENTS[id]).filter(Boolean);
    const p = PROTOCOLES.thermoformage;

    return `PRESCRIPTION COMPLÈTE D'ORTHÈSES PLANTAIRES
══════════════════════════════════════════════════════
BioLens AI — ${new Date().toLocaleDateString("fr-FR")} | Mode : ${fabLabels[fabMode]}

BILAN CLINIQUE
──────────────
Valgus calcanéen G/D : ${patient.valgus_g}° / ${patient.valgus_d}° (norme 0-6°, Smekens)
Varus calcanéen G/D  : ${patient.varus_g}° / ${patient.varus_d}°
ILMI                 : ${patient.ilmi.toFixed(1)}% — côté court : ${patient.ilmi_cote}
Équin G/D            : ${patient.equin_g?"Oui":"Non"} / ${patient.equin_d?"Oui":"Non"}
Voûte G/D            : ${patient.voute_g}% / ${patient.voute_d}% (norme > 15%, Goldcher)
Pathologies retenues : ${patient.pathologies_selectionnees.map(id=>PATHOLOGIES[id]?.nom).filter(Boolean).join(", ")||"—"}
Patient diabétique   : ${patient.diabetique?"⚠ OUI — Technique Walkline UNIQUEMENT":"Non"}
Enfant               : ${patient.enfant?"Oui":"Non"}

${prescription?.alertes.length ? "⚠ ALERTES CLINIQUES\n──────────────────\n" + prescription.alertes.join("\n") + "\n\n" : ""}JUSTIFICATIONS CLINIQUES
─────────────────────────
${prescription?.justifications.map(j=>`• ${j}`).join("\n")||"Prescription manuelle"}

ÉLÉMENTS CORRECTEURS — PIED GAUCHE (${allG.length} éléments)
──────────────────────────────────────────────────────────────
${allG.map(el=>`
${el.abrev.padEnd(14)} ${el.nom}
  Hauteur max    : ${el.hauteur_max}mm — ${el.hauteur_note}
  Matériau       : ${el.materiau_principal}
  Utilisation    : ${el.taligrade}% taligrade | ${el.plantigrade}% plantigrade | ${el.digitigrade}% digitigrade
  Profil         : ${el.profil}
  Limites        : ${el.limites_note}
`).join("")}

ÉLÉMENTS CORRECTEURS — PIED DROIT (${allD.length} éléments)
─────────────────────────────────────────────────────────────
${allD.map(el=>`
${el.abrev.padEnd(14)} ${el.nom}
  Hauteur max    : ${el.hauteur_max}mm
  Matériau       : ${el.materiau_principal}
  Profil         : ${el.profil}
`).join("")}

${fabMode==="cnc" ? `
PARAMÈTRES CFAO / FRAISAGE NUMÉRIQUE
──────────────────────────────────────
Logiciel     : Easycad (CAO) + Freemed Freestep (baropodométrie)
Plateforme   : Freemed 40×40cm, 1600 capteurs résistifs
Hauteur bords: ${p.params_cnc.hauteur_bords}
Épaisseur min: ${p.params_cnc.epaisseur_min} | Moyenne : ${p.params_cnc.epaisseur_moy}
Hauteur arc  : ${p.params_cnc.hauteur_arc}
Code couleur : ${p.params_cnc.code_couleur}
Post-proc.   : .iso — Modifier "tous les deux" — Sauver USB
Fraise       : Ø6mm boule (finition) + Ø10mm cylindrique (ébauche)
Passes       : Z = -2mm ébauche (18000tr/min, 1200mm/min) | Z = -0.3mm finition (800mm/min)
Tolérance    : ±0.2mm sur angles correcteurs
DXF          : Contour + lignes de coupe (Lisfranc, LRC, Chopart) par zone
` : ""}
${fabMode==="thermo" ? `
PROTOCOLE THERMOFORMAGE
─────────────────────────
${patient.diabetique ? "⚠ PIED DIABÉTIQUE → TECHNIQUE WALKLINE UNIQUEMENT\n" : ""}
TECHNIQUE ${patient.diabetique ? "WALKLINE" : "DÉFORMÉE (recommandée)"}
${patient.diabetique
  ? "• Sachet étanche + vide d'air + chaussure du patient\n• Pas d'action mécanique, juste répartition des appuis\n• Jamais traumatisant — idéal pied diabétique\n• EVA Ortholiégère 4-5mm, T° 70-80°C, 15 sec"
  : "• EVA Ortholiégère 4mm — T° 50-80°C — 15 sec\n• Recul voûte standard : -2cm (reculée : -3cm)\n• Annuler composante arrière-pied : giration + poussée malléolaire + Jack test\n• TM dans le même plan (anti-pronatrice) ou TM1 + basse (supinatrice)\n• Biseau OBLIGATOIRE si épaisseur > 4mm (M1→talon→M5, par dessous)\n• Gabarit + 1 taille pour EVA"}

TYPES DE SO :
${p.types_so.map(t=>`• ${t.type} : ${t.regle}\n  → ${t.note}`).join("\n")}

MATÉRIAUX :
${p.materiaux.map(m=>`• ${m.nom} : T° ${m.temp} | ${m.temps} | ${m.shores} shores — ${m.usage}`).join("\n")}
` : ""}
${fabMode==="moulage" ? `
PROTOCOLE MOULAGE SMEKENS (ch.5 p.154-163)
────────────────────────────────────────────
MOULAGE NÉGATIF
1. Patient assis — pied déchargé — sous-astragalienne en position neutre
2. Bandes plâtrées 5cm × 3 couches — talon d'abord
3. Sécher 20-30min — NE PAS mettre en charge
4. Démouler délicatement en flexion dorsale

MOULAGE POSITIF
1. Couler plâtre dur dans négatif (ratio 1:1 eau/plâtre)
2. Sécher 24h à température ambiante
3. Corriger le positif selon les déviations mesurées
4. Thermoformer sur positif corrigé
` : ""}
${fabMode==="3dprint" ? `
PARAMÈTRES IMPRESSION 3D
──────────────────────────
Matériau : TPU 95A (souple/flexible) ou PP (rigide)
Couche   : 0.15mm | Infill : 30% Gyroïde
Périmètres : 4 | Supports : si talonnette > 5mm
T° TPU : 220°C / Plateau 60°C | Vitesse : 30mm/s max
Post-traitement : Ponçage 400→800 grains + vernis flex
` : ""}

${notes ? `NOTES DU PRATICIEN\n──────────────────\n${notes}\n` : ""}

SOURCES CLINIQUES
──────────────────
Smekens J.F. — Biomécanique Podologique (VUB, 1988)
Goldcher A. — Podologie 6e éd. (Elsevier Masson, 2012)
Avagnina/Schmidt — Diagnostic plate-forme de pression
Villeneuve P., Werber B. — Semelles de posture (SPF)
Williams A., Nester C. — Pocket Podiatry: Foot Orthoses
Cours PP — Pathologies podologiques (pied plat, creux, HV, HR, Morton, pied diabétique)
Protocole fraiseuse numérique — M.Lefils (CFAO / Easycad)

⚠ Prescription médicale confidentielle — Praticien signataire requis
══════════════════════════════════════════════════════`.trim();
  };

  const exportFiche = () => {
    const blob = new Blob([genFiche()],{type:"text/plain;charset=utf-8"});
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href=url; a.download=`prescription_ortheses_${new Date().toISOString().slice(0,10)}.txt`;
    a.click(); URL.revokeObjectURL(url);
    toast.success("Fiche exportée ✓");
  };

  const BG="hsl(240 6% 97%)"; const WHITE="white"; const BORDER="hsl(240 6% 88%)";
  const TEXT="hsl(240 10% 10%)"; const MUTED="hsl(240 5% 50%)"; const INDIGO="hsl(245 58% 51%)";

  const catPathologies = [
    {label:"Pied plat", ids:["pied_plat_valgus_postural","pied_plat_valgus_statique"]},
    {label:"Pied creux", ids:["pied_creux_global","pied_creux_anterieur_interne"]},
    {label:"Avant-pied", ids:["hallux_valgus","hallux_rigidus","nevrome_morton","sesamoidopathie"]},
    {label:"Talon / Cheville", ids:["talalgie_epine","entorse_recidivante"]},
    {label:"Rachis / Bassin", ids:["ilmi_vraie","scoliose_attitude"]},
    {label:"Pied à risque", ids:["pied_diabetique"]},
  ];

  return (
    <div className="min-h-screen" style={{background:BG}}>
      <AppHeader />
      <main className="max-w-[1400px] mx-auto px-5 py-6">

        {/* HEADER */}
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-3">
            <button onClick={()=>navigate("/")} className="w-8 h-8 rounded-lg flex items-center justify-center"
              style={{border:`1px solid ${BORDER}`,background:WHITE}}>
              <ArrowLeft className="w-4 h-4" style={{color:MUTED}}/>
            </button>
            <div>
              <h1 className="font-display text-xl font-semibold" style={{color:TEXT}}>Atelier d'Orthèses Plantaires</h1>
              <p className="text-[11px] font-mono mt-0.5" style={{color:MUTED}}>
                20 éléments · 12 pathologies · Thermoformage · CFAO · Posturale
              </p>
            </div>
          </div>
          <div className="hidden md:flex items-center gap-1">
            {STEPS.map((s,i)=>(
              <div key={i} className="flex items-center gap-1">
                <button onClick={()=>i<=step&&setStep(i)}
                  className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[10px] font-mono transition-all"
                  style={{background:step===i?`${INDIGO}18`:i<step?"hsl(142 60% 45% / 0.08)":"transparent",color:step===i?INDIGO:i<step?"hsl(142 60% 35%)":MUTED,border:`1px solid ${step===i?`${INDIGO}40`:i<step?"hsl(142 60% 45% / 0.2)":"transparent"}`,cursor:i<=step?"pointer":"default"}}>
                  {i<step?<Check className="w-3 h-3"/>:<span>{i+1}</span>}
                  {s}
                </button>
                {i<STEPS.length-1&&<ArrowRight className="w-3 h-3" style={{color:"hsl(240 5% 70%)"}}/>}
              </div>
            ))}
          </div>
        </div>

        <AnimatePresence mode="wait">

          {/* ══ ÉTAPE 0 — BILAN ══ */}
          {step===0&&(
            <motion.div key="s0" initial={{opacity:0,x:20}} animate={{opacity:1,x:0}} exit={{opacity:0,x:-20}} className="space-y-5">

              {/* Pathologies directes */}
              <div className="rounded-xl p-5" style={{background:WHITE,border:`1px solid ${BORDER}`}}>
                <h2 className="font-display text-sm font-medium mb-4" style={{color:TEXT}}>Sélectionner les pathologies</h2>
                <div className="space-y-4">
                  {catPathologies.map(({label,ids})=>(
                    <div key={label}>
                      <div className="text-[10px] font-mono uppercase tracking-wider mb-2" style={{color:MUTED}}>{label}</div>
                      <div className="flex flex-wrap gap-2">
                        {ids.map(pid=>{
                          const p=PATHOLOGIES[pid]; if(!p) return null;
                          const active=patient.pathologies_selectionnees.includes(pid);
                          return (
                            <button key={pid} onClick={()=>togglePathologie(pid)}
                              className="flex items-center gap-2 px-3 py-2 rounded-lg text-[11px] font-mono transition-all text-left"
                              style={{background:active?`${INDIGO}10`:BG,border:`1px solid ${active?`${INDIGO}40`:BORDER}`,color:active?INDIGO:TEXT}}>
                              <div className="w-4 h-4 rounded flex items-center justify-center flex-shrink-0"
                                style={{background:active?INDIGO:BG,border:`1px solid ${active?INDIGO:BORDER}`}}>
                                {active&&<Check className="w-2.5 h-2.5 text-white"/>}
                              </div>
                              {p.nom}
                              {p.alerte&&<AlertTriangle className="w-3 h-3 text-red-500"/>}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Mesures numériques */}
              <div className="rounded-xl p-5" style={{background:WHITE,border:`1px solid ${BORDER}`}}>
                <h2 className="font-display text-sm font-medium mb-4" style={{color:TEXT}}>Mesures biomécaniques</h2>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                  {[
                    {label:"Valgus calcanéen G (°)",key:"valgus_g",norme:"0-6° Smekens"},
                    {label:"Valgus calcanéen D (°)",key:"valgus_d",norme:"0-6° Smekens"},
                    {label:"Varus calcanéen G (°)",key:"varus_g",norme:"0-3° normal"},
                    {label:"Varus calcanéen D (°)",key:"varus_d",norme:"0-3° normal"},
                    {label:"ILMI (%)",key:"ilmi",norme:"< 1% Avagnina"},
                    {label:"Voûte G (%)",key:"voute_g",norme:"> 15% Goldcher"},
                    {label:"Voûte D (%)",key:"voute_d",norme:"> 15% Goldcher"},
                  ].map(({label,key,norme})=>(
                    <div key={key}>
                      <label className="text-[10px] font-mono block mb-1" style={{color:MUTED}}>
                        {label} <span style={{color:`${INDIGO}aa`}}>— {norme}</span>
                      </label>
                      <input type="number" value={(patient as any)[key]} step={0.1} min={0}
                        onChange={e=>setPat(key as any,+e.target.value)}
                        className="w-full px-3 py-2 rounded-lg text-sm font-mono"
                        style={{background:BG,border:`1px solid ${BORDER}`,color:TEXT}}/>
                    </div>
                  ))}
                  <div>
                    <label className="text-[10px] font-mono block mb-1" style={{color:MUTED}}>Côté MI court</label>
                    <select value={patient.ilmi_cote} onChange={e=>setPat("ilmi_cote",e.target.value)}
                      className="w-full px-3 py-2 rounded-lg text-sm font-mono"
                      style={{background:BG,border:`1px solid ${BORDER}`,color:TEXT}}>
                      <option value="aucun">Aucun</option>
                      <option value="gauche">Gauche</option>
                      <option value="droit">Droit</option>
                    </select>
                  </div>
                </div>

                {/* Cases à cocher */}
                <div className="grid grid-cols-2 md:grid-cols-4 gap-2 mt-4">
                  {[
                    {label:"Équin G",key:"equin_g"},{label:"Équin D",key:"equin_d"},
                    {label:"Pied plat G",key:"pied_plat_g"},{label:"Pied plat D",key:"pied_plat_d"},
                    {label:"Pied creux G",key:"pied_creux_g"},{label:"Pied creux D",key:"pied_creux_d"},
                    {label:"Genu valgum",key:"genu_valgum"},{label:"Genu varum",key:"genu_varum"},
                    {label:"Métatarsalgie",key:"metatarsalgie"},{label:"Névrome Morton",key:"nevrome_morton"},
                    {label:"Entorse récidivante",key:"entorse_recidivante"},{label:"Enfant (< 15 ans)",key:"enfant"},
                    {label:"⚠ Pied diabétique",key:"diabetique"},{label:"Semelle posturale (SPF)",key:"posturale"},
                  ].map(({label,key})=>(
                    <button key={key} onClick={()=>setPat(key as any,!(patient as any)[key])}
                      className="flex items-center gap-2 p-2.5 rounded-lg text-[11px] font-mono transition-all text-left"
                      style={{background:(patient as any)[key]?key==="diabetique"?"hsl(0 80% 50% / 0.08)":`${INDIGO}10`:BG,border:`1px solid ${(patient as any)[key]?key==="diabetique"?"hsl(0 80% 50% / 0.3)":`${INDIGO}40`:BORDER}`,color:(patient as any)[key]?key==="diabetique"?"hsl(0 80% 60%)":INDIGO:TEXT}}>
                      <div className="w-4 h-4 rounded flex items-center justify-center flex-shrink-0"
                        style={{background:(patient as any)[key]?key==="diabetique"?"hsl(0 80% 50%)":INDIGO:BG,border:`1px solid ${(patient as any)[key]?"transparent":BORDER}`}}>
                        {(patient as any)[key]&&<Check className="w-2.5 h-2.5 text-white"/>}
                      </div>
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex justify-end">
                <button onClick={lancerPrescription}
                  className="flex items-center gap-2 px-6 py-3 rounded-xl font-display text-sm font-medium"
                  style={{background:INDIGO,color:"white"}}>
                  <Zap className="w-4 h-4"/> Générer la prescription automatique
                </button>
              </div>
            </motion.div>
          )}

          {/* ══ ÉTAPE 1 — PRESCRIPTION ══ */}
          {step===1&&prescription&&(
            <motion.div key="s1" initial={{opacity:0,x:20}} animate={{opacity:1,x:0}} exit={{opacity:0,x:-20}} className="space-y-4">

              {/* Alertes */}
              {prescription.alertes.length>0&&(
                <div className="rounded-xl p-4 space-y-2" style={{background:"hsl(0 80% 50% / 0.06)",border:"1px solid hsl(0 80% 50% / 0.25)"}}>
                  {prescription.alertes.map((a,i)=>(
                    <div key={i} className="flex items-start gap-2 text-[12px] font-mono" style={{color:"hsl(0 80% 60%)"}}>
                      <AlertTriangle className="w-4 h-4 flex-shrink-0 mt-0.5"/>
                      {a}
                    </div>
                  ))}
                </div>
              )}

              {/* Niveau urgence */}
              <div className="rounded-xl p-3 flex items-center gap-3"
                style={{background:prescription.niveau_urgence==="urgent"?"hsl(0 80% 50% / 0.06)":prescription.niveau_urgence==="recommande"?"hsl(38 90% 52% / 0.06)":"hsl(142 60% 45% / 0.06)",border:`1px solid ${prescription.niveau_urgence==="urgent"?"hsl(0 80% 50% / 0.25)":prescription.niveau_urgence==="recommande"?"hsl(38 90% 52% / 0.25)":"hsl(142 60% 45% / 0.25)"}`}}>
                <div className="w-2.5 h-2.5 rounded-full" style={{background:prescription.niveau_urgence==="urgent"?"#ef4444":prescription.niveau_urgence==="recommande"?"#f59e0b":"#22c55e"}}/>
                <span className="text-[12px] font-mono font-medium">
                  {prescription.niveau_urgence==="urgent"?"⚠ Prise en charge urgente recommandée":prescription.niveau_urgence==="recommande"?"● Prescription recommandée":"✓ Mesures préventives"}
                </span>
              </div>

              {/* Semelles */}
              <div className="rounded-xl p-6 flex gap-8 justify-center" style={{background:WHITE,border:`1px solid ${BORDER}`}}>
                <InsoleSVG elementIds={elementsG} side="gauche" selectedElement={selectedEl} onZoneClick={setSelectedEl}/>
                <InsoleSVG elementIds={elementsD} side="droit" selectedElement={selectedEl} onZoneClick={setSelectedEl}/>
              </div>

              {/* Justifications */}
              <div className="rounded-xl p-4 space-y-2" style={{background:WHITE,border:`1px solid ${BORDER}`}}>
                <h3 className="font-display text-sm font-medium mb-3" style={{color:TEXT}}>Justifications cliniques</h3>
                {prescription.justifications.map((j,i)=>(
                  <div key={i} className="flex gap-2 text-[11px] font-mono" style={{color:MUTED}}>
                    <span style={{color:INDIGO}}>→</span>{j}
                  </div>
                ))}
              </div>

              {/* Éléments G & D */}
              {(["Pied Gauche","Pied Droit"] as const).map((sideLabel,si)=>{
                const els = si===0?elementsG:elementsD;
                const setSide = (id:string)=>toggleElement(id,si===0?"g":"d");
                return (
                  <div key={sideLabel} className="rounded-xl p-4" style={{background:WHITE,border:`1px solid ${BORDER}`}}>
                    <h3 className="font-display text-sm font-medium mb-3" style={{color:TEXT}}>{sideLabel} — {els.length} éléments</h3>
                    <div className="flex flex-wrap gap-2">
                      {els.map(id=>{const el=ELEMENTS[id];if(!el) return null;return(
                        <button key={id} onClick={()=>setSelectedEl(selectedEl===id?null:id)}
                          className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[10px] font-mono transition-all"
                          style={{background:el.couleur+"18",border:`1px solid ${el.couleur}55`,color:el.couleur}}>
                          {el.abrev}
                          <button onClick={e=>{e.stopPropagation();setSide(id);}} style={{opacity:0.6}}>
                            <X className="w-3 h-3"/>
                          </button>
                        </button>
                      );})}
                      <button onClick={()=>setStep(2)}
                        className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[10px] font-mono"
                        style={{background:BG,border:`1px solid ${BORDER}`,color:MUTED}}>
                        <Plus className="w-3 h-3"/> Ajouter
                      </button>
                    </div>
                  </div>
                );
              })}

              {/* Détail élément sélectionné */}
              {selectedEl&&ELEMENTS[selectedEl]&&(
                <div className="rounded-xl p-4 space-y-3" style={{background:ELEMENTS[selectedEl].couleur+"08",border:`1px solid ${ELEMENTS[selectedEl].couleur}40`}}>
                  <div className="flex items-center justify-between">
                    <h3 className="font-display text-sm font-medium" style={{color:ELEMENTS[selectedEl].couleur}}>
                      {ELEMENTS[selectedEl].abrev} — {ELEMENTS[selectedEl].nom}
                    </h3>
                    <span className="text-[10px] font-mono px-2 py-1 rounded-md"
                      style={{background:ELEMENTS[selectedEl].couleur+"18",color:ELEMENTS[selectedEl].couleur}}>
                      Max {ELEMENTS[selectedEl].hauteur_max}mm
                    </span>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-[11px] font-mono">
                    <div>
                      <div className="font-medium mb-1" style={{color:TEXT}}>Indications</div>
                      {ELEMENTS[selectedEl].indications.map((ind,i)=><div key={i} style={{color:MUTED}}>• {ind}</div>)}
                    </div>
                    <div>
                      <div className="font-medium mb-1" style={{color:TEXT}}>Matériau</div>
                      <div style={{color:MUTED}}>{ELEMENTS[selectedEl].materiau_principal}</div>
                      <div className="mt-2 font-medium mb-1" style={{color:TEXT}}>Utilisation (%)</div>
                      <div style={{color:MUTED}}>
                        Taligrade {ELEMENTS[selectedEl].taligrade}% · Plantigrade {ELEMENTS[selectedEl].plantigrade}% · Digitigrade {ELEMENTS[selectedEl].digitigrade}%
                      </div>
                    </div>
                    <div className="md:col-span-2">
                      <div className="font-medium mb-1" style={{color:TEXT}}>Limites anatomiques</div>
                      <div style={{color:MUTED}}>{ELEMENTS[selectedEl].limites_note}</div>
                    </div>
                    <div className="md:col-span-2">
                      <div className="font-medium mb-1" style={{color:TEXT}}>Note hauteur</div>
                      <div style={{color:MUTED}}>{ELEMENTS[selectedEl].hauteur_note}</div>
                    </div>
                  </div>
                </div>
              )}

              <div className="flex justify-between">
                <button onClick={()=>setStep(0)} className="flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-mono"
                  style={{background:WHITE,border:`1px solid ${BORDER}`,color:MUTED}}>
                  <ArrowLeft className="w-4 h-4"/> Retour
                </button>
                <button onClick={()=>setStep(2)} className="flex items-center gap-2 px-6 py-2.5 rounded-xl font-display text-sm font-medium"
                  style={{background:INDIGO,color:"white"}}>
                  Catalogue des 20 éléments <ArrowRight className="w-4 h-4"/>
                </button>
              </div>
            </motion.div>
          )}

          {/* ══ ÉTAPE 2 — CATALOGUE ══ */}
          {step===2&&(
            <motion.div key="s2" initial={{opacity:0,x:20}} animate={{opacity:1,x:0}} exit={{opacity:0,x:-20}} className="space-y-4">
              <div className="rounded-xl p-4 flex gap-6 justify-center" style={{background:WHITE,border:`1px solid ${BORDER}`}}>
                <InsoleSVG elementIds={elementsG} side="gauche" selectedElement={selectedEl} onZoneClick={setSelectedEl}/>
                <InsoleSVG elementIds={elementsD} side="droit" selectedElement={selectedEl} onZoneClick={setSelectedEl}/>
              </div>

              {(["supinateur","pronateur","decharge","soutien","stabilisateur","postural"] as const).map(cat=>{
                const catEls=Object.values(ELEMENTS).filter(el=>el.categorie===cat);
                const catLabels={supinateur:"🔵 Supinateurs",pronateur:"🟠 Pronateurs",decharge:"🟢 Décharge / Antalgique",soutien:"🔷 Soutien",stabilisateur:"🟣 Stabilisateurs",postural:"⬡ Postural"};
                return (
                  <div key={cat} className="rounded-xl p-4" style={{background:WHITE,border:`1px solid ${BORDER}`}}>
                    <h3 className="font-display text-sm font-medium mb-3" style={{color:TEXT}}>{catLabels[cat]}</h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                      {catEls.map(el=>{
                        const inG=elementsG.includes(el.id); const inD=elementsD.includes(el.id);
                        const isSel=selectedEl===el.id;
                        return (
                          <div key={el.id} className="rounded-lg p-3 transition-all" style={{background:isSel?el.couleur+"10":BG,border:`1px solid ${isSel?el.couleur+"55":BORDER}`}}>
                            <div className="flex items-start justify-between gap-2">
                              <button onClick={()=>setSelectedEl(isSel?null:el.id)} className="flex-1 text-left">
                                <div className="flex items-center gap-2 mb-0.5">
                                  <span className="font-mono text-[12px] font-bold" style={{color:el.couleur}}>{el.abrev}</span>
                                  <span className="text-[10px] font-mono" style={{color:TEXT}}>{el.nom}</span>
                                </div>
                                <div className="text-[10px] font-mono" style={{color:MUTED}}>Max {el.hauteur_max}mm · {el.materiau_principal}</div>
                                <div className="text-[10px] font-mono mt-0.5" style={{color:MUTED}}>{el.indications[0]}</div>
                              </button>
                              <div className="flex flex-col gap-1">
                                <button onClick={()=>toggleElement(el.id,"g")}
                                  className="px-2 py-1 rounded text-[9px] font-mono transition-all"
                                  style={{background:inG?el.couleur:BG,color:inG?"white":MUTED,border:`1px solid ${inG?el.couleur:BORDER}`}}>
                                  {inG?"✓ G":"+ G"}
                                </button>
                                <button onClick={()=>toggleElement(el.id,"d")}
                                  className="px-2 py-1 rounded text-[9px] font-mono transition-all"
                                  style={{background:inD?el.couleur:BG,color:inD?"white":MUTED,border:`1px solid ${inD?el.couleur:BORDER}`}}>
                                  {inD?"✓ D":"+ D"}
                                </button>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}

              <div className="flex justify-between">
                <button onClick={()=>setStep(1)} className="flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-mono"
                  style={{background:WHITE,border:`1px solid ${BORDER}`,color:MUTED}}>
                  <ArrowLeft className="w-4 h-4"/> Retour
                </button>
                <button onClick={()=>setStep(3)} className="flex items-center gap-2 px-6 py-2.5 rounded-xl font-display text-sm font-medium"
                  style={{background:INDIGO,color:"white"}}>
                  Associations <ArrowRight className="w-4 h-4"/>
                </button>
              </div>
            </motion.div>
          )}

          {/* ══ ÉTAPE 3 — ASSOCIATIONS ══ */}
          {step===3&&(
            <motion.div key="s3" initial={{opacity:0,x:20}} animate={{opacity:1,x:0}} exit={{opacity:0,x:-20}} className="space-y-4">
              <div className="rounded-xl p-4 flex gap-6 justify-center" style={{background:WHITE,border:`1px solid ${BORDER}`}}>
                <InsoleSVG elementIds={elementsG} side="gauche"/>
                <InsoleSVG elementIds={elementsD} side="droit"/>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {ASSOCIATIONS.map(assoc=>{
                  const isActive=selectedAssoc.includes(assoc.id);
                  return (
                    <button key={assoc.id} onClick={()=>appliquerAssoc(assoc)}
                      className="p-4 rounded-xl text-left transition-all"
                      style={{background:isActive?`${INDIGO}08`:WHITE,border:`${isActive?2:1}px solid ${isActive?`${INDIGO}40`:BORDER}`}}>
                      <div className="flex items-center justify-between mb-2">
                        <span className="font-display text-sm font-medium" style={{color:isActive?INDIGO:TEXT}}>{assoc.nom}</span>
                        {isActive&&<Check className="w-4 h-4" style={{color:INDIGO}}/>}
                      </div>
                      <div className="text-[10px] font-mono mb-2" style={{color:MUTED}}>{assoc.indication}</div>
                      <div className="flex flex-wrap gap-1 mb-2">
                        {assoc.elements.map(id=>(
                          <span key={id} className="text-[9px] font-mono px-1.5 py-0.5 rounded"
                            style={{background:ELEMENTS[id]?.couleur+"18",color:ELEMENTS[id]?.couleur}}>
                            {ELEMENTS[id]?.abrev}
                          </span>
                        ))}
                      </div>
                      <div className="text-[10px] font-mono italic" style={{color:MUTED}}>{assoc.note}</div>
                    </button>
                  );
                })}
              </div>
              <div className="flex justify-between">
                <button onClick={()=>setStep(2)} className="flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-mono"
                  style={{background:WHITE,border:`1px solid ${BORDER}`,color:MUTED}}>
                  <ArrowLeft className="w-4 h-4"/> Retour
                </button>
                <button onClick={()=>setStep(4)} className="flex items-center gap-2 px-6 py-2.5 rounded-xl font-display text-sm font-medium"
                  style={{background:INDIGO,color:"white"}}>
                  Mode de fabrication <ArrowRight className="w-4 h-4"/>
                </button>
              </div>
            </motion.div>
          )}

          {/* ══ ÉTAPE 4 — FABRICATION ══ */}
          {step===4&&(
            <motion.div key="s4" initial={{opacity:0,x:20}} animate={{opacity:1,x:0}} exit={{opacity:0,x:-20}} className="space-y-4">

              {/* Mode fab */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                {([
                  {id:"cnc",label:"Fraisage CNC / CFAO",desc:"Easycad + Freemed · DXF · bords 6-9mm · arc 12-13mm"},
                  {id:"thermo",label:"Thermoformage",desc:"EVA 50-80°C · Walkline / Déformée · Recul voûte -2/-3cm"},
                  {id:"3dprint",label:"Impression 3D",desc:"TPU 95A / PP · Gyroïde 30% · 0.15mm couche"},
                  {id:"moulage",label:"Moulage Smekens",desc:"Positif/Négatif · Protocole p.154-163"},
                ] as const).map(fm=>(
                  <button key={fm.id} onClick={()=>setFabMode(fm.id)}
                    className="p-3 rounded-xl text-left transition-all"
                    style={{background:fabMode===fm.id?`${INDIGO}08`:WHITE,border:`${fabMode===fm.id?2:1}px solid ${fabMode===fm.id?`${INDIGO}40`:BORDER}`}}>
                    <div className="font-display text-sm font-medium mb-1" style={{color:fabMode===fm.id?INDIGO:TEXT}}>{fm.label}</div>
                    <div className="text-[10px] font-mono" style={{color:MUTED}}>{fm.desc}</div>
                  </button>
                ))}
              </div>

              {/* Détail thermoformage */}
              {fabMode==="thermo"&&(
                <div className="rounded-xl p-5 space-y-4" style={{background:WHITE,border:`1px solid ${BORDER}`}}>
                  <h3 className="font-display text-sm font-medium" style={{color:TEXT}}>Paramètres thermoformage</h3>

                  {patient.diabetique&&(
                    <div className="p-3 rounded-lg flex items-start gap-2 text-[11px] font-mono" style={{background:"hsl(0 80% 50% / 0.06)",border:"1px solid hsl(0 80% 50% / 0.25)",color:"hsl(0 80% 60%)"}}>
                      <AlertTriangle className="w-4 h-4 flex-shrink-0 mt-0.5"/>
                      PIED DIABÉTIQUE → Technique WALKLINE UNIQUEMENT. Jamais de technique déformée.
                    </div>
                  )}

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                    {PROTOCOLES.thermoformage.techniques.map(t=>{
                      const isBest = (patient.diabetique && t.nom==="Walkline") || (!patient.diabetique && t.nom==="Déformée");
                      const isContraindic = patient.diabetique && t.nom==="Déformée";
                      return (
                        <button key={t.nom} onClick={()=>setActiveThermo(activeThermo===t.nom?null:t.nom)}
                          className="p-3 rounded-xl text-left transition-all"
                          style={{background:activeThermo===t.nom?`${INDIGO}08`:isContraindic?"hsl(0 80% 50% / 0.04)":BG,
                            border:`1px solid ${activeThermo===t.nom?`${INDIGO}40`:isContraindic?"hsl(0 80% 50% / 0.3)":BORDER}`}}>
                          <div className="flex items-center gap-2 mb-1">
                            <span className="font-display text-sm font-medium" style={{color:isContraindic?"hsl(0 80% 60%)":activeThermo===t.nom?INDIGO:TEXT}}>{t.nom}</span>
                            {isBest&&<span className="text-[9px] font-mono px-1.5 py-0.5 rounded" style={{background:`${INDIGO}18`,color:INDIGO}}>✓ recommandée</span>}
                            {isContraindic&&<span className="text-[9px] font-mono px-1.5 py-0.5 rounded" style={{background:"hsl(0 80% 50% / 0.1)",color:"hsl(0 80% 60%)"}}>⚠ CI</span>}
                          </div>
                          <div className="text-[10px] font-mono" style={{color:MUTED}}>{t.indic}</div>
                          {activeThermo===t.nom&&<div className="text-[10px] font-mono mt-2" style={{color:MUTED}}>{t.desc}</div>}
                        </button>
                      );
                    })}
                  </div>

                  {/* Recul voûte */}
                  <div>
                    <div className="text-[11px] font-mono font-medium mb-2" style={{color:TEXT}}>Recul de voûte</div>
                    <div className="flex gap-2">
                      {PROTOCOLES.thermoformage.recul_voute.map(r=>(
                        <div key={r.label} className="px-3 py-2 rounded-lg text-[10px] font-mono" style={{background:BG,border:`1px solid ${BORDER}`}}>
                          <div style={{color:INDIGO}}>{r.label} : {r.valeur}</div>
                          <div style={{color:MUTED}}>{r.indication}</div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* SO supinatrice vs anti-pronatrice */}
                  <div>
                    <div className="text-[11px] font-mono font-medium mb-2" style={{color:TEXT}}>Types de SO</div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      {PROTOCOLES.thermoformage.types_so.map(t=>(
                        <div key={t.type} className="p-3 rounded-lg" style={{background:BG,border:`1px solid ${BORDER}`}}>
                          <div className="text-[11px] font-mono font-medium mb-1" style={{color:TEXT}}>{t.type}</div>
                          <div className="text-[10px] font-mono" style={{color:MUTED}}>{t.regle}</div>
                          <div className="text-[10px] font-mono italic mt-1" style={{color:`${INDIGO}aa`}}>→ {t.note}</div>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="p-3 rounded-lg text-[10px] font-mono" style={{background:"hsl(38 90% 52% / 0.06)",border:"1px solid hsl(38 90% 52% / 0.25)",color:"hsl(38 90% 45%)"}}>
                    ⚠ {PROTOCOLES.thermoformage.biseau}
                  </div>
                </div>
              )}

              {/* Paramètres CNC */}
              {fabMode==="cnc"&&(
                <div className="rounded-xl p-5 space-y-3" style={{background:WHITE,border:`1px solid ${BORDER}`}}>
                  <h3 className="font-display text-sm font-medium" style={{color:TEXT}}>Paramètres CFAO / Fraiseuse Easycad</h3>
                  <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
                    {Object.entries(PROTOCOLES.thermoformage.params_cnc).map(([k,v])=>(
                      <div key={k} className="p-3 rounded-lg" style={{background:BG}}>
                        <div className="text-[9px] font-mono uppercase tracking-wider mb-1" style={{color:MUTED}}>{k.replace(/_/g," ")}</div>
                        <div className="text-[11px] font-mono" style={{color:TEXT}}>{v}</div>
                      </div>
                    ))}
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    {PROTOCOLES.thermoformage.materiaux.map(m=>(
                      <div key={m.nom} className="p-3 rounded-lg text-[10px] font-mono" style={{background:BG,border:`1px solid ${BORDER}`}}>
                        <div className="font-medium mb-1" style={{color:TEXT}}>{m.nom}</div>
                        <div style={{color:MUTED}}>T° {m.temp} · {m.temps} · {m.shores} shores</div>
                        <div style={{color:MUTED}}>{m.usage}</div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Notes */}
              <div className="rounded-xl p-4" style={{background:WHITE,border:`1px solid ${BORDER}`}}>
                <label className="text-[11px] font-mono block mb-2" style={{color:MUTED}}>Notes du praticien</label>
                <textarea value={notes} onChange={e=>setNotes(e.target.value)} rows={3}
                  placeholder="Observations cliniques, chaussure préconisée, recommandations spécifiques..."
                  className="w-full px-3 py-2 rounded-lg text-[11px] font-mono resize-none"
                  style={{background:BG,border:`1px solid ${BORDER}`,color:TEXT}}/>
              </div>

              <div className="flex justify-between">
                <button onClick={()=>setStep(3)} className="flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-mono"
                  style={{background:WHITE,border:`1px solid ${BORDER}`,color:MUTED}}>
                  <ArrowLeft className="w-4 h-4"/> Retour
                </button>
                <button onClick={()=>setStep(5)} className="flex items-center gap-2 px-6 py-2.5 rounded-xl font-display text-sm font-medium"
                  style={{background:INDIGO,color:"white"}}>
                  Export <ArrowRight className="w-4 h-4"/>
                </button>
              </div>
            </motion.div>
          )}

          {/* ══ ÉTAPE 5 — EXPORT ══ */}
          {step===5&&(
            <motion.div key="s5" initial={{opacity:0,x:20}} animate={{opacity:1,x:0}} exit={{opacity:0,x:-20}} className="space-y-4">
              <div className="rounded-xl p-6 flex gap-8 justify-center" style={{background:WHITE,border:`1px solid ${BORDER}`}}>
                <InsoleSVG elementIds={elementsG} side="gauche"/>
                <InsoleSVG elementIds={elementsD} side="droit"/>
              </div>

              <div className="rounded-xl p-4 grid grid-cols-2 md:grid-cols-4 gap-4" style={{background:WHITE,border:`1px solid ${BORDER}`}}>
                {[
                  {label:"Éléments G",value:`${elementsG.length} éléments`},
                  {label:"Éléments D",value:`${elementsD.length} éléments`},
                  {label:"Pathologies",value:`${patient.pathologies_selectionnees.length} retenues`},
                  {label:"Fabrication",value:{cnc:"CNC/CFAO",thermo:"Thermoformage","3dprint":"3D Print",moulage:"Moulage"}[fabMode]},
                ].map(({label,value})=>(
                  <div key={label} className="p-3 rounded-lg" style={{background:BG}}>
                    <div className="text-[10px] font-mono mb-1" style={{color:MUTED}}>{label}</div>
                    <div className="text-sm font-medium" style={{color:INDIGO}}>{value}</div>
                  </div>
                ))}
              </div>

              <div className="flex gap-3 flex-wrap">
                <button onClick={exportFiche}
                  className="flex items-center gap-2 px-5 py-2.5 rounded-xl font-display text-sm font-medium"
                  style={{background:INDIGO,color:"white"}}>
                  <FileText className="w-4 h-4"/> Exporter fiche complète (.txt)
                </button>
                <button onClick={()=>setShowFiche(true)}
                  className="flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-mono"
                  style={{background:WHITE,border:`1px solid ${BORDER}`,color:TEXT}}>
                  <Printer className="w-4 h-4"/> Aperçu fiche
                </button>
              </div>

              <button onClick={()=>setStep(4)} className="flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-mono"
                style={{background:WHITE,border:`1px solid ${BORDER}`,color:MUTED}}>
                <ArrowLeft className="w-4 h-4"/> Retour
              </button>

              <AnimatePresence>
                {showFiche&&(
                  <motion.div initial={{opacity:0}} animate={{opacity:1}} exit={{opacity:0}}
                    className="fixed inset-0 z-50 flex items-center justify-center p-4"
                    style={{background:"rgba(0,0,0,0.35)"}} onClick={()=>setShowFiche(false)}>
                    <motion.div initial={{scale:0.95}} animate={{scale:1}} exit={{scale:0.95}}
                      className="rounded-xl p-6 w-full max-w-3xl max-h-[85vh] overflow-y-auto"
                      style={{background:WHITE,border:`1px solid ${BORDER}`}} onClick={e=>e.stopPropagation()}>
                      <div className="flex items-center justify-between mb-4">
                        <span className="font-display text-sm font-medium" style={{color:TEXT}}>Aperçu fiche complète</span>
                        <button onClick={()=>setShowFiche(false)} className="text-[11px] font-mono" style={{color:MUTED}}>Fermer</button>
                      </div>
                      <pre className="text-[10px] font-mono whitespace-pre-wrap leading-relaxed" style={{color:"hsl(240 10% 20%)"}}>
                        {genFiche()}
                      </pre>
                    </motion.div>
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.div>
          )}

        </AnimatePresence>
      </main>
    </div>
  );
}
