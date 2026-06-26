from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from sqlalchemy import func
from pydantic import BaseModel
from datetime import datetime
import os
import uuid

from database import get_db
from models import TokenEvent
from token_service import EARN_RULES, USER_ID, earn as svc_earn

router = APIRouter(prefix="/token", tags=["token"])


def _balance(db: Session) -> int:
    result = db.query(func.sum(TokenEvent.delta)).filter(
        TokenEvent.user_id == USER_ID
    ).scalar()
    return int(result or 0)


def _add_event(db: Session, delta: int, event_type: str, description: str, tx_hash: str = None) -> TokenEvent:
    balance_after = _balance(db) + delta
    if balance_after < 0:
        raise HTTPException(status_code=400, detail="Solde insuffisant")
    event = TokenEvent(
        id=str(uuid.uuid4()),
        user_id=USER_ID,
        event_type=event_type,
        delta=delta,
        balance_after=balance_after,
        description=description,
        tx_hash=tx_hash,
        created_at=datetime.utcnow(),
    )
    db.add(event)
    db.commit()
    db.refresh(event)
    return event


@router.get("/balance")
def get_balance(db: Session = Depends(get_db)):
    return {"balance": _balance(db), "symbol": "BIOL"}


@router.get("/history")
def get_history(db: Session = Depends(get_db)):
    events = (
        db.query(TokenEvent)
        .filter(TokenEvent.user_id == USER_ID)
        .order_by(TokenEvent.created_at.desc())
        .limit(50)
        .all()
    )
    return [
        {
            "id": e.id,
            "type": e.event_type,
            "delta": e.delta,
            "balance_after": e.balance_after,
            "description": e.description,
            "tx_hash": e.tx_hash,
            "created_at": e.created_at.isoformat(),
        }
        for e in events
    ]


class EarnRequest(BaseModel):
    action: str


@router.post("/earn")
def earn_tokens(body: EarnRequest, db: Session = Depends(get_db)):
    rule = EARN_RULES.get(body.action)
    if not rule:
        raise HTTPException(status_code=400, detail=f"Action inconnue: {body.action}")
    new_balance = svc_earn(db, body.action)
    return {"balance": new_balance, "earned": rule["amount"], "description": rule["label"]}


class RedeemRequest(BaseModel):
    amount: int
    partner_name: str
    discount_label: str


@router.post("/redeem")
def redeem_tokens(body: RedeemRequest, db: Session = Depends(get_db)):
    if body.amount <= 0:
        raise HTTPException(status_code=400, detail="Montant invalide")
    desc = f"Bon chez {body.partner_name} — {body.discount_label}"
    event = _add_event(db, -body.amount, "spend", desc)
    coupon_code = f"BIOL-{str(uuid.uuid4())[:8].upper()}"
    return {
        "balance": event.balance_after,
        "spent": body.amount,
        "coupon_code": coupon_code,
        "description": desc,
    }


class WithdrawRequest(BaseModel):
    amount: int
    external_address: str


@router.post("/withdraw")
def withdraw_tokens(body: WithdrawRequest, db: Session = Depends(get_db)):
    if body.amount <= 0:
        raise HTTPException(status_code=400, detail="Montant invalide")
    if not body.external_address.startswith("0x") or len(body.external_address) != 42:
        raise HTTPException(status_code=400, detail="Adresse Ethereum invalide")

    contract_address = os.getenv("BIOL_CONTRACT_ADDRESS")
    backend_private_key = os.getenv("BACKEND_WALLET_PRIVATE_KEY")
    polygon_rpc = os.getenv("POLYGON_RPC", "https://rpc-amoy.polygon.technology")

    if not contract_address or not backend_private_key:
        raise HTTPException(
            status_code=503,
            detail="Contrat non configuré. Renseignez BIOL_CONTRACT_ADDRESS et BACKEND_WALLET_PRIVATE_KEY dans .env"
        )

    try:
        from web3 import Web3
        from web3.middleware import geth_poa_middleware

        w3 = Web3(Web3.HTTPProvider(polygon_rpc))
        w3.middleware_onion.inject(geth_poa_middleware, layer=0)

        abi = [
            {"inputs": [{"name": "to", "type": "address"}, {"name": "amount", "type": "uint256"}],
             "name": "transfer", "outputs": [{"name": "", "type": "bool"}],
             "stateMutability": "nonpayable", "type": "function"},
        ]
        contract = w3.eth.contract(address=Web3.to_checksum_address(contract_address), abi=abi)
        account = w3.eth.account.from_key(backend_private_key)

        amount_wei = body.amount * (10 ** 18)
        tx = contract.functions.transfer(
            Web3.to_checksum_address(body.external_address),
            amount_wei
        ).build_transaction({
            "from": account.address,
            "nonce": w3.eth.get_transaction_count(account.address),
            "gas": 100000,
            "gasPrice": w3.eth.gas_price,
        })
        signed = account.sign_transaction(tx)
        tx_hash = w3.eth.send_raw_transaction(signed.rawTransaction).hex()

        desc = f"Retrait vers {body.external_address[:10]}..."
        event = _add_event(db, -body.amount, "withdraw", desc, tx_hash=tx_hash)
        return {"balance": event.balance_after, "withdrawn": body.amount, "tx_hash": tx_hash}

    except ImportError:
        raise HTTPException(status_code=503, detail="web3 non installé. Lancez: pip install web3")
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Erreur blockchain: {str(e)}")


@router.get("/rules")
def get_rules():
    return EARN_RULES
