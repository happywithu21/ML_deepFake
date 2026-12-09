export type MediaType = 'image' | 'video' | 'audio';

export type RiskLevel = 'low' | 'moderate' | 'high' | 'critical';

export type VerdictType = 
  | 'AUTHENTIC_VERIFIED'
  | 'SYNTHETIC_GENERATED'
  | 'TEMPORAL_MANIPULATION'
  | 'VOICE_CLONE_DETECTED'
  | 'SOCIAL_ENGINEERING_ALERT'
  | 'SUSPICIOUS_ANOMALY';

export interface ModalityFinding {
  id: string;
  category: string;
  status: 'clean' | 'flagged' | 'inconclusive';
  finding: string;
  metric: string;
  score: number; // 0 - 100
  detail: string;
}

export interface ForensicArtifact {
  label: string;
  value: string;
  anomaly: boolean;
  type: 'spatial' | 'frequency' | 'temporal' | 'biometric' | 'metadata';
}

export interface AnalysisResult {
  id: string;
  filename: string;
  fileSize: string;
  timestamp: string;
  mediaType: MediaType;
  verdict: VerdictType;
  authenticityScore: number; // 0-100, high = authentic
  detectionConfidence: number; // 0-100, model certainty
  riskLevel: RiskLevel;
  primaryHypothesis: string;
  explainableSummary: string;
  modalityFindings: ModalityFinding[];
  artifacts: ForensicArtifact[];
  recommendedActions: string[];
  inspectionZones?: {
    x: number;
    y: number;
    width: number;
    height: number;
    label: string;
    score: number;
  }[];
}

export interface ScamAnalysisResult {
  id: string;
  channel: 'sms' | 'email' | 'chat' | 'url';
  targetEntity?: string;
  timestamp: string;
  inputText: string;
  riskScore: number; // 0-100
  riskLevel: RiskLevel;
  verdict: string;
  summary: string;
  detectedTriggers: {
    phrase: string;
    tactic: string;
    severity: 'low' | 'medium' | 'high';
    explanation: string;
  }[];
  urgencyLevel: 'Normal' | 'Elevated' | 'Aggressive / Coercive';
  impersonationTarget: string | null;
  domainAnalysis?: {
    domain: string;
    registeredDaysAgo?: number;
    typosquattingTarget?: string;
    sslStatus?: string;
    reputationScore?: number;
  };
  safetyActions: string[];
}

export interface HistoryItem {
  id: string;
  title: string;
  type: 'image' | 'video' | 'audio' | 'scam';
  timestamp: string;
  verdict: string;
  authenticityScore: number;
  riskLevel: RiskLevel;
  fileOrInput: string;
  sizeOrLength: string;
}

export interface ForensicReport {
  id: string;
  referenceCode: string;
  title: string;
  generatedAt: string;
  targetSubject: string;
  analyst: string;
  verdict: VerdictType;
  confidence: number;
  riskLevel: RiskLevel;
  complianceStandard: string;
  hashSHA256: string;
  summary: string;
}
