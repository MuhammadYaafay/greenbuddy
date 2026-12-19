import React from 'react';
import { View, StyleSheet, Text } from 'react-native';
import { ScreenContainer, AppHeader, Card } from '@/src/shared/components';
import { useTheme } from '@/src/shared/theme/ThemeContext';
import { spacing } from '@/src/shared/theme/spacing';
import { typography } from '@/src/shared/theme/typography';

interface PrivacyPolicyScreenProps {
  onBack: () => void;
}

export function PrivacyPolicyScreen({ onBack }: PrivacyPolicyScreenProps) {
  const { colors } = useTheme();

  return (
    <ScreenContainer scrollable noPadding>
      <AppHeader title="Privacy Policy" onBack={onBack} />
      <View style={styles.content}>
        <Card>
          <Text style={[styles.title, { color: colors.text }]}>GreenBuddy Privacy Policy</Text>
          <Text style={[styles.updated, { color: colors.textSecondary }]}>Last updated: April 14, 2026</Text>
          <Text style={[styles.body, { color: colors.textSecondary }]}>We collect account details such as your name and email, and app data like plant records, scans, and care activity to provide core GreenBuddy features.</Text>
          <Text style={[styles.body, { color: colors.textSecondary }]}>We use your data to power personalized insights, care reminders, and AI assistance. We do not sell your personal information.</Text>
          <Text style={[styles.body, { color: colors.textSecondary }]}>You may request account updates or deletion by contacting support. Continued use of GreenBuddy means you agree to this policy.</Text>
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
