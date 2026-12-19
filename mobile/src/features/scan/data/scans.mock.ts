export interface ScanResult {
  id: string;
  plantId: string;
  plant_id?: string;
  plantName: string;
  timestamp: string;
  image: string;
  diagnosis: string;
  disease?: string;
  confidence: number;
  severity: 'healthy' | 'mild' | 'moderate' | 'severe';
  severity_label?: string;
  health_score?: number;
  affectedAreas: string;
  treatmentSteps: string[];
  treatmentDuration: string;
  full_report_json?: Record<string, unknown>;
  confidence_breakdown?: {
    leaf_color?: { score: number; observation: string };
    texture_pattern?: { score: number; observation: string };
    shape_deformation?: { score: number; observation: string };
    overall_health?: { score: number; observation: string };
  };
  scan_summary?: string;
  heatmap_url?: string | null;
  treatment_applied?: string | null;
  created_at?: string;
  next_scan_days?: number;
  chat_narrative?: string;
  recommended_actions?: {
    immediate?: string;
    short_term?: string;
    long_term?: string;
  };
  verified_sources?: string[];
}
