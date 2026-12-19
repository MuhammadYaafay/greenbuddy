import React, { useMemo, useRef } from 'react';
import { View, Text, StyleSheet, Image, TouchableOpacity, Animated } from 'react-native';
import { Droplets, MapPin } from 'lucide-react-native';
import { useTheme } from '@/src/shared/theme/ThemeContext';
import { spacing, borderRadius } from '@/src/shared/theme/spacing';
import { typography } from '@/src/shared/theme/typography';
import { Badge } from '@/src/shared/components';
import { useScansStore } from '@/src/stores/scansStore';
import { parseBackendDate } from '@/src/shared/utils/dateHelpers';
import type { Plant } from '../data/plants.mock';

interface PlantCardProps {
  plant: Plant;
  onPress: () => void;
  compact?: boolean;
}

export function PlantCard({ plant, onPress, compact = false }: PlantCardProps) {
  const { colors, shadows } = useTheme();
  const scaleAnim = useRef(new Animated.Value(1)).current;
  const scans = useScansStore((state) => state.scans);

  const latestScan = useMemo(() => {
    return scans
      .filter((scan) => scan.plantId === plant.id)
      .sort((a, b) => parseBackendDate(b.timestamp).getTime() - parseBackendDate(a.timestamp).getTime())[0];
  }, [scans, plant.id]);

  const derivedScore = useMemo(() => {
    if (latestScan?.health_score != null) {
      return Math.max(0, Math.min(100, Math.round(latestScan.health_score * 100)));
    }
    return plant.healthScore;
  }, [latestScan, plant.healthScore]);

  const derivedLabel = useMemo(() => {
    if (!latestScan) return undefined;
    if (latestScan.severity_label) return latestScan.severity_label;
    if (latestScan.severity === 'healthy') return 'Healthy';
    if (latestScan.severity === 'mild') return 'Low';
    if (latestScan.severity === 'moderate') return 'Medium';
    return 'High';
  }, [latestScan]);

  const handlePressIn = () => {
    Animated.spring(scaleAnim, {
      toValue: 0.98,
      useNativeDriver: true,
      speed: 50,
      bounciness: 4,
    }).start();
  };

  const handlePressOut = () => {
    Animated.spring(scaleAnim, {
      toValue: 1,
      useNativeDriver: true,
      speed: 50,
      bounciness: 4,
    }).start();
  };

  const getHealthColor = (score: number) => {
    if (score >= 80) return colors.success;
    if (score >= 50) return colors.warning;
    return colors.error;
  };

  const getHealthLabel = (score: number) => {
    if (score >= 80) return 'Healthy';
    if (score >= 50) return 'Needs Care';
    return 'Critical';
  };

  const getHealthVariant = (score: number): 'success' | 'warning' | 'error' => {
    if (score >= 80) return 'success';
    if (score >= 50) return 'warning';
    return 'error';
  };

  if (compact) {
    return (
      <Animated.View style={{ transform: [{ scale: scaleAnim }] }}>
        <TouchableOpacity
          onPress={onPress}
          onPressIn={handlePressIn}
          onPressOut={handlePressOut}
          activeOpacity={0.8}
          style={[
            styles.compactCard,
            { backgroundColor: colors.surface, borderColor: colors.borderLight },
            shadows.sm,
          ]}
        >
          <Image source={{ uri: plant.image }} style={styles.compactImage} />
          <View style={styles.compactContent}>
            <Text style={[styles.compactName, { color: colors.text }]} numberOfLines={1}>
              {plant.name}
            </Text>
            <Text style={[styles.compactType, { color: colors.textSecondary }]}>
              {plant.type}
            </Text>
          </View>
        </TouchableOpacity>
      </Animated.View>
    );
  }

  return (
    <Animated.View style={{ transform: [{ scale: scaleAnim }] }}>
      <TouchableOpacity
        onPress={onPress}
        onPressIn={handlePressIn}
        onPressOut={handlePressOut}
        activeOpacity={0.8}
        style={[
          styles.card,
          { backgroundColor: colors.surface, borderColor: colors.borderLight },
          shadows.sm,
        ]}
      >
        <Image source={{ uri: plant.image }} style={styles.image} />
        <View style={styles.content}>
          <View style={styles.header}>
            <Text style={[styles.name, { color: colors.text }]} numberOfLines={1}>
              {plant.name}
            </Text>
            <Badge
              label={derivedLabel || getHealthLabel(derivedScore)}
              variant={getHealthVariant(derivedScore)}
              size="sm"
            />
          </View>
          <Text style={[styles.type, { color: colors.textSecondary }]}>
            {plant.type}
          </Text>
          <View style={[styles.healthBar, { backgroundColor: colors.surfaceSecondary }]}>
            <View
              style={[
                styles.healthFill,
                {
                  width: `${derivedScore}%`,
                  backgroundColor: getHealthColor(derivedScore),
                },
              ]}
            />
          </View>
          <View style={styles.meta}>
            <View style={styles.metaItem}>
              <MapPin size={12} color={colors.textTertiary} />
              <Text style={[styles.metaText, { color: colors.textTertiary }]}>
                {plant.location}
              </Text>
            </View>
            <View style={styles.metaItem}>
              <Droplets size={12} color={colors.textTertiary} />
              <Text style={[styles.metaText, { color: colors.textTertiary }]}>
                {plant.wateringFrequency}
              </Text>
            </View>
          </View>
        </View>
      </TouchableOpacity>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: borderRadius.lg,
    overflow: 'hidden',
    marginBottom: spacing.md,
    borderWidth: 1,
  },
  image: {
    width: '100%',
    height: 180,
  },
  content: {
    padding: spacing.md + 4,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.xs,
  },
  name: {
    ...typography.h4,
    flex: 1,
    marginRight: spacing.sm,
  },
  type: {
    ...typography.small,
    marginBottom: spacing.sm + 2,
  },
  healthBar: {
    height: 5,
    borderRadius: 3,
    marginBottom: spacing.sm + 2,
    overflow: 'hidden',
  },
  healthFill: {
    height: '100%',
    borderRadius: 3,
  },
  meta: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  metaItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  metaText: {
    ...typography.caption,
  },
  compactCard: {
    flexDirection: 'row',
    borderRadius: borderRadius.md,
    overflow: 'hidden',
    marginBottom: spacing.sm,
    borderWidth: 1,
    padding: spacing.sm,
    alignItems: 'center',
    gap: spacing.md,
  },
  compactImage: {
    width: 48,
    height: 48,
    borderRadius: borderRadius.sm,
  },
  compactContent: {
    flex: 1,
  },
  compactName: {
    ...typography.bodyMedium,
    fontWeight: '600',
  },
  compactType: {
    ...typography.caption,
    marginTop: 2,
  },
});
