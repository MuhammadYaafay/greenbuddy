import React, { useState } from 'react';
import { View, StyleSheet, Text, Image, TouchableOpacity } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { Camera } from 'lucide-react-native';
import { useUserStore } from '@/src/stores/userStore';
import { useToastStore } from '@/src/stores/toastStore';
import { ScreenContainer, AppHeader, Card, PrimaryButton, InputField } from '@/src/shared/components';
import { useTheme } from '@/src/shared/theme/ThemeContext';
import { spacing, borderRadius } from '@/src/shared/theme/spacing';
import { typography } from '@/src/shared/theme/typography';

interface EditProfileScreenProps {
  onBack: () => void;
  onSave?: () => void;
}

export function EditProfileScreen({ onBack, onSave }: EditProfileScreenProps) {
  const { colors } = useTheme();
  const user = useUserStore((state) => state.user);
  const updateUser = useUserStore((state) => state.updateUser);
  const showToast = useToastStore((state) => state.showToast);

  const [name, setName] = useState(user?.name || '');
  const [email, setEmail] = useState(user?.email || '');
  const [image, setImage] = useState<string | undefined>(user?.image);
  const [isSaving, setIsSaving] = useState(false);

  const handlePickImage = async () => {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      showToast({
        message: 'Photo permission is required to select profile image.',
        kind: 'error',
      });
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      quality: 0.85,
      aspect: [1, 1],
      base64: true,
    });

    if (result.canceled || result.assets.length === 0) return;

    const asset = result.assets[0];
    if (asset.base64) {
      const mimeType = asset.mimeType || 'image/jpeg';
      setImage(`data:${mimeType};base64,${asset.base64}`);
      return;
    }

    showToast({
      message: 'Could not read image data. Please choose another photo.',
      kind: 'error',
    });
  };

  const handleSave = async () => {
    if (!name.trim()) {
      showToast({ message: 'Please enter your name', kind: 'error' });
      return;
    }
    if (!email.trim()) {
      showToast({ message: 'Please enter your email', kind: 'error' });
      return;
    }
    if (!email.includes('@')) {
      showToast({ message: 'Please enter a valid email', kind: 'error' });
      return;
    }

    setIsSaving(true);
    try {
      await updateUser({
        name: name.trim(),
        email: email.trim(),
        image,
      });
      showToast({ message: 'Profile updated successfully', kind: 'success' });
      onSave?.();
      onBack();
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to update profile';
      showToast({ message, kind: 'error' });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <ScreenContainer scrollable noPadding>
      <AppHeader title="Edit Profile" onBack={onBack} />

      <View style={styles.content}>

      <Card variant="elevated">
        {image ? (
          <Image source={{ uri: image }} style={styles.avatarImage} />
        ) : (
          <View style={[styles.avatar, { backgroundColor: colors.primaryLight }]}> 
            <Text style={styles.avatarText}>👤</Text>
          </View>
        )}
        <TouchableOpacity style={[styles.uploadBtn, { borderColor: colors.border }]} onPress={handlePickImage}>
          <Camera size={14} color={colors.primary} />
          <Text style={[styles.uploadBtnText, { color: colors.primary }]}>Change Photo</Text>
        </TouchableOpacity>
      </Card>

      {/* Form Fields */}
      <Card>
        <Text style={[styles.sectionTitle, { color: colors.text }]}>Personal Information</Text>

        <View style={styles.formGroup}>
          <Text style={[styles.label, { color: colors.text }]}>Full Name</Text>
          <InputField
            placeholder="Enter your full name"
            value={name}
            onChangeText={setName}
            editable={!isSaving}
          />
        </View>

        <View style={styles.formGroup}>
          <Text style={[styles.label, { color: colors.text }]}>Email Address</Text>
          <InputField
            placeholder="Enter your email"
            value={email}
            onChangeText={setEmail}
            keyboardType="email-address"
            editable={!isSaving}
          />
        </View>
      </Card>

      {/* Save Button */}
      <View style={styles.buttonContainer}>
        <PrimaryButton
          label={isSaving ? 'Saving...' : 'Save Changes'}
          onPress={handleSave}
          variant="primary"
          size="md"
          disabled={isSaving}
        />
        <PrimaryButton
          label="Cancel"
          onPress={onBack}
          variant="outline"
          size="md"
          disabled={isSaving}
        />
      </View>
      </View>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
  },
  avatar: {
    width: 68,
    height: 68,
    borderRadius: 34,
    justifyContent: 'center',
    alignItems: 'center',
    alignSelf: 'center',
    marginBottom: spacing.sm,
  },
  avatarImage: {
    width: 68,
    height: 68,
    borderRadius: 34,
    alignSelf: 'center',
    marginBottom: spacing.sm,
  },
  avatarText: {
    fontSize: 30,
  },
  uploadBtn: {
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    borderWidth: 1,
    borderRadius: borderRadius.full,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs + 1,
  },
  uploadBtnText: {
    ...typography.caption,
    fontWeight: '700',
  },
  sectionTitle: {
    ...typography.h4,
    marginBottom: spacing.sm,
  },
  formGroup: {
    marginBottom: spacing.sm,
  },
  label: {
    ...typography.bodyMedium,
    fontWeight: '600',
    marginBottom: spacing.sm,
  },
  buttonContainer: {
    gap: spacing.sm,
    marginBottom: spacing.lg,
  },
});
