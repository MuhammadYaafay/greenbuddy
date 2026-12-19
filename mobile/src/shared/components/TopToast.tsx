import React, { useEffect, useRef } from 'react';
import { Animated, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '@/src/shared/theme/ThemeContext';
import { spacing, borderRadius } from '@/src/shared/theme/spacing';
import { typography } from '@/src/shared/theme/typography';
import { useToastStore } from '@/src/stores/toastStore';

export function TopToast() {
  const { colors, shadows } = useTheme();
  const insets = useSafeAreaInsets();
  const { id, visible, message, kind, durationMs, hideToast } = useToastStore((state) => ({
    id: state.id,
    visible: state.visible,
    message: state.message,
    kind: state.kind,
    durationMs: state.durationMs,
    hideToast: state.hideToast,
  }));

  const translateY = useRef(new Animated.Value(-120)).current;
  const opacity = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!visible) return;

    Animated.parallel([
      Animated.timing(translateY, {
        toValue: 0,
        duration: 220,
        useNativeDriver: true,
      }),
      Animated.timing(opacity, {
        toValue: 1,
        duration: 220,
        useNativeDriver: true,
      }),
    ]).start();

    const timer = setTimeout(() => {
      Animated.parallel([
        Animated.timing(translateY, {
          toValue: -120,
          duration: 200,
          useNativeDriver: true,
        }),
        Animated.timing(opacity, {
          toValue: 0,
          duration: 200,
          useNativeDriver: true,
        }),
      ]).start(() => hideToast());
    }, durationMs);

    return () => clearTimeout(timer);
  }, [durationMs, hideToast, id, opacity, translateY, visible]);

  if (!visible || !message) return null;

  const accentColor =
    kind === 'success'
      ? colors.success
      : kind === 'error'
        ? colors.error
        : colors.primary;

  return (
    <View pointerEvents="none" style={styles.wrapper}>
      <Animated.View
        style={[
          styles.toast,
          shadows.md,
          {
            marginTop: insets.top + spacing.sm,
            backgroundColor: colors.surfaceElevated,
            borderColor: colors.border,
            borderLeftColor: accentColor,
            transform: [{ translateY }],
            opacity,
          },
        ]}
      >
        <Text style={[styles.message, { color: colors.text }]} numberOfLines={2}>
          {message}
        </Text>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    alignItems: 'center',
    zIndex: 999,
  },
  toast: {
    width: '92%',
    borderRadius: borderRadius.lg,
    borderWidth: 1,
    borderLeftWidth: 4,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  message: {
    ...typography.bodyMedium,
    fontWeight: '600',
    textAlign: 'center',
  },
});
