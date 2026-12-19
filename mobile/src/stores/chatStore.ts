import { create } from 'zustand';
import type { ChatMessage } from '@/src/features/assistant/data/chatMessages.mock';
import { greenBuddyApi } from '@/src/shared/api/greenBuddyApi';

interface ChatStore {
  messages: ChatMessage[];
  activePlantId: string | null;
  isLoading: boolean;
  error: string | null;
  loadMessages: (plantId: string) => Promise<void>;
  sendMessage: (plantId: string, message: string) => Promise<void>;
  addMessage: (message: Omit<ChatMessage, 'id'>) => void;
  clearMessages: () => void;
}

export const useChatStore = create<ChatStore>((set) => ({
  messages: [],
  activePlantId: null,
  isLoading: false,
  error: null,

  loadMessages: async (plantId) => {
    set({ isLoading: true, error: null, activePlantId: plantId });
    try {
      const messages = await greenBuddyApi.getPlantMessages(plantId);
      set({ messages, isLoading: false });
    } catch (error) {
      set({
        isLoading: false,
        error: error instanceof Error ? error.message : 'Failed to load messages',
      });
    }
  },

  sendMessage: async (plantId, message) => {
    set({ isLoading: true, error: null, activePlantId: plantId });
    try {
      const messages = await greenBuddyApi.sendChatMessage(plantId, message);
      set({ messages, isLoading: false });
    } catch (error) {
      set({
        isLoading: false,
        error: error instanceof Error ? error.message : 'Failed to send message',
      });
      throw error;
    }
  },

  addMessage: (message) => {
    set((state) => ({
      messages: [
        ...state.messages,
        {
          ...message,
          id: Date.now().toString(),
        } as ChatMessage,
      ],
    }));
  },

  clearMessages: () => {
    set({ messages: [] });
  },
}));
