from datetime import datetime

from sqlalchemy import Boolean, Column, Date, DateTime, Float, ForeignKey, Integer, JSON, String, Text, UniqueConstraint
from sqlalchemy.orm import relationship

from database import Base


class Patient(Base):
    __tablename__ = "patients"

    id = Column(Integer, primary_key=True, index=True)
    nir = Column(String(15), nullable=True, index=True)
    nir_certifie = Column(Boolean, default=False, nullable=False)
    nom = Column(String, nullable=False, index=True)
    nom_naissance = Column(String, nullable=True)
    prenom = Column(String, default="", nullable=False)
    date_naissance = Column(Date, nullable=True)
    sexe = Column(String(1), nullable=True)
    droits_am = Column(JSON, nullable=True)
    droits_maj_le = Column(DateTime, nullable=True)
    exo_ald = Column(Boolean, default=False, nullable=False)
    code_exo = Column(String(3), nullable=True)
    css_cmu = Column(Boolean, default=False, nullable=False)
    diabetique = Column(Boolean, default=False, nullable=False)
    mutuelle_nom = Column(String, nullable=True)
    mutuelle_ref = Column(String, nullable=True)
    tel = Column(String, default="", nullable=False)
    telephone = Column(String, nullable=True)
    email = Column(String, nullable=True)
    adresse = Column(String, default="", nullable=False)
    code_postal = Column(String(5), nullable=True)
    code_acces = Column(String, default="", nullable=False)
    ville = Column(String, default="", nullable=False)
    lieu = Column(String, nullable=False)
    lieu_soin = Column(String, default="cabinet", nullable=False)
    acte = Column(String, nullable=False)
    is_confrere = Column(Boolean, default=False, nullable=False)
    prescripteur = Column(String, nullable=True)
    actif = Column(Boolean, default=True, nullable=False, index=True)
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow, nullable=False)

    soins = relationship("Soin", back_populates="patient")


class Session(Base):
    __tablename__ = "sessions"

    id = Column(Integer, primary_key=True, index=True)
    date = Column(Date, unique=True, nullable=False, index=True)
    notes = Column(Text, default="", nullable=False)
    cloturee = Column(Boolean, default=False, nullable=False)
    cloturee_le = Column(DateTime, nullable=True)
    recap = Column(Text, default="", nullable=False)

    soins = relationship(
        "Soin",
        back_populates="session",
        cascade="all, delete-orphan",
        order_by="Soin.ordre",
    )


class Praticien(Base):
    __tablename__ = "praticiens"

    id = Column(Integer, primary_key=True, index=True)
    nom = Column(String, nullable=False)
    prenom = Column(String, nullable=False)
    numero_adeli = Column(String(9), unique=True, nullable=False)
    numero_rpps = Column(String(11), nullable=True)
    iban = Column(String(34), nullable=True)
    email = Column(String, nullable=True)
    telephone = Column(String, nullable=True)
    psc_access_token = Column(Text, nullable=True)
    psc_refresh_token = Column(Text, nullable=True)
    psc_token_expiry = Column(DateTime, nullable=True)
    santeos_client_id = Column(String, nullable=True)
    santeos_client_secret = Column(String, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)


class SessionSoins(Base):
    __tablename__ = "sessions_soins"

    id = Column(Integer, primary_key=True, index=True)
    date = Column(Date, nullable=False, index=True)
    praticien_id = Column(Integer, ForeignKey("praticiens.id"), nullable=True)
    notes = Column(Text, default="", nullable=False)
    cloturee = Column(Boolean, default=False, nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)

    praticien = relationship("Praticien")

    __table_args__ = (
        UniqueConstraint("date", "praticien_id", name="uq_session_date_praticien"),
    )


class Soin(Base):
    __tablename__ = "soins"

    id = Column(Integer, primary_key=True, index=True)
    session_id = Column(Integer, ForeignKey("sessions.id"), nullable=False, index=True)
    patient_id = Column(Integer, ForeignKey("patients.id"), nullable=False, index=True)
    praticien_id = Column(Integer, ForeignKey("praticiens.id"), nullable=True, index=True)
    code_acte = Column(String(10), default="SP", nullable=False)
    libelle_acte = Column(String, nullable=True)
    quantite = Column(Integer, default=1, nullable=False)
    statut = Column(String, default="todo", nullable=False)
    certif = Column(Boolean, default=False, nullable=False)
    type_prescripteur = Column(String, nullable=True)
    tiers_payant_am = Column(Boolean, default=False, nullable=False)
    tiers_payant_mutuelle = Column(Boolean, default=False, nullable=False)
    montant_total = Column(Float, default=30.0, nullable=False)
    montant_am = Column(Float, nullable=True)
    montant_mutuelle = Column(Float, nullable=True)
    montant_patient = Column(Float, nullable=True)
    paye = Column(Boolean, default=False, nullable=False)
    mode_paiement = Column(String, nullable=True)
    date_paiement = Column(DateTime, nullable=True)
    reference_paiement = Column(String, nullable=True)
    montant = Column(Float, default=30.0, nullable=False)
    fse_generee = Column(Boolean, default=False, nullable=False)
    fse_transmise = Column(Boolean, default=False, nullable=False)
    fse_acceptee = Column(Boolean, nullable=True)
    fse_id_concentrateur = Column(String, nullable=True)
    fse_date_transmission = Column(DateTime, nullable=True)
    fse_retour_noemie = Column(JSON, nullable=True)
    roc_statut = Column(String, nullable=True)
    semelle_id = Column(Integer, nullable=True)
    note = Column(Text, default="", nullable=False)
    ordre = Column(Integer, default=0, nullable=False)
    heure = Column(String, default="", nullable=False)
    periode = Column(String, default="", nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow, nullable=False)

    session = relationship("Session", back_populates="soins")
    patient = relationship("Patient", back_populates="soins")
    praticien = relationship("Praticien")
    corrections = relationship(
        "Correction",
        back_populates="soin",
        cascade="all, delete-orphan",
        order_by="Correction.corrige_le",
    )


class Correction(Base):
    __tablename__ = "corrections"

    id = Column(Integer, primary_key=True, index=True)
    soin_id = Column(Integer, ForeignKey("soins.id"), nullable=False, index=True)
    champ = Column(String, nullable=False, index=True)
    ancienne_val = Column(String, nullable=True)
    nouvelle_val = Column(String, nullable=True)
    motif = Column(Text, default="", nullable=False)
    auteur = Column(String, default="praticien", nullable=False)
    corrige_le = Column(DateTime, default=datetime.utcnow, nullable=False, index=True)

    soin = relationship("Soin", back_populates="corrections")


class AuditLog(Base):
    __tablename__ = "audit_logs"

    id = Column(String, primary_key=True)
    timestamp = Column(DateTime, default=datetime.utcnow, nullable=False, index=True)
    user_id = Column(String, default="user_local", nullable=False)
    user_name = Column(String, default="Praticien", nullable=False)
    action_type = Column(String, nullable=False, index=True)
    entity_type = Column(String, nullable=False, index=True)
    entity_id = Column(String, nullable=False)
    entity_label = Column(String, default="", nullable=False)
    machine_id = Column(String, default="mac_local", nullable=False)
    metadata_json = Column(Text, default="{}", nullable=False)


class ProcessingRegistry(Base):
    __tablename__ = "processing_registry"

    id = Column(Integer, primary_key=True, index=True)
    finalite = Column(String, nullable=False)
    donnees = Column(Text, nullable=False)
    personnes_concernees = Column(String, nullable=False)
    destinataires = Column(Text, nullable=False)
    conservation = Column(String, nullable=False)
    securite = Column(Text, nullable=False)


class Prescription(Base):
    __tablename__ = "prescriptions"

    id = Column(String, primary_key=True)
    patient_id = Column(Integer, ForeignKey("patients.id"), nullable=True, index=True)
    patient_name = Column(String, nullable=True)  # nom affiché (patient local du dossier)
    prescribed_at = Column(Date, nullable=True)
    scanned_at = Column(DateTime, default=datetime.utcnow, nullable=False)
    prescriber_name = Column(String, nullable=True)
    prescriber_rpps = Column(String, nullable=True)
    prescriber_adeli = Column(String, nullable=True)
    care_type = Column(String, nullable=True)
    sessions_prescribed = Column(Integer, default=0, nullable=False)
    sessions_completed = Column(Integer, default=0, nullable=False)
    status = Column(String, default="active", nullable=False, index=True)
    expires_at = Column(Date, nullable=True)
    image_path = Column(String, nullable=True)
    ocr_confidence = Column(Float, nullable=True)
    ocr_raw_text = Column(Text, nullable=True)
    ocr_fields_json = Column(Text, nullable=True)

    patient = relationship("Patient")


class Expense(Base):
    __tablename__ = "expenses"

    id = Column(String, primary_key=True)
    date = Column(Date, nullable=False, index=True)
    amount = Column(Float, nullable=False)
    vendor = Column(String, nullable=True)
    category_id = Column(String, nullable=True, index=True)
    description = Column(Text, nullable=True)
    payment_method = Column(String, nullable=True)
    is_reconciled = Column(Boolean, default=False, nullable=False)
    bank_transaction_id = Column(String, nullable=True)
    receipt_file_path = Column(String, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)
    created_by = Column(String, default="user_local", nullable=False)


class Immobilisation(Base):
    """Bien immobilisé (matériel > 500 € HT) amorti sur plusieurs années."""
    __tablename__ = "immobilisations"

    id = Column(String, primary_key=True)
    designation = Column(String, nullable=False)
    date_acquisition = Column(Date, nullable=False, index=True)
    montant = Column(Float, nullable=False)          # valeur d'acquisition
    duree_annees = Column(Integer, nullable=False)   # durée d'amortissement (années)
    categorie = Column(String, nullable=True)        # type de bien (matériel médical, informatique…)
    note = Column(Text, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)


class ForumPost(Base):
    __tablename__ = "forum_posts"

    id = Column(Integer, primary_key=True, index=True)
    author = Column(String, nullable=False)
    category = Column(String, nullable=False, index=True)  # aide-faq | astuces | actus | discussion
    title = Column(String, nullable=False)
    content = Column(Text, nullable=False)
    image_path = Column(String, nullable=True)
    video_path = Column(String, nullable=True)
    is_reel = Column(Boolean, default=False, nullable=False, index=True)
    tags = Column(String, default="", nullable=False)
    likes_count = Column(Integer, default=0, nullable=False)
    replies_count = Column(Integer, default=0, nullable=False)
    pinned = Column(Boolean, default=False, nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False, index=True)

    replies = relationship("ForumReply", back_populates="post", cascade="all, delete-orphan",
                           order_by="ForumReply.created_at")


class ForumReply(Base):
    __tablename__ = "forum_replies"

    id = Column(Integer, primary_key=True, index=True)
    post_id = Column(Integer, ForeignKey("forum_posts.id"), nullable=False, index=True)
    author = Column(String, nullable=False)
    content = Column(Text, nullable=False)
    likes_count = Column(Integer, default=0, nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)

    post = relationship("ForumPost", back_populates="replies")


class ForumLike(Base):
    __tablename__ = "forum_likes"

    id = Column(Integer, primary_key=True, index=True)
    author = Column(String, nullable=False)
    post_id = Column(Integer, ForeignKey("forum_posts.id"), nullable=True, index=True)
    reply_id = Column(Integer, ForeignKey("forum_replies.id"), nullable=True, index=True)
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)

    __table_args__ = (
        UniqueConstraint("author", "post_id", name="uq_like_post"),
        UniqueConstraint("author", "reply_id", name="uq_like_reply"),
    )


class ExternalReel(Base):
    __tablename__ = "external_reels"

    id = Column(Integer, primary_key=True, index=True)
    url = Column(String, nullable=False, unique=True)
    platform = Column(String, nullable=False)   # youtube | tiktok
    title = Column(String, nullable=True)
    thumbnail = Column(String, nullable=True)
    author = Column(String, nullable=True)
    embed_html = Column(Text, nullable=True)
    added_by = Column(String, default="user_local", nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)


class TokenEvent(Base):
    __tablename__ = "token_events"

    id = Column(String, primary_key=True)
    user_id = Column(String, default="user_local", nullable=False, index=True)
    event_type = Column(String, nullable=False, index=True)  # earn / spend / withdraw
    delta = Column(Integer, nullable=False)                  # positif = gain, négatif = dépense
    balance_after = Column(Integer, nullable=False)
    description = Column(String, nullable=False)
    tx_hash = Column(String, nullable=True)                  # hash Polygon si retrait on-chain
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False, index=True)


# ── Cas cliniques (forum "Cas du Jour" + Lattice) ────────────────────────────

class ClinicalCase(Base):
    __tablename__ = "clinical_cases"

    id = Column(String, primary_key=True)
    author = Column(String, nullable=False)
    title = Column(String, nullable=False)
    prompt = Column(Text, nullable=False)            # la question posée
    options_json = Column(Text, nullable=False)      # JSON: liste de propositions
    correct_index = Column(Integer, nullable=False)  # index de la bonne réponse
    explanation = Column(Text, nullable=True)         # révélation : ce que le praticien a fait
    image_path = Column(String, nullable=True)
    category = Column(String, nullable=True)          # spécialité (diabetique, sport, pediatrie…)
    related_json = Column(Text, nullable=True)        # JSON: ids des cas reliés (lattice)
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False, index=True)


class CaseVote(Base):
    __tablename__ = "case_votes"

    id = Column(String, primary_key=True)
    case_id = Column(String, ForeignKey("clinical_cases.id"), nullable=False, index=True)
    author = Column(String, nullable=False)
    option_index = Column(Integer, nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)

    __table_args__ = (
        UniqueConstraint("case_id", "author", name="uq_vote_case_author"),
    )


# ── BioLens v2 — Atelier orthèses (dossiers patients + conception) ────────────
# Stockage serveur (SQLite) des dossiers de conception de semelles, en
# remplacement du localStorage (fragile, non chiffré, limité à ~5 Mo). L'id est
# l'UUID généré côté frontend (crypto.randomUUID) pour une synchro idempotente.

class OrthoPatient(Base):
    __tablename__ = "ortho_patients"

    id = Column(String, primary_key=True)            # UUID frontend
    nom = Column(String, default="", nullable=False, index=True)
    prenom = Column(String, default="", nullable=False)
    age = Column(Integer, nullable=True)
    telephone = Column(String, default="", nullable=False)
    pointure = Column(Integer, nullable=True)
    poids = Column(Integer, nullable=True)
    taille = Column(Integer, nullable=True)
    activite = Column(String, nullable=True)
    actif = Column(Boolean, default=True, nullable=False, index=True)
    date_creation = Column(DateTime, default=datetime.utcnow, nullable=False)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow, nullable=False)

    consultations = relationship(
        "OrthoConsultation",
        back_populates="patient",
        cascade="all, delete-orphan",
        order_by="OrthoConsultation.date",
    )


class OrthoConsultation(Base):
    __tablename__ = "ortho_consultations"

    id = Column(String, primary_key=True)            # UUID frontend
    patient_id = Column(String, ForeignKey("ortho_patients.id"), nullable=False, index=True)
    date = Column(DateTime, default=datetime.utcnow, nullable=False)
    # Données cliniques volumineuses (bilan, semelles G/D, empreinte avec images
    # base64, état du workflow) sérialisées en JSON — pas de quota localStorage.
    payload_json = Column(Text, default="{}", nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow, nullable=False)

    patient = relationship("OrthoPatient", back_populates="consultations")


class FabricationOrder(Base):
    """Devis / commande de fabrication d'une paire de semelles (pont monétaire)."""
    __tablename__ = "fabrication_orders"

    id = Column(String, primary_key=True)
    ortho_patient_id = Column(String, ForeignKey("ortho_patients.id"), nullable=True, index=True)
    consultation_id = Column(String, ForeignKey("ortho_consultations.id"), nullable=True, index=True)
    patient_label = Column(String, default="", nullable=False)
    cote = Column(String, default="paire", nullable=False)          # gauche | droit | paire
    mode_fabrication = Column(String, default="impression_3d", nullable=False)
    statut = Column(String, default="devis", nullable=False, index=True)  # devis|commande|fabrication|livre|annule
    prix = Column(Float, default=0.0, nullable=False)               # prix proposé au patient (€)
    cout_matiere = Column(Float, default=0.0, nullable=False)       # coût estimé (€)
    nb_elements = Column(Integer, default=0, nullable=False)
    details_json = Column(Text, default="{}", nullable=False)       # résumé de la semelle
    note = Column(Text, default="", nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False, index=True)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow, nullable=False)


class Paiement(Base):
    """Trace d'un paiement de déblocage de paire (Stripe ou simulation)."""
    __tablename__ = "paiements"

    id = Column(String, primary_key=True)
    consultation_id = Column(String, nullable=True, index=True)
    montant = Column(Float, nullable=False)
    devise = Column(String, default="eur", nullable=False)
    mode = Column(String, default="simulation", nullable=False)   # simulation | stripe
    statut = Column(String, default="cree", nullable=False)        # cree | paye | echoue
    stripe_session_id = Column(String, nullable=True, index=True)
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False, index=True)
