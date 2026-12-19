import React, { useEffect, useState } from 'react';
import { View, StyleSheet, Text, FlatList, TouchableOpacity } from 'react-native';
import { Check } from 'lucide-react-native';
import { useFocusEffect } from '@react-navigation/native';
import { useCareScheduleStore } from '@/src/stores/careScheduleStore';
import { ScreenContainer, AppHeader } from '@/src/shared/components';
import { useTheme } from '@/src/shared/theme/ThemeContext';
import { spacing, borderRadius } from '@/src/shared/theme/spacing';
import { typography } from '@/src/shared/theme/typography';
import { formatDate } from '@/src/shared/utils';

interface CareScheduleScreenProps {
  onBack: () => void;
}

export function CareScheduleScreen({ onBack }: CareScheduleScreenProps) {
  const { colors, shadows } = useTheme();
  const tasks = useCareScheduleStore((state) => state.tasks);
  const loadTasks = useCareScheduleStore((state) => state.loadTasks);
  const toggleTaskCompletion = useCareScheduleStore((state) => state.toggleTaskCompletion);
  const [selectedFilter, setSelectedFilter] = useState<'all' | 'today' | 'pending'>('all');

  useEffect(() => {
    loadTasks();
  }, [loadTasks]);

  useFocusEffect(
    React.useCallback(() => {
      loadTasks();
    }, [loadTasks])
  );

  const today = new Date().toISOString().split('T')[0];

  const filteredTasks = tasks.filter((task) => {
    if (selectedFilter === 'today') return task.date === today;
    if (selectedFilter === 'pending') return !task.isCompleted;
    return true;
  });

  const tasksByDate = filteredTasks.reduce(
    (acc, task) => {
      if (!acc[task.date]) acc[task.date] = [];
      acc[task.date].push(task);
      return acc;
    },
    {} as Record<string, typeof tasks>
  );

  const getTaskIcon = (type: string) => {
    const icons: Record<string, string> = {
      water: 'W',
      fertilize: 'F',
      prune: 'P',
      repot: 'R',
      mist: 'M',
    };
    return icons[type] || 'T';
  };

  const filters = [
    { key: 'all', label: 'All' },
    { key: 'today', label: 'Today' },
    { key: 'pending', label: 'Pending' },
  ] as const;

  return (
    <ScreenContainer scrollable={false}>
      <AppHeader title="Care Schedule" onBack={onBack} />

      <View style={[styles.filterContainer, { backgroundColor: colors.background }]}>
        {filters.map((filter) => (
          <TouchableOpacity
            key={filter.key}
            style={[
              styles.filterButton,
              { borderColor: colors.border, backgroundColor: colors.surface },
              selectedFilter === filter.key && { backgroundColor: colors.primary, borderColor: colors.primary },
            ]}
            onPress={() => setSelectedFilter(filter.key)}
          >
            <Text
              style={[
                styles.filterText,
                { color: colors.text },
                selectedFilter === filter.key && { color: colors.textInverse },
              ]}
            >
              {filter.label}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      <FlatList
        data={Object.entries(tasksByDate)}
        keyExtractor={([date]) => date}
        renderItem={({ item: [date, dateTasks] }) => (
          <View style={styles.dateGroup}>
            <Text style={[styles.dateHeader, { color: colors.text }]}>{formatDate(date)}</Text>
            {dateTasks.map((task) => (
              <TouchableOpacity
                key={task.id}
                style={[
                  styles.taskItem,
                  { backgroundColor: colors.surface, borderColor: colors.borderLight },
                  shadows.sm,
                  task.isCompleted && { opacity: 0.5 },
                ]}
                onPress={() => void toggleTaskCompletion(task.id)}
                activeOpacity={0.7}
              >
                <TouchableOpacity
                  style={[
                    styles.checkbox,
                    { borderColor: colors.border },
                    task.isCompleted && { backgroundColor: colors.success, borderColor: colors.success },
                  ]}
                  onPress={() => void toggleTaskCompletion(task.id)}
                >
                  {task.isCompleted && <Check size={14} color={colors.textInverse} />}
                </TouchableOpacity>
                <View style={[styles.taskIconContainer, { backgroundColor: colors.primaryLight }]}>
                  <Text style={[styles.taskIcon, { color: colors.primary }]}>{getTaskIcon(task.type)}</Text>
                </View>
                <View style={styles.taskDetails}>
                  <Text
                    style={[
                      styles.taskName,
                      { color: colors.text },
                      task.isCompleted && styles.taskNameCompleted,
                    ]}
                  >
                    {task.description}
                  </Text>
                  <Text style={[styles.plantName, { color: colors.textSecondary }]}>{task.plantName}</Text>
                </View>
              </TouchableOpacity>
            ))}
          </View>
        )}
        contentContainerStyle={styles.listContent}
      />
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  filterContainer: {
    flexDirection: 'row',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    gap: spacing.sm,
  },
  filterButton: {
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
    paddingBottom: spacing.xxl,
  },
  dateGroup: {
    marginBottom: spacing.lg,
  },
  dateHeader: {
    ...typography.h4,
    marginBottom: spacing.md,
  },
  taskItem: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: borderRadius.md,
    padding: spacing.md,
    marginBottom: spacing.sm,
    borderWidth: 1,
    gap: spacing.md,
  },
  checkbox: {
    width: 24,
    height: 24,
    borderRadius: 7,
    borderWidth: 2,
    justifyContent: 'center',
    alignItems: 'center',
  },
  taskIconContainer: {
    width: 36,
    height: 36,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
  },
  taskIcon: {
    ...typography.bodyMedium,
    fontWeight: '700',
  },
  taskDetails: {
    flex: 1,
  },
  taskName: {
    ...typography.bodyMedium,
    fontWeight: '600',
    marginBottom: 2,
  },
  taskNameCompleted: {
    textDecorationLine: 'line-through',
  },
  plantName: {
    ...typography.caption,
  },
});
