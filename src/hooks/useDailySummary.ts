import { useQuery } from "@tanstack/react-query";
import { API_BASE } from "@/lib/api";

const BACKEND = API_BASE;

export interface DailySummaryStats {
  patientsCount: number;
  actsCount: number;
  cashedAmount: number;
  pendingAmount: number;
}

export interface UnpaidInvoice {
  patientId: string;
  patientName: string;
  amount: number;
  ageDays: number;
  soinId: number;
}

export interface PrescriptionPending {
  prescriptionId: string;
  patientName: string;
}

export interface FseToTransmit {
  patientId: string;
  patientName: string;
  soinId: number;
}

export interface ActionsToHandle {
  unpaidInvoices: UnpaidInvoice[];
  scannedPrescriptionsPending: PrescriptionPending[];
  reportsToSend: unknown[];
  fseToTransmit: FseToTransmit[];
  actsWithoutAssessment: unknown[];
}

export interface ActivityItem {
  time: string;
  patientName: string;
  actLabel: string;
  amount: number;
  paymentStatus: "paid" | "tp" | "pending";
  soinId: number;
}

export interface TomorrowSummary {
  appointmentsCount: number;
  firstAppointmentTime: string | null;
  firstAppointmentPatient: string | null;
  atRiskPatientsCount: number;
}

export interface DailySummary {
  date: string;
  stats: DailySummaryStats;
  actionsToHandle: ActionsToHandle;
  activity: ActivityItem[];
  tomorrow: TomorrowSummary;
}

async function fetchSummary(date: string): Promise<DailySummary> {
  const res = await fetch(`${BACKEND}/api/summary/${date}`);
  if (!res.ok) throw new Error("Erreur chargement bilan");
  return res.json();
}

export function useDailySummary(date: string) {
  return useQuery<DailySummary>({
    queryKey: ["daily-summary", date],
    queryFn: () => fetchSummary(date),
    staleTime: 1000 * 60,
    retry: 1,
  });
}

export function formatEuro(v: number): string {
  return new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR" }).format(v);
}

export function isoToday(): string {
  // Date locale (et non UTC) : évite que le "Bilan du jour" bascule sur la veille
  // ou le lendemain en soirée à cause du décalage horaire.
  const now = new Date();
  const local = new Date(now.getTime() - now.getTimezoneOffset() * 60_000);
  return local.toISOString().slice(0, 10);
}

export function prevDay(d: string): string {
  const dt = new Date(d + "T12:00:00");
  dt.setDate(dt.getDate() - 1);
  return dt.toISOString().slice(0, 10);
}

export function nextDay(d: string): string {
  const dt = new Date(d + "T12:00:00");
  dt.setDate(dt.getDate() + 1);
  return dt.toISOString().slice(0, 10);
}

export function formatDisplayDate(iso: string): string {
  return new Date(iso + "T12:00:00").toLocaleDateString("fr-FR", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}
