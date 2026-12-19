export interface AuthUserDto {
  name: string;
  email: string;
  image?: string | null;
}

export interface UserPreferencesDto {
  notifications: boolean;
  darkMode: boolean;
  theme: 'light' | 'dark';
}

export interface UserProfileDto extends AuthUserDto {
  preferences: UserPreferencesDto;
  created_at?: string;
}

export interface UserProfileUpdateDto {
  name?: string;
  email?: string;
  image?: string;
}

export interface AuthResponseDto {
  access_token: string;
  token_type: 'bearer';
  user: AuthUserDto;
}

export interface ApiRootInfoDto {
  message: string;
  version: string;
  docs: string;
  openapi: string;
}

export interface HealthCheckDto {
  status: string;
}

export interface PlantDto {
  id?: string;
  _id?: string;
  user_id?: string;
  name: string;
  type: string;
  location: string;
  age_months?: number | null;
  healthScore?: number;
  health_score?: number;
  image?: string | null;
  lastWatered: string;
  nextWaterDate: string;
  sunlight: string;
  wateringFrequency: string;
  fertilizeFrequency: string;
  notes?: string | null;
  addedDate: string;
  created_at?: string;
  updated_at?: string;
}

export interface PlantsListDto {
  plants: PlantDto[];
}

export interface CareTaskDto {
  _id: string;
  plantId: string;
  plantName: string;
  type: string;
  description: string;
  date: string;
  isCompleted: boolean;
  priority: string;
}

export interface CareTasksListDto {
  tasks: CareTaskDto[];
}

export interface CareTasksByDateDto {
  date: string;
  tasks: CareTaskDto[];
}

export interface CareStatsDto {
  total_tasks: number;
  completed_tasks: number;
  completion_rate: number;
}

export interface AlertDto {
  _id: string;
  type: string;
  title: string;
  description: string;
  plantName: string;
  plantId: string;
  priority: string;
  timestamp: string;
  isRead: boolean;
}

export interface AlertsListDto {
  alerts: AlertDto[];
}

export interface AlertUnreadCountDto {
  unread_count: number;
}

export interface BasicMessageDto {
  message?: string;
  modified_count?: number;
  deleted_count?: number;
}

export interface ChatMessageDto {
  id: string | number;
  plant_id: string;
  user_id?: string | null;
  role: 'user' | 'assistant' | 'scan_event';
  content: string;
  scan_id?: string | number | null;
  created_at: string;
}

export interface ChatResponseDto {
  response: string;
  messages: ChatMessageDto[];
}

export interface ChatMessagesListDto {
  messages: ChatMessageDto[];
}

export interface ChatClearMessagesDto {
  deleted_count: number;
}

export interface ScanHistoryItemDto {
  id: string | number;
  plant_id: string;
  disease: string;
  confidence: number;
  severity: string;
  health_score: number;
  full_report_json: Record<string, unknown>;
  scan_summary: string;
  heatmap_url?: string | null;
  treatment_applied?: string | null;
  created_at: string;
}

export interface ScansListDto {
  scans: ScanHistoryItemDto[];
}

export interface ScanHistoryDto {
  plant_id: string;
  scans: ScanHistoryItemDto[];
}

export interface ScanCreateResponseDto {
  scan_id: string;
  report: AiScanReportDto;
}

export interface AiScanReportDto {
  summary: string;
  confidence_breakdown: {
    leaf_color: { score: number; observation: string };
    texture_pattern: { score: number; observation: string };
    shape_deformation: { score: number; observation: string };
    overall_health: { score: number; observation: string };
  };
  affected_areas: string[];
  treatment_plan: Array<{ step: number; action: string; timing: string; source: string }>;
  recommended_actions: {
    immediate: string;
    short_term: string;
    long_term: string;
  };
  verified_sources: string[];
  health_score: number;
  next_scan_days: number;
  chat_narrative: string;
}

export interface AiScanResponseDto {
  scan_id: string;
  report: AiScanReportDto;
}
