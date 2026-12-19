import React from 'react';
import { View, StyleSheet, Text } from 'react-native';
import { ScreenContainer, AppHeader, Card } from '@/src/shared/components';
import { useTheme } from '@/src/shared/theme/ThemeContext';
import { spacing } from '@/src/shared/theme/spacing';
import { typography } from '@/src/shared/theme/typography';

interface TermsOfServiceScreenProps {
  onBack: () => void;
}

export function TermsOfServiceScreen({ onBack }: TermsOfServiceScreenProps) {
  const { colors } = useTheme();

  return (
    <ScreenContainer scrollable noPadding>
      <AppHeader title="Terms of Service" onBack={onBack} />
      <View style={styles.content}>
        <Card>
          <Text style={[styles.title, { color: colors.text }]}>GreenBuddy Terms of Service</Text>
          <Text style={[styles.updated, { color: colors.textSecondary }]}>Last updated: April 14, 2026</Text>
          <Text style={[styles.body, { color: colors.textSecondary }]}>GreenBuddy provides plant care guidance and AI-generated suggestions for educational use. You remain responsible for real-world plant care decisions.</Text>
          <Text style={[styles.body, { color: colors.textSecondary }]}>You agree not to misuse the app, attempt unauthorized access, or upload harmful content. We may suspend access for abuse or violations.</Text>
          <Text style={[styles.body, { color: colors.textSecondary }]}>The service is provided as-is without warranties. By using GreenBuddy, you accept these terms.</Text>
        </Card>
      </View>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: spacing.xxl,
  },
  title: {
    ...typography.h4,
    marginBottom: spacing.xs,
  },
  updated: {
    ...typography.caption,
    marginBottom: spacing.md,
  },
  body: {
    ...typography.body,
    lineHeight: 22,
    marginBottom: spacing.sm,
  },
});
