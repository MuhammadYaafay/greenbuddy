import React, { useEffect, useState } from 'react';
import { View, StyleSheet, FlatList, TouchableOpacity, Text } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { useAlertsStore } from '@/src/stores/alertsStore';
import { ScreenContainer, AppHeader } from '@/src/shared/components';
import { AlertCard } from '../components/AlertCard';
import { useTheme } from '@/src/shared/theme/ThemeContext';
import { spacing, borderRadius } from '@/src/shared/theme/spacing';
import { typography } from '@/src/shared/theme/typography';

interface AlertsScreenProps {
  onBack: () => void;
}

export function AlertsScreen({ onBack }: AlertsScreenProps) {
  const { colors } = useTheme();
  const alerts = useAlertsStore((state) => state.alerts);
  const markAsRead = useAlertsStore((state) => state.markAsRead);
  const markAllAsRead = useAlertsStore((state) => state.markAllAsRead);
  const loadAlerts = useAlertsStore((state) => state.loadAlerts);
  const unreadCount = useAlertsStore((state) => state.getUnreadCount());
  const [filter, setFilter] = useState<'all' | 'tasks' | 'urgent'>('all');

  useEffect(() => {
    loadAlerts();
  }, [loadAlerts]);

  useFocusEffect(
    React.useCallback(() => {
      loadAlerts();
    }, [loadAlerts])
  );

  const filteredAlerts = alerts.filter((alert) => {
    if (filter === 'tasks') return alert.type === 'water' || alert.type === 'fertilize';
    if (filter === 'urgent') return alert.priority === 'urgent' || alert.priority === 'high';
    return true;
  });

  const filters = [
    { key: 'all', label: 'All' },
    { key: 'tasks', label: 'Tasks' },
    { key: 'urgent', label: 'Urgent' },
  ] as const;

  return (
    <ScreenContainer scrollable={false}>
      <AppHeader 
        title="Alerts" 
        onBack={onBack}
        rightAction={
          unreadCount > 0 ? (
            <TouchableOpacity onPress={() => void markAllAsRead()}>
              <Text style={[styles.markAllText, { color: colors.primary }]}>Mark all read</Text>
            </TouchableOpacity>
          ) : undefined
        }
      />

      <View style={[styles.filterContainer, { backgroundColor: colors.background }]}>
        {filters.map((f) => (
          <TouchableOpacity
            key={f.key}
            style={[
              styles.filterChip,
              { borderColor: colors.border, backgroundColor: colors.surface },
              filter === f.key && { backgroundColor: colors.error, borderColor: colors.error },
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
        data={filteredAlerts}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => (
          <AlertCard alert={item} onPress={() => void markAsRead(item.id)} />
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
    paddingVertical: spacing.xs,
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
  markAllText: {
    ...typography.smallBold,
  },
  listContent: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    paddingBottom: spacing.xxl,
  },
});
