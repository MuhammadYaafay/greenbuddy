import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { useTheme } from '@/src/shared/theme/ThemeContext';
import { spacing } from '@/src/shared/theme/spacing';
import { typography } from '@/src/shared/theme/typography';

interface HealthDialProps {
  score: number;
  size?: number;
  label?: string;
}

export function HealthDial({ score, size = 130, label }: HealthDialProps) {
  const { colors } = useTheme();

  const getColor = (s: number) => {
    if (s >= 80) return colors.success;
    if (s >= 50) return colors.warning;
    return colors.error;
  };

  const getLabel = (s: number) => {
    if (s >= 80) return 'Excellent';
    if (s >= 50) return 'Fair';
    return 'Poor';
  };

  const ringColor = getColor(score);
  const ringSize = size - 16;
  const innerSize = size - 36;

  return (
    <View style={[styles.container, { width: size, height: size }]}>
      <View
        style={[
          styles.outerRing,
          {
            width: size,
            height: size,
            borderRadius: size / 2,
            borderColor: colors.surfaceSecondary,
          },
        ]}
      />
      <View
        style={[
          styles.activeRing,
          {
            width: ringSize,
            height: ringSize,
            borderRadius: ringSize / 2,
            borderColor: ringColor,
            borderWidth: 6,
          },
        ]}
      />
      <View
        style={[
          styles.innerCircle,
          {
            width: innerSize,
            height: innerSize,
            borderRadius: innerSize / 2,
            backgroundColor: colors.background,
          },
        ]}
      >
        <Text style={[styles.score, { color: colors.text }]}>{score}</Text>
        <Text style={[styles.label, { color: colors.textSecondary }]}>
          {label || getLabel(score)}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  outerRing: {
    position: 'absolute',
    borderWidth: 3,
  },
  activeRing: {
    position: 'absolute',
  },
  innerCircle: {
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 10,
  },
  score: {
    ...typography.h1,
    fontSize: 36,
  },
  label: {
    ...typography.caption,
    marginTop: 2,
  },
});
