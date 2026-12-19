import React, { useEffect, useRef } from 'react';
import { View, StyleSheet, Text, Animated } from 'react-native';
import { Leaf } from 'lucide-react-native';
import { useTheme } from '@/src/shared/theme/ThemeContext';
import { spacing } from '@/src/shared/theme/spacing';
import { typography } from '@/src/shared/theme/typography';

interface SplashScreenProps {
  onDone: () => void;
}

import { lightTheme } from '@/src/shared/theme/colors';

export function SplashScreen({ onDone }: SplashScreenProps) {
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const scaleAnim = useRef(new Animated.Value(0.8)).current;
  const taglineFade = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.sequence([
      Animated.parallel([
        Animated.timing(fadeAnim, {
          toValue: 1,
          duration: 600,
          useNativeDriver: true,
        }),
        Animated.spring(scaleAnim, {
          toValue: 1,
          useNativeDriver: true,
          speed: 8,
          bounciness: 8,
        }),
      ]),
      Animated.timing(taglineFade, {
        toValue: 1,
        duration: 400,
        useNativeDriver: true,
      }),
    ]).start();

    const timer = setTimeout(onDone, 2200);
    return () => clearTimeout(timer);
  }, [onDone]);

  return (
    <View style={[styles.container, { backgroundColor: lightTheme.primary }]}>
      <View style={styles.content}>
        <Animated.View
          style={[
            styles.logoContainer,
            {
              opacity: fadeAnim,
              transform: [{ scale: scaleAnim }],
            },
          ]}
        >
          <Leaf size={48} color={lightTheme.textInverse} strokeWidth={2} />
        </Animated.View>
        <Animated.Text
          style={[styles.title, { color: lightTheme.textInverse, opacity: fadeAnim }]}
        >
          GreenBuddy
        </Animated.Text>
        <Animated.Text
          style={[styles.tagline, { color: 'rgba(255,255,255,0.7)', opacity: taglineFade }]}
        >
          Your AI Plant Care Companion
        </Animated.Text>
      </View>
      <Animated.Text
        style={[styles.loading, { color: 'rgba(255,255,255,0.5)', opacity: taglineFade }]}
      >
        Preparing your garden...
      </Animated.Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  content: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  logoContainer: {
    width: 96,
    height: 96,
    borderRadius: 28,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: spacing.lg,
  },
  title: {
    ...typography.h1,
    fontSize: 36,
    letterSpacing: -1,
  },
  tagline: {
    ...typography.body,
    marginTop: spacing.sm,
  },
  loading: {
    ...typography.small,
    marginBottom: spacing.xxl,
  },
});
