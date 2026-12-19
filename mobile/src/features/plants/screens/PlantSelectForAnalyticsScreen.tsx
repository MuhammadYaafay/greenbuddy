import React, { useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  Image,
} from 'react-native';
import { TrendingUp, ChevronRight } from 'lucide-react-native';
import { usePlantsStore } from '@/src/stores/plantsStore';
import { useScansStore } from '@/src/stores/scansStore';
import { ScreenContainer, AppHeader, EmptyState } from '@/src/shared/components';
import { useTheme } from '@/src/shared/theme/ThemeContext';
import { spacing, borderRadius } from '@/src/shared/theme/spacing';
import { typography } from '@/src/shared/theme/typography';
import { parseBackendDate } from '@/src/shared/utils/dateHelpers';
import type { Plant } from '@/src/features/plants/data/plants.mock';

interface PlantSelectForAnalyticsScreenProps {
  onSelectPlant: (plant: Plant) => void;
  onBack: () => void;
}

export function PlantSelectForAnalyticsScreen({ onSelectPlant, onBack }: PlantSelectForAnalyticsScreenProps) {
  const { colors, shadows } = useTheme();
  const plants = usePlantsStore((state) => state.plants);
  const scans = useScansStore((state) => state.scans);

  const latestScanByPlant = useMemo(() => {
    const lookup = new Map<string, { timestamp: string; health_score?: number }>();
    scans.forEach((scan) => {
      if (!scan.plantId) return;
      const existing = lookup.get(scan.plantId);
      if (!existing) {
        lookup.set(scan.plantId, { timestamp: scan.timestamp, health_score: scan.health_score });
        return;
      }
      const existingDate = parseBackendDate(existing.timestamp).getTime();
      const nextDate = parseBackendDate(scan.timestamp).getTime();
      if (nextDate > existingDate) {
        lookup.set(scan.plantId, { timestamp: scan.timestamp, health_score: scan.health_score });
      }
    });
    return lookup;
  }, [scans]);

  const getDerivedScore = (plantId: string, fallback: number) => {
    const latest = latestScanByPlant.get(plantId);
    if (latest?.health_score != null) {
      return Math.max(0, Math.min(100, Math.round(latest.health_score * 100)));
    }
    return fallback;
  };

  const getHealthColor = (score: number) => {
    if (score >= 80) return colors.success;
    if (score >= 50) return colors.warning;
    return colors.error;
  };

  const renderItem = ({ item }: { item: Plant }) => {
    const score = getDerivedScore(item.id, item.healthScore);

    return (
    <TouchableOpacity
      style={[
        styles.row,
        { backgroundColor: colors.surface, borderColor: colors.borderLight },
        shadows.sm,
      ]}
      onPress={() => onSelectPlant(item)}
      activeOpacity={0.72}
    >
      <Image source={{ uri: item.image }} style={styles.plantImage} />
      <View style={styles.info}>
        <Text style={[styles.plantName, { color: colors.text }]} numberOfLines={1}>
          {item.name}
        </Text>
        <Text style={[styles.plantType, { color: colors.textSecondary }]}>
          {item.type} · {item.location}
        </Text>
        <View style={styles.healthRow}>
          <View style={[styles.healthDot, { backgroundColor: getHealthColor(score) }]} />
          <Text style={[styles.healthText, { color: colors.textTertiary }]}>
            Health: {score}%
          </Text>
        </View>
      </View>
      <View style={[styles.analyticsButton, { backgroundColor: colors.primaryLight }]}>
        <TrendingUp size={18} color={colors.primary} strokeWidth={2} />
      </View>
    </TouchableOpacity>
    );
  };

  return (
    <ScreenContainer scrollable={false}>
      <AppHeader title="Plant Insights" onBack={onBack} />

      <View style={[styles.promptBanner, { backgroundColor: colors.primaryLighter, borderColor: colors.primaryMuted }]}>
        <TrendingUp size={16} color={colors.primary} />
        <Text style={[styles.promptText, { color: colors.primary }]}>
          Select a plant to see analytics
        </Text>
      </View>

      <FlatList
        data={plants}
        keyExtractor={(item) => item.id}
        renderItem={renderItem}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
        ListEmptyComponent={
          <EmptyState
            icon={<TrendingUp size={40} color={colors.textTertiary} />}
            title="No plants yet"
            description="Add a plant first to track its growth and health insights."
          />
        }
      />
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  promptBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginHorizontal: spacing.lg,
    marginTop: spacing.sm,
    marginBottom: spacing.md,
    paddingVertical: spacing.sm + 2,
    paddingHorizontal: spacing.md,
    borderRadius: borderRadius.md,
    borderWidth: 1,
  },
  promptText: {
    ...typography.bodyMedium,
    fontWeight: '600',
  },
  listContent: {
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.xxl,
    gap: spacing.sm,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: borderRadius.lg,
    borderWidth: 1,
    padding: spacing.md,
    gap: spacing.md,
  },
  plantImage: {
    width: 52,
    height: 52,
    borderRadius: borderRadius.md,
    backgroundColor: '#e0e0e0',
  },
  info: {
    flex: 1,
    gap: 3,
  },
  plantName: {
    ...typography.bodyMedium,
    fontWeight: '700',
  },
  plantType: {
    ...typography.small,
  },
  healthRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: 2,
  },
  healthDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  healthText: {
    ...typography.caption,
  },
  analyticsButton: {
    width: 40,
    height: 40,
    borderRadius: borderRadius.md,
    justifyContent: 'center',
    alignItems: 'center',
  },
});
