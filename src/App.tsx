import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, Navigate, useLocation } from "react-router-dom";
import { PageTransition } from "@/components/ui/PageTransition";
import AppLock from "@/components/AppLock";

import Index from "./pages/Index";
import Patients from "./pages/Patients";
import PatientAnalysis from "./pages/PatientAnalysis";
import NotFound from "./pages/NotFound";
import OrthoticEditor from "./pages/OrthoticEditor";
import NeuroLatticeEditor from "./pages/NeuroLatticeEditor";
import Studio3DPage from "./pages/Studio3DPage";
import NeuroLattice from "@/pages/NeuroLattice";
import StudioV2Page from "./pages/StudioV2Page";
import BioLensV2Page from "./biolens-v2/pages/BioLensV2Page";
import SoinsPage from "./pages/Soins";
import JourneePage from "./pages/Soins/JourneePage";
import FacturationPage from "./pages/Facturation";
import FacturesRapidesPage from "./pages/FacturesRapides";
import DailySummaryPage from "./pages/DailySummary";
import CompliancePage from "./pages/settings/Compliance";
import AuditLogPage from "./pages/settings/AuditLog";
import ProcessingRegistryPage from "./pages/settings/ProcessingRegistry";
import SecurityPage from "./pages/settings/Security";
import ScanInboxPage from "./pages/scanning/ScanInbox";
import AccountingDashboard from "./pages/accounting";
import ExpensesPage from "./pages/accounting/Expenses";
import ImmobilisationsPage from "./pages/accounting/Immobilisations";
import Form2035Page from "./pages/accounting/Form2035";
import CotisationsPage from "./pages/accounting/Cotisations";
import JournalsPage from "./pages/accounting/Journals";
import AnnualReportPage from "./pages/accounting/AnnualReport";
import PatientDossier from "./pages/PatientDossier";
import HistoriquePatientsPage from "./pages/HistoriquePatients";
import GestionPage from "./pages/Gestion";
import MobileScan from "./pages/MobileScan";
import TokenPage from "./pages/Token";
import ForumPage from "./pages/Forum";
import NewPostPage from "./pages/Forum/NewPost";
import PostDetail from "./pages/Forum/PostDetail";

const queryClient = new QueryClient();

const AppRoutes = () => {
  const location = useLocation();

  // MobileScan : page standalone pour iPhone, pas de transition ni layout desktop.
  // ⚠️ Correspondance exacte : "/scans" (boîte de réception) ne doit PAS matcher "/scan".
  const p = location.pathname;
  const isMobileScanRoute =
    p === "/scan" || p === "/mobile-scan" || p.startsWith("/scan/") || p.startsWith("/mobile-scan/");
  if (isMobileScanRoute) {
    return (
      <Routes location={location}>
        <Route path="/mobile-scan" element={<MobileScan />} />
        <Route path="/scan" element={<MobileScan />} />
      </Routes>
    );
  }

  return (
    <AppLock>
      <PageTransition pageKey={location.pathname}>
      <Routes location={location}>
        <Route path="/auth" element={<Navigate to="/" replace />} />
        <Route path="/" element={<Index />} />
        <Route path="/patients" element={<Patients />} />
        <Route path="/patients/:id" element={<PatientDossier />} />
        <Route path="/historique-patients" element={<HistoriquePatientsPage />} />
        <Route path="/analysis/:patientId" element={<PatientAnalysis />} />
        <Route path="/ortheses/editor" element={<OrthoticEditor />} />
        <Route path="/soins" element={<SoinsPage />} />
        <Route path="/soins/:date" element={<JourneePage />} />
        <Route path="/facturation" element={<FacturationPage />} />
        <Route path="/factures-rapides" element={<FacturesRapidesPage />} />

        <Route path="/bilan" element={<DailySummaryPage />} />
        <Route path="/bilan/:date" element={<DailySummaryPage />} />

        <Route path="/conformite" element={<CompliancePage />} />
        <Route path="/conformite/audit" element={<AuditLogPage />} />
        <Route path="/conformite/registre" element={<ProcessingRegistryPage />} />
        <Route path="/securite" element={<SecurityPage />} />

        <Route path="/scans" element={<ScanInboxPage />} />

        <Route path="/comptabilite" element={<AccountingDashboard />} />
        <Route path="/comptabilite/depenses" element={<ExpensesPage />} />
        <Route path="/comptabilite/immobilisations" element={<ImmobilisationsPage />} />
        <Route path="/comptabilite/2035" element={<Form2035Page />} />
        <Route path="/comptabilite/cotisations" element={<CotisationsPage />} />
        <Route path="/comptabilite/journaux" element={<JournalsPage />} />
        <Route path="/comptabilite/bilan" element={<AnnualReportPage />} />

        <Route path="/neurolattice" element={<NeuroLattice />} />
        <Route path="/neurolattice/editor" element={<NeuroLatticeEditor />} />
        <Route path="/studio3d" element={<Studio3DPage />} />
        <Route path="/studio-v2" element={<StudioV2Page />} />
        <Route path="/biolens-v2" element={<BioLensV2Page />} />

        <Route path="/gestion" element={<GestionPage />} />
        <Route path="/token" element={<TokenPage />} />
        <Route path="/forum" element={<ForumPage />} />
        <Route path="/forum/new" element={<NewPostPage />} />
        <Route path="/forum/:id" element={<PostDetail />} />
        <Route path="/mobile-scan" element={<MobileScan />} />
        <Route path="/scan" element={<MobileScan />} />
        <Route path="*" element={<NotFound />} />
      </Routes>
      </PageTransition>
    </AppLock>
  );
};

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <Sonner />
      <BrowserRouter>
        <AppRoutes />
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
