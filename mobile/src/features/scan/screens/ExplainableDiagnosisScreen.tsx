import React from 'react';
import { View, StyleSheet, Text } from 'react-native';
import { BookOpen } from 'lucide-react-native';
import { ScreenContainer, AppHeader, Card } from '@/src/shared/components';
import { useTheme } from '@/src/shared/theme/ThemeContext';
import { spacing, borderRadius } from '@/src/shared/theme/spacing';
import { typography } from '@/src/shared/theme/typography';
import { ScrollView } from 'react-native';
import { useScansStore } from '@/src/stores/scansStore';

interface ExplainableDiagnosisScreenProps {
  scanId?: string;
  onBack: () => void;
}

export function ExplainableDiagnosisScreen({ onBack, scanId }: ExplainableDiagnosisScreenProps) {
  const { colors } = useTheme();
  const scans = useScansStore((state) => state.scans);
  const latestScan = useScansStore((state) => state.getLatestScan());
  const scan = scanId ? scans.find((item) => item.id === scanId) : latestScan;

  const features = [
    {
      name: 'Leaf Color',
      score: Math.round((scan?.confidence_breakdown?.leaf_color?.score ?? 0) * 100),
      observation: scan?.confidence_breakdown?.leaf_color?.observation,
    },
    {
      name: 'Texture Pattern',
      score: Math.round((scan?.confidence_breakdown?.texture_pattern?.score ?? 0) * 100),
      observation: scan?.confidence_breakdown?.texture_pattern?.observation,
    },
    {
      name: 'Shape Deformation',
      score: Math.round((scan?.confidence_breakdown?.shape_deformation?.score ?? 0) * 100),
      observation: scan?.confidence_breakdown?.shape_deformation?.observation,
    },
    {
      name: 'Overall Health',
      score: Math.round((scan?.confidence_breakdown?.overall_health?.score ?? 0) * 100),
      observation: scan?.confidence_breakdown?.overall_health?.observation,
    },
  ].filter((feature) => feature.score > 0 || (feature.observation && feature.observation.trim().length > 0));

  const heatmapColors = [
    '#FFE5E5', '#FFB3B3', '#E5F5E5',
    '#FFD9B3', '#FFA5A5', '#FF7070',
    '#B3E5FC', '#FFE5E5', '#FFFFCC',
  ];

  return (
    <ScreenContainer scrollable={false}>
      <AppHeader title="Diagnosis Explanation" onBack={onBack} />
      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>

      <Card>
        <Text style={[styles.title, { color: colors.text }]}>Visual Analysis</Text>
        <View style={styles.heatmapGrid}>
          {heatmapColors.map((color, index) => (
            <View key={index} style={[styles.heatmapCell, { backgroundColor: color }]} />
          ))}
        </View>
        <Text style={[styles.heatmapLabel, { color: colors.textTertiary }]}>
          Affected regions (red = severe, yellow = mild)
        </Text>
      </Card>

      <Card>
        <Text style={[styles.title, { color: colors.text }]}>Confidence Breakdown</Text>
        {features.length > 0 ? (
          <View style={styles.features}>
            {features.map((feature, index) => (
              <View key={`${feature.name}-${index}`} style={styles.feature}>
                <View style={styles.featureHeader}>
                  <Text style={[styles.featureName, { color: colors.text }]}>{feature.name}</Text>
                  <Text style={[styles.featureScore, { color: colors.primary }]}>{feature.score}%</Text>
                </View>
                <View style={[styles.progressBar, { backgroundColor: colors.surfaceSecondary }]}> 
                  <View
                    style={[styles.progressFill, { width: `${feature.score}%`, backgroundColor: colors.primary }]}
                  />
                </View>
                {feature.observation ? (
                  <Text style={[styles.featureObservation, { color: colors.textSecondary }]}>{feature.observation}</Text>
                ) : null}
              </View>
            ))}
          </View>
        ) : (
          <Text style={[styles.explanation, { color: colors.textSecondary }]}>No confidence breakdown was returned for this scan.</Text>
        )}
      </Card>

      <Card>
        <Text style={[styles.title, { color: colors.text }]}>Detailed Explanation</Text>
        <Text style={[styles.explanation, { color: colors.textSecondary }]}>
          {scan?.chat_narrative || scan?.scan_summary || 'No explanation narrative was returned for this scan.'}
        </Text>
      </Card>

      <Card>
        <Text style={[styles.title, { color: colors.text }]}>Verified Sources</Text>
        {scan?.verified_sources && scan.verified_sources.length > 0 ? (
          <View style={styles.sourcesList}>
            {scan.verified_sources.map((source) => (
              <View key={source} style={styles.source}>
                <View style={[styles.sourceIconContainer, { backgroundColor: colors.primaryLight }]}> 
                  <BookOpen size={18} color={colors.primary} />
                </View>
                <View style={styles.sourceContent}>
                  <Text style={[styles.sourceName, { color: colors.text }]}>{source}</Text>
                </View>
              </View>
            ))}
          </View>
        ) : (
          <Text style={[styles.explanation, { color: colors.textSecondary }]}>No verified sources were returned for this scan.</Text>
        )}
      </Card>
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
  title: {
    ...typography.h4,
    marginBottom: spacing.md,
  },
  heatmapGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    borderRadius: borderRadius.sm,
    overflow: 'hidden',
    marginBottom: spacing.sm,
  },
  heatmapCell: {
    width: '33.33%',
    height: 44,
  },
  heatmapLabel: {
    ...typography.caption,
    textAlign: 'center',
  },
  features: {
    gap: spacing.md,
  },
  feature: {
    gap: spacing.sm,
  },
  featureHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  featureName: {
    ...typography.bodyMedium,
  },
  featureScore: {
    ...typography.bodyMedium,
    fontWeight: '700',
  },
  featureObservation: {
    ...typography.small,
    lineHeight: 20,
  },
  progressBar: {
    height: 6,
    borderRadius: 3,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 3,
  },
  explanation: {
    ...typography.body,
    lineHeight: 24,
  },
  sourcesList: {
    gap: spacing.md,
  },
  source: {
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
  sourceContent: {
    flex: 1,
  },
  sourceName: {
    ...typography.bodyMedium,
    fontWeight: '600',
  },
});
