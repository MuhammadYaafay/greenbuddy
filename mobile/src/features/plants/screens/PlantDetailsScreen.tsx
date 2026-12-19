import React, { useEffect, useMemo, useState } from 'react';
import { View, StyleSheet, Image, Text, Modal } from 'react-native';
import { usePlantsStore } from '@/src/stores/plantsStore';
import { useScansStore } from '@/src/stores/scansStore';
import { ScreenContainer, AppHeader, PrimaryButton, Card } from '@/src/shared/components';
import { useToastStore } from '@/src/stores/toastStore';
import { HealthDial, StatCard, HealthBadge } from '../components';
import { useTheme } from '@/src/shared/theme/ThemeContext';
import { spacing, borderRadius } from '@/src/shared/theme/spacing';
import { typography } from '@/src/shared/theme/typography';
import { parseBackendDate } from '@/src/shared/utils/dateHelpers';

interface PlantDetailsScreenProps {
  plantId: string;
  onBack: () => void;
  onScan?: (plantId: string) => void;
  onChat?: () => void;
  onAnalytics?: (plantId: string) => void;
  onViewScanHistory?: () => void;
  onDeletePlant?: (plantId: string) => Promise<void>;
}

export function PlantDetailsScreen({
  plantId,
  onBack,
  onScan = () => {},
  onChat = () => {},
  onAnalytics = () => {},
  onViewScanHistory = () => {},
  onDeletePlant,
}: PlantDetailsScreenProps) {
  const { colors } = useTheme();
  const showToast = useToastStore((state) => state.showToast);
  const [isDeleteModalVisible, setIsDeleteModalVisible] = useState(false);
  const plant = usePlantsStore((state) => state.getPlantById(plantId));
  const scans = useScansStore((state) => state.scans);
  const loadScansForPlant = useScansStore((state) => state.loadScansForPlant);

  useEffect(() => {
    if (!plant) return;
    loadScansForPlant(plant.id, plant.name);
  }, [loadScansForPlant, plant]);

  const latestScan = useMemo(
    () => {
      if (!plant) return undefined;
      return scans
        .filter((scan) => scan.plantId === plant.id)
        .sort((a, b) => parseBackendDate(b.timestamp).getTime() - parseBackendDate(a.timestamp).getTime())[0];
    },
    [scans, plant]
  );

  if (!plant) {
    return (
      <ScreenContainer>
        <AppHeader title="Plant Details" onBack={onBack} />
        <Text style={[styles.notFound, { color: colors.textSecondary }]}> 
          Plant not found
        </Text>
      </ScreenContainer>
    );
  }

  const derivedHealthScore = latestScan?.health_score != null
    ? Math.max(0, Math.min(100, Math.round(latestScan.health_score * 100)))
    : plant.healthScore;

  const derivedHealthLabel = latestScan
    ? (latestScan.severity_label || (latestScan.severity === 'healthy'
      ? 'Healthy'
      : latestScan.severity === 'mild'
        ? 'Low'
        : latestScan.severity === 'moderate'
          ? 'Medium'
          : 'High'))
    : undefined;

  const detailsNote = latestScan?.chat_narrative || latestScan?.scan_summary || plant.notes;

  const nextScanValue = latestScan?.next_scan_days != null
    ? latestScan.next_scan_days.toString()
    : '-';

  const confidenceValue = latestScan ? `${latestScan.confidence}%` : '-';

  const conditionValue = latestScan?.disease || latestScan?.diagnosis || 'No scan yet';

  const handleDeleteConfirm = async () => {
    if (!onDeletePlant) return;

    try {
      await onDeletePlant(plant.id);
      setIsDeleteModalVisible(false);
      showToast({ message: 'Plant deleted successfully', kind: 'success' });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to delete plant';
      showToast({ message, kind: 'error' });
    }
  };

  return (
    <>
      <ScreenContainer scrollable noPadding>
        <AppHeader title={plant.name} onBack={onBack} transparent />

        <Image source={{ uri: plant.image }} style={styles.banner} />

        <View style={styles.contentContainer}>
          <View style={styles.header}>
            <View style={styles.headerText}>
              <Text style={[styles.title, { color: colors.text }]}>{plant.name}</Text>
              <Text style={[styles.type, { color: colors.textSecondary }]}> 
                {plant.type} -- {plant.location}
              </Text>
            </View>
            <HealthBadge score={derivedHealthScore} label={derivedHealthLabel} />
          </View>

          <View style={styles.dialContainer}>
            <HealthDial score={derivedHealthScore} size={140} label={derivedHealthLabel} />
          </View>

          <Card>
            <Text style={[styles.sectionTitle, { color: colors.text }]}>Care Information</Text>
            <View style={styles.statsRow}>
              <StatCard icon={'D'} label="Condition" value={conditionValue} />
              <StatCard icon={'C'} label="Confidence" value={confidenceValue} />
            </View>
            <View style={styles.statsRow}>
              <StatCard icon={'S'} label="Severity" value={derivedHealthLabel || '-'} />
              <StatCard icon={'N'} label="Next Scan" value={nextScanValue} unit={nextScanValue === '-' ? undefined : 'days'} />
            </View>
          </Card>

          <Card>
            <Text style={[styles.sectionTitle, { color: colors.text }]}>Latest Scan Notes</Text>
            <Text style={[styles.notes, { color: colors.textSecondary }]}>{detailsNote}</Text>
          </Card>

          <View style={styles.actions}>
            <PrimaryButton label="Scan Plant" onPress={() => onScan(plant.id)} variant="primary" />
            <PrimaryButton label="Ask AI" onPress={onChat} variant="secondary" />
            <PrimaryButton label="View Analytics" onPress={() => onAnalytics(plant.id)} variant="outline" />
            <PrimaryButton label="Scan History" onPress={onViewScanHistory} variant="outline" />
            <PrimaryButton label="Delete Plant" onPress={() => setIsDeleteModalVisible(true)} variant="danger" />
          </View>
        </View>
      </ScreenContainer>

      <Modal
        visible={isDeleteModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setIsDeleteModalVisible(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalCard, { backgroundColor: colors.surface }]}> 
            <Text style={[styles.modalTitle, { color: colors.text }]}>Delete Plant?</Text>
            <Text style={[styles.modalBody, { color: colors.textSecondary }]}> 
              This will permanently remove {plant.name} and its local data from your garden list.
            </Text>
            <View style={styles.modalActions}>
              <PrimaryButton
                label="Cancel"
                onPress={() => setIsDeleteModalVisible(false)}
                variant="outline"
                fullWidth={false}
              />
              <PrimaryButton
                label="Delete"
                onPress={handleDeleteConfirm}
                variant="danger"
                fullWidth={false}
              />
            </View>
          </View>
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  banner: {
    width: '100%',
    height: 240,
    borderBottomLeftRadius: borderRadius.xl,
    borderBottomRightRadius: borderRadius.xl,
  },
  contentContainer: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.lg,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: spacing.lg,
  },
  headerText: {
    flex: 1,
    marginRight: spacing.md,
  },
  title: {
    ...typography.h2,
  },
  type: {
    ...typography.bodyMedium,
    marginTop: spacing.xs,
  },
  dialContainer: {
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: spacing.xl,
  },
  sectionTitle: {
    ...typography.h4,
    marginBottom: spacing.md,
  },
  statsRow: {
    flexDirection: 'row',
    marginBottom: spacing.sm,
  },
  notes: {
    ...typography.body,
    lineHeight: 24,
  },
  notFound: {
    ...typography.body,
    textAlign: 'center',
    marginTop: spacing.xxl,
  },
  actions: {
    gap: spacing.sm,
    marginBottom: spacing.xxl,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.35)',
    justifyContent: 'center',
    paddingHorizontal: spacing.lg,
  },
  modalCard: {
    borderRadius: borderRadius.lg,
    padding: spacing.lg,
    gap: spacing.md,
  },
  modalTitle: {
    ...typography.h4,
  },
  modalBody: {
    ...typography.body,
    lineHeight: 22,
  },
  modalActions: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
});
