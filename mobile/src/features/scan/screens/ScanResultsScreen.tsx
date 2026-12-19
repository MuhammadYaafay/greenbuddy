import React from 'react';
import { View, StyleSheet, Text, Image, ScrollView } from 'react-native';
import { ScreenContainer, AppHeader, PrimaryButton, Card, Badge } from '@/src/shared/components';
import { useTheme } from '@/src/shared/theme/ThemeContext';
import { spacing, borderRadius } from '@/src/shared/theme/spacing';
import { typography } from '@/src/shared/theme/typography';
import { useScansStore } from '@/src/stores/scansStore';

interface ScanResultsScreenProps {
  scanId: string;
  onBack: () => void;
  onViewTreatment: (scanId: string) => void;
  onAskAI: () => void;
}

export function ScanResultsScreen({ scanId, onBack, onViewTreatment, onAskAI }: ScanResultsScreenProps) {
  const { colors } = useTheme();
  const scan = useScansStore((state) => state.scans.find((s) => s.id === scanId));

  if (!scan) {
    return (
      <ScreenContainer scrollable={false}>
        <AppHeader title="Scan Results" onBack={onBack} />
        <Text style={[styles.notFound, { color: colors.textSecondary }]}>Scan not found</Text>
      </ScreenContainer>
    );
  }

  const severityColor = {
    healthy: colors.success,
    mild: colors.warning,
    moderate: colors.warningDark,
    severe: colors.error,
  }[scan.severity];

  const recommendedActions = [
    ...Object.entries(scan.recommended_actions ?? {})
      .filter(([, value]) => typeof value === 'string' && value.trim().length > 0)
      .map(([key, value]) => ({
        label: key.replace(/_/g, ' ').replace(/\b\w/g, (char) => char.toUpperCase()),
        value,
      })),
  ];

  const diagnosisTitle = scan.disease && scan.disease !== scan.scan_summary && scan.disease.length < 60
    ? scan.disease
    : scan.severity === 'healthy'
      ? 'Plant Looks Healthy'
      : scan.severity_label
        ? `${scan.severity_label} Detected`
        : `${scan.plantName} — Scan Report`;

  return (
    <ScreenContainer scrollable={false}>
      <AppHeader title="Scan Results" onBack={onBack} />
      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
      <Image source={{ uri: scan.image }} style={[styles.image, { backgroundColor: colors.surfaceSecondary }]} />

      <Card>
        <View style={styles.diagnosisHeader}>
          <View style={styles.diagnosisContent}>
            <Text style={[styles.diagnosis, { color: colors.text }]} numberOfLines={2}>
              {diagnosisTitle}
            </Text>
            <Text style={[styles.plant, { color: colors.textSecondary }]} numberOfLines={1}>
              {scan.plantName}
            </Text>
          </View>
          <Badge
            label={scan.severity === 'healthy' ? 'Healthy' : 'Needs Attention'}
            variant={scan.severity === 'healthy' ? 'success' : scan.severity === 'mild' ? 'warning' : 'error'}
          />
        </View>
        {scan.scan_summary ? (
          <Text style={[styles.summary, { color: colors.textSecondary }]}>{scan.scan_summary}</Text>
        ) : null}
      </Card>

      <Card>
        <View style={styles.confidenceHeader}>
          <Text style={[styles.confidenceLabel, { color: colors.textSecondary }]}>Confidence Level</Text>
          <Text style={[styles.confidenceValue, { color: colors.primary }]}>{scan.confidence}%</Text>
        </View>
        <View style={[styles.confidenceBar, { backgroundColor: colors.surfaceSecondary }]}>
          <View style={[styles.confidenceFill, { width: `${scan.confidence}%`, backgroundColor: severityColor }]} />
        </View>
      </Card>

      <Card>
        <Text style={[styles.sectionTitle, { color: colors.text }]}>Affected Areas</Text>
        <Text style={[styles.description, { color: colors.textSecondary }]}>{scan.affectedAreas}</Text>
      </Card>

      <Card>
        <Text style={[styles.sectionTitle, { color: colors.text }]}>Recommended Actions</Text>
        {recommendedActions.length > 0 ? (
          <View style={styles.actionBuckets}>
            {recommendedActions.map((action) => (
              <View key={action.label} style={[styles.actionBucket, { backgroundColor: colors.surfaceSecondary }]}> 
                <Text style={[styles.actionBucketLabel, { color: colors.primary }]}>{action.label}</Text>
                <Text style={[styles.actionBucketText, { color: colors.textSecondary }]}>{action.value}</Text>
              </View>
            ))}
          </View>
        ) : scan.scan_summary ? (
          <Text style={[styles.description, { color: colors.textSecondary }]}>{scan.scan_summary}</Text>
        ) : (
          <Text style={[styles.description, { color: colors.textSecondary }]}>No structured recommended actions were returned.</Text>
        )}
        {scan.next_scan_days != null ? (
          <Text style={[styles.duration, { color: colors.textTertiary }]}>Suggested re-scan in {scan.next_scan_days} days.</Text>
        ) : null}
      </Card>

      <View style={styles.actions}>
        <PrimaryButton label="View Full Treatment Plan" onPress={() => onViewTreatment(scan.id)} size="lg" />
        <PrimaryButton label="Ask AI Assistant" onPress={onAskAI} variant="secondary" size="lg" />
      </View>
      </ScrollView>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  scrollContent: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: spacing.xxl,
  },
  image: {
    width: '100%',
    height: 200,
    borderRadius: borderRadius.lg,
    marginBottom: spacing.md,
  },
  diagnosisHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  diagnosisContent: {
    flex: 1,
    marginRight: spacing.md,
    minWidth: 0,
  },
  diagnosis: {
    ...typography.h3,
    lineHeight: 30,
  },
  plant: {
    ...typography.bodyMedium,
    marginTop: spacing.xs,
  },
  summary: {
    ...typography.body,
    marginTop: spacing.md,
    lineHeight: 23,
  },
  confidenceHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.sm,
  },
  confidenceLabel: {
    ...typography.bodyMedium,
  },
  confidenceValue: {
    ...typography.h4,
  },
  confidenceBar: {
    height: 8,
    borderRadius: 4,
    overflow: 'hidden',
  },
  confidenceFill: {
    height: '100%',
    borderRadius: 4,
  },
  sectionTitle: {
    ...typography.h4,
    marginBottom: spacing.md,
  },
  description: {
    ...typography.body,
    lineHeight: 24,
  },
  actionBuckets: {
    gap: spacing.sm,
    marginBottom: spacing.md,
  },
  actionBucket: {
    borderRadius: borderRadius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm + 2,
    gap: spacing.xs,
  },
  actionBucketLabel: {
    ...typography.caption,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  actionBucketText: {
    ...typography.bodyMedium,
    lineHeight: 21,
  },
  duration: {
    ...typography.small,
    fontStyle: 'italic',
    marginTop: spacing.sm,
  },
  notFound: {
    ...typography.body,
    textAlign: 'center',
    marginTop: spacing.xxl,
  },
  actions: {
    gap: spacing.sm,
    marginBottom: spacing.xxl,
  },
});
