import io

from reportlab.lib.pagesizes import A4
from reportlab.platypus import Paragraph, SimpleDocTemplate, Table
from reportlab.lib.styles import getSampleStyleSheet

from services.fse_generator import CODES_NGAP


def generer_s3110(soin, patient, praticien) -> bytes:
    buffer = io.BytesIO()
    doc = SimpleDocTemplate(buffer, pagesize=A4)
    styles = getSampleStyleSheet()
    elements = [
        Paragraph("FEUILLE DE SOINS", styles["Title"]),
        Paragraph("Pedicure-Podologue", styles["Normal"]),
    ]

    elements.append(Table([
        ["Praticien", f"{praticien.prenom} {praticien.nom}"],
        ["N ADELI", praticien.numero_adeli],
        ["Date des soins", soin.session.date.strftime("%d/%m/%Y")],
    ]))

    elements.append(Table([
        ["Patient", f"{patient.prenom} {patient.nom}"],
        ["N Securite Sociale", patient.nir or "A completer"],
        ["Date de naissance", patient.date_naissance.strftime("%d/%m/%Y") if patient.date_naissance else ""],
    ]))

    code_acte = getattr(soin, "code_acte", "SP")
    montant = getattr(soin, "montant_total", None) or getattr(soin, "montant", 0)
    elements.append(Table([
        ["Code acte NGAP", code_acte],
        ["Libelle", CODES_NGAP.get(code_acte, {}).get("libelle", "")],
        ["Montant", f"{montant:.2f} EUR"],
        ["Exoneration", "OUI" if patient.exo_ald or patient.css_cmu else "NON"],
    ]))

    elements.append(Paragraph("Signature du praticien : ___________________", styles["Normal"]))
    doc.build(elements)
    return buffer.getvalue()
