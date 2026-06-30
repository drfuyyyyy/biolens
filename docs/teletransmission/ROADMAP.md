# Télétransmission SESAM-Vitale dans BioLens — Feuille de route

> Objectif : intégrer la **vraie télétransmission** des FSE (Feuilles de Soins
> Électroniques) à l'Assurance Maladie **dans BioLens**, en obtenant notre
> **propre agrément CNDA**. Projet long (plusieurs mois), mené proprement.

Praticien : pédicure-podologue, **collaborateur libéral**, sur **Mac**, e-CPS activée.
Contrainte qualité : viser **100 % de réussite aux jeux d'essai CNDA**.
Contrainte coût : **zéro abonnement**. Seul coût accepté = lecteur de carte (une fois).

---

## Le principe : 3 portes à franchir

| Porte | Quoi | État |
|---|---|---|
| 1 — Identité | S'authentifier / signer (e-CPS) | ✅ acquise (e-CPS) |
| 2 — Logiciel autorisé | Agrément CNDA de BioLens | ⏳ à obtenir |
| 3 — Feu vert caisse | Validation avec une caisse pilote | ⏳ plus tard |

## Dépendances obligatoires (incontournables, par conception de l'État)

- **GIE SESAM-Vitale** : fournit le cahier des charges + les cartes de test.
- **CNDA** : valide et agrée le logiciel.
- **ANS** : e-CPS, ProSantéConnect.
- **Composants officiels** : lecture carte + sécurité (on ne les code pas nous-mêmes).
- **Matériel** : lecteur de carte Vitale PC/SC (~50–100 €, une fois).

---

## Phases

### Phase 0 — Cadrage  ✅ (en cours)
- [x] Décision : faire notre propre agrément (longue route)
- [x] Feuille de route écrite (ce document)
- [ ] Lecteur de carte Vitale PC/SC commandé

### Phase 1 — Récupérer les outils officiels  → **TOI** (gratuit, semaines)
- [ ] S'inscrire à l'**Espace Concepteurs / Industriels du GIE SESAM-Vitale**
- [ ] Récupérer le **Cahier des Charges SESAM-Vitale** (format des FSE)
- [ ] Récupérer le **jeu de cartes de test** (CPS de test + Vitale de test)
- [ ] Demander un **client ProSantéConnect — Bac à Sable** (auprès de l'ANS)
      → redirect : `http://localhost:8000/auth/callback`, scope `openid`

### Phase 2 — Développement  → **MOI** (code, mois)
- [ ] Auth e-CPS réelle (ProSantéConnect BAS) — remplace le mock
- [ ] Interfaces propres des connecteurs (INSi, ADRi, moteur FSE)
- [ ] Lecture Carte Vitale + CPS via le composant officiel
- [ ] **Moteur FSE** conforme au cahier des charges
- [ ] Gestion des retours (ARL / Noémie)
- [ ] Suite de tests rejouant les **jeux d'essai CNDA**

### Phase 3 — Agrément CNDA  → **TOI + MOI** (mois)
- [ ] Constituer le dossier
- [ ] Passer les jeux d'essai → corriger jusqu'à **100 %**
- [ ] Obtenir l'agrément

### Phase 4 — Mise en production
- [ ] Validation avec une caisse pilote
- [ ] Première vraie télétransmission ✅

### Phase 5 — Maintenance (à vie)
- [ ] Re-valider à chaque évolution annuelle des spécifications

---

## Qui fait quoi

- **Claude (code)** : tout ce qui est codable — auth réelle, connecteurs, moteur
  FSE, tests. Ne peut pas : obtenir l'agrément, fournir les composants officiels.
- **Toi (démarches)** : inscriptions GIE/ANS, kit + cartes de test, lecteur,
  dossier d'agrément, lien avec la caisse.

## Bloquant actuel

⛔ Le **moteur FSE** ne peut pas être codé correctement **sans le cahier des
charges officiel** (Phase 1). → La prochaine action décisive est **ton inscription
au GIE SESAM-Vitale**.
