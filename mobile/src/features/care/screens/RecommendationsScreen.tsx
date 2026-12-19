import React from 'react';
import { View, StyleSheet, Text } from 'react-native';
import { BookOpen } from 'lucide-react-native';
import { ScreenContainer, AppHeader, PrimaryButton, Card } from '@/src/shared/components';
import { useTheme } from '@/src/shared/theme/ThemeContext';
import { spacing, borderRadius } from '@/src/shared/theme/spacing';
import { typography } from '@/src/shared/theme/typography';
import { useScansStore } from '@/src/stores/scansStore';
import { useCareScheduleStore } from '@/src/stores/careScheduleStore';
import { useToastStore } from '@/src/stores/toastStore';
import type { CareTask } from '@/src/features/care/data/careSchedule.mock';

interface RecommendationsScreenProps {
  scanId: string;
  onBack: () => void;
  onAddToSchedule: () => void;
}

export function RecommendationsScreen({ scanId, onBack, onAddToSchedule }: RecommendationsScreenProps) {
  const { colors } = useTheme();
  const scan = useScansStore((state) => state.scans.find((item) => item.id === scanId));
  const addTask = useCareScheduleStore((state) => state.addTask);
  const showToast = useToastStore((state) => state.showToast);

  if (!scan) {
    return (
      <ScreenContainer scrollable={false}>
        <AppHeader title="Treatment Plan" onBack={onBack} />
        <View style={styles.notFoundWrap}>
          <Text style={[styles.notFoundText, { color: colors.textSecondary }]}>Scan data not found.</Text>
        </View>
      </ScreenContainer>
    );
  }

  const report = (scan.full_report_json?.report as {
    treatment_plan?: Array<{ step?: number; action?: string; timing?: string; source?: string }>;
  } | undefined) ?? undefined;

  const recommendedActions = Object.entries(scan.recommended_actions ?? {})
    .filter(([, description]) => typeof description === 'string' && description.trim().length > 0)
    .map(([key, description]) => ({
      title: key.replace(/_/g, ' ').replace(/\b\w/g, (char) => char.toUpperCase()),
      description,
    }));

  const treatmentPlanFromReport = Array.isArray(report?.treatment_plan)
    ? report.treatment_plan
        .filter((step) => step && typeof step.action === 'string' && step.action.trim().length > 0)
        .map((step, index) => ({
          step: typeof step.step === 'number' ? step.step : index + 1,
          action: String(step.action),
          timing: typeof step.timing === 'string' ? step.timing : '',
          source: typeof step.source === 'string' ? step.source : '',
        }))
    : [];

  const treatmentPlan =
    treatmentPlanFromReport.length > 0
      ? treatmentPlanFromReport
      : scan.treatmentSteps.map((description, index) => ({
          step: index + 1,
          action: description,
          timing: '',
          source: '',
        }));

  const timelineText = scan.next_scan_days
    ? `Re-scan in about ${scan.next_scan_days} day${scan.next_scan_days === 1 ? '' : 's'}`
    : scan.treatmentDuration;

  const inferTaskType = (text: string): CareTask['type'] => {
    const normalized = text.toLowerCase();
    if (normalized.includes('water')) return 'water';
    if (normalized.includes('fertiliz')) return 'fertilize';
    if (normalized.includes('prun') || normalized.includes('trim') || normalized.includes('remove')) return 'prune';
    if (normalized.includes('repot')) return 'repot';
    return 'mist';
  };

  const inferPriority = (): CareTask['priority'] => {
    if (scan.severity === 'severe') return 'high';
    if (scan.severity === 'moderate') return 'medium';
    return 'low';
  };

  const handleAddToSchedule = async () => {
    const baseDescription =
      scan.treatment_applied ||
      treatmentPlan[0]?.action ||
      recommendedActions[0]?.description ||
      scan.scan_summary ||
      'Follow AI treatment recommendations';

    const date = new Date();
    const dateString = date.toISOString().slice(0, 10);

    try {
      await addTask({
        plantId: scan.plantId,
        plantName: scan.plantName,
        type: inferTaskType(baseDescription),
        description: baseDescription,
        date: dateString,
        isCompleted: false,
        priority: inferPriority(),
      });

      try {
        onAddToSchedule();
      } catch {
        // Ignore navigation callback failures; task was already added.
      }

      showToast({
        message: 'A care task was created from this treatment plan.',
        kind: 'success',
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to add task to schedule.';
      showToast({ message, kind: 'error' });
    }
  };

  return (
    <ScreenContainer scrollable>
      <AppHeader title="Treatment Plan" onBack={onBack} />

      <Card>
        <Text style={[styles.overviewTitle, { color: colors.text }]}>Recovery Timeline</Text>
        <Text style={[styles.timeline, { color: colors.primary }]}>{timelineText}</Text>
        {scan.scan_summary ? (
          <Text style={[styles.description, { color: colors.textSecondary }]}>{scan.scan_summary}</Text>
        ) : null}
      </Card>

      {recommendedActions.length > 0 ? (
        <Card>
          <Text style={[styles.sourcesTitle, { color: colors.text }]}>Recommended Actions</Text>
          <View style={styles.recommendedActionsList}>
            {recommendedActions.map((item) => (
              <View key={item.title} style={[styles.recommendedActionItem, { backgroundColor: colors.surfaceSecondary }]}> 
                <Text style={[styles.recommendedActionTitle, { color: colors.primary }]}>{item.title}</Text>
                <Text style={[styles.recommendedActionDescription, { color: colors.textSecondary }]}>{item.description}</Text>
              </View>
            ))}
          </View>
        </Card>
      ) : null}

      <View style={styles.stepsContainer}>
        {treatmentPlan.map((item) => (
          <Card key={item.step}>
            <View style={styles.stepHeader}>
              <View style={[styles.stepNumber, { backgroundColor: colors.primaryLight }]}>
                <Text style={[styles.stepNumberText, { color: colors.primary }]}>{item.step}</Text>
              </View>
              <View style={styles.stepContent}>
                <Text style={[styles.stepTitle, { color: colors.text }]}>{item.action}</Text>
                {item.timing ? (
                  <Text style={[styles.stepMeta, { color: colors.textSecondary }]}>Timing: {item.timing}</Text>
                ) : null}
                {item.source ? (
                  <Text style={[styles.stepMeta, { color: colors.textSecondary }]}>Source: {item.source}</Text>
                ) : null}
                {!item.timing && !item.source ? (
                  <Text style={[styles.stepDescription, { color: colors.textSecondary }]}> 
                    Follow this treatment action as recommended.
                  </Text>
                ) : null}
              </View>
            </View>
          </Card>
        ))}
      </View>

      <Card>
        <Text style={[styles.sourcesTitle, { color: colors.text }]}>Verified Sources</Text>
        {scan.verified_sources && scan.verified_sources.length > 0 ? (
          <View style={styles.sourcesList}>
            {scan.verified_sources.map((source) => (
              <View key={source} style={styles.sourceItem}>
                <View style={[styles.sourceIconContainer, { backgroundColor: colors.primaryLight }]}> 
                  <BookOpen size={18} color={colors.primary} />
                </View>
                <View style={styles.sourceTextWrap}>
                  <Text style={[styles.sourceName, { color: colors.text }]}>{source}</Text>
                </View>
              </View>
            ))}
          </View>
        ) : (
          <Text style={[styles.description, { color: colors.textSecondary }]}>No verified sources were returned in this scan.</Text>
        )}
      </Card>

      <View style={styles.actions}>
        <PrimaryButton label="Add to Schedule" onPress={handleAddToSchedule} size="lg" />
      </View>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  overviewTitle: {
    ...typography.h4,
    marginBottom: spacing.sm,
  },
  timeline: {
    ...typography.h3,
    marginBottom: spacing.sm,
  },
  description: {
    ...typography.body,
    lineHeight: 24,
  },
  stepsContainer: {
    marginTop: spacing.sm,
  },
  recommendedActionsList: {
    gap: spacing.sm,
  },
  recommendedActionItem: {
    borderRadius: borderRadius.md,
    paddingVertical: spacing.sm + 2,
    paddingHorizontal: spacing.md,
    gap: spacing.xs,
  },
  recommendedActionTitle: {
    ...typography.caption,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
    fontWeight: '700',
  },
  recommendedActionDescription: {
    ...typography.bodyMedium,
    lineHeight: 21,
  },
  stepHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.md,
  },
  stepNumber: {
    width: 36,
    height: 36,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  stepNumberText: {
    ...typography.h4,
    fontWeight: '700',
  },
  stepContent: {
    flex: 1,
  },
  stepTitle: {
    ...typography.bodyMedium,
    fontWeight: '600',
    marginBottom: spacing.xs,
  },
  stepDescription: {
    ...typography.small,
    lineHeight: 20,
    marginTop: spacing.xs,
  },
  stepMeta: {
    ...typography.caption,
    marginTop: spacing.xs,
  },
  sourcesTitle: {
    ...typography.h4,
    marginBottom: spacing.md,
  },
  sourcesList: {
    gap: spacing.md,
  },
  sourceItem: {
    flexDirection: 'row',
    gap: spacing.md,
    alignItems: 'center',
  },
  sourceIconContainer: {
    width: 40,
    height: 40,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  sourceTextWrap: {
    flex: 1,
  },
  sourceName: {
    ...typography.bodyMedium,
    fontWeight: '600',
  },
  notFoundWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.xl,
  },
  notFoundText: {
    ...typography.body,
    textAlign: 'center',
  },
  actions: {
    marginBottom: spacing.xxl,
  },
});
