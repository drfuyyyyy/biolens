import jsPDF from "jspdf";
import { ViewType, AnalysisResult, Scores, ClinicalSynthesis, MultiViewFusion, PatientImages } from "@/types/posture";

interface PDFExportOptions {
  results: Partial<Record<ViewType, AnalysisResult>>;
  globalScores: Scores;
  clinicalSynthesis: ClinicalSynthesis | null;
  fusionResult: MultiViewFusion | null;
  patientHeight: number | null;
  images: PatientImages;
  patientName?: string;
}

const viewLabels: Record<ViewType, string> = {
  front: "Vue Face", back: "Vue Dos", side: "Vue Profil",
};

export async function generatePDF(options: PDFExportOptions) {
  const { results, globalScores, clinicalSynthesis, fusionResult, patientHeight, images, patientName } = options;
  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 15;
  const contentWidth = pageWidth - margin * 2;
  let y = margin;

  const addText = (text: string, size: number, style: "normal" | "bold" = "normal", color: [number, number, number] = [220, 220, 220]) => {
    doc.setFontSize(size);
    doc.setFont("helvetica", style);
    doc.setTextColor(...color);
  };

  const checkNewPage = (needed: number) => {
    if (y + needed > 280) {
      doc.addPage();
      y = margin;
    }
  };

  // Header
  doc.setFillColor(15, 20, 30);
  doc.rect(0, 0, pageWidth, 297, "F");

  // Title
  addText("", 24, "bold", [0, 200, 200]);
  doc.text("POSTURALYTICS", pageWidth / 2, y + 8, { align: "center" });
  y += 12;
  addText("", 10, "normal", [120, 140, 160]);
  doc.text("Rapport d'Analyse Posturale Complète", pageWidth / 2, y + 4, { align: "center" });
  y += 10;
  addText("", 8, "normal", [80, 100, 120]);
  doc.text(`Date: ${new Date().toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" })}`, pageWidth / 2, y + 4, { align: "center" });
  if (patientName) {
    y += 5;
    doc.text(`Patient: ${patientName}`, pageWidth / 2, y + 4, { align: "center" });
  }
  if (patientHeight) {
    y += 5;
    doc.text(`Taille: ${patientHeight} cm — Mesures calibrées`, pageWidth / 2, y + 4, { align: "center" });
  }
  y += 12;

  // Separator
  doc.setDrawColor(0, 200, 200);
  doc.setLineWidth(0.5);
  doc.line(margin, y, pageWidth - margin, y);
  y += 8;

  // Global Scores
  addText("", 14, "bold", [0, 200, 200]);
  doc.text("SCORES BIOMÉCANIQUES", margin, y);
  y += 8;

  const scoreEntries: [string, number][] = [
    ["Score Global", globalScores.global],
    ["Symétrie", globalScores.symmetry],
    ["Alignement", globalScores.alignment],
    ["Stabilité", globalScores.stability],
    ["Compensation", 100 - globalScores.compensation],
    ["Confiance", globalScores.confidence],
  ];

  scoreEntries.forEach(([label, value], i) => {
    const x = margin + (i % 3) * (contentWidth / 3);
    const row = Math.floor(i / 3);
    const rowY = y + row * 20;

    doc.setFillColor(25, 30, 45);
    doc.roundedRect(x, rowY, contentWidth / 3 - 3, 16, 2, 2, "F");

    addText("", 8, "normal", [120, 140, 160]);
    doc.text(label, x + 4, rowY + 6);

    const color: [number, number, number] = value >= 80 ? [0, 200, 100] : value >= 60 ? [0, 200, 200] : value >= 40 ? [200, 170, 0] : [200, 50, 50];
    addText("", 16, "bold", color);
    doc.text(`${Math.round(value)}`, x + contentWidth / 3 - 10, rowY + 12, { align: "right" });
  });

  y += 48;

  // Per-view measurements
  const allResults = Object.entries(results).filter(([, r]) => r) as [ViewType, AnalysisResult][];
  for (const [view, result] of allResults) {
    checkNewPage(40);
    addText("", 12, "bold", [0, 200, 200]);
    doc.text(`MESURES — ${viewLabels[view].toUpperCase()}`, margin, y);
    y += 7;

    const availMeasures = result.measurements.filter((m) => m.available);
    availMeasures.forEach((m, i) => {
      checkNewPage(8);
      const bgColor: [number, number, number] = i % 2 === 0 ? [20, 25, 40] : [25, 30, 45];
      doc.setFillColor(...bgColor);
      doc.rect(margin, y - 3, contentWidth, 7, "F");

      addText("", 8, "normal", [180, 190, 200]);
      doc.text(m.name, margin + 2, y + 1);

      addText("", 8, "bold", [200, 210, 220]);
      doc.text(`${m.value} ${m.unit}`, margin + contentWidth * 0.55, y + 1);

      addText("", 7, "normal", [120, 140, 160]);
      const interpText = m.interpretation.length > 40 ? m.interpretation.substring(0, 40) + "..." : m.interpretation;
      doc.text(interpText, margin + contentWidth * 0.72, y + 1);

      y += 7;
    });

    y += 6;

    // Asymmetries
    if (result.asymmetries.length > 0) {
      checkNewPage(20);
      addText("", 10, "bold", [200, 170, 0]);
      doc.text(`Asymétries détectées (${result.asymmetries.length})`, margin, y);
      y += 6;

      result.asymmetries.forEach((a) => {
        checkNewPage(8);
        addText("", 8, "normal", [200, 180, 120]);
        doc.text(`• ${a.zone}: ${a.description} [${a.severity}]`, margin + 4, y);
        y += 5;
      });
      y += 4;
    }
  }

  // Clinical Synthesis
  if (clinicalSynthesis) {
    checkNewPage(30);
    addText("", 14, "bold", [0, 200, 200]);
    doc.text("SYNTHÈSE CLINIQUE IA", margin, y);
    y += 8;

    if (clinicalSynthesis.executive_summary) {
      checkNewPage(20);
      addText("", 9, "normal", [180, 190, 200]);
      const lines = doc.splitTextToSize(clinicalSynthesis.executive_summary, contentWidth);
      doc.text(lines, margin, y);
      y += lines.length * 4 + 6;
    }

    // Therapeutic Recommendations
    if (clinicalSynthesis.therapeutic_recommendations) {
      checkNewPage(20);
      addText("", 11, "bold", [0, 200, 200]);
      doc.text("Recommandations Thérapeutiques", margin, y);
      y += 7;

      if (clinicalSynthesis.therapeutic_recommendations.orthotic_suggestions) {
        checkNewPage(15);
        addText("", 9, "bold", [150, 170, 190]);
        doc.text("Orthèses plantaires:", margin + 4, y);
        y += 5;
        addText("", 8, "normal", [180, 190, 200]);
        const lines = doc.splitTextToSize(clinicalSynthesis.therapeutic_recommendations.orthotic_suggestions, contentWidth - 8);
        doc.text(lines, margin + 4, y);
        y += lines.length * 4 + 4;
      }

      if (clinicalSynthesis.therapeutic_recommendations.rehabilitation) {
        checkNewPage(15);
        addText("", 9, "bold", [150, 170, 190]);
        doc.text("Rééducation:", margin + 4, y);
        y += 5;
        addText("", 8, "normal", [180, 190, 200]);
        const lines = doc.splitTextToSize(clinicalSynthesis.therapeutic_recommendations.rehabilitation, contentWidth - 8);
        doc.text(lines, margin + 4, y);
        y += lines.length * 4 + 4;
      }
    }
  }

  // Fusion results
  if (fusionResult && fusionResult.crossPlaneCompensations.length > 0) {
    checkNewPage(20);
    addText("", 11, "bold", [0, 200, 200]);
    doc.text("Fusion Inter-Plans", margin, y);
    y += 7;

    addText("", 8, "normal", [150, 170, 190]);
    doc.text(`Morphotype: ${fusionResult.globalDiagnosis.posturalType} | Chaîne: ${fusionResult.globalDiagnosis.dominantChain} | Cohérence: ${fusionResult.consistencyScore}%`, margin, y);
    y += 8;

    fusionResult.crossPlaneCompensations.forEach((c) => {
      checkNewPage(8);
      addText("", 7, "normal", [180, 190, 200]);
      const lines = doc.splitTextToSize(`[${c.severity}] ${c.description}`, contentWidth - 4);
      doc.text(lines, margin + 4, y);
      y += lines.length * 3.5 + 2;
    });
  }

  // Footer
  checkNewPage(15);
  y += 10;
  doc.setDrawColor(0, 200, 200);
  doc.setLineWidth(0.3);
  doc.line(margin, y, pageWidth - margin, y);
  y += 5;
  addText("", 7, "normal", [80, 100, 120]);
  doc.text("⚕️ Ce rapport est généré automatiquement par POSTURALYTICS. Il ne remplace pas un examen clinique professionnel.", pageWidth / 2, y, { align: "center" });
  y += 4;
  doc.text(`Généré le ${new Date().toLocaleString("fr-FR")} — MediaPipe Pose + IA Gemini`, pageWidth / 2, y, { align: "center" });

  // Save
  const filename = patientName
    ? `posturalytics_${patientName.replace(/\s+/g, "_")}_${new Date().toISOString().slice(0, 10)}.pdf`
    : `posturalytics_rapport_${new Date().toISOString().slice(0, 10)}.pdf`;
  doc.save(filename);
}
