import base64
import io

import qrcode


def generer_qr_virement(
    iban: str,
    nom_beneficiaire: str,
    montant: float,
    reference: str,
) -> str:
    if not iban:
        raise ValueError("IBAN obligatoire pour generer un QR de virement")

    data = "\n".join([
        "BCD",
        "002",
        "1",
        "SCT",
        "",
        nom_beneficiaire[:70],
        iban.replace(" ", ""),
        f"EUR{montant:.2f}",
        "",
        "",
        reference[:140],
        "",
    ])

    qr = qrcode.QRCode(
        version=1,
        error_correction=qrcode.constants.ERROR_CORRECT_M,
        box_size=10,
        border=4,
    )
    qr.add_data(data)
    qr.make(fit=True)

    img = qr.make_image(fill_color="black", back_color="white")
    buffer = io.BytesIO()
    img.save(buffer, format="PNG")
    encoded = base64.b64encode(buffer.getvalue()).decode("utf-8")
    return f"data:image/png;base64,{encoded}"
