import React, { useEffect, useMemo } from 'react';
import { View, StyleSheet, Text, FlatList } from 'react-native';
import { TrendingUp, Calendar, Heart, Droplets } from 'lucide-react-native';
import { usePlantsStore } from '@/src/stores/plantsStore';
import { useScansStore } from '@/src/stores/scansStore';
import { ScreenContainer, AppHeader, Card } from '@/src/shared/components';
import { useTheme } from '@/src/shared/theme/ThemeContext';
import { spacing, borderRadius } from '@/src/shared/theme/spacing';
import { typography } from '@/src/shared/theme/typography';
import { parseBackendDate } from '@/src/shared/utils/dateHelpers';

interface ViewAnalyticsScreenProps {
  plantId: string;
  onBack: () => void;
}

export function ViewAnalyticsScreen({ plantId, onBack }: ViewAnalyticsScreenProps) {
  const { colors } = useTheme();
  const plant = usePlantsStore((state) => state.getPlantById(plantId));
  const scans = useScansStore((state) => state.scans);
  const loadScansForPlant = useScansStore((state) => state.loadScansForPlant);

  useEffect(() => {
    if (plant) {
      loadScansForPlant(plant.id, plant.name);
    }
  }, [loadScansForPlant, plant]);

  const plantScans = useMemo(
    () =>
      scans
        .filter((scan) => scan.plantId === plantId)
        .sort((a, b) => parseBackendDate(a.timestamp).getTime() - parseBackendDate(b.timestamp).getTime()),
    [scans, plantId]
  );

  const latestScan = plantScans.length > 0 ? plantScans[plantScans.length - 1] : undefined;
  const previousScan = plantScans.length > 1 ? plantScans[plantScans.length - 2] : undefined;

  const latestHealth = latestScan?.health_score != null
    ? Math.round(latestScan.health_score * 100)
    : plant.healthScore;

  const previousHealth = previousScan?.health_score != null
    ? Math.round(previousScan.health_score * 100)
    : latestHealth;

  const trendDelta = latestHealth - previousHealth;
  const severityDisplay = latestScan?.severity_label || (latestScan ? latestScan.severity : 'No scan');

  const analyticsData = [
    {
      id: '1',
      label: 'Current Health Score',
      value: latestHealth.toString(),
      unit: '%',
      icon: Heart,
      color: latestHealth >= 80 ? colors.success : latestHealth >= 60 ? colors.warning : colors.error,
    },
    {
      id: '2',
      label: 'Model Confidence',
      value: latestScan ? latestScan.confidence.toString() : '-',
      unit: latestScan ? '%' : '',
      icon: TrendingUp,
      color: colors.primary,
    },
    {
      id: '3',
      label: 'Next Recommended Scan',
      value: latestScan?.next_scan_days != null ? `${latestScan.next_scan_days}` : '-',
      unit: '',
      icon: Calendar,
      color: colors.warning,
    },
    {
      id: '4',
      label: 'Severity',
      value: severityDisplay,
      unit: '',
      icon: Droplets,
      color:
        latestScan?.severity === 'healthy'
          ? colors.success
          : latestScan?.severity === 'mild'
            ? colors.warning
            : latestScan?.severity === 'moderate'
              ? colors.warningDark
              : colors.error,
    },
  ];

  const confidenceBreakdown = latestScan?.confidence_breakdown;
  const confidenceRows = confidenceBreakdown
    ? [
        { label: 'Leaf Color', data: confidenceBreakdown.leaf_color },
        { label: 'Texture Pattern', data: confidenceBreakdown.texture_pattern },
        { label: 'Shape Deformation', data: confidenceBreakdown.shape_deformation },
        { label: 'Overall Health', data: confidenceBreakdown.overall_health },
      ].filter((row) => !!row.data)
    : [];

  if (!plant) {
    return (
      <ScreenContainer noPadding>
        <AppHeader title="Analytics" onBack={onBack} />
        <View style={styles.content}>
          <Text style={[styles.notFound, { color: colors.textSecondary }]}>Plant not found</Text>
        </View>
      </ScreenContainer>
    );
  }

  const trends = (plantScans.length > 0 ? plantScans : []).slice(-6).map((scan, index, arr) => {
    const date = parseBackendDate(scan.timestamp);
    const isLast = index === arr.length - 1;
    return {
      date: isLast
        ? 'Latest'
        : date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
      score: Math.round((scan.health_score ?? scan.confidence / 100) * 100),
    };
  });

  return (
    <ScreenContainer scrollable noPadding>
      <AppHeader title="Plant Analytics" onBack={onBack} />

      <View style={styles.content}>

      {/* Health Score Overview */}
      <Card>
        <Text style={[styles.sectionTitle, { color: colors.text }]}>Health Score Trend</Text>
        {trends.length > 0 ? (
          <View style={styles.scoreChart}>
            {trends.map((trend, index) => (
              <View key={`${trend.date}-${index}`} style={styles.scoreBar}>
                <View
                  style={[
                    styles.bar,
                    {
                      height: `${Math.max(trend.score, 8)}%`,
                      backgroundColor:
                        trend.score >= 80
                          ? colors.success
                          : trend.score >= 60
                            ? colors.warning
                            : colors.error,
                    },
                  ]}
                />
                <Text style={[styles.barLabel, { color: colors.textSecondary }]} numberOfLines={1}>
                  {trend.date}
                </Text>
              </View>
            ))}
          </View>
        ) : (
          <Text style={[styles.summaryText, { color: colors.textSecondary }]}>No scan trend yet. Run a scan to start analytics.</Text>
        )}
      </Card>

      {/* Key Metrics */}
      <Text style={[styles.sectionTitle, { color: colors.text }]}>
        Key Metrics
      </Text>
      <FlatList
        data={analyticsData}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => (
          <Card>
            <View style={styles.metricRow}>
              <View style={[styles.metricIcon, { backgroundColor: `${item.color}15` }]}>
                <item.icon size={20} color={item.color} strokeWidth={2} />
              </View>
              <View style={styles.metricContent}>
                <Text style={[styles.metricLabel, { color: colors.textSecondary }]}>
                  {item.label}
                </Text>
                <View style={styles.metricValue}>
                  <Text style={[styles.metricNumber, { color: colors.text }]}>
                    {item.value}
                  </Text>
                  {item.unit && (
                    <Text style={[styles.metricUnit, { color: colors.textSecondary }]}>
                      {item.unit}
                    </Text>
                  )}
                </View>
              </View>
            </View>
          </Card>
        )}
        scrollEnabled={false}
      />

      {/* Summary */}
      <Card>
        <Text style={[styles.sectionTitle, { color: colors.text }]}>Summary</Text>
        <Text style={[styles.summaryText, { color: colors.textSecondary }]}>
          {latestScan
            ? `${latestScan.scan_summary || `${plant.name} latest diagnosis: ${latestScan.diagnosis}.`} ` +
              `${trendDelta > 0 ? `Improved by ${trendDelta}% since previous scan.` : trendDelta < 0 ? `Dropped by ${Math.abs(trendDelta)}% since previous scan.` : 'Stable compared to previous scan.'}` +
              `${latestScan.next_scan_days != null ? ` Suggested re-scan in ${latestScan.next_scan_days} days.` : ''}`
            : `No scan analytics available yet for ${plant.name}. Start with a new scan to generate trend data and AI insights.`}
        </Text>
      </Card>

      {latestScan && (
        <Card>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>Confidence Breakdown</Text>
          {confidenceRows.length > 0 ? (
            <View style={styles.stackGap}>
              {confidenceRows.map((row) => (
                <View key={row.label}>
                  <Text style={[styles.rowLabel, { color: colors.primary }]}>{row.label}</Text>
                  <Text style={[styles.rowValue, { color: colors.textSecondary }]}> 
                    {`${Math.round((row.data?.score || 0) * 100)}% - ${row.data?.observation || 'No observation'}`}
                  </Text>
                </View>
              ))}
            </View>
          ) : (
            <Text style={[styles.summaryText, { color: colors.textSecondary }]}>No breakdown available.</Text>
          )}
        </Card>
      )}

      {latestScan && (
        <Card>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>Treatment Plan</Text>
          {latestScan.treatmentSteps.length > 0 ? (
            <View style={styles.stackGap}>
              {latestScan.treatmentSteps.map((step, index) => (
                <Text key={`${index}-${step}`} style={[styles.rowValue, { color: colors.textSecondary }]}>
                  {`${index + 1}. ${step}`}
                </Text>
              ))}
            </View>
          ) : (
            <Text style={[styles.summaryText, { color: colors.textSecondary }]}>No treatment plan provided.</Text>
          )}
        </Card>
      )}

      {latestScan && (
        <Card>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>Verified Sources</Text>
          {latestScan.verified_sources && latestScan.verified_sources.length > 0 ? (
            <View style={styles.stackGap}>
              {latestScan.verified_sources.map((source) => (
                <Text key={source} style={[styles.summaryText, { color: colors.textSecondary }]}>{source}</Text>
              ))}
            </View>
          ) : (
            <Text style={[styles.summaryText, { color: colors.textSecondary }]}>No sources provided.</Text>
          )}
        </Card>
      )}
      </View>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
  },
  notFound: {
    ...typography.body,
    textAlign: 'center',
    marginTop: spacing.xxl,
  },
  sectionTitle: {
    ...typography.h4,
    marginBottom: spacing.md,
    marginTop: spacing.md,
  },
  scoreChart: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-around',
    height: 160,
    marginVertical: spacing.md,
  },
  scoreBar: {
    alignItems: 'center',
    flex: 1,
  },
  bar: {
    width: 24,
    borderRadius: borderRadius.sm,
    marginBottom: spacing.sm,
  },
  barLabel: {
    ...typography.caption,
  },
  metricRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  metricIcon: {
    width: 44,
    height: 44,
    borderRadius: borderRadius.md,
    justifyContent: 'center',
    alignItems: 'center',
  },
  metricContent: {
    flex: 1,
  },
  metricLabel: {
    ...typography.small,
  },
  metricValue: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: spacing.xs,
    marginTop: spacing.xs,
  },
  metricNumber: {
    ...typography.h3,
  },
  metricUnit: {
    ...typography.body,
  },
  summaryText: {
    ...typography.body,
    lineHeight: 24,
  },
  stackGap: {
    gap: spacing.sm,
  },
});
