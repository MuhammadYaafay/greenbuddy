import React, { useMemo, useState } from 'react';
import { View, StyleSheet, FlatList, TouchableOpacity, Text } from 'react-native';
import { Plus } from 'lucide-react-native';
import { usePlantsStore } from '@/src/stores/plantsStore';
import { useScansStore } from '@/src/stores/scansStore';
import { ScreenContainer, AppHeader } from '@/src/shared/components';
import { PlantCard } from '../components/PlantCard';
import { useTheme } from '@/src/shared/theme/ThemeContext';
import { spacing, borderRadius } from '@/src/shared/theme/spacing';
import { typography } from '@/src/shared/theme/typography';
import { parseBackendDate } from '@/src/shared/utils/dateHelpers';

interface MyPlantsScreenProps {
  onBack: () => void;
  onAddPlant: () => void;
  onSelectPlant: (plantId: string) => void;
}

export function MyPlantsScreen({ onBack, onAddPlant, onSelectPlant }: MyPlantsScreenProps) {
  const { colors, shadows } = useTheme();
  const plants = usePlantsStore((state) => state.plants);
  const scans = useScansStore((state) => state.scans);
  const [filter, setFilter] = useState<'all' | 'healthy' | 'needs-care'>('all');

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

  const filteredPlants = plants.filter((plant) => {
    const score = getDerivedScore(plant.id, plant.healthScore);
    if (filter === 'healthy') return score >= 80;
    if (filter === 'needs-care') return score < 80;
    return true;
  });

  const filters = [
    { key: 'all', label: 'All' },
    { key: 'healthy', label: 'Healthy' },
    { key: 'needs-care', label: 'Needs Care' },
  ] as const;

  return (
    <ScreenContainer scrollable={false}>
      <AppHeader title="My Plants" onBack={onBack} />

      <View style={[styles.filterContainer, { backgroundColor: colors.background }]}>
        {filters.map((f) => (
          <TouchableOpacity
            key={f.key}
            style={[
              styles.filterChip,
              { borderColor: colors.border, backgroundColor: colors.surface },
              filter === f.key && { backgroundColor: colors.primary, borderColor: colors.primary },
            ]}
            onPress={() => setFilter(f.key)}
          >
            <Text
              style={[
                styles.filterText,
                { color: colors.text },
                filter === f.key && { color: colors.textInverse },
              ]}
            >
              {f.label}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      <FlatList
        data={filteredPlants}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => (
          <PlantCard plant={item} onPress={() => onSelectPlant(item.id)} />
        )}
        contentContainerStyle={styles.listContent}
      />

      <TouchableOpacity
        style={[styles.fab, { backgroundColor: colors.primary }, shadows.lg]}
        onPress={onAddPlant}
        activeOpacity={0.8}
      >
        <Plus size={24} color={colors.textInverse} />
      </TouchableOpacity>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  filterContainer: {
    flexDirection: 'row',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    paddingTop:spacing.xs,
    gap: spacing.sm,
  },
  filterChip: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: borderRadius.full,
    borderWidth: 1.5,
  },
  filterText: {
    ...typography.smallBold,
  },
  listContent: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    paddingBottom: spacing.xxxl + spacing.xl,
  },
  fab: {
    position: 'absolute',
    bottom: spacing.xl,
    right: spacing.lg,
    width: 56,
    height: 56,
    borderRadius: 28,
    justifyContent: 'center',
    alignItems: 'center',
  },
});
