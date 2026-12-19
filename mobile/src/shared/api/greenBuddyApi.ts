import type { Alert } from '@/src/features/alerts/data/alerts.mock';
import type { ChatMessage } from '@/src/features/assistant/data/chatMessages.mock';
import type { CareTask } from '@/src/features/care/data/careSchedule.mock';
import type { Plant } from '@/src/features/plants/data/plants.mock';
import type { ScanResult } from '@/src/features/scan/data/scans.mock';
import { api, setAuthToken, API_BASE_URL, getAuthToken, hydrateAuthToken } from './client';
import type {
  AlertsListDto,
  AlertUnreadCountDto,
  ApiRootInfoDto,
  AuthResponseDto,
  UserProfileDto,
  UserProfileUpdateDto,
  BasicMessageDto,
  CareStatsDto,
  CareTasksByDateDto,
  CareTasksListDto,
  ChatClearMessagesDto,
  ChatMessagesListDto,
  ChatResponseDto,
  HealthCheckDto,
  PlantDto,
  PlantsListDto,
  ScanCreateResponseDto,
  ScanHistoryDto,
  ScanHistoryItemDto,
  ScansListDto,
  AiScanResponseDto,
} from './types';

const defaultPlantImage = '';

export interface CreatePlantInput {
  name: string;
  type: Plant['type'];
  location: Plant['location'];
  age_months?: number | null;
  image?: string;
  sunlight: string;
  wateringFrequency: string;
  fertilizeFrequency: string;
  notes?: string;
}

function isValidImageUri(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  const uri = value.trim();
  if (!uri || uri.toLowerCase() === 'string') return false;
  return (
    uri.startsWith('http://') ||
    uri.startsWith('https://') ||
    uri.startsWith('file://') ||
    uri.startsWith('data:image/')
  );
}

function normalizeImageUri(value: unknown, fallback = defaultPlantImage): string {
  return isValidImageUri(value) ? value.trim() : fallback;
}

function normalizeDateValue(value: unknown, fallback: string): string {
  if (typeof value !== 'string' || !value.trim() || value.toLowerCase() === 'string') {
    return fallback;
  }
  const raw = value.trim();
  return raw.includes('T') ? raw.split('T')[0] : raw;
}

function normalizeTextValue(value: unknown, fallback: string): string {
  if (typeof value !== 'string' || !value.trim() || value.toLowerCase() === 'string') {
    return fallback;
  }
  return value.trim();
}

function toPlantType(type: string): Plant['type'] {
  if (!type || type.toLowerCase() === 'string') return 'Flowering';
  const allowed: Plant['type'][] = ['Succulent', 'Fern', 'Flowering', 'Vegetable', 'Herb', 'Tree'];
  return allowed.includes(type as Plant['type']) ? (type as Plant['type']) : 'Flowering';
}

function toLocation(location: string): Plant['location'] {
  if (!location || location.toLowerCase() === 'string') return 'Indoor';
  return location === 'Outdoor' ? 'Outdoor' : 'Indoor';
}

function toSeverity(value: string): ScanResult['severity'] {
  const normalized = (value || '').toLowerCase();
  if (normalized === 'healthy') return 'healthy';
  if (normalized === 'mild' || normalized === 'low') return 'mild';
  if (normalized === 'moderate' || normalized === 'medium') return 'moderate';
  return 'severe';
}

function toSeverityLabel(rawValue: string | undefined, mappedSeverity: ScanResult['severity']): string {
  const normalized = (rawValue || '').trim().toLowerCase();
  if (normalized === 'low') return 'Low';
  if (normalized === 'medium') return 'Medium';
  if (normalized === 'high') return 'High';
  if (normalized === 'critical') return 'Critical';
  if (normalized === 'healthy') return 'Healthy';
  if (normalized === 'mild') return 'Mild';
  if (normalized === 'moderate') return 'Moderate';
  if (normalized === 'severe') return 'Severe';

  if (mappedSeverity === 'healthy') return 'Healthy';
  if (mappedSeverity === 'mild') return 'Low';
  if (mappedSeverity === 'moderate') return 'Medium';
  return 'High';
}

function deriveDurationFromSeverity(severity: ScanResult['severity']): string {
  switch (severity) {
    case 'healthy':
      return 'Ongoing maintenance';
    case 'mild':
      return '7-10 days';
    case 'moderate':
      return '10-14 days';
    default:
      return '14-21 days';
  }
}

function normalizeConfidence(value: number): number {
  return Math.max(0, Math.min(100, Math.round(value <= 1 ? value * 100 : value)));
}

export function mapPlantDto(plant: PlantDto): Plant {
  const today = new Date().toISOString().split('T')[0];
  const rawHealthScore =
    typeof plant.health_score === 'number'
      ? plant.health_score
      : typeof plant.healthScore === 'number'
        ? plant.healthScore / 100
        : 0;
  const computedHealth = Math.round((rawHealthScore <= 1 ? rawHealthScore : rawHealthScore / 100) * 100);
  const resolvedId = String(plant._id ?? plant.id ?? '');
  return {
    id: resolvedId,
    _id: resolvedId,
    user_id: plant.user_id,
    name: normalizeTextValue(plant.name, ''),
    type: toPlantType(plant.type),
    location: toLocation(plant.location),
    age_months: plant.age_months ?? null,
    healthScore: plant.healthScore ?? computedHealth,
    health_score: rawHealthScore <= 1 ? rawHealthScore : rawHealthScore / 100,
    image: normalizeImageUri(plant.image, defaultPlantImage),
    lastWatered: normalizeDateValue(plant.lastWatered, today),
    nextWaterDate: normalizeDateValue(plant.nextWaterDate, today),
    sunlight: normalizeTextValue(plant.sunlight, ''),
    wateringFrequency: normalizeTextValue(plant.wateringFrequency, ''),
    fertilizeFrequency: normalizeTextValue(plant.fertilizeFrequency, ''),
    notes: normalizeTextValue(plant.notes, ''),
    addedDate: normalizeDateValue(plant.addedDate, today),
    created_at: typeof plant.created_at === 'string' ? plant.created_at : undefined,
    updated_at: typeof plant.updated_at === 'string' ? plant.updated_at : undefined,
  };
}

function mapCareTaskDto(task: CareTasksListDto['tasks'][number]): CareTask {
  return {
    id: task._id,
    plantId: task.plantId,
    plantName: task.plantName,
    type: task.type as CareTask['type'],
    description: task.description,
    date: task.date,
    isCompleted: task.isCompleted,
    priority: task.priority as CareTask['priority'],
  };
}

function mapAlertDto(alert: AlertsListDto['alerts'][number]): Alert {
  return {
    id: alert._id,
    type: alert.type as Alert['type'],
    title: alert.title,
    description: alert.description,
    plantName: alert.plantName,
    plantId: alert.plantId,
    priority: alert.priority as Alert['priority'],
    timestamp: alert.timestamp,
    isRead: alert.isRead,
  };
}

function mapChatMessageDto(message: ChatMessagesListDto['messages'][number]): ChatMessage {
  const role = message.role === 'scan_event' ? 'scan_event' : message.role;
  return {
    id: String(message.id),
    role,
    sender: message.role === 'user' ? 'user' : 'assistant',
    message: message.content,
    timestamp: String(message.created_at),
    plant_id: message.plant_id,
    scan_id: message.scan_id != null ? String(message.scan_id) : null,
    user_id: message.user_id ?? null,
    created_at: String(message.created_at),
  };
}

function mapScanFromAiReport(
  plantId: string,
  plantName: string,
  plantImage: string | undefined,
  response: AiScanResponseDto | ScanCreateResponseDto
): ScanResult {
  const report = response.report;
  const severity =
    report.health_score >= 0.85 ? 'healthy' : report.health_score >= 0.7 ? 'mild' : report.health_score >= 0.5 ? 'moderate' : 'severe';
  const treatmentSteps = report.treatment_plan.map((step) => `${step.action} (${step.timing})`);
  const normalizedHealthScore = Math.max(0, Math.min(1, report.health_score));
  const scanSummary = report.summary;
  const fullReport = { report } as Record<string, unknown>;

  return {
    id: String(response.scan_id),
    plantId,
    plant_id: plantId,
    plantName,
    timestamp: new Date().toISOString(),
    image: normalizeImageUri(plantImage, defaultPlantImage),
    diagnosis: report.summary,
    disease: report.disease || '',
    confidence: normalizeConfidence(report.health_score),
    severity,
    severity_label: toSeverityLabel(undefined, severity),
    health_score: normalizedHealthScore,
    affectedAreas: report.affected_areas.join(', ') || 'No affected area details provided.',
    treatmentSteps,
    treatmentDuration: deriveDurationFromSeverity(severity),
    full_report_json: fullReport,
    scan_summary: scanSummary,
    heatmap_url: null,
    treatment_applied: null,
    created_at: new Date().toISOString(),
    next_scan_days: report.next_scan_days,
    chat_narrative: report.chat_narrative,
    recommended_actions: report.recommended_actions,
    verified_sources: report.verified_sources,
  };
}

function mapScanHistoryItemDto(
  scan: ScanHistoryItemDto,
  plantLookup: Map<string, Plant>,
  fallbackPlantId?: string,
  fallbackPlantName?: string,
  fallbackImage?: string
): ScanResult {
  const plant = plantLookup.get(scan.plant_id);
  const severity = toSeverity(scan.severity);
  const severityLabel = toSeverityLabel(scan.severity, severity);
  const fullReport = scan.full_report_json ?? {};
  const report = (fullReport.report as Record<string, unknown>) ?? fullReport;

  const affectedAreas = Array.isArray(report.affected_areas)
    ? report.affected_areas.filter((item): item is string => typeof item === 'string').join(', ')
    : scan.scan_summary;

  const treatmentPlanRaw = Array.isArray(report.treatment_plan) ? report.treatment_plan : [];
  const treatmentSteps = treatmentPlanRaw
    .map((step) => {
      if (typeof step !== 'object' || !step || !('action' in step)) return '';
      const action = String((step as { action?: unknown }).action ?? '');
      const timing = 'timing' in step ? String((step as { timing?: unknown }).timing ?? '') : '';
      if (!action) return '';
      return timing ? `${action} (${timing})` : action;
    })
    .filter(Boolean);

  const recommendedActions =
    typeof report.recommended_actions === 'object' && report.recommended_actions
      ? (report.recommended_actions as { immediate?: string; short_term?: string; long_term?: string })
      : undefined;

  const confidenceBreakdown =
    typeof report.confidence_breakdown === 'object' && report.confidence_breakdown
      ? (report.confidence_breakdown as {
          leaf_color?: { score: number; observation: string };
          texture_pattern?: { score: number; observation: string };
          shape_deformation?: { score: number; observation: string };
          overall_health?: { score: number; observation: string };
        })
      : undefined;

  const verifiedSources = Array.isArray(report.verified_sources)
    ? report.verified_sources.filter((item): item is string => typeof item === 'string')
    : undefined;

  const nextScanDays = typeof report.next_scan_days === 'number' ? report.next_scan_days : undefined;
  const chatNarrative = typeof report.chat_narrative === 'string' ? report.chat_narrative : undefined;

  return {
    id: String(scan.id),
    plantId: plant?.id ?? fallbackPlantId ?? scan.plant_id,
    plant_id: scan.plant_id,
    plantName: plant?.name ?? fallbackPlantName ?? 'Plant',
    timestamp: String(scan.created_at),
    image: normalizeImageUri(scan.heatmap_url, normalizeImageUri(plant?.image, normalizeImageUri(fallbackImage, defaultPlantImage))),
    diagnosis: scan.disease || 'Plant Scan Result',
    disease: scan.disease || 'Plant Scan Result',
    confidence: normalizeConfidence(scan.confidence),
    severity,
    severity_label: severityLabel,
    health_score: scan.health_score,
    affectedAreas: affectedAreas || 'No affected area details provided.',
    treatmentSteps,
    treatmentDuration: deriveDurationFromSeverity(severity),
    full_report_json: fullReport,
    confidence_breakdown: confidenceBreakdown,
    scan_summary: scan.scan_summary,
    heatmap_url: scan.heatmap_url ?? null,
    treatment_applied: scan.treatment_applied ?? null,
    created_at: String(scan.created_at),
    next_scan_days: nextScanDays,
    chat_narrative: chatNarrative,
    recommended_actions: recommendedActions,
    verified_sources: verifiedSources,
  };
}

export const greenBuddyApi = {
  // Root and health
  getApiInfo() {
    return api.get<ApiRootInfoDto>('/', false);
  },

  getHealth() {
    return api.get<HealthCheckDto>('/health', false);
  },

  // Auth
  async login(email: string, password: string) {
    const response = await api.post<AuthResponseDto>('/auth/login', { email, password }, false);
    await setAuthToken(response.access_token);
    return response;
  },

  async register(name: string, email: string, password: string) {
    const response = await api.post<AuthResponseDto>('/auth/register', { name, email, password }, false);
    await setAuthToken(response.access_token);
    return response;
  },

  async logout() {
    await setAuthToken(null);
  },

  getMyProfile() {
    return api.get<UserProfileDto>('/auth/me');
  },

  updateMyProfile(payload: UserProfileUpdateDto) {
    return api.put<UserProfileDto>('/auth/me', payload);
  },

  // Plants
  async getPlants() {
    const response = await api.get<PlantsListDto>('/plants');
    return response.plants.map(mapPlantDto);
  },

  async createPlant(plant: CreatePlantInput) {
    const response = await api.post<PlantDto>('/plants', {
      name: plant.name,
      type: plant.type,
      location: plant.location,
      age_months: plant.age_months ?? null,
      image: plant.image,
      sunlight: plant.sunlight,
      wateringFrequency: plant.wateringFrequency,
      fertilizeFrequency: plant.fertilizeFrequency,
      notes: plant.notes,
    });
    return mapPlantDto(response);
  },

  async updatePlant(id: string, updates: Partial<Plant>) {
    const response = await api.put<PlantDto>(`/plants/${id}`, {
      name: updates.name,
      type: updates.type,
      location: updates.location,
      image: updates.image,
      sunlight: updates.sunlight,
      wateringFrequency: updates.wateringFrequency,
      fertilizeFrequency: updates.fertilizeFrequency,
      notes: updates.notes,
      lastWatered: updates.lastWatered,
      nextWaterDate: updates.nextWaterDate,
    });
    return mapPlantDto(response);
  },

  async deletePlant(id: string) {
    await api.delete<BasicMessageDto>(`/plants/${id}`);
  },

  async getPlantById(id: string) {
    const response = await api.get<PlantDto>(`/plants/${id}`);
    return mapPlantDto(response);
  },

  // Care
  async getCareTasks() {
    const response = await api.get<CareTasksListDto>('/care');
    return response.tasks.map(mapCareTaskDto);
  },

  async toggleCareTask(taskId: string) {
    const response = await api.put<CareTasksListDto['tasks'][number]>(`/care/${taskId}/toggle`);
    return mapCareTaskDto(response);
  },

  async createCareTask(task: Omit<CareTask, 'id'>) {
    const response = await api.post<CareTasksListDto['tasks'][number]>('/care', {
      plantId: task.plantId,
      plantName: task.plantName,
      type: task.type,
      description: task.description,
      date: task.date,
      priority: task.priority,
    });
    return mapCareTaskDto(response);
  },

  async getTasksByDate(date: string) {
    const response = await api.get<CareTasksByDateDto>(`/care/by-date/${encodeURIComponent(date)}`);
    return response.tasks.map(mapCareTaskDto);
  },

  async updateCareTask(taskId: string, updates: Partial<CareTask>) {
    const response = await api.put<CareTasksListDto['tasks'][number]>(`/care/${taskId}`, {
      type: updates.type,
      description: updates.description,
      date: updates.date,
      isCompleted: updates.isCompleted,
      priority: updates.priority,
    });
    return mapCareTaskDto(response);
  },

  async deleteCareTask(taskId: string) {
    await api.delete<BasicMessageDto>(`/care/${taskId}`);
  },

  getCareStats() {
    return api.get<CareStatsDto>('/care/stats/summary');
  },

  // Alerts
  async getAlerts() {
    const response = await api.get<AlertsListDto>('/alerts');
    return response.alerts.map(mapAlertDto);
  },

  async markAlertAsRead(alertId: string) {
    const response = await api.put<AlertsListDto['alerts'][number]>(`/alerts/${alertId}/read`, { isRead: true });
    return mapAlertDto(response);
  },

  async markAllAlertsAsRead() {
    await api.put<BasicMessageDto>('/alerts/mark-all-read');
  },

  async dismissAlert(alertId: string) {
    await api.delete<BasicMessageDto>(`/alerts/${alertId}`);
  },

  async createAlert(payload: Omit<Alert, 'id' | 'timestamp' | 'isRead'>) {
    const response = await api.post<AlertsListDto['alerts'][number]>('/alerts', payload);
    return mapAlertDto(response);
  },

  async getUnreadAlertCount() {
    const response = await api.get<AlertUnreadCountDto>('/alerts/unread/count');
    return response.unread_count;
  },

  // Chat
  async getPlantMessages(plantId: string) {
    const response = await api.get<ChatMessagesListDto>(`/chat/messages?plant_id=${encodeURIComponent(plantId)}`);
    return response.messages.map(mapChatMessageDto);
  },

  async sendChatMessage(plantId: string, message: string) {
    return this.sendAiChatMessage(plantId, message);
  },

  async sendChatMessageLegacy(plantId: string, message: string) {
    const response = await api.post<ChatResponseDto>('/chat/send', { plant_id: plantId, message });
    return response.messages.map(mapChatMessageDto);
  },

  async createChatMessageLegacy(plantId: string, message: string) {
    const response = await api.post<ChatResponseDto>('/chat/message', { plant_id: plantId, message });
    return response.messages.map(mapChatMessageDto);
  },

  clearPlantMessages(plantId: string) {
    return api.delete<ChatClearMessagesDto>(`/chat/messages/clear?plant_id=${encodeURIComponent(plantId)}`);
  },

  // Scans
  async getAllScans(plantLookup: Map<string, Plant>) {
    const response = await api.get<ScansListDto>('/scans');
    return response.scans.map((scan) => mapScanHistoryItemDto(scan, plantLookup));
  },

  async getPlantScans(plantId: string, plantName: string, plantLookup: Map<string, Plant>) {
    const response = await api.get<ScanHistoryDto>(`/scans/plant/${plantId}`);
    return response.scans.map((scan) => mapScanHistoryItemDto(scan, plantLookup, plantId, plantName));
  },

  async getLatestScanForPlant(plantId: string, plantName: string, plantLookup: Map<string, Plant>) {
    const response = await api.get<ScanHistoryItemDto>(`/scans/latest?plant_id=${encodeURIComponent(plantId)}`);
    return mapScanHistoryItemDto(response, plantLookup, plantId, plantName);
  },

  async getScanById(scanId: string, plantLookup: Map<string, Plant>) {
    const response = await api.get<ScanHistoryItemDto>(`/scans/${scanId}`);
    return mapScanHistoryItemDto(response, plantLookup);
  },

  async runLegacyScan(plantId: string, imageBase64OrUrl: string, plantName: string, plantImage?: string) {
    const response = await api.post<ScanCreateResponseDto>('/scans', {
      plant_id: plantId,
      image_base64: imageBase64OrUrl,
      heatmap_url: null,
    });
    return mapScanFromAiReport(plantId, plantName, plantImage, response);
  },

  // AI
  async runAiScan(plantId: string, imageBase64OrUrl: string, plantName: string, plantImage?: string) {
    if (__DEV__) {
      console.log('[greenBuddyApi] runAiScan called with image:', imageBase64OrUrl ? `${imageBase64OrUrl.substring(0, 50)}... (${imageBase64OrUrl.length} chars)` : 'null');
    }

    // Use FormData for multipart/form-data upload
    const formData = new FormData();
    formData.append('plant_id', plantId);
    formData.append('heatmap_url', '');

    // Send base64 directly - backend parses it from form data
    formData.append('image_base64', imageBase64OrUrl);

    const token = getAuthToken();

    // NOTE: Do NOT manually set Content-Type when using FormData.
    // React Native/fetch must set it automatically with the correct multipart boundary.
    const response = await fetch(`${API_BASE_URL}/ai/scan`, {
      method: 'POST',
      headers: token ? { Authorization: `Bearer ${token}` } : undefined,
      body: formData,
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`Scan failed: ${response.status} ${errorText}`);
    }

    const data = await response.json() as AiScanResponseDto;
    return mapScanFromAiReport(plantId, plantName, plantImage, data);
  },

  async sendAiChatMessage(plantId: string, message: string) {
    const response = await api.post<ChatResponseDto>('/ai/chat', { plant_id: plantId, message });
    return response.messages.map(mapChatMessageDto);
  },
};
