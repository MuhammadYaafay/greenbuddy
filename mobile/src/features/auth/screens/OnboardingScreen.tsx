import React, { useState } from 'react';
import { View, StyleSheet, Text, FlatList, Dimensions } from 'react-native';
import { ScanLine, Brain, BarChart3 } from 'lucide-react-native';
import { useTheme } from '@/src/shared/theme/ThemeContext';
import { spacing, borderRadius } from '@/src/shared/theme/spacing';
import { typography } from '@/src/shared/theme/typography';
import { PrimaryButton } from '@/src/shared/components';

const { width } = Dimensions.get('window');

interface OnboardingScreenProps {
  onComplete: () => void;
}

export function OnboardingScreen({ onComplete }: OnboardingScreenProps) {
  const { colors } = useTheme();
  const [currentIndex, setCurrentIndex] = useState(0);

  const slides = [
    {
      id: '1',
      title: 'Identify Plant\nHealth Issues',
      description: 'Take a photo of your plant and get instant AI-powered diagnosis with treatment recommendations.',
      Icon: ScanLine,
    },
    {
      id: '2',
      title: 'Get AI-Powered\nCare Advice',
      description: 'Receive personalized treatment plans and care recommendations from our intelligent assistant.',
      Icon: Brain,
    },
    {
      id: '3',
      title: 'Track Your\nGarden Journey',
      description: 'Monitor growth, set reminders, and keep your entire garden thriving with smart analytics.',
      Icon: BarChart3,
    },
  ];

  const onViewableItemsChanged = ({ viewableItems }: any) => {
    if (viewableItems && viewableItems.length > 0) {
      setCurrentIndex(viewableItems[0].index);
    }
  };

  const renderSlide = ({ item }: any) => (
    <View style={[styles.slide, { width }]}>
      <View
        style={[styles.iconContainer, { backgroundColor: colors.primaryLight }]}
      >
        <item.Icon size={40} color={colors.primary} strokeWidth={1.5} />
      </View>
      <Text style={[styles.title, { color: colors.text }]}>{item.title}</Text>
      <Text style={[styles.description, { color: colors.textSecondary }]}>
        {item.description}
      </Text>
    </View>
  );

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <FlatList
        data={slides}
        renderItem={renderSlide}
        keyExtractor={(item) => item.id}
        horizontal
        pagingEnabled
        onViewableItemsChanged={onViewableItemsChanged}
        scrollEventThrottle={32}
        showsHorizontalScrollIndicator={false}
      />

      <View style={[styles.footer, { backgroundColor: colors.surface }]}>
        <View style={styles.pagination}>
          {slides.map((_, index) => (
            <View
              key={index}
              style={[
                styles.dot,
                { backgroundColor: colors.border },
                currentIndex === index && [
                  styles.activeDot,
                  { backgroundColor: colors.primary },
                ],
              ]}
            />
          ))}
        </View>

        <PrimaryButton
          label={currentIndex === slides.length - 1 ? 'Get Started' : 'Continue'}
          onPress={onComplete}
          size="lg"
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  slide: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: spacing.xl,
  },
  iconContainer: {
    width: 88,
    height: 88,
    borderRadius: 24,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: spacing.xl,
  },
  title: {
    ...typography.h1,
    textAlign: 'center',
    marginBottom: spacing.md,
    lineHeight: 42,
  },
  description: {
    ...typography.body,
    textAlign: 'center',
    lineHeight: 24,
    paddingHorizontal: spacing.md,
  },
  footer: {
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.xl,
    paddingTop: spacing.lg,
  },
  pagination: {
    flexDirection: 'row',
    justifyContent: 'center',
    marginBottom: spacing.lg,
    gap: spacing.sm,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  activeDot: {
    width: 28,
  },
});
