from datetime import datetime

import models


def enregistrer_correction_auto(db, soin_id: int, champ: str, ancienne_val: str, nouvelle_val: str, motif: str):
    correction = models.Correction(
        soin_id=soin_id,
        champ=champ,
        ancienne_val=ancienne_val,
        nouvelle_val=nouvelle_val,
        motif=motif,
        auteur="praticien",
        corrige_le=datetime.utcnow(),
    )
    db.add(correction)
    return correction
