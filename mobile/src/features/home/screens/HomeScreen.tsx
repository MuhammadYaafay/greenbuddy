import React, { useCallback, useState } from 'react';
import { View, StyleSheet, Text, TouchableOpacity, FlatList } from 'react-native';
import { TrendingUp, Brain, Calendar, Plus, Leaf } from 'lucide-react-native';
import { usePlantsStore } from '@/src/stores/plantsStore';
import { useAlertsStore } from '@/src/stores/alertsStore';
import { useScansStore } from '@/src/stores/scansStore';
import { useCareScheduleStore } from '@/src/stores/careScheduleStore';
import { useUserStore } from '@/src/stores/userStore';
import { ScreenContainer, Card } from '@/src/shared/components';
import { PlantCard } from '@/src/features/plants/components/PlantCard';
import { useTheme } from '@/src/shared/theme/ThemeContext';
import { spacing, borderRadius } from '@/src/shared/theme/spacing';
import { typography } from '@/src/shared/theme/typography';

interface HomeScreenProps {
  onViewInsights: () => void;
  onAskAI: () => void;
  onViewAlerts: () => void;
  onSelectPlant: (plantId: string) => void;
  onAddPlant: () => void;
  onViewSchedule: () => void;
  onViewAllPlants: () => void;
}

export function HomeScreen({
  onViewInsights,
  onAskAI,
  onViewAlerts,
  onSelectPlant,
  onAddPlant,
  onViewSchedule,
  onViewAllPlants,
}: HomeScreenProps) {
  const { colors, shadows } = useTheme();
  const plants = usePlantsStore((state) => state.plants);
  const loadPlants = usePlantsStore((state) => state.loadPlants);
  const loadScans = useScansStore((state) => state.loadScans);
  const loadAlerts = useAlertsStore((state) => state.loadAlerts);
  const loadTasks = useCareScheduleStore((state) => state.loadTasks);
  const user = useUserStore((state) => state.user);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const healthyCount = plants.filter((p) => p.healthScore >= 80).length;
  const needsCareCount = plants.filter((p) => p.healthScore < 80).length;

  const today = new Date().toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'short',
    day: 'numeric',
  });

  const quickActions = [
    { key: 'insights', label: 'Insights', Icon: TrendingUp, onPress: onViewInsights },
    { key: 'ai', label: 'Ask AI', Icon: Brain, onPress: onAskAI },
    { key: 'schedule', label: 'Schedule', Icon: Calendar, onPress: onViewSchedule },
    { key: 'add', label: 'Add Plant', Icon: Plus, onPress: onAddPlant },
  ];

  const handleRefresh = useCallback(async () => {
    setIsRefreshing(true);
    try {
      await loadPlants();
      await Promise.all([loadScans(), loadAlerts(), loadTasks()]);
    } finally {
      setIsRefreshing(false);
    }
  }, [loadAlerts, loadPlants, loadScans, loadTasks]);

  return (
    <ScreenContainer scrollable refreshing={isRefreshing} onRefresh={handleRefresh}>
      {/* Header Card */}
      <Card>
        <View style={styles.headerContent}>
          <View style={[styles.headerIconContainer, { backgroundColor: colors.primaryLight }]}>
            <Leaf size={28} color={colors.primary} strokeWidth={2} />
          </View>
          <View style={styles.headerText}>
            <Text style={[styles.greeting, { color: colors.text }]}> 
              Hello, {user?.name ? user.name : 'Green Gardener'}!
            </Text>
            <Text style={[styles.subtitle, { color: colors.textSecondary }]}> 
              Let's keep your plants healthy today
            </Text>
            <Text style={[styles.date, { color: colors.textTertiary }]}>{today}</Text>
          </View>
        </View>
      </Card>


      {/* Quick Actions */}
      <View style={styles.quickActions}>
        {quickActions.map((action) => (
          <TouchableOpacity
            key={action.key}
            style={[
              styles.actionButton,
              { backgroundColor: colors.surface, borderColor: colors.borderLight },
              shadows.sm,
            ]}
            onPress={action.onPress}
            activeOpacity={0.7}
          >
            <View style={[styles.actionIconContainer, { backgroundColor: colors.primaryLight }]}>
              <action.Icon size={20} color={colors.primary} strokeWidth={2} />
            </View>
            <Text style={[styles.actionLabel, { color: colors.text }]}>{action.label}</Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* Garden Overview */}
      <Card>
        <View style={{ marginBottom: spacing.md }}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>Garden Overview</Text>
        </View>
        <View style={styles.statsRow}>
          <View style={[styles.statBox, { backgroundColor: colors.surfaceSecondary }]}>
            <Text style={[styles.statNumber, { color: colors.primary }]}>{plants.length}</Text>
            <Text style={[styles.statLabel, { color: colors.textSecondary }]}>Total</Text>
          </View>
          <View style={[styles.statBox, { backgroundColor: colors.successLight }]}>
            <Text style={[styles.statNumber, { color: colors.success }]}>{healthyCount}</Text>
            <Text style={[styles.statLabel, { color: colors.textSecondary }]}>Healthy</Text>
          </View>
          <View style={[styles.statBox, { backgroundColor: colors.warningLight }]}>
            <Text style={[styles.statNumber, { color: colors.warning }]}>{needsCareCount}</Text>
            <Text style={[styles.statLabel, { color: colors.textSecondary }]}>Need Care</Text>
          </View>
        </View>
      </Card>

      {/* Your Plants */}
      <View style={styles.plantsSection}>
        <View style={styles.sectionHeader}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>Your Plants</Text>
          <TouchableOpacity onPress={onViewAllPlants}>
            <Text style={[styles.viewAllLink, { color: colors.primary }]}>View all</Text>
          </TouchableOpacity>
        </View>

        <FlatList
          data={plants.slice(0, 3)}
          keyExtractor={(item) => item.id}
          renderItem={({ item }) => (
            <PlantCard plant={item} onPress={() => onSelectPlant(item.id)} />
          )}
          scrollEnabled={false}
        />
      </View>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  headerContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  headerIconContainer: {
    width: 64,
    height: 64,
    borderRadius: borderRadius.lg,
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden',
  },
  headerText: {
    flex: 1,
  },
  greeting: {
    ...typography.h4,
  },
  subtitle: {
    ...typography.small,
    marginTop: spacing.xs,
  },
  date: {
    ...typography.caption,
    marginTop: spacing.xs,
  },
  quickActions: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginBottom: spacing.lg,
  },
  actionButton: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.sm,
    borderRadius: borderRadius.md,
    borderWidth: 1,
  },
  actionIconContainer: {
    width: 40,
    height: 40,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: spacing.sm,
  },
  actionLabel: {
    ...typography.caption,
    fontWeight: '600',
  },
  sectionTitle: {
    ...typography.h4,
  },
  statsRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  statBox: {
    flex: 1,
    borderRadius: borderRadius.sm,
    paddingVertical: spacing.md,
    alignItems: 'center',
  },
  statNumber: {
    ...typography.h3,
  },
  statLabel: {
    ...typography.caption,
    marginTop: spacing.xs,
  },
  plantsSection: {
    marginTop: spacing.sm,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.md,
  },
  viewAllLink: {
    ...typography.bodyMedium,
    fontWeight: '600',
  },
});
