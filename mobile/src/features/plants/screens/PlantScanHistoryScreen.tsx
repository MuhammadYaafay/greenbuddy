import React from 'react';
import { View, StyleSheet, Text, FlatList, TouchableOpacity, Image } from 'react-native';
import { Clock, ChevronRight, ScanLine } from 'lucide-react-native';
import { useScansStore } from '@/src/stores/scansStore';
import { ScreenContainer, AppHeader } from '@/src/shared/components';
import { useTheme } from '@/src/shared/theme/ThemeContext';
import { spacing, borderRadius } from '@/src/shared/theme/spacing';
import { typography } from '@/src/shared/theme/typography';
import { parseBackendDate } from '@/src/shared/utils/dateHelpers';

interface PlantScanHistoryScreenProps {
  plantId: string;
  onBack: () => void;
  onSelectScan?: (scanId: string) => void;
}

const SEVERITY_META = {
  healthy: { label: 'Healthy', color: '#10b981' },
  mild: { label: 'Mild issue', color: '#f59e0b' },
  moderate: { label: 'Moderate issue', color: '#f97316' },
  severe: { label: 'Severe issue', color: '#ef4444' },
};

export function PlantScanHistoryScreen({
  plantId,
  onBack,
  onSelectScan,
}: PlantScanHistoryScreenProps) {
  const { colors, shadows } = useTheme();
  
  const scans = useScansStore((state) =>
    state.scans.filter((scan) => scan.plantId === plantId)
  );

  const formatScanDate = (dateStr: string) => {
    const date = parseBackendDate(dateStr);
    return date.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const renderItem = ({ item }: { item: typeof scans[0] }) => {
    const meta = SEVERITY_META[item.severity] || SEVERITY_META.healthy;
    
    return (
      <TouchableOpacity
        key={item.id}
        style={[
          styles.scanRow,
          { backgroundColor: colors.surface, borderColor: colors.borderLight },
          shadows.sm,
        ]}
        onPress={() => onSelectScan?.(item.id)}
        activeOpacity={0.72}
      >
        <Image
          source={{ uri: item.image }}
          style={[styles.scanThumb, { backgroundColor: colors.surfaceSecondary }]}
        />
        <View style={styles.scanInfo}>
          <Text style={[styles.scanDiagnosis, { color: colors.text }]} numberOfLines={1}>
            {item.diagnosis}
          </Text>
          <View style={styles.scanMeta}>
            <View style={[styles.severityDot, { backgroundColor: meta.color }]} />
            <Text style={[styles.severityLabel, { color: meta.color }]}>
              {meta.label}
            </Text>
            <Text style={[styles.scanConfidence, { color: colors.textTertiary }]}>
              · {item.confidence}% confidence
            </Text>
          </View>
          <View style={styles.scanTimeRow}>
            <Clock size={10} color={colors.textTertiary} />
            <Text style={[styles.scanTime, { color: colors.textTertiary }]}>
              {formatScanDate(item.timestamp)}
            </Text>
          </View>
        </View>
        <ChevronRight size={18} color={colors.textTertiary} />
      </TouchableOpacity>
    );
  };

  return (
    <ScreenContainer scrollable={false}>
      <AppHeader title="Scan History" onBack={onBack} />

      {scans.length === 0 ? (
        <View style={styles.emptyContainer}>
          <View style={[styles.emptyIconContainer, { backgroundColor: colors.surfaceSecondary }]}>
            <ScanLine size={40} color={colors.textTertiary} />
          </View>
          <Text style={[styles.emptyTitle, { color: colors.text }]}>No Scans Yet</Text>
          <Text style={[styles.emptyText, { color: colors.textSecondary }]}>
            Previous diagnostics for this plant will appear here.
          </Text>
        </View>
      ) : (
        <FlatList
          data={scans.sort((a, b) => parseBackendDate(b.timestamp).getTime() - parseBackendDate(a.timestamp).getTime())}
          keyExtractor={(item) => item.id}
          renderItem={renderItem}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
        />
      )}
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  listContent: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    paddingBottom: spacing.xxl,
    gap: spacing.sm,
  },
  scanRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: borderRadius.lg,
    borderWidth: 1,
    padding: spacing.md,
    gap: spacing.md,
  },
  scanThumb: {
    width: 60,
    height: 60,
    borderRadius: borderRadius.md,
  },
  scanInfo: {
    flex: 1,
    gap: 4,
  },
  scanDiagnosis: {
    ...typography.bodyMedium,
    fontWeight: '700',
  },
  scanMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  severityDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  severityLabel: {
    ...typography.caption,
    fontWeight: '600',
  },
  scanConfidence: {
    ...typography.caption,
  },
  scanTimeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  scanTime: {
    ...typography.caption,
    fontSize: 10,
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: spacing.xxl,
    paddingBottom: 100,
  },
  emptyIconContainer: {
    width: 80,
    height: 80,
    borderRadius: 40,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: spacing.lg,
  },
  emptyTitle: {
    ...typography.h3,
    marginBottom: spacing.sm,
  },
  emptyText: {
    ...typography.body,
    textAlign: 'center',
  },
});
