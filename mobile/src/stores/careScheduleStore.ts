import { create } from 'zustand';
import type { CareTask } from '@/src/features/care/data/careSchedule.mock';
import { greenBuddyApi } from '@/src/shared/api/greenBuddyApi';

interface CareScheduleStore {
  tasks: CareTask[];
  isLoading: boolean;
  error: string | null;
  loadTasks: () => Promise<void>;
  toggleTaskCompletion: (id: string) => Promise<void>;
  addTask: (task: Omit<CareTask, 'id'>) => Promise<void>;
  getTasksByDate: (date: string) => CareTask[];
  getCompletedCount: () => number;
}

export const useCareScheduleStore = create<CareScheduleStore>((set, get) => ({
  tasks: [],
  isLoading: false,
  error: null,

  loadTasks: async () => {
    set({ isLoading: true, error: null });
    try {
      const tasks = await greenBuddyApi.getCareTasks();
      set({ tasks, isLoading: false });
    } catch (error) {
      set({
        isLoading: false,
        error: error instanceof Error ? error.message : 'Failed to load care tasks',
      });
    }
  },

  toggleTaskCompletion: async (id) => {
    const updated = await greenBuddyApi.toggleCareTask(id);
    set((state) => ({ tasks: state.tasks.map((task) => (task.id === id ? updated : task)) }));
  },

  addTask: async (task) => {
    const created = await greenBuddyApi.createCareTask(task);
    set((state) => ({ tasks: [...state.tasks, created] }));
  },

  getTasksByDate: (date) => {
    return get().tasks.filter((task) => task.date === date);
  },

  getCompletedCount: () => {
    return get().tasks.filter((task) => task.isCompleted).length;
  },
}));
