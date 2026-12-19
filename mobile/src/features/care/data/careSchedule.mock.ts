export interface CareTask {
  id: string;
  plantId: string;
  plantName: string;
  type: 'water' | 'fertilize' | 'prune' | 'repot' | 'mist';
  description: string;
  date: string;
  isCompleted: boolean;
  priority: 'high' | 'medium' | 'low';
}
