# BioLens — Conformité & Sécurité (note de cadrage)

> ⚠️ **Ce document n'est pas un avis juridique.** C'est une note de cadrage pour
> préparer la discussion avec un consultant affaires réglementaires / DPO. Rien
> ici ne vaut validation officielle.

Dernière mise à jour : 2026-06-29.

---

## 1. Statut réglementaire (dispositif médical logiciel)

**Le risque** : un logiciel qui **conçoit une orthèse plantaire** (dispositif sur
mesure) et qui **propose des paramètres cliniques** (densités, corrections,
relief) peut être qualifié de **logiciel dispositif médical (MDSW)** au sens du
**règlement (UE) 2017/745 (MDR)**.

Points qui font basculer dans le médical :
- revendiquer une **finalité diagnostique ou thérapeutique** ;
- **décider automatiquement** la correction à la place du praticien.

**Positionnement recommandé (pour limiter la classe / les obligations)** :
- BioLens = **outil d'aide à la conception et à la décision**, **sous la
  responsabilité du praticien** (podologue) qui valide chaque paramètre.
- Ne **jamais** présenter les sorties comme un diagnostic ou une prescription
  automatique. ✅ Les disclaimers ajoutés vont dans ce sens.
- La **semelle sur mesure** reste un dispositif fabriqué sous la responsabilité
  du professionnel (régime des dispositifs sur mesure).

**À faire avant toute mise sur le marché / vente à des tiers** :
- [ ] Faire **qualifier** le logiciel (MDSW ou non, classe) par un consultant.
- [ ] Rédiger une **notice d'utilisation** + **mentions** (finalité, limites,
      « ne remplace pas l'examen clinique »).
- [ ] **Traçabilité** : version du logiciel + du moteur de règles sur chaque
      sortie (devis/STL/spec). (Partiellement là : la spec horodate.)
- [ ] Vérifier les obligations **fabricant** si tu vends le logiciel.

---

## 2. Données de santé (RGPD / HDS)

### État actuel
| Donnée | Où | Chiffré ? |
|---|---|---|
| Identité patient (nom, ddn, tel…) | `localStorage` (`biolens_patients`) | ❌ en clair |
| Scans / ordonnances (images base64) | `localStorage` (`biolens_scans`) | ❌ en clair |
| Consultations ortho (bilan, semelles) | backend SQLite (`ortho_consultations`) | ❌ (fichier local) |
| Patients facturation | backend SQLite (`patients`) | ❌ (fichier local) |
| Journal d'accès RGPD | backend SQLite (`audit_logs`) | ✅ tracé (purge > 3 ans) |

**Protections déjà en place** : verrou PIN (AppLock), token applicatif sur l'API,
CORS restreint, journal d'audit, export/anonymisation patient (routes RGPD).

### Risques
- **localStorage en clair** : lisible via les devtools ou un accès au profil
  navigateur → noms de patients exposés.
- Pas de **chiffrement au repos** applicatif (on dépend de FileVault/OS).
- Pas d'**hébergement HDS** (non requis tant que tout est **local**, le devient
  si un jour les données partent vers un serveur distant).

### Plan recommandé (par ordre)
1. **Court terme (sûr)** : exiger **FileVault** (chiffrement disque macOS) +
   garder le **PIN AppLock** actif. Documenter la durée de conservation
   (20 ans après dernier soin) et les droits patients.
2. **Chiffrement au repos applicatif** — le faire **proprement** :
   - clé stockée dans le **trousseau de l'OS via Tauri** (`keyring`), **pas**
     dans le localStorage ;
   - chiffrement **AES-GCM** (Web Crypto) → impose de passer l'accès au stockage
     en **asynchrone** (refactor des appels `localPatients`/`localScans`).
   - ⚠️ **Ne pas** chiffrer avec une clé stockée à côté des données : ce serait
     une **sécurité de façade**.
3. **Cible** : identité patient **100 % backend** (SQLite chiffré / SQLCipher),
   le frontend ne gardant qu'un cache non sensible. Plus propre, plus vendable.
4. Si un jour **cloud** : **hébergeur certifié HDS** obligatoire (données de
   santé en France).

---

## 3. Checklist « avant de vendre à un confrère »
- [ ] Qualification réglementaire (§1) faite.
- [ ] Chiffrement au repos réel (§2.2 ou 2.3) en place.
- [ ] Paramètres cliniques **validés** par des podologues sur cas réels.
- [ ] Notice + mentions + traçabilité de version.
- [ ] Paiement réel (Stripe) + entitlement vérifié **côté serveur**.
- [ ] CGU / contrat + responsabilité / assurance.
