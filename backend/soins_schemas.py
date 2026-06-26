from datetime import date, datetime
from typing import Optional

from pydantic import BaseModel, ConfigDict


class PatientBase(BaseModel):
    nir: Optional[str] = None
    nir_certifie: bool = False
    nom: str
    nom_naissance: Optional[str] = None
    prenom: str = ""
    date_naissance: Optional[date] = None
    sexe: Optional[str] = None
    exo_ald: bool = False
    code_exo: Optional[str] = None
    css_cmu: bool = False
    diabetique: bool = False
    mutuelle_nom: Optional[str] = None
    mutuelle_ref: Optional[str] = None
    tel: str = ""
    telephone: Optional[str] = None
    email: Optional[str] = None
    adresse: str = ""
    code_postal: Optional[str] = None
    code_acces: str = ""
    ville: str = ""
    lieu_soin: str = "cabinet"
    lieu: str
    acte: str
    is_confrere: bool = False
    prescripteur: Optional[str] = None


class PatientCreate(PatientBase):
    pass


class PatientUpdate(BaseModel):
    nir: Optional[str] = None
    nir_certifie: Optional[bool] = None
    nom: Optional[str] = None
    nom_naissance: Optional[str] = None
    prenom: Optional[str] = None
    date_naissance: Optional[date] = None
    sexe: Optional[str] = None
    exo_ald: Optional[bool] = None
    code_exo: Optional[str] = None
    css_cmu: Optional[bool] = None
    diabetique: Optional[bool] = None
    mutuelle_nom: Optional[str] = None
    mutuelle_ref: Optional[str] = None
    tel: Optional[str] = None
    telephone: Optional[str] = None
    email: Optional[str] = None
    adresse: Optional[str] = None
    code_postal: Optional[str] = None
    code_acces: Optional[str] = None
    ville: Optional[str] = None
    lieu_soin: Optional[str] = None
    lieu: Optional[str] = None
    acte: Optional[str] = None
    is_confrere: Optional[bool] = None
    prescripteur: Optional[str] = None
    actif: Optional[bool] = None


class PatientRead(PatientBase):
    model_config = ConfigDict(from_attributes=True)

    id: int
    actif: bool


class SessionBase(BaseModel):
    date: date
    notes: str = ""


class SessionCreate(SessionBase):
    pass


class SessionRead(SessionBase):
    model_config = ConfigDict(from_attributes=True)

    id: int


class SessionSummary(SessionRead):
    total_encaisse: float
    total_impaye: float
    total_retrocession: float = 0.0
    retrocession_par_site: dict[str, float] = {}
    encaisse_par_mode: dict[str, float] = {}
    nb_soins: int
    nb_soins_faits: int
    nb_absents: int
    nb_annules: int
    cloturee: bool = False
    cloturee_le: Optional[datetime] = None
    recap: str = ""


class SessionCloture(BaseModel):
    recap: str = ""


class SoinBase(BaseModel):
    patient_id: int
    praticien_id: Optional[int] = None
    code_acte: str = "SP"
    libelle_acte: Optional[str] = None
    quantite: int = 1
    statut: str = "todo"
    certif: bool = False
    type_prescripteur: Optional[str] = None
    tiers_payant_am: bool = False
    tiers_payant_mutuelle: bool = False
    montant_total: float = 30.0
    montant_am: Optional[float] = None
    montant_mutuelle: Optional[float] = None
    montant_patient: Optional[float] = None
    paye: bool = False
    mode_paiement: Optional[str] = None
    date_paiement: Optional[datetime] = None
    reference_paiement: Optional[str] = None
    montant: float = 30.0
    note: str = ""
    ordre: int = 0
    heure: str = ""
    periode: str = ""


class SoinCreate(SoinBase):
    pass


class SoinUpdate(BaseModel):
    patient_id: Optional[int] = None
    praticien_id: Optional[int] = None
    code_acte: Optional[str] = None
    libelle_acte: Optional[str] = None
    quantite: Optional[int] = None
    statut: Optional[str] = None
    certif: Optional[bool] = None
    type_prescripteur: Optional[str] = None
    tiers_payant_am: Optional[bool] = None
    tiers_payant_mutuelle: Optional[bool] = None
    montant_total: Optional[float] = None
    montant_am: Optional[float] = None
    montant_mutuelle: Optional[float] = None
    montant_patient: Optional[float] = None
    paye: Optional[bool] = None
    mode_paiement: Optional[str] = None
    date_paiement: Optional[datetime] = None
    reference_paiement: Optional[str] = None
    montant: Optional[float] = None
    note: Optional[str] = None
    ordre: Optional[int] = None
    heure: Optional[str] = None
    periode: Optional[str] = None
    motif_correction: Optional[str] = None


class SoinRead(SoinBase):
    model_config = ConfigDict(from_attributes=True)

    id: int
    session_id: int
    fse_generee: bool = False
    fse_transmise: bool = False
    fse_acceptee: Optional[bool] = None
    fse_id_concentrateur: Optional[str] = None
    fse_date_transmission: Optional[datetime] = None
    roc_statut: Optional[str] = None
    semelle_id: Optional[int] = None
    created_at: datetime
    updated_at: datetime
    patient: PatientRead


class PatientHistoriqueItem(BaseModel):
    date: date
    statut: str
    montant: float
    mode_paiement: Optional[str] = None
    certif: bool = False
    note: str = ""
    lieu: str
    acte: str


class PatientLookupLocalCreate(BaseModel):
    nir: Optional[str] = None
    nom: Optional[str] = None
    prenom: Optional[str] = None


class PatientLookupLocalRead(BaseModel):
    found: bool
    score: float = 0.0
    reason: str = ""
    patient: Optional[PatientRead] = None
    historique: list[PatientHistoriqueItem] = []
    suggested_lieu: str = "cabinet"


class SessionPrepareResult(BaseModel):
    created: int
    skipped: int
    soins: list[SoinRead]


class ComptaPeriode(BaseModel):
    from_: date
    to: date


class ComptaJour(BaseModel):
    date: date
    encaisse: float
    impaye: float
    retrocession: float = 0.0
    soins: int
    absents: int
    annules: int


class ComptaResume(BaseModel):
    periode: dict[str, date]
    total_encaisse: float
    total_impaye: float
    total_retrocession: float = 0.0
    retrocession_par_site: dict[str, float] = {}
    nb_soins_faits: int
    nb_absents: int
    nb_annules: int
    par_mode: dict[str, float]
    par_lieu: dict[str, float]
    par_jour: list[ComptaJour]


class CorrectionCreate(BaseModel):
    soin_id: int
    champ: str
    ancienne_val: Optional[str] = None
    nouvelle_val: Optional[str] = None
    motif: str
    auteur: str = "praticien"


class CorrectionRead(CorrectionCreate):
    model_config = ConfigDict(from_attributes=True)

    id: int
    corrige_le: datetime


class FacturationWorkflowLocalCreate(BaseModel):
    nir: str
    nom: str
    prenom: str
    lieu_soin: str = "cabinet"
    date_soin: Optional[date] = None
    patient_id: Optional[int] = None


class FacturationWorkflowLocalRead(BaseModel):
    patient: PatientRead
    soin: SoinRead
    praticien: dict[str, Optional[str]]
    fse: dict
    patient_created: bool
    soin_created: bool
    workflow: dict[str, str]


class FacturationConnecteursRead(BaseModel):
    psc: dict[str, str]
    insi: dict[str, str]
    adri: dict[str, str]
    santeos: dict[str, str]


class SoinAnnulation(BaseModel):
    motif: str


class SoinNoemieMock(BaseModel):
    accepte: bool
    motif: str = ""


class SoinFacturationUpdate(BaseModel):
    statut: Optional[str] = None
    paye: Optional[bool] = None
    mode_paiement: Optional[str] = None
    montant_total: Optional[float] = None
    montant_patient: Optional[float] = None
    lieu_soin: Optional[str] = None
    note: Optional[str] = None
    motif_correction: Optional[str] = None
