import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route } from "react-router-dom";

import Index from "./pages/Index";
import Patients from "./pages/Patients";
import PatientAnalysis from "./pages/PatientAnalysis";
import NotFound from "./pages/NotFound";
import Ortheses from "./pages/Ortheses";
import OrthoticEditor from "./pages/OrthoticEditor";
import NeuroLatticeEditor from "./pages/NeuroLatticeEditor";
import Studio3DPage from "./pages/Studio3DPage";
import NeuroLattice from "@/pages/NeuroLattice";
import StudioV2Page from "./pages/StudioV2Page";
import BioLensV2Page from "./biolens-v2/pages/BioLensV2Page";

const queryClient = new QueryClient();

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <Sonner />
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<Index />} />
          <Route path="/patients" element={<Patients />} />
          <Route path="/analysis/:patientId" element={<PatientAnalysis />} />
          <Route path="/ortheses" element={<Ortheses />} />
          <Route path="/ortheses/editor" element={<OrthoticEditor />} />

          {/* ðŸ”¥ Nouvelle route NeuroLattice */}
          <Route path="/neurolattice" element={<NeuroLattice />} />

          <Route path="/neurolattice/editor" element={<NeuroLatticeEditor />} />

          <Route path="/studio3d" element={<Studio3DPage />} />

          <Route path="*" element={<NotFound />} />
          <Route path="/studio-v2" element={<StudioV2Page />} />
          <Route path="/biolens-v2" element={<BioLensV2Page />} />
        </Routes>
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
