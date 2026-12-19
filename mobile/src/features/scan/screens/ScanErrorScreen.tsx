import React from 'react';
import { View, StyleSheet, Text } from 'react-native';
import { AlertCircle, Sun, Target, Camera, RotateCcw, Maximize } from 'lucide-react-native';
import { ScreenContainer, AppHeader, PrimaryButton, Card } from '@/src/shared/components';
import { useTheme } from '@/src/shared/theme/ThemeContext';
import { spacing, borderRadius } from '@/src/shared/theme/spacing';
import { typography } from '@/src/shared/theme/typography';

interface ScanErrorScreenProps {
  onRetry: () => void;
  onBack: () => void;
  message?: string;
}

export function ScanErrorScreen({ onRetry, onBack, message }: ScanErrorScreenProps) {
  const { colors } = useTheme();

  const tips = [
    { Icon: Sun, text: 'Ensure good lighting (natural light preferred)' },
    { Icon: Target, text: 'Capture the affected area clearly' },
    { Icon: Camera, text: 'Use a close-up shot of the leaves' },
    { Icon: RotateCcw, text: 'Try taking from different angles' },
    { Icon: Maximize, text: 'Keep the image steady and in focus' },
  ];

  return (
    <ScreenContainer scrollable>
      <AppHeader title="Scan Error" onBack={onBack} />

      <View style={styles.container}>
        <View style={[styles.iconContainer, { backgroundColor: colors.errorLight }]}>
          <AlertCircle size={36} color={colors.error} />
        </View>

        <Card>
          <Text style={[styles.errorTitle, { color: colors.error }]}>Unable to Process Image</Text>
          <Text style={[styles.errorMessage, { color: colors.textSecondary }]}>
            {message || 'The image could not be analyzed. Please ensure the plant is clearly visible and well-lit.'}
          </Text>
        </Card>

        <Card>
          <Text style={[styles.tipsTitle, { color: colors.text }]}>Tips for Better Results</Text>
          <View style={styles.tipsList}>
            {tips.map((tip, index) => (
              <View key={index} style={styles.tip}>
                <View style={[styles.tipIconContainer, { backgroundColor: colors.primaryLight }]}>
                  <tip.Icon size={16} color={colors.primary} />
                </View>
                <Text style={[styles.tipText, { color: colors.textSecondary }]}>{tip.text}</Text>
              </View>
            ))}
          </View>
        </Card>

        <View style={styles.actions}>
          <PrimaryButton label="Try Again" onPress={onRetry} size="lg" />
          <PrimaryButton label="Go Back" onPress={onBack} variant="outline" size="lg" />
        </View>
      </View>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  iconContainer: {
    width: 72,
    height: 72,
    borderRadius: 36,
    justifyContent: 'center',
    alignItems: 'center',
    alignSelf: 'center',
    marginBottom: spacing.lg,
  },
  errorTitle: {
    ...typography.h3,
    marginBottom: spacing.sm,
  },
  errorMessage: {
    ...typography.body,
    lineHeight: 24,
  },
  tipsTitle: {
    ...typography.h4,
    marginBottom: spacing.md,
  },
  tipsList: {
    gap: spacing.md,
  },
  tip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  tipIconContainer: {
    width: 32,
    height: 32,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
  },
  tipText: {
    ...typography.bodyMedium,
    flex: 1,
    lineHeight: 20,
  },
  actions: {
    gap: spacing.sm,
    marginTop: spacing.md,
  },
});
