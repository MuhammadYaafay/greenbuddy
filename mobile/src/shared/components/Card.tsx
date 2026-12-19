import React from 'react';
import { View, StyleSheet, ViewStyle, TouchableOpacity } from 'react-native';
import { useTheme } from '../theme/ThemeContext';
import { spacing, borderRadius } from '../theme/spacing';

interface CardProps {
  children: React.ReactNode;
  style?: ViewStyle;
  onPress?: () => void;
  padding?: number;
  variant?: 'default' | 'outlined' | 'elevated';
}

export function Card({
  children,
  style,
  onPress,
  padding = spacing.lg,
  variant = 'default',
}: CardProps) {
  const { colors, shadows } = useTheme();

  const cardStyle = [
    styles.card,
    {
      padding,
      backgroundColor: variant === 'outlined' ? 'transparent' : colors.surface,
      borderColor: variant === 'outlined' ? colors.border : colors.borderLight,
      borderWidth: variant === 'outlined' ? 1.5 : 1,
    },
    variant === 'elevated' && shadows.md,
    variant === 'default' && shadows.sm,
    style,
  ];

  if (onPress) {
    return (
      <TouchableOpacity style={cardStyle} onPress={onPress} activeOpacity={0.7}>
        {children}
      </TouchableOpacity>
    );
  }

  return <View style={cardStyle}>{children}</View>;
}

const styles = StyleSheet.create({
  card: {
    borderRadius: borderRadius.lg,
    marginBottom: spacing.md,
  },
});
