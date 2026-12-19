import React, { useRef, useState } from 'react';
import {
  View,
  StyleSheet,
  TouchableOpacity,
  Text,
  ScrollView,
  Image,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Camera, Upload, Sun, Target, RotateCcw, Clock, ChevronRight, ScanLine } from 'lucide-react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import * as ImagePicker from 'expo-image-picker';
import { AppHeader, PrimaryButton } from '@/src/shared/components';
import { useTheme } from '@/src/shared/theme/ThemeContext';
import { spacing, borderRadius } from '@/src/shared/theme/spacing';
import { typography } from '@/src/shared/theme/typography';
import { parseBackendDate } from '@/src/shared/utils/dateHelpers';
import { useScansStore } from '@/src/stores/scansStore';
import { useToastStore } from '@/src/stores/toastStore';
import type { Plant } from '@/src/features/plants/data/plants.mock';
import type { ScanResult } from '@/src/features/scan/data/scans.mock';

interface CameraScanScreenProps {
  selectedPlant?: Plant;
  onCapture: (imageData: string) => void;
  onUpload: (imageData: string) => void;
  onBack: () => void;
  onSelectScan: (scanId: string) => void;
}

function formatScanDate(timestamp: string): string {
  const date = parseBackendDate(timestamp);
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));
  if (diffDays === 0) return `Today ${date.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })}`;
  if (diffDays === 1) return 'Yesterday';
  if (diffDays < 7) return `${diffDays} days ago`;
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

const SEVERITY_META: Record<ScanResult['severity'], { label: string; color: string }> = {
  healthy: { label: 'Healthy', color: '#10b981' },
  mild: { label: 'Mild', color: '#f59e0b' },
  moderate: { label: 'Moderate', color: '#d97706' },
  severe: { label: 'Severe', color: '#ef4444' },
};

export function CameraScanScreen({
  selectedPlant,
  onCapture,
  onUpload,
  onBack,
  onSelectScan,
}: CameraScanScreenProps) {
  const { colors, shadows } = useTheme();
  const [permission, requestPermission] = useCameraPermissions();
  const [cameraReady, setCameraReady] = useState(false);
  const cameraRef = useRef<CameraView>(null);
  const showToast = useToastStore((state) => state.showToast);

  const scans = useScansStore((state) => state.scans);
  const plantScans = selectedPlant
    ? scans
        .filter((s) => s.plantId === selectedPlant.id)
        .sort((a, b) => parseBackendDate(b.timestamp).getTime() - parseBackendDate(a.timestamp).getTime())
    : [];

  const tips = [
    { Icon: Sun, text: 'Ensure good lighting' },
    { Icon: Target, text: 'Capture the full plant' },
    { Icon: RotateCcw, text: 'Try different angles' },
  ];

  // ── Take Photo ─────────────────────────────────────────────────────────────
  const handleTakePhoto = async () => {
    if (!permission?.granted) {
      const result = await requestPermission();
      if (!result.granted) return;
      // Permission just granted — camera still initialising, return so user sees live view
      return;
    }

    if (cameraRef.current && cameraReady) {
      try {
        const photo = await cameraRef.current.takePictureAsync({ quality: 0.85, base64: true });
        if (!photo.base64) {
          showToast({ message: 'Could not capture image data. Please try again.', kind: 'error' });
          return;
        }
        const imageData = `data:image/jpeg;base64,${photo.base64}`;
        if (__DEV__) {
          console.log('[CameraScan] Photo taken:', `${imageData.substring(0, 50)}... (${imageData.length} chars)`);
        }
        onCapture(imageData);
        return;
      } catch {
        showToast({ message: 'Camera capture failed. Please try again.', kind: 'error' });
        return;
      }
    }
    // Camera not ready yet: do nothing (don't jump to processing)
  };

  // ── Upload from Gallery ────────────────────────────────────────────────────
  const handleUploadFromGallery = async () => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') return;

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [4, 3],
      quality: 0.95,
      base64: true,
    });

    if (!result.canceled && result.assets.length > 0) {
      const asset = result.assets[0];
      if (__DEV__) {
        console.log('[CameraScan] Gallery asset:', {
          uri: asset.uri ? `${asset.uri.substring(0, 30)}...` : 'null',
          width: asset.width,
          height: asset.height,
          hasBase64: !!asset.base64,
          base64Length: asset.base64?.length || 0,
          mimeType: asset.mimeType || 'unknown',
        });
      }
      if (!asset.base64) {
        showToast({ message: 'Could not read selected image. Please choose another one.', kind: 'error' });
        return;
      }
      const mimeType = asset.mimeType || 'image/jpeg';
      const isPng = mimeType.includes('png');
      const prefix = isPng ? 'data:image/png;base64,' : 'data:image/jpeg;base64,';
      const imageData = `${prefix}${asset.base64}`;
      if (__DEV__) {
        console.log('[CameraScan] Gallery image:', `${imageData.substring(0, 50)}... (${imageData.length} chars)`);
      }
      Alert.alert(
        'Use this photo?',
        'We will analyze this image to generate the scan result.',
        [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Continue', onPress: () => onUpload(imageData) },
        ]
      );
    }
  };

  const cameraPermissionGranted = permission?.granted === true;

  return (
    <SafeAreaView style={[styles.root, { backgroundColor: colors.background }]}>
      <AppHeader
        title={selectedPlant ? `Scan: ${selectedPlant.name}` : 'Scan Plant'}
        onBack={onBack}
      />

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {/* ── Viewfinder ──────────────────────────────────────────────── */}
        <View style={styles.viewfinderWrapper}>
          <View
            style={[
              styles.viewfinder,
              { borderColor: colors.primary, overflow: 'hidden' },
            ]}
          >
            {cameraPermissionGranted ? (
              <CameraView
                ref={cameraRef}
                style={StyleSheet.absoluteFillObject}
                facing="back"
                onCameraReady={() => setCameraReady(true)}
              />
            ) : (
              <View
                style={[
                  StyleSheet.absoluteFillObject,
                  styles.cameraPlaceholder,
                  { backgroundColor: colors.surfaceSecondary },
                ]}
              >
                <Camera size={48} color={colors.textTertiary} strokeWidth={1.5} />
                <Text style={[styles.placeholderText, { color: colors.textTertiary }]}>
                  {permission?.granted === false
                    ? 'Tap "Take Photo" to enable camera'
                    : 'Point at your plant'}
                </Text>
              </View>
            )}

            {/* Corner brackets */}
            <View style={[styles.corner, styles.cornerTL, { borderColor: colors.primary }]} />
            <View style={[styles.corner, styles.cornerTR, { borderColor: colors.primary }]} />
            <View style={[styles.corner, styles.cornerBL, { borderColor: colors.primary }]} />
            <View style={[styles.corner, styles.cornerBR, { borderColor: colors.primary }]} />

            {cameraPermissionGranted && (
              <View style={styles.liveLabel}>
                <View style={styles.liveDot} />
                <Text style={styles.liveLabelText}>LIVE</Text>
              </View>
            )}
          </View>
        </View>

        {/* ── Capture Controls ───────────────────────────────────────── */}
        <View style={styles.controlsInline}>
          <PrimaryButton
            label="Take Photo"
            onPress={handleTakePhoto}
            size="lg"
            icon={<Camera size={18} color={colors.textInverse} />}
          />
          <TouchableOpacity
            style={[styles.uploadOption, { borderColor: colors.border }]}
            onPress={handleUploadFromGallery}
            activeOpacity={0.7}
          >
            <Upload size={18} color={colors.primary} />
            <Text style={[styles.uploadText, { color: colors.primary }]}>Upload from Gallery</Text>
          </TouchableOpacity>
        </View>

        {/* ── Position Guide ─────────────────────────────────────────── */}
        <View
          style={[
            styles.guideContainer,
            { backgroundColor: colors.surface, borderColor: colors.borderLight },
            shadows.sm,
          ]}
        >
          <Text style={[styles.guideTitle, { color: colors.text }]}>Position Your Plant</Text>
          <Text style={[styles.guideText, { color: colors.textSecondary }]}>
            Make sure the affected area is clearly visible in the frame
          </Text>
          <View style={styles.tips}>
            {tips.map((tip, index) => (
              <View key={index} style={styles.tip}>
                <View style={[styles.tipIconContainer, { backgroundColor: colors.primaryLight }]}>
                  <tip.Icon size={14} color={colors.primary} />
                </View>
                <Text style={[styles.tipText, { color: colors.textSecondary }]}>{tip.text}</Text>
              </View>
            ))}
          </View>
        </View>

        {/* ── Past Scans for this Plant ──────────────────────────────── */}
        {selectedPlant && (
          <View style={styles.historySection}>
            <Text style={[styles.historyTitle, { color: colors.text }]}>
              Previous Scans
            </Text>

            {plantScans.length === 0 ? (
              <View
                style={[
                  styles.emptyHistory,
                  { backgroundColor: colors.surface, borderColor: colors.borderLight },
                ]}
              >
                <ScanLine size={28} color={colors.textTertiary} />
                <Text style={[styles.emptyHistoryText, { color: colors.textTertiary }]}>
                  No scans yet for {selectedPlant.name}
                </Text>
              </View>
            ) : (
              plantScans.map((scan) => {
                const meta = SEVERITY_META[scan.severity];
                return (
                  <TouchableOpacity
                    key={scan.id}
                    style={[
                      styles.scanRow,
                      { backgroundColor: colors.surface, borderColor: colors.borderLight },
                      shadows.sm,
                    ]}
                    onPress={() => onSelectScan(scan.id)}
                    activeOpacity={0.72}
                  >
                    <Image
                      source={{ uri: scan.image }}
                      style={[styles.scanThumb, { backgroundColor: colors.surfaceSecondary }]}
                    />
                    <View style={styles.scanInfo}>
                      <Text style={[styles.scanDiagnosis, { color: colors.text }]} numberOfLines={1}>
                        {scan.diagnosis}
                      </Text>
                      <View style={styles.scanMeta}>
                        <View style={[styles.severityDot, { backgroundColor: meta.color }]} />
                        <Text style={[styles.severityLabel, { color: meta.color }]}>
                          {meta.label}
                        </Text>
                        <Text style={[styles.scanConfidence, { color: colors.textTertiary }]}>
                          · {scan.confidence}% confidence
                        </Text>
                      </View>
                      <View style={styles.scanTimeRow}>
                        <Clock size={10} color={colors.textTertiary} />
                        <Text style={[styles.scanTime, { color: colors.textTertiary }]}>
                          {formatScanDate(scan.timestamp)}
                        </Text>
                      </View>
                    </View>
                    <ChevronRight size={18} color={colors.textTertiary} />
                  </TouchableOpacity>
                );
              })
            )}
          </View>
        )}

        <View style={{ height: spacing.xxl }} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: spacing.lg,
  },
  // ── Viewfinder ──────────────────────────────────────────────────────────
  viewfinderWrapper: {
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: spacing.md,
  },
  viewfinder: {
    width: 260,
    height: 240,
    borderWidth: 0,
    borderRadius: borderRadius.xl,
    justifyContent: 'center',
    alignItems: 'center',
  },
  cameraPlaceholder: {
    justifyContent: 'center',
    alignItems: 'center',
    gap: spacing.md,
    borderRadius: borderRadius.xl,
  },
  placeholderText: {
    ...typography.bodyMedium,
    textAlign: 'center',
    paddingHorizontal: spacing.lg,
  },
  corner: {
    position: 'absolute',
    width: 22,
    height: 22,
    borderWidth: 3,
  },
  cornerTL: { top: 10, left: 10, borderRightWidth: 0, borderBottomWidth: 0, borderTopLeftRadius: 4 },
  cornerTR: { top: 10, right: 10, borderLeftWidth: 0, borderBottomWidth: 0, borderTopRightRadius: 4 },
  cornerBL: { bottom: 10, left: 10, borderRightWidth: 0, borderTopWidth: 0, borderBottomLeftRadius: 4 },
  cornerBR: { bottom: 10, right: 10, borderLeftWidth: 0, borderTopWidth: 0, borderBottomRightRadius: 4 },
  liveLabel: {
    position: 'absolute',
    top: 12,
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(0,0,0,0.45)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 99,
  },
  liveDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: '#ef4444' },
  liveLabelText: { color: '#ffffff', fontSize: 10, fontWeight: '700', letterSpacing: 1 },
  // ── Controls ─────────────────────────────────────────────────────────────
  controlsInline: {
    paddingHorizontal: spacing.lg,
    gap: spacing.sm,
    marginBottom: spacing.md,
  },
  uploadOption: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: spacing.md,
    borderWidth: 1.5,
    borderRadius: borderRadius.md,
    gap: spacing.sm,
  },
  uploadText: {
    ...typography.bodyMedium,
    fontWeight: '600',
  },
  // ── Guide ────────────────────────────────────────────────────────────────
  guideContainer: {
    marginHorizontal: spacing.lg,
    borderRadius: borderRadius.lg,
    padding: spacing.lg,
    borderWidth: 1,
    marginBottom: spacing.lg,
  },
  guideTitle: {
    ...typography.h4,
    marginBottom: spacing.xs,
  },
  guideText: {
    ...typography.bodyMedium,
    marginBottom: spacing.md,
    lineHeight: 20,
  },
  tips: { gap: spacing.sm },
  tip: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  tipIconContainer: {
    width: 28,
    height: 28,
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
  },
  tipText: { ...typography.bodyMedium, flex: 1 },
  // ── History ───────────────────────────────────────────────────────────────
  historySection: {
    paddingHorizontal: spacing.lg,
    gap: spacing.sm,
  },
  historyTitle: {
    ...typography.h4,
    marginBottom: spacing.xs,
  },
  emptyHistory: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: borderRadius.lg,
    borderWidth: 1,
  },
  emptyHistoryText: {
    ...typography.bodyMedium,
    flex: 1,
  },
  scanRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: borderRadius.lg,
    borderWidth: 1,
    padding: spacing.sm + 4,
    gap: spacing.md,
  },
  scanThumb: {
    width: 56,
    height: 56,
    borderRadius: borderRadius.md,
  },
  scanInfo: {
    flex: 1,
    gap: 3,
  },
  scanDiagnosis: {
    ...typography.bodyMedium,
    fontWeight: '700',
  },
  scanMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  severityDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  severityLabel: {
    ...typography.caption,
    fontWeight: '700',
  },
  scanConfidence: {
    ...typography.caption,
  },
  scanTimeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  scanTime: {
    ...typography.caption,
  },
});
