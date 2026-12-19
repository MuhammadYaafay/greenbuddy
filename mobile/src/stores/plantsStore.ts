import { create } from 'zustand';
import type { Plant } from '@/src/features/plants/data/plants.mock';
import { greenBuddyApi } from '@/src/shared/api/greenBuddyApi';
import type { CreatePlantInput } from '@/src/shared/api/greenBuddyApi';

interface PlantsStore {
  plants: Plant[];
  isLoading: boolean;
  error: string | null;
  loadPlants: () => Promise<void>;
  addPlant: (plant: CreatePlantInput) => Promise<void>;
  updatePlant: (id: string, plant: Partial<Plant>) => Promise<void>;
  deletePlant: (id: string) => Promise<void>;
  getPlantById: (id: string) => Plant | undefined;
}

export const usePlantsStore = create<PlantsStore>((set, get) => ({
  plants: [],
  isLoading: false,
  error: null,

  loadPlants: async () => {
    set({ isLoading: true, error: null });
    try {
      const plants = await greenBuddyApi.getPlants();
      set({ plants, isLoading: false });
    } catch (error) {
      set({
        isLoading: false,
        error: error instanceof Error ? error.message : 'Failed to load plants',
      });
    }
  },

  addPlant: async (plant) => {
    const createdPlant = await greenBuddyApi.createPlant(plant);
    set((state) => ({ plants: [...state.plants, createdPlant] }));
  },

  updatePlant: async (id, updates) => {
    const updatedPlant = await greenBuddyApi.updatePlant(id, updates);
    set((state) => ({
      plants: state.plants.map((plant) => (plant.id === id ? updatedPlant : plant)),
    }));
  },

  deletePlant: async (id) => {
    await greenBuddyApi.deletePlant(id);
    set((state) => ({ plants: state.plants.filter((plant) => plant.id !== id) }));
  },

  getPlantById: (id) => {
    return get().plants.find((plant) => plant.id === id);
  },
}));
