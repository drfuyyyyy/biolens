import { useState, useEffect, useCallback } from "react";
import { API_BASE } from "@/lib/api";

const API = `${API_BASE}/token`;

export interface TokenEvent {
  id: string;
  type: "earn" | "spend" | "withdraw";
  delta: number;
  balance_after: number;
  description: string;
  tx_hash: string | null;
  created_at: string;
}

export interface EarnRule {
  action: string;
  amount: number;
  label: string;
}

export function useToken() {
  const [balance, setBalance] = useState<number>(0);
  const [history, setHistory] = useState<TokenEvent[]>([]);
  const [rules, setRules] = useState<EarnRule[]>([]);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    try {
      const [balRes, histRes, rulesRes] = await Promise.all([
        fetch(`${API}/balance`),
        fetch(`${API}/history`),
        fetch(`${API}/rules`),
      ]);
      const balData = await balRes.json();
      const histData = await histRes.json();
      const rulesData = await rulesRes.json();
      setBalance(balData.balance);
      setHistory(histData);
      setRules(
        Object.entries(rulesData as Record<string, { amount: number; label: string }>)
          .map(([action, r]) => ({ action, amount: r.amount, label: r.label }))
          .sort((a, b) => b.amount - a.amount),
      );
    } catch {
      // backend offline
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { refresh(); }, [refresh]);

  const redeem = useCallback(async (amount: number, partnerName: string, discountLabel: string) => {
    const res = await fetch(`${API}/redeem`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ amount, partner_name: partnerName, discount_label: discountLabel }),
    });
    if (!res.ok) throw new Error((await res.json()).detail);
    const data = await res.json();
    await refresh();
    return data as { coupon_code: string; balance: number };
  }, [refresh]);

  const withdraw = useCallback(async (amount: number, externalAddress: string) => {
    const res = await fetch(`${API}/withdraw`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ amount, external_address: externalAddress }),
    });
    if (!res.ok) throw new Error((await res.json()).detail);
    const data = await res.json();
    await refresh();
    return data as { tx_hash: string; balance: number };
  }, [refresh]);

  return { balance, history, rules, loading, refresh, redeem, withdraw };
}
