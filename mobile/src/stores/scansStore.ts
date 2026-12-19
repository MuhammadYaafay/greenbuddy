import { create } from 'zustand';
import type { ScanResult } from '@/src/features/scan/data/scans.mock';
import { greenBuddyApi } from '@/src/shared/api/greenBuddyApi';
import { parseBackendDate } from '@/src/shared/utils/dateHelpers';
import { usePlantsStore } from './plantsStore';

interface ScansStore {
  scans: ScanResult[];
  isLoading: boolean;
  error: string | null;
  pendingScanImage: string | null;
  loadScans: () => Promise<void>;
  addScan: (scan: Omit<ScanResult, 'id'>) => void;
  runScan: (plantId: string, plantName: string, imageBase64OrUrl: string, plantImage?: string) => Promise<ScanResult>;
  loadScansForPlant: (plantId: string, plantName: string) => Promise<void>;
  getScansByPlantId: (plantId: string) => ScanResult[];
  getLatestScan: () => ScanResult | undefined;
  setPendingScanImage: (imageData: string | null) => void;
  getPendingScanImage: () => string | null;
}

export const useScansStore = create<ScansStore>((set, get) => ({
  scans: [],
  isLoading: false,
  error: null,
  pendingScanImage: null,

  loadScans: async () => {
    set({ isLoading: true, error: null });
    try {
      const plants = usePlantsStore.getState().plants;
      const lookup = new Map(plants.map((plant) => [plant.id, plant]));
      const scans = await greenBuddyApi.getAllScans(lookup);
      set({ scans, isLoading: false });
    } catch (error) {
      set({
        isLoading: false,
        error: error instanceof Error ? error.message : 'Failed to load scans',
      });
    }
  },

  addScan: (scan) => {
    set((state) => ({
      scans: [
        {
          ...scan,
          id: Date.now().toString(),
        } as ScanResult,
        ...state.scans,
      ],
    }));
  },

  runScan: async (plantId, plantName, imageBase64OrUrl, plantImage) => {
    set({ isLoading: true, error: null });
    try {
      const newScan = await greenBuddyApi.runAiScan(plantId, imageBase64OrUrl, plantName, plantImage);
      set((state) => ({ scans: [newScan, ...state.scans], isLoading: false }));

      // Create a health alert from the latest scan so Alerts tab reflects scan outcomes.
      try {
        const severityPriority =
          newScan.severity === 'severe'
            ? 'urgent'
            : newScan.severity === 'moderate'
              ? 'high'
              : newScan.severity === 'mild'
                ? 'medium'
                : 'low';

        const severityLabel = newScan.severity_label || newScan.severity;

        await greenBuddyApi.createAlert({
          type: 'health',
          title: `${plantName}: ${newScan.disease || newScan.diagnosis}`,
          description:
            newScan.scan_summary ||
            `Severity ${severityLabel} detected with ${newScan.confidence}% confidence.`,
          plantName,
          plantId,
          priority: severityPriority,
        });
      } catch (alertError) {
        if (__DEV__) {
          console.log('[scansStore] Failed to create scan alert:', alertError);
        }
      }

      return newScan;
    } catch (error) {
      set({
        isLoading: false,
        error: error instanceof Error ? error.message : 'Failed to run plant scan',
      });
      throw error;
    }
  },

  loadScansForPlant: async (plantId, plantName) => {
    set({ isLoading: true, error: null });
    try {
      const plants = usePlantsStore.getState().plants;
      const lookup = new Map(plants.map((plant) => [plant.id, plant]));
      const plantScans = await greenBuddyApi.getPlantScans(plantId, plantName, lookup);

      set((state) => {
        const withoutPlantScans = state.scans.filter((scan) => scan.plantId !== plantId);
        return {
          scans: [...plantScans, ...withoutPlantScans].sort(
            (a, b) => parseBackendDate(b.timestamp).getTime() - parseBackendDate(a.timestamp).getTime()
          ),
          isLoading: false,
        };
      });
    } catch (error) {
      set({
        isLoading: false,
        error: error instanceof Error ? error.message : 'Failed to load plant scans',
      });
    }
  },

  getScansByPlantId: (plantId) => {
    return get().scans.filter((scan) => scan.plantId === plantId);
  },

  getLatestScan: () => {
    const scans = get().scans;
    return scans.length > 0 ? scans[0] : undefined;
  },

  setPendingScanImage: (imageData: string | null) => {
    if (__DEV__) {
      console.log('[scansStore] Setting pendingScanImage:', imageData ? `${imageData.substring(0, 50)}... (${imageData.length} chars)` : 'null');
    }
    set({ pendingScanImage: imageData });
  },

  getPendingScanImage: () => {
    const img = get().pendingScanImage;
    if (__DEV__) {
      console.log('[scansStore] Getting pendingScanImage:', img ? `${img.substring(0, 50)}... (${img.length} chars)` : 'null');
    }
    return img;
  },
}));
