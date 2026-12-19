export interface Plant {
  id: string;
  _id?: string;
  user_id?: string;
  name: string;
  type: 'Succulent' | 'Fern' | 'Flowering' | 'Vegetable' | 'Herb' | 'Tree';
  location: 'Indoor' | 'Outdoor';
  age_months?: number | null;
  healthScore: number;
  health_score?: number;
  image: string;
  lastWatered: string;
  nextWaterDate: string;
  sunlight: string;
  wateringFrequency: string;
  fertilizeFrequency: string;
  notes: string;
  addedDate: string;
  created_at?: string;
  updated_at?: string;
}
