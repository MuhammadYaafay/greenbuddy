export interface ChatMessage {
  id: string;
  sender: 'user' | 'assistant';
  role?: 'user' | 'assistant' | 'scan_event';
  message: string;
  timestamp: string;
  plant_id?: string;
  scan_id?: string | null;
  user_id?: string | null;
  created_at?: string;
}

export const suggestedQuestions = [
  'How do I increase humidity for my fern?',
  'What should I do about brown leaf tips?',
  'How often should I fertilize my plants?',
  'What are the signs of overwatering?',
  'Can I propagate my plant?',
];
