import React from 'react';
import { View, StyleSheet, Text, Switch, TouchableOpacity, Image } from 'react-native';
import { User, Moon, Sun, Bell, Info, Shield, FileText, LogOut, ChevronRight } from 'lucide-react-native';
import { useUserStore } from '@/src/stores/userStore';
import { ScreenContainer, AppHeader, Card, PrimaryButton } from '@/src/shared/components';
import { useTheme } from '@/src/shared/theme/ThemeContext';
import { spacing, borderRadius } from '@/src/shared/theme/spacing';
import { typography } from '@/src/shared/theme/typography';

interface ProfileSettingsScreenProps {
  onBack: () => void;
  onLogout: () => void;
  onViewProfile?: () => void;
  onEditProfile?: () => void;
  onPrivacyPolicy?: () => void;
  onTermsOfService?: () => void;
}

export function ProfileSettingsScreen({ 
  onBack, 
  onLogout, 
  onViewProfile = () => {}, 
  onEditProfile = () => {},
  onPrivacyPolicy = () => {},
  onTermsOfService = () => {}
}: ProfileSettingsScreenProps) {
  const { colors, isDark, toggleTheme } = useTheme();
  const user = useUserStore((state) => state.user);
  const preferences = useUserStore((state) => state.preferences);
  const updatePreferences = useUserStore((state) => state.updatePreferences);

  return (
    <ScreenContainer scrollable noPadding>
      <AppHeader title="Profile & Settings" onBack={onBack} />

      <View style={styles.content}>
      {/* Profile Card */}
      <Card variant="elevated">
        <View style={styles.profileSection}>
          {user?.image ? (
            <Image source={{ uri: user.image }} style={styles.avatarImage} />
          ) : (
            <View style={[styles.avatar, { backgroundColor: colors.primaryLight }]}> 
              <User size={28} color={colors.primary} />
            </View>
          )}
          <View style={styles.profileInfo}>
            <Text style={[styles.profileName, { color: colors.text }]}>
              {user?.name || 'User'}
            </Text>
            <Text style={[styles.profileEmail, { color: colors.textSecondary }]}>
              {user?.email || 'No email'}
            </Text>
          </View>
        </View>

        {/* Profile Actions */}
        <View style={styles.actionButtons}>
          <View style={styles.buttonWrapper}>
            <PrimaryButton 
              label="View Profile" 
              onPress={onViewProfile}
              variant="primary"
              size="sm"
            />
          </View>
          <View style={styles.buttonWrapper}>
            <PrimaryButton 
              label="Edit Profile" 
              onPress={onEditProfile}
              variant="secondary"
              size="sm"
            />
          </View>
        </View>
      </Card>

      {/* Notifications */}
      <Card>
        <Text style={[styles.sectionTitle, { color: colors.text }]}>Notifications</Text>
        <View style={styles.settingRow}>
          <View style={styles.settingLeft}>
            <View style={[styles.settingIcon, { backgroundColor: colors.primaryLight }]}>
              <Bell size={16} color={colors.primary} />
            </View>
            <View>
              <Text style={[styles.settingLabel, { color: colors.text }]}>Push Notifications</Text>
              <Text style={[styles.settingDesc, { color: colors.textSecondary }]}>
                Get alerts and reminders
              </Text>
            </View>
          </View>
          <Switch
            value={preferences.notifications}
            onValueChange={(value) => updatePreferences({ notifications: value })}
            trackColor={{ false: colors.border, true: colors.primaryMuted }}
            thumbColor={preferences.notifications ? colors.primary : colors.textTertiary}
          />
        </View>
      </Card>

      {/* Appearance */}
      <Card>
        <Text style={[styles.sectionTitle, { color: colors.text }]}>Appearance</Text>
        <View style={styles.themeSection}>
          <View style={styles.settingLeft}>
            <View style={[styles.settingIcon, { backgroundColor: isDark ? colors.warningLight : colors.primaryLight }]}>
              {isDark ? <Moon size={16} color={colors.warning} /> : <Sun size={16} color={colors.primary} />}
            </View>
            <View>
              <Text style={[styles.settingLabel, { color: colors.text }]}>Dark Mode</Text>
              <Text style={[styles.settingDesc, { color: colors.textSecondary }]}>
                {isDark ? 'Dark theme active' : 'Light theme active'}
              </Text>
            </View>
          </View>
          <Switch
            value={isDark}
            onValueChange={toggleTheme}
            trackColor={{ false: colors.border, true: colors.primaryMuted }}
            thumbColor={isDark ? colors.primary : colors.textTertiary}
          />
        </View>
      </Card>

      {/* About */}
      <Card>
        <Text style={[styles.sectionTitle, { color: colors.text }]}>About</Text>
        <View style={[styles.aboutItem, { borderBottomColor: colors.borderLight }]}>
          <View style={styles.settingLeft}>
            <View style={[styles.settingIcon, { backgroundColor: colors.surfaceSecondary }]}>
              <Info size={16} color={colors.textSecondary} />
            </View>
            <Text style={[styles.aboutLabel, { color: colors.textSecondary }]}>Version</Text>
          </View>
          <Text style={[styles.aboutValue, { color: colors.text }]}>1.0.0</Text>
        </View>
        <TouchableOpacity style={[styles.linkRow, { borderBottomColor: colors.borderLight }]} onPress={onPrivacyPolicy}> 
          <View style={styles.settingLeft}>
            <View style={[styles.settingIcon, { backgroundColor: colors.surfaceSecondary }]}>
              <Shield size={16} color={colors.textSecondary} />
            </View>
            <Text style={[styles.linkText, { color: colors.primary }]}>Privacy Policy</Text>
          </View>
          <ChevronRight size={16} color={colors.textTertiary} />
        </TouchableOpacity>
        <TouchableOpacity style={styles.linkRow} onPress={onTermsOfService}>
          <View style={styles.settingLeft}>
            <View style={[styles.settingIcon, { backgroundColor: colors.surfaceSecondary }]}>
              <FileText size={16} color={colors.textSecondary} />
            </View>
            <Text style={[styles.linkText, { color: colors.primary }]}>Terms of Service</Text>
          </View>
          <ChevronRight size={16} color={colors.textTertiary} />
        </TouchableOpacity>
      </Card>

      {/* Logout */}
      <View style={styles.logoutSection}>
        <PrimaryButton
          label="Logout"
          onPress={onLogout}
          variant="outline"
          size="lg"
          icon={<LogOut size={18} color={colors.primary} />}
        />
      </View>
      </View>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
  },
  profileSection: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    marginBottom: spacing.lg,
  },
  avatar: {
    width: 56,
    height: 56,
    borderRadius: 18,
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarImage: {
    width: 56,
    height: 56,
    borderRadius: 18,
  },
  profileInfo: {
    flex: 1,
  },
  profileName: {
    ...typography.h4,
  },
  profileEmail: {
    ...typography.small,
    marginTop: 2,
  },
  actionButtons: {
    flexDirection: 'row',
    gap: spacing.sm,
    paddingTop: spacing.md,
    borderTopWidth: 1,
    borderTopColor: '#f0f0f0',
  },
  buttonWrapper: {
    flex: 1,
  },
  sectionTitle: {
    ...typography.h4,
    marginBottom: spacing.md,
  },
  settingRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  settingLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    flex: 1,
  },
  settingIcon: {
    width: 32,
    height: 32,
    borderRadius: 9,
    justifyContent: 'center',
    alignItems: 'center',
  },
  settingLabel: {
    ...typography.bodyMedium,
    fontWeight: '600',
  },
  settingDesc: {
    ...typography.caption,
    marginTop: 1,
  },
  themeSection: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  aboutItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: spacing.md,
    borderBottomWidth: 1,
  },
  aboutLabel: {
    ...typography.bodyMedium,
  },
  aboutValue: {
    ...typography.bodyMedium,
    fontWeight: '600',
  },
  linkRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: spacing.md,
    borderBottomWidth: 1,
  },
  linkText: {
    ...typography.bodyMedium,
    fontWeight: '500',
  },
  logoutSection: {
    marginTop: spacing.sm,
    marginBottom: spacing.xxl,
  },
});
