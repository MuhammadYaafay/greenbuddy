import React from 'react';
import { View, StyleSheet, Text, TouchableOpacity, Image } from 'react-native';
import { User, Mail, MapPin, Edit, Settings, LogOut, ChevronRight } from 'lucide-react-native';
import { useUserStore } from '@/src/stores/userStore';
import { usePlantsStore } from '@/src/stores/plantsStore';
import { ScreenContainer, AppHeader, Card, PrimaryButton } from '@/src/shared/components';
import { useTheme } from '@/src/shared/theme/ThemeContext';
import { spacing, borderRadius } from '@/src/shared/theme/spacing';
import { typography } from '@/src/shared/theme/typography';

interface UserProfileScreenProps {
  onBack: () => void;
  onLogout: () => void;
  onEditProfile?: () => void;
}

export function UserProfileScreen({
  onBack,
  onLogout,
  onEditProfile,
}: UserProfileScreenProps) {
  const { colors } = useTheme();
  const user = useUserStore((state) => state.user);
  const preferences = useUserStore((state) => state.preferences);
  const plants = usePlantsStore((state) => state.plants);

  const totalPlants = plants.length;
  const healthyPlants = plants.filter((p) => p.healthScore >= 80).length;
  const carePlants = plants.filter((p) => p.healthScore < 80).length;

  const joinDate = user?.createdAt
    ? new Date(user.createdAt).toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
      })
    : '-';

  const menuItems = [
    {
      id: 'settings',
      label: 'Settings',
      icon: Settings,
      onPress: onEditProfile,
    },
    {
      id: 'notifications',
      label: 'Notifications',
      icon: Mail,
      info: preferences.notifications ? 'Enabled' : 'Disabled',
    },
  ];

  return (
    <ScreenContainer scrollable noPadding>
      <AppHeader title="My Profile" onBack={onBack} />

      <View style={styles.content}>

      {/* Profile Header */}
      <View style={[styles.profileHeader, { backgroundColor: colors.primaryLight }]}>
        {user?.image ? (
          <Image source={{ uri: user.image }} style={styles.avatarImage} />
        ) : (
          <View style={[styles.avatar, { backgroundColor: colors.primary }]}> 
            <User size={40} color={colors.textInverse} strokeWidth={2} />
          </View>
        )}
        <View style={styles.profileInfo}>
          <Text style={[styles.profileName, { color: colors.text }]}>
            {user?.name || 'Green Gardener'}
          </Text>
          <Text style={[styles.profileEmail, { color: colors.textSecondary }]}>
            {user?.email || 'user@example.com'}
          </Text>
        </View>
        {onEditProfile && (
          <TouchableOpacity
            onPress={onEditProfile}
            style={[styles.editButton, { backgroundColor: colors.surface }]}
          >
            <Edit size={18} color={colors.primary} />
          </TouchableOpacity>
        )}
      </View>

      {/* Profile Stats */}
      <View style={styles.statsContainer}>
        <View style={[styles.statCard, { backgroundColor: colors.surfaceSecondary }]}>
          <Text style={[styles.statNumber, { color: colors.primary }]}>{totalPlants}</Text>
          <Text style={[styles.statLabel, { color: colors.textSecondary }]}>Plants</Text>
        </View>
        <View style={[styles.statCard, { backgroundColor: colors.surfaceSecondary }]}>
          <Text style={[styles.statNumber, { color: colors.success }]}>{healthyPlants}</Text>
          <Text style={[styles.statLabel, { color: colors.textSecondary }]}>Healthy</Text>
        </View>
        <View style={[styles.statCard, { backgroundColor: colors.surfaceSecondary }]}>
          <Text style={[styles.statNumber, { color: colors.warning }]}>{carePlants}</Text>
          <Text style={[styles.statLabel, { color: colors.textSecondary }]}>Care</Text>
        </View>
      </View>

      {/* Profile Details */}
      <Card>
        <Text style={[styles.sectionTitle, { color: colors.text }]}>Profile Details</Text>
        <View style={styles.detailRow}>
          <View style={[styles.detailIcon, { backgroundColor: colors.primaryLight }]}>
            <User size={16} color={colors.primary} />
          </View>
          <View style={styles.detailContent}>
            <Text style={[styles.detailLabel, { color: colors.textSecondary }]}>
              Full Name
            </Text>
            <Text style={[styles.detailValue, { color: colors.text }]}>
              {user?.name || 'Not set'}
            </Text>
          </View>
        </View>

        <View style={styles.divider} />

        <View style={styles.detailRow}>
          <View style={[styles.detailIcon, { backgroundColor: colors.primaryLight }]}>
            <Mail size={16} color={colors.primary} />
          </View>
          <View style={styles.detailContent}>
            <Text style={[styles.detailLabel, { color: colors.textSecondary }]}>
              Email Address
            </Text>
            <Text style={[styles.detailValue, { color: colors.text }]}>
              {user?.email || 'Not set'}
            </Text>
          </View>
        </View>

        <View style={styles.divider} />

        <View style={styles.detailRow}>
          <View style={[styles.detailIcon, { backgroundColor: colors.primaryLight }]}>
            <MapPin size={16} color={colors.primary} />
          </View>
          <View style={styles.detailContent}>
            <Text style={[styles.detailLabel, { color: colors.textSecondary }]}>
              Member Since
            </Text>
            <Text style={[styles.detailValue, { color: colors.text }]}>
              {joinDate}
            </Text>
          </View>
        </View>
      </Card>

      {/* Menu Items */}
      <Card>
        <Text style={[styles.sectionTitle, { color: colors.text }]}>Quick Links</Text>
        {menuItems.map((item, index) => {
          const IconComponent = item.icon;
          return (
            <React.Fragment key={item.id}>
              <TouchableOpacity
                style={styles.menuItem}
                onPress={item.onPress}
                activeOpacity={0.7}
              >
                <View style={[styles.menuIcon, { backgroundColor: colors.surfaceSecondary }]}>
                  <IconComponent size={16} color={colors.primary} />
                </View>
                <View style={styles.menuContent}>
                  <Text style={[styles.menuLabel, { color: colors.text }]}>
                    {item.label}
                  </Text>
                  {item.info && (
                    <Text style={[styles.menuInfo, { color: colors.textSecondary }]}>
                      {item.info}
                    </Text>
                  )}
                </View>
                <ChevronRight size={16} color={colors.textTertiary} />
              </TouchableOpacity>
              {index < menuItems.length - 1 && <View style={styles.divider} />}
            </React.Fragment>
          );
        })}
      </Card>

      {/* Logout Button */}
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
    paddingTop: spacing.sm,
  },
  profileHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: borderRadius.lg,
    marginBottom: spacing.md,
  },
  avatar: {
    width: 56,
    height: 56,
    borderRadius: 28,
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarImage: {
    width: 56,
    height: 56,
    borderRadius: 28,
  },
  profileInfo: {
    flex: 1,
  },
  profileName: {
    ...typography.h3,
    marginBottom: spacing.xs,
  },
  profileEmail: {
    ...typography.small,
  },
  editButton: {
    width: 34,
    height: 34,
    borderRadius: 17,
    justifyContent: 'center',
    alignItems: 'center',
  },
  statsContainer: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginBottom: spacing.md,
  },
  statCard: {
    flex: 1,
    borderRadius: borderRadius.md,
    paddingVertical: spacing.sm + 2,
    alignItems: 'center',
  },
  statNumber: {
    ...typography.h2,
    marginBottom: spacing.xs,
  },
  statLabel: {
    ...typography.caption,
  },
  sectionTitle: {
    ...typography.h4,
    marginBottom: spacing.sm,
  },
  detailRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.sm + 2,
  },
  detailIcon: {
    width: 32,
    height: 32,
    borderRadius: borderRadius.md,
    justifyContent: 'center',
    alignItems: 'center',
  },
  detailContent: {
    flex: 1,
  },
  detailLabel: {
    ...typography.small,
    marginBottom: spacing.xs,
  },
  detailValue: {
    ...typography.bodyMedium,
    fontWeight: '600',
  },
  divider: {
    height: 1,
    backgroundColor: '#f0f0f0',
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.sm + 2,
  },
  menuIcon: {
    width: 32,
    height: 32,
    borderRadius: borderRadius.md,
    justifyContent: 'center',
    alignItems: 'center',
  },
  menuContent: {
    flex: 1,
  },
  menuLabel: {
    ...typography.bodyMedium,
    fontWeight: '600',
  },
  menuInfo: {
    ...typography.caption,
    marginTop: spacing.xs,
  },
  logoutSection: {
    marginTop: spacing.sm,
    marginBottom: spacing.lg,
  },
});
