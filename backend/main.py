from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from starlette.middleware.base import BaseHTTPMiddleware
from pydantic import BaseModel
from dotenv import load_dotenv
from typing import Optional
from pathlib import Path
import anthropic
import os
import json

from normes_cliniques import NORMES, interpreter_mesure
from compensations import analyser_compensations, generer_recommandations
from soins_routes import router as soins_router
from psc.router import router as psc_router
from sms_routes import router as sms_router
from summary_routes import router as summary_router
from rgpd_routes import router as rgpd_router
from prescriptions_routes import router as prescriptions_router
from accounting_routes import router as accounting_router
from token_routes import router as token_router
from forum_routes import router as forum_router
from external_content_routes import router as external_router
from cases_routes import router as cases_router
from app_auth import app_token_guard

import uuid
import socket
from datetime import datetime, timedelta
from collections import OrderedDict

BASE_DIR = Path(__file__).resolve().parent
load_dotenv(BASE_DIR.parent / ".env")
load_dotenv(BASE_DIR / ".env")

app = FastAPI()


@app.on_event("startup")
def create_new_tables():
    """Crée les nouvelles tables (audit_logs, prescriptions, expenses, etc.) sans toucher aux tables existantes."""
    from database import engine
    import models
    models.Base.metadata.create_all(bind=engine)

# ── Sécurité : protection par token applicatif + CORS restreint ───────────────
# Ordre important : on ajoute d'abord la protection (couche interne), puis le
# CORS (couche externe) afin que les réponses 401 reçoivent les en-têtes CORS et
# que les préflights soient traités avant la vérification du token.
app.add_middleware(BaseHTTPMiddleware, dispatch=app_token_guard)

# Origines autorisées : postes locaux (localhost / 127.0.0.1), réseau local du
# cabinet (pour le scan mobile : 192.168.x.x, 10.x.x.x, 172.16-31.x.x) et la
# webview Tauri. Surchargeable via ALLOWED_ORIGINS (séparées par des virgules).
_CORS_ORIGIN_REGEX = (
    r"^(https?://("
    r"localhost|127\.0\.0\.1|"
    r"192\.168(\.\d{1,3}){2}|"
    r"10(\.\d{1,3}){3}|"
    r"172\.(1[6-9]|2\d|3[01])(\.\d{1,3}){2}"
    r")(:\d+)?|tauri://localhost|https://tauri\.localhost)$"
)
_extra_origins = [
    o.strip() for o in os.getenv("ALLOWED_ORIGINS", "").split(",") if o.strip()
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=_extra_origins,
    allow_origin_regex=_CORS_ORIGIN_REGEX,
    allow_methods=["*"],
    allow_headers=["*"],
    allow_credentials=False,
)

app.include_router(soins_router)
app.include_router(psc_router)
app.include_router(sms_router)
app.include_router(summary_router)
app.include_router(rgpd_router)
app.include_router(prescriptions_router)
app.include_router(accounting_router)
app.include_router(token_router)
app.include_router(forum_router)
app.include_router(external_router)
app.include_router(cases_router)


# â”€â”€ MODÃˆLES DE DONNÃ‰ES â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

class AnalyseRequest(BaseModel):
    mesures: dict
    vue: str               # "front", "back" ou "side"
    taille_patient: Optional[float] = None
    age_patient: Optional[int] = None
    sport: Optional[str] = None


class RapportRequest(BaseModel):
    mesures_front: Optional[dict] = None
    mesures_back: Optional[dict] = None
    mesures_side: Optional[dict] = None
    taille_patient: Optional[float] = None
    age_patient: Optional[int] = None
    sport: Optional[str] = None
    plainte_principale: Optional[str] = None


# â”€â”€ ROUTES â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

# ── Sessions de scan mobile ────────────────────────────────────────────────────

_scan_sessions: OrderedDict = OrderedDict()

class ScanImageUpload(BaseModel):
    image: str  # data URL base64

@app.get("/local-ip")
def get_local_ip():
    s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
    try:
        s.connect(("8.8.8.8", 80))
        ip = s.getsockname()[0]
    except Exception:
        ip = "127.0.0.1"
    finally:
        s.close()
    return {"ip": ip}

@app.post("/scan-sessions")
def create_scan_session():
    cutoff = datetime.now() - timedelta(minutes=10)
    expired = [t for t, s in _scan_sessions.items() if s["created_at"] < cutoff]
    for t in expired:
        del _scan_sessions[t]
    while len(_scan_sessions) >= 50:
        _scan_sessions.popitem(last=False)
    token = str(uuid.uuid4())[:12]
    _scan_sessions[token] = {"image": None, "created_at": datetime.now()}
    return {"token": token}

@app.post("/scan-sessions/{token}/image")
def upload_scan_image(token: str, body: ScanImageUpload):
    if token not in _scan_sessions:
        raise HTTPException(status_code=404, detail="Session introuvable ou expiree")
    _scan_sessions[token]["image"] = body.image
    return {"ok": True}

@app.get("/scan-sessions/{token}")
def get_scan_session(token: str):
    if token not in _scan_sessions:
        raise HTTPException(status_code=404, detail="Session introuvable ou expiree")
    s = _scan_sessions[token]
    return {"token": token, "ready": s["image"] is not None, "image": s["image"]}

# ──────────────────────────────────────────────────────────────────────────────

@app.get("/")
def accueil():
    return {"message": "BioLens backend actif", "version": "2.0"}


@app.get("/normes")
def get_normes():
    """Retourne toutes les normes cliniques utilisÃ©es."""
    return {"normes": NORMES}


@app.post("/api/interpreter")
def interpreter_mesures(data: dict):
    """
    InterprÃ¨te un ensemble de mesures sans appeler l'IA.
    Utile pour un retour rapide cÃ´tÃ© frontend.
    """
    resultats = {}
    for nom, valeur in data.items():
        if isinstance(valeur, (int, float)):
            resultats[nom] = interpreter_mesure(nom, valeur)
    return {"interpretations": resultats}


@app.post("/api/analyse")
def analyser(data: AnalyseRequest):
    """
    Analyse une vue (face/dos/profil) et retourne une synthÃ¨se clinique IA.
    """
    client = anthropic.Anthropic(api_key=os.getenv("ANTHROPIC_API_KEY"))

    # 1. InterprÃ©ter les mesures avec nos normes cliniques
    interpretations = {}
    for nom, valeur in data.mesures.items():
        if isinstance(valeur, (int, float)):
            interpretations[nom] = interpreter_mesure(nom, valeur)

    # 2. Analyser les compensations
    analyse_comp = analyser_compensations(data.mesures)
    recommandations = generer_recommandations(analyse_comp)

    # 3. Construire le contexte patient
    contexte_patient = ""
    if data.taille_patient:
        contexte_patient += f"Taille : {data.taille_patient} cm. "
    if data.age_patient:
        contexte_patient += f"Ã‚ge : {data.age_patient} ans. "
    if data.sport:
        contexte_patient += f"ActivitÃ© sportive : {data.sport}. "

    # 4. Construire le prompt clinique enrichi
    prompt = f"""Tu es un podologue-orthÃ©siste clinicien expert en biomÃ©canique du pied et en posturologie.
Tu analyses des donnÃ©es issues d'un examen postural photographique assistÃ© par IA (MediaPipe Pose).

{'CONTEXTE PATIENT : ' + contexte_patient if contexte_patient else ''}

VUE ANALYSÃ‰E : {data.vue.upper()} ({'Vue de face' if data.vue == 'front' else 'Vue de dos' if data.vue == 'back' else 'Vue de profil'})

MESURES BRUTES :
{chr(10).join([f"  - {k} : {v}Â°" for k, v in data.mesures.items() if isinstance(v, (int, float))])}

INTERPRÃ‰TATIONS (basÃ©es sur normes Smekens, Goldcher, Perrier) :
{chr(10).join([f"  - {k} : {v.get('message', '')} [{v.get('statut', '')}]" for k, v in interpretations.items()])}

ANALYSE DES COMPENSATIONS (hiÃ©rarchie Avagnina) :
  Score de compensation : {analyse_comp['score_compensation']}/100
  StratÃ©gie posturale : {analyse_comp['strategie_posturale']['description']}
  Compensations dÃ©tectÃ©es ({analyse_comp['nombre_compensations']}) :
{chr(10).join([f"  - [Rang {c['rang']}] {c['zone']} : {c.get('chaine', c['message'])}" for c in analyse_comp['alertes_prioritaires'] + analyse_comp['compensations_detectees']])}

RECOMMANDATIONS PRÃ‰LIMINAIRES :
{chr(10).join([f"  [{r['priorite'].upper()}] {r['type']} : {r['texte']}" for r in recommandations])}

---
RÃ©dige une synthÃ¨se clinique structurÃ©e et professionnelle en franÃ§ais (250 mots maximum) comprenant :
1. Un rÃ©sumÃ© des trouvailles principales de cette vue
2. L'interprÃ©tation des compensations dans le contexte de la hiÃ©rarchie clinique (Ã©quin â†’ avant-pied â†’ arriÃ¨re-pied)
3. Les risques fonctionnels identifiÃ©s
4. Les orientations thÃ©rapeutiques prioritaires

Utilise un vocabulaire podologique prÃ©cis. Rappelle que cette analyse est un outil d'aide Ã  la dÃ©cision et ne remplace pas l'examen clinique direct."""

    message = client.messages.create(
        model="claude-sonnet-4-6",
        max_tokens=1200,
        messages=[{"role": "user", "content": prompt}]
    )

    return {
        "synthese": message.content[0].text,
        "interpretations": interpretations,
        "analyse_compensations": analyse_comp,
        "recommandations": recommandations,
        "score_compensation": analyse_comp["score_compensation"]
    }


@app.post("/api/rapport_complet")
def rapport_complet(data: RapportRequest):
    """
    GÃ©nÃ¨re un rapport clinique complet multi-vues.
    """
    client = anthropic.Anthropic(api_key=os.getenv("ANTHROPIC_API_KEY"))

    # Fusionner toutes les mesures disponibles
    toutes_mesures = {}
    if data.mesures_front:
        toutes_mesures.update(data.mesures_front)
    if data.mesures_back:
        toutes_mesures.update(data.mesures_back)
    if data.mesures_side:
        toutes_mesures.update(data.mesures_side)

    # Analyse globale
    analyse_globale = analyser_compensations(toutes_mesures)
    recommandations = generer_recommandations(analyse_globale)

    contexte = ""
    if data.taille_patient:
        contexte += f"Taille : {data.taille_patient} cm. "
    if data.age_patient:
        contexte += f"Ã‚ge : {data.age_patient} ans. "
    if data.sport:
        contexte += f"ActivitÃ© : {data.sport}. "
    if data.plainte_principale:
        contexte += f"Plainte principale : {data.plainte_principale}."

    prompt = f"""Tu es un podologue expert en biomÃ©canique et posturologie clinique.
Tu rÃ©diges un rapport clinique complet basÃ© sur un examen postural multi-vues assistÃ© par IA.

PATIENT : {contexte if contexte else 'Non renseignÃ©'}

ANALYSE GLOBALE MULTI-VUES :
  Score biomÃ©canique global : {analyse_globale['score_compensation']}/100
  {analyse_globale['interpretation_globale']}
  StratÃ©gie posturale : {analyse_globale['strategie_posturale']['description']} (probabilitÃ© : {int(analyse_globale['strategie_posturale']['probabilite']*100)}%)

COMPENSATIONS PAR ORDRE DE PRIORITÃ‰ (Avagnina) :
{chr(10).join([f"  [{c['rang']}] {c['zone']} â€” {c.get('chaine', c['message'])} [{c['severite']}]" for c in analyse_globale['alertes_prioritaires'] + analyse_globale['compensations_detectees']])}

RECOMMANDATIONS :
{chr(10).join([f"  [{r['priorite'].upper()}] {r['texte']}" for r in recommandations])}

---
RÃ©dige un rapport clinique complet et structurÃ© en franÃ§ais avec les sections suivantes :

## SYNTHÃˆSE EXÃ‰CUTIVE
(3-4 phrases rÃ©sumant les points clÃ©s)

## ANALYSE SEGMENTAIRE
(Pied et cheville / Genou / Bassin et rachis / Ã‰paules et cervical)

## CHAÃŽNES DE COMPENSATION
(Description des chaÃ®nes ascendantes et descendantes identifiÃ©es)

## RISQUES FONCTIONNELS
(Risques immÃ©diats et Ã  long terme)

## RECOMMANDATIONS THÃ‰RAPEUTIQUES
(OrthÃ¨ses / KinÃ©sithÃ©rapie / Examens complÃ©mentaires / Suivi)

Sois prÃ©cis, professionnel et basÃ© sur les donnÃ©es fournies.
Rappelle en fin de rapport que cet outil est une aide Ã  la dÃ©cision clinique."""

    message = client.messages.create(
        model="claude-sonnet-4-6",
        max_tokens=2000,
        messages=[{"role": "user", "content": prompt}]
    )

    return {
        "rapport": message.content[0].text,
        "analyse_globale": analyse_globale,
        "recommandations": recommandations,
        "score_global": analyse_globale["score_compensation"]
    }


import base64
from fastapi import HTTPException
from pydantic import BaseModel
from typing import Any, List, Dict, Optional
import os
import json
from groq import Groq

class VisionRequest(BaseModel):
    model: str
    max_tokens: int
    messages: List[Dict[str, Any]]

@app.post("/api/claude-vision")
async def claude_vision(req: VisionRequest):
    api_key = os.getenv("GROQ_API_KEY")
    if not api_key:
        raise HTTPException(status_code=500, detail="GROQ_API_KEY non definie")
    try:
        client = Groq(api_key=api_key)
        system_prompt = None
        user_message = None
        for msg in req.messages:
            if msg.get("role") == "user":
                user_message = msg
            if msg.get("role") == "system":
                system_prompt = msg.get("content", "")
        if not user_message:
            raise HTTPException(status_code=400, detail="Aucun message utilisateur")
        content = user_message.get("content", "")
        groq_content = []
        if isinstance(content, str):
            groq_content.append({"type": "text", "text": content})
        elif isinstance(content, list):
            for block in content:
                if block.get("type") == "text":
                    groq_content.append({"type": "text", "text": block.get("text", "")})
                elif block.get("type") == "image":
                    source = block.get("source", {})
                    if source.get("type") == "base64":
                        media_type = source.get("media_type", "image/jpeg")
                        data = source.get("data", "")
                        groq_content.append({"type": "image_url", "image_url": {"url": f"data:{media_type};base64,{data}"}})
        groq_messages = []
        if system_prompt:
            groq_messages.append({"role": "system", "content": system_prompt})
        groq_messages.append({"role": "user", "content": groq_content})
        response = client.chat.completions.create(
            model="meta-llama/llama-4-scout-17b-16e-instruct",
            max_tokens=req.max_tokens,
            messages=groq_messages
        )
        return {"content": [{"type": "text", "text": response.choices[0].message.content}], "model": "meta-llama/llama-4-scout-17b-16e-instruct", "role": "assistant"}
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Erreur Groq: {str(e)}")



# ================================================================
# ROUTE ANALYSE EMPREINTE PLANTAIRE VIA GROQ VISION
# ================================================================
class EmpreinteRequest(BaseModel):
    image_base64: str
    cote: str  # "gauche" ou "droit"

@app.post("/api/analyser-empreinte")
async def analyser_empreinte(req: EmpreinteRequest):
    api_key = os.getenv("GROQ_API_KEY")
    if not api_key:
        raise HTTPException(status_code=500, detail="GROQ_API_KEY non definie")

    # Nettoyer le base64
    image_data = req.image_base64
    if "," in image_data:
        image_data = image_data.split(",")[1]

    prompt = f"""Tu es un podologue expert en analyse d empreinte plantaire.
Analyse cette empreinte plantaire du pied {req.cote} et reponds UNIQUEMENT en JSON valide sans backticks ni commentaires.

Structure JSON attendue :
{{
  "typeVoute": "plate" | "normale" | "creuse" | "tres-creuse",
  "surfaceMedio": 0,
  "scorePronation": 0,
  "largeurAvantPied": 0.0,
  "zonesAppui": [
    {{"zone": "talon", "pourcentage": 0, "intensite": 0}},
    {{"zone": "medio", "pourcentage": 0, "intensite": 0}},
    {{"zone": "avant-pied", "pourcentage": 0, "intensite": 0}},
    {{"zone": "orteils", "pourcentage": 0, "intensite": 0}}
  ],
  "observations": "description courte en 1 phrase",
  "confiance": "haute" | "moyenne" | "faible"
}}

Regles :
- typeVoute : plate si empreinte large au centro (pied plat), normale si isthme present, creuse si isthme fin, tres-creuse si quasi absent
- surfaceMedio : % de surface dans la zone medio-pied (0-100)
- scorePronation : -10 (supinateur) a +10 (pronateur), 0 = neutre
- largeurAvantPied : ratio largeur avant-pied / largeur talon (0.5 a 2.0)
- zonesAppui pourcentages doivent totaliser 100
- confiance : haute si image nette et contrastee, moyenne si acceptable, faible si floue ou mal cadree"""

    try:
        client = Groq(api_key=api_key)
        response = client.chat.completions.create(
            model="meta-llama/llama-4-scout-17b-16e-instruct",
            max_tokens=500,
            messages=[{
                "role": "user",
                "content": [
                    {
                        "type": "image_url",
                        "image_url": {
                            "url": f"data:image/jpeg;base64,{image_data}"
                        }
                    },
                    {
                        "type": "text",
                        "text": prompt
                    }
                ]
            }]
        )

        text = response.choices[0].message.content
        clean = text.replace("```json", "").replace("```", "").strip()
        result = json.loads(clean)

        return {
            "cote": req.cote,
            "typeVoute": result.get("typeVoute", "normale"),
            "surfaceMedio": result.get("surfaceMedio", 0),
            "scorePronation": result.get("scorePronation", 0),
            "largeurAvantPied": result.get("largeurAvantPied", 1.0),
            "zonesAppui": result.get("zonesAppui", []),
            "observations": result.get("observations", ""),
            "confiance": result.get("confiance", "moyenne"),
        }

    except json.JSONDecodeError:
        raise HTTPException(status_code=500, detail="Erreur parsing JSON Groq")
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Erreur Groq Vision: {str(e)}")

class EmpreinteRequest(BaseModel):
    image_base64: str
    cote: str

@app.post("/api/analyser-empreinte")
async def analyser_empreinte(req: EmpreinteRequest):
    api_key = os.getenv("GROQ_API_KEY")
    if not api_key:
        raise HTTPException(status_code=500, detail="GROQ_API_KEY non definie")
    image_data = req.image_base64
    if "," in image_data:
        image_data = image_data.split(",")[1]
    prompt = f"""Tu es un podologue expert en analyse d empreinte plantaire.
Analyse cette empreinte plantaire du pied {req.cote} et reponds UNIQUEMENT en JSON valide sans backticks ni commentaires.
{{
  "typeVoute": "plate" | "normale" | "creuse" | "tres-creuse",
  "surfaceMedio": 0,
  "scorePronation": 0,
  "largeurAvantPied": 0.0,
  "zonesAppui": [
    {{"zone": "talon", "pourcentage": 0, "intensite": 0}},
    {{"zone": "medio", "pourcentage": 0, "intensite": 0}},
    {{"zone": "avant-pied", "pourcentage": 0, "intensite": 0}},
    {{"zone": "orteils", "pourcentage": 0, "intensite": 0}}
  ],
  "observations": "description courte",
  "confiance": "haute" | "moyenne" | "faible"
}}
typeVoute : plate si large au centro, normale si isthme present, creuse si isthme fin, tres-creuse si quasi absent.
surfaceMedio : % surface medio-pied 0-100. scorePronation : -10 a +10. largeurAvantPied : ratio 0.5-2.0. pourcentages totalisent 100."""
    try:
        client = Groq(api_key=api_key)
        response = client.chat.completions.create(
            model="meta-llama/llama-4-scout-17b-16e-instruct",
            max_tokens=500,
            messages=[{"role": "user", "content": [
                {"type": "image_url", "image_url": {"url": f"data:image/jpeg;base64,{image_data}"}},
                {"type": "text", "text": prompt}
            ]}]
        )
        text = response.choices[0].message.content
        clean = text.replace("```json", "").replace("```", "").strip()
        result = json.loads(clean)
        return {
            "cote": req.cote,
            "typeVoute": result.get("typeVoute", "normale"),
            "surfaceMedio": result.get("surfaceMedio", 0),
            "scorePronation": result.get("scorePronation", 0),
            "largeurAvantPied": result.get("largeurAvantPied", 1.0),
            "zonesAppui": result.get("zonesAppui", []),
            "observations": result.get("observations", ""),
            "confiance": result.get("confiance", "moyenne"),
        }
    except json.JSONDecodeError:
        raise HTTPException(status_code=500, detail="Erreur parsing JSON Groq")
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Erreur Groq Vision: {str(e)}")

