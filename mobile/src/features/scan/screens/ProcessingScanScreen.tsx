import React, { useState, useEffect, useRef } from 'react';
import { View, StyleSheet, Text, Animated } from 'react-native';
import { ScreenContainer, PrimaryButton, AppHeader } from '@/src/shared/components';
import { useTheme } from '@/src/shared/theme/ThemeContext';
import { spacing, borderRadius } from '@/src/shared/theme/spacing';
import { typography } from '@/src/shared/theme/typography';
import { Check, Loader } from 'lucide-react-native';
import { useScansStore } from '@/src/stores/scansStore';
import type { Plant } from '@/src/features/plants/data/plants.mock';

interface ProcessingScanScreenProps {
  selectedPlant?: Plant;
  imageData?: string;
  onComplete: (scanId: string) => void;
  onError: (message: string) => void;
  onCancel: () => void;
}

const processingSteps = [
  'Analyzing image...',
  'Identifying plant species...',
  'Checking health indicators...',
  'Generating diagnosis...',
];

export function ProcessingScanScreen({ selectedPlant, imageData, onComplete, onError, onCancel }: ProcessingScanScreenProps) {
  const { colors } = useTheme();
  const runScan = useScansStore((state) => state.runScan);
  const setPendingScanImage = useScansStore((state) => state.setPendingScanImage);
  const [currentStep, setCurrentStep] = useState(0);
  const [scanId, setScanId] = useState<string | null>(null);
  const [isScanDone, setIsScanDone] = useState(false);
  const hasCompletedRef = useRef(false);
  const startedAtRef = useRef(Date.now());
  const rotateAnim = useRef(new Animated.Value(0)).current;
  const progressAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.loop(
      Animated.timing(rotateAnim, {
        toValue: 1,
        duration: 1500,
        useNativeDriver: true,
      })
    ).start();
  }, []);

  useEffect(() => {
    Animated.timing(progressAnim, {
      toValue: (currentStep + 1) / processingSteps.length,
      duration: 400,
      useNativeDriver: false,
    }).start();
  }, [currentStep]);

  useEffect(() => {
    if (!selectedPlant) {
      onError('Please select a plant before starting scan.');
      return;
    }

    // Priority: imageData prop (reliable, passed directly from camera/gallery)
    // → store pendingScanImage (legacy fallback)
    // → selectedPlant.image (last resort, likely wrong image)
    const storeImage = useScansStore.getState().pendingScanImage;
    const payloadImage = imageData || storeImage || selectedPlant.image;

    if (__DEV__) {
      console.log('[ProcessingScan] Starting scan:', {
        plantId: selectedPlant.id,
        source: imageData ? 'prop' : storeImage ? 'store' : 'plant-fallback',
        imageStart: payloadImage ? `${payloadImage.substring(0, 60)}...` : 'null',
        imageLength: payloadImage?.length ?? 0,
      });
    }

    if (!payloadImage) {
      onError('Missing scan image. Please capture or upload a photo and try again.');
      return;
    }

    // Clear store after reading so it doesn't leak into next scan
    if (storeImage) setPendingScanImage(null);

    runScan(selectedPlant.id, selectedPlant.name, payloadImage, selectedPlant.image)
      .then((scan) => {
        if (__DEV__) {
          console.log('[ProcessingScan] Scan completed:', scan.id, 'disease:', scan.disease);
        }
        setScanId(scan.id);
        setIsScanDone(true);
      })
      .catch((error) => {
        if (__DEV__) {
          console.log('[ProcessingScan] Scan error:', error);
        }
        const message = error instanceof Error ? error.message : 'Plant scan failed. Please try again.';
        onError(message);
      });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Advance visual steps slowly while waiting for backend response.
  useEffect(() => {
    const interval = setInterval(() => {
      setCurrentStep((prev) => {
        // While request is pending, keep progress below the final step.
        if (!isScanDone) {
          const maxPendingStep = processingSteps.length - 2;
          if (prev >= maxPendingStep) {
            return prev;
          }
          return prev + 1;
        }

        // Once done, allow it to move to the final step.
        if (prev + 1 >= processingSteps.length) {
          return prev;
        }
        return prev + 1;
      });
    }, 2200);

    return () => clearInterval(interval);
  }, [isScanDone]);

  useEffect(() => {
    const isLastStep = currentStep >= processingSteps.length - 1;

    if (isLastStep && scanId && !hasCompletedRef.current) {
      // Prevent very short flashes for fast scans and avoid jumping instantly.
      const elapsedMs = Date.now() - startedAtRef.current;
      const minVisualDurationMs = 5000;
      const remainingMs = Math.max(0, minVisualDurationMs - elapsedMs);

      hasCompletedRef.current = true;
      const timeout = setTimeout(() => {
        onComplete(scanId);
      }, remainingMs + 600);
      return () => clearTimeout(timeout);
    }
  }, [currentStep, onComplete, scanId]);

  const rotation = rotateAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '360deg'],
  });

  const progressWidth = progressAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['0%', '100%'],
  });

  return (
    <ScreenContainer scrollable={false}>
      <AppHeader title="Analyzing Plant" />
      <View style={styles.container}>
        <View style={styles.content}>
          <Animated.View style={{ transform: [{ rotate: rotation }] }}>
            <Loader size={48} color={colors.primary} strokeWidth={2} />
          </Animated.View>

          <Text style={[styles.title, { color: colors.text }]}>Analyzing Your Plant</Text>

          <View style={[styles.progressBarBg, { backgroundColor: colors.surfaceSecondary }]}>
            <Animated.View
              style={[styles.progressBarFill, { width: progressWidth, backgroundColor: colors.primary }]}
            />
          </View>

          <Text style={[styles.percentage, { color: colors.primary }]}>
            {Math.round(((currentStep + 1) / processingSteps.length) * 100)}%
          </Text>

          <View style={[styles.stepsContainer, { backgroundColor: colors.surface, borderColor: colors.borderLight }]}>
            {processingSteps.map((step, index) => (
              <View
                key={index}
                style={[
                  styles.stepItem,
                  index === currentStep && [styles.stepActive, { backgroundColor: colors.primaryLighter }],
                ]}
              >
                <View style={styles.stepStatus}>
                  {index < currentStep ? (
                    <View style={[styles.checkCircle, { backgroundColor: colors.success }]}>
                      <Check size={12} color={colors.textInverse} />
                    </View>
                  ) : index === currentStep ? (
                    <View style={[styles.activeDot, { backgroundColor: colors.primary }]} />
                  ) : (
                    <View style={[styles.pendingDot, { backgroundColor: colors.border }]} />
                  )}
                </View>
                <Text
                  style={[
                    styles.stepText,
                    { color: colors.textSecondary },
                    index <= currentStep && { color: colors.text, fontWeight: '600' },
                  ]}
                >
                  {step}
                </Text>
              </View>
            ))}
          </View>
        </View>

        <PrimaryButton label="Cancel" onPress={onCancel} variant="outline" size="lg" />
      </View>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.xl,
  },
  content: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  title: {
    ...typography.h2,
    marginTop: spacing.xl,
    marginBottom: spacing.lg,
    textAlign: 'center',
  },
  progressBarBg: {
    width: '100%',
    height: 6,
    borderRadius: 3,
    overflow: 'hidden',
    marginBottom: spacing.sm,
  },
  progressBarFill: {
    height: '100%',
    borderRadius: 3,
  },
  percentage: {
    ...typography.h4,
    marginBottom: spacing.xl,
  },
  stepsContainer: {
    width: '100%',
    borderRadius: borderRadius.lg,
    padding: spacing.md,
    borderWidth: 1,
    gap: spacing.xs,
  },
  stepItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.sm,
    borderRadius: borderRadius.sm,
    gap: spacing.sm,
  },
  stepActive: {},
  stepStatus: {
    width: 24,
    justifyContent: 'center',
    alignItems: 'center',
  },
  checkCircle: {
    width: 20,
    height: 20,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
  },
  activeDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  pendingDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  stepText: {
    ...typography.bodyMedium,
    flex: 1,
  },
});
