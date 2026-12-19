export interface Alert {
  id: string;
  type: 'water' | 'fertilize' | 'pest' | 'health';
  title: string;
  description: string;
  plantName: string;
  plantId: string;
  priority: 'urgent' | 'high' | 'medium' | 'low';
  timestamp: string;
  isRead: boolean;
}
