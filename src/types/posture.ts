// Types for the postural analysis system

export interface Landmark {
  name: string;
  x: number;
  y: number;
  confidence: number;
  visible: boolean;
}

export interface Measurement {
  name: string;
  value: number;
  unit: string;
  plane: string;
  confidence: number;
  interpretation: string;
  landmarks_used: string[];
  available: boolean;
}

export interface Asymmetry {
  zone: string;
  description: string;
  severity: 'mild' | 'moderate' | 'significant';
  confidence: number;
}

export interface Compensation {
  chain: 'ascending' | 'descending';
  segments: string[];
  description: string;
  probability: number;
}

export interface PosturalStrategy {
  type: 'anterior' | 'posterior' | 'lateral' | 'mixed';
  probability: number;
  signs: string[];
}

export interface CenterOfMass {
  x: number;
  y: number;
  displacement: 'centered' | 'left' | 'right' | 'anterior' | 'posterior';
  confidence: number;
}

export interface Scores {
  symmetry: number;
  alignment: number;
  stability: number;
  compensation: number;
  confidence: number;
  global: number;
}

export interface AnalysisResult {
  landmarks: Landmark[];
  measurements: Measurement[];
  asymmetries: Asymmetry[];
  compensations: Compensation[];
  scores: Scores;
  postural_strategy: PosturalStrategy;
  center_of_mass: CenterOfMass;
  clinical_summary: string;
  view: 'front' | 'back' | 'side';
}

export interface ClinicalSynthesis {
  executive_summary?: string;
  morphotype_analysis?: string;
  segmental_analysis?: {
    head_cervical?: string;
    shoulder_girdle?: string;
    thorax_spine?: string;
    pelvis?: string;
    lower_limbs?: string;
    feet_ankles?: string;
  };
  compensation_chains?: string;
  risk_assessment?: {
    immediate_risks?: string[];
    long_term_risks?: string[];
    functional_impact?: string;
  };
  therapeutic_recommendations?: {
    orthotic_suggestions?: string;
    rehabilitation?: string;
    complementary_exams?: string[];
    follow_up?: string;
  };
  differential_notes?: string;
}

export interface MultiViewFusion {
  crossPlaneCompensations: Array<{
    description: string;
    planes: string[];
    severity: 'mild' | 'moderate' | 'significant';
    confidence: number;
  }>;
  globalDiagnosis: {
    posturalType: string;
    dominantChain: 'ascending' | 'descending' | 'mixed';
    keyFindings: string[];
    riskFactors: string[];
  };
  consistencyScore: number;
}

export type ViewType = 'front' | 'back' | 'side';

export interface PatientImages {
  front?: string;
  back?: string;
  side?: string;
}

export interface AnalysisSession {
  id: string;
  date: string;
  images: PatientImages;
  results: Partial<Record<ViewType, AnalysisResult>>;
  globalScore?: number;
}
