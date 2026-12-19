import React, { useState, useRef, useEffect, useCallback, memo } from 'react';
import {
  View,
  StyleSheet,
  FlatList,
  TextInput,
  TouchableOpacity,
  Text,
  Keyboard,
  Platform,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Send } from 'lucide-react-native';
import { useChatStore } from '@/src/stores/chatStore';
import { ScreenContainer, AppHeader } from '@/src/shared/components';
import { useTheme } from '@/src/shared/theme/ThemeContext';
import { spacing, borderRadius } from '@/src/shared/theme/spacing';
import { typography } from '@/src/shared/theme/typography';
import { simulateChatResponse } from '@/src/shared/utils';

import type { Plant } from '@/src/features/plants/data/plants.mock';
import type { ChatMessage } from '@/src/features/assistant/data/chatMessages.mock';

const ChatMessageRow = memo(function ChatMessageRow({
  item,
  colors,
}: {
  item: ChatMessage;
  colors: ReturnType<typeof useTheme>['colors'];
}) {
  const isUser = item.sender === 'user';

  return (
    <View style={[styles.messageContainer, isUser && styles.userMessageContainer]}>
      <View
        style={[
          styles.messageBubble,
          {
            backgroundColor: isUser ? colors.primary : colors.surface,
            borderWidth: isUser ? 0 : 1,
            borderColor: colors.border,
          },
        ]}
      >
        <Text
          style={[
            styles.messageText,
            { color: colors.text },
            isUser && { color: colors.textInverse },
          ]}
        >
          {item.message}
        </Text>
      </View>
    </View>
  );
});

interface ChatAssistantScreenProps {
  onBack: () => void;
  selectedPlant?: Plant;
}

export function ChatAssistantScreen({ onBack, selectedPlant }: ChatAssistantScreenProps) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const messages = useChatStore((state) => state.messages);
  const addMessage = useChatStore((state) => state.addMessage);
  const loadMessages = useChatStore((state) => state.loadMessages);
  const sendMessage = useChatStore((state) => state.sendMessage);
  const error = useChatStore((state) => state.error);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [keyboardHeight, setKeyboardHeight] = useState(0);
  const [composerHeight, setComposerHeight] = useState(84);
  const listRef = useRef<FlatList>(null);

  const keyboardOffset = Math.max(0, keyboardHeight - insets.bottom);

  const keyExtractor = useCallback((item: ChatMessage) => item.id, []);

  const renderMessage = useCallback(
    ({ item }: { item: ChatMessage }) => <ChatMessageRow item={item} colors={colors} />,
    [colors]
  );

  useEffect(() => {
    listRef.current?.scrollToEnd({ animated: true });
  }, [messages]);

  useEffect(() => {
    if (selectedPlant?.id) {
      loadMessages(selectedPlant.id);
    }
  }, [loadMessages, selectedPlant?.id]);

  useEffect(() => {
    const showEvent = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvent = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';

    const showSubscription = Keyboard.addListener(showEvent, (event) => {
      setKeyboardHeight(event.endCoordinates.height);
      requestAnimationFrame(() => {
        listRef.current?.scrollToEnd({ animated: true });
      });
    });

    const hideSubscription = Keyboard.addListener(hideEvent, () => {
      setKeyboardHeight(0);
    });

    return () => {
      showSubscription.remove();
      hideSubscription.remove();
    };
  }, []);

  const handleSend = async () => {
    if (!input.trim()) return;

    const userMessage = input.trim();
    setInput('');

    setIsLoading(true);
    try {
      if (selectedPlant?.id) {
        await sendMessage(selectedPlant.id, userMessage);
      } else {
        addMessage({
          sender: 'user',
          message: userMessage,
          timestamp: new Date().toISOString(),
        });
        const response = await simulateChatResponse(userMessage);
        addMessage({
          sender: 'assistant',
          message: response,
          timestamp: new Date().toISOString(),
        });
      }
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <ScreenContainer scrollable={false}>
      <AppHeader title={selectedPlant ? `Chat: ${selectedPlant.name}` : 'Plant Assistant'} onBack={onBack} />
      <View style={styles.chatBody}>
        <View style={styles.messagesWrap}>
          <FlatList
            ref={listRef}
            data={messages}
            keyExtractor={keyExtractor}
            renderItem={renderMessage}
            contentContainerStyle={[
              styles.messagesContent,
              { paddingBottom: composerHeight + spacing.sm + keyboardOffset },
            ]}
            keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'}
            keyboardShouldPersistTaps="handled"
            removeClippedSubviews
            maxToRenderPerBatch={8}
            windowSize={7}
            initialNumToRender={10}
            scrollEnabled
          />
        </View>

        <View
          onLayout={(event) => setComposerHeight(event.nativeEvent.layout.height)}
          style={[
            styles.composerWrap,
            {
              bottom: keyboardOffset,
              backgroundColor: colors.surface,
              borderTopColor: colors.borderLight,
            },
          ]}
        >
          {isLoading && (
            <View style={[styles.typingContainer, { backgroundColor: colors.surfaceSecondary }]}> 
              <Text style={[styles.typingText, { color: colors.textSecondary }]}>Assistant is typing...</Text>
            </View>
          )}

          {!!error && (
            <View style={[styles.typingContainer, { backgroundColor: colors.errorLight }]}> 
              <Text style={[styles.typingText, { color: colors.error }]}>{error}</Text>
            </View>
          )}

          <View
            style={[
              styles.inputContainer,
              {
                paddingBottom: Math.max(insets.bottom, spacing.sm),
              },
            ]}
          >
            <TextInput
              style={[
                styles.input,
                { backgroundColor: colors.surfaceSecondary, color: colors.text },
              ]}
              placeholder="Ask about plant care..."
              value={input}
              onChangeText={setInput}
              placeholderTextColor={colors.textTertiary}
              editable={!isLoading}
              onFocus={() => listRef.current?.scrollToEnd({ animated: true })}
            />
            <TouchableOpacity
              style={[
                styles.sendButton,
                { backgroundColor: colors.primary },
                (!input.trim() || isLoading) && styles.sendButtonDisabled,
              ]}
              onPress={handleSend}
              disabled={!input.trim() || isLoading}
            >
              <Send size={18} color={colors.textInverse} />
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  messagesContent: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    paddingBottom: spacing.sm,
  },
  messagesWrap: {
    flex: 1,
  },
  chatBody: {
    flex: 1,
  },
  composerWrap: {
    position: 'absolute',
    left: 0,
    right: 0,
    borderTopWidth: 1,
  },
  messageContainer: {
    marginBottom: spacing.md,
    alignItems: 'flex-start',
  },
  userMessageContainer: {
    alignItems: 'flex-end',
  },
  messageBubble: {
    maxWidth: '80%',
    borderRadius: borderRadius.lg,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm + 2,
  },
  messageText: {
    ...typography.body,
    lineHeight: 22,
  },
  typingContainer: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
  },
  typingText: {
    ...typography.small,
    fontStyle: 'italic',
  },
  inputContainer: {
    flexDirection: 'row',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    gap: spacing.sm,
    alignItems: 'center',
  },
  input: {
    flex: 1,
    borderRadius: borderRadius.full,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm + 2,
    ...typography.body,
    minHeight: 44,
  },
  sendButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    justifyContent: 'center',
    alignItems: 'center',
  },
  sendButtonDisabled: {
    opacity: 0.4,
  },
});
