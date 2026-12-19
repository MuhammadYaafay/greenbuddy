import React, { useState } from 'react';
import { View, StyleSheet, Text, TouchableOpacity } from 'react-native';
import { Leaf, User, Mail, Lock } from 'lucide-react-native';
import { FontAwesome5 } from '@expo/vector-icons';
import { useTheme } from '@/src/shared/theme/ThemeContext';
import { spacing, borderRadius } from '@/src/shared/theme/spacing';
import { typography } from '@/src/shared/theme/typography';
import { InputField, PrimaryButton, ScreenContainer } from '@/src/shared/components';
import { validateEmail, validatePassword } from '@/src/shared/utils';
import { useUserStore } from '@/src/stores/userStore';
import { useToastStore } from '@/src/stores/toastStore';

interface RegisterScreenProps {
  onRegisterSuccess: () => void;
  onNavigateToLogin: () => void;
}

export function RegisterScreen({ onRegisterSuccess, onNavigateToLogin }: RegisterScreenProps) {
  const { colors } = useTheme();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [isLoading, setIsLoading] = useState(false);
  const register = useUserStore((state) => state.register);
  const authError = useUserStore((state) => state.authError);
  const showToast = useToastStore((state) => state.showToast);

  const handleSocialPress = (provider: 'apple' | 'google') => {
    showToast({
      message: `${provider === 'apple' ? 'Apple' : 'Google'} sign-up is coming soon`,
      kind: 'info',
      durationMs: 2200,
    });
  };

  const handleRegister = async () => {
    const newErrors: Record<string, string> = {};
    if (!name || name.trim().length < 2) newErrors.name = 'Name must be at least 2 characters';
    if (!email) newErrors.email = 'Email is required';
    else if (!validateEmail(email)) newErrors.email = 'Please enter a valid email';
    if (!password) {
      newErrors.password = 'Password is required';
    } else {
      const validation = validatePassword(password);
      if (!validation.valid) newErrors.password = validation.errors[0];
    }
    if (password !== confirmPassword) newErrors.confirmPassword = 'Passwords do not match';

    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      return;
    }

    setIsLoading(true);
    try {
      await register(name.trim(), email, password);
      onRegisterSuccess();
    } catch {
      // Store already captures API error message.
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <ScreenContainer scrollable={false}>
      <View style={styles.content}>
      <View style={styles.header}>

        <View style={[styles.logoContainer, { backgroundColor: colors.primaryLight }]}>
          <Leaf size={22} color={colors.primary} strokeWidth={2} />
        </View>
        <Text style={[styles.title, { color: colors.text }]}>Create Account</Text>
        <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
          Start your green journey today
        </Text>
      </View>

      <View style={styles.form}>
        <InputField
          label="Full Name"
          placeholder="Your name"
          value={name}
          onChangeText={(text) => { setName(text); setErrors({ ...errors, name: '' }); }}
          error={errors.name}
          icon={<User size={18} color={colors.textTertiary} />}
        />

        <InputField
          label="Email Address"
          placeholder="your@email.com"
          value={email}
          onChangeText={(text) => { setEmail(text); setErrors({ ...errors, email: '' }); }}
          error={errors.email}
          icon={<Mail size={18} color={colors.textTertiary} />}
        />

        <InputField
          label="Password"
          placeholder="Create a strong password"
          value={password}
          onChangeText={(text) => { setPassword(text); setErrors({ ...errors, password: '' }); }}
          secureTextEntry
          error={errors.password}
          icon={<Lock size={18} color={colors.textTertiary} />}
        />

        <InputField
          label="Confirm Password"
          placeholder="Re-enter your password"
          value={confirmPassword}
          onChangeText={(text) => { setConfirmPassword(text); setErrors({ ...errors, confirmPassword: '' }); }}
          secureTextEntry
          error={errors.confirmPassword}
          icon={<Lock size={18} color={colors.textTertiary} />}
        />

        <PrimaryButton
          label="Create Account"
          onPress={handleRegister}
          loading={isLoading}
          size="md"
        />

        {!!authError && (
          <Text style={[styles.apiErrorText, { color: colors.error }]}>{authError}</Text>
        )}
      </View>

      <View style={styles.socialContainer}>
        <View style={styles.divider}>
          <View style={[styles.dividerLine, { backgroundColor: colors.border }]} />
          <Text style={[styles.dividerText, { color: colors.textTertiary }]}>or continue with</Text>
          <View style={[styles.dividerLine, { backgroundColor: colors.border }]} />
        </View>

        <View style={styles.socialButtons}>
          <TouchableOpacity
            style={[styles.socialButton, { borderColor: colors.border, backgroundColor: colors.surface }]}
            onPress={() => handleSocialPress('apple')}
          >
            <FontAwesome5 name="apple" brand size={20} color={colors.text} />
            <Text style={[styles.socialButtonText, { color: colors.text }]}>Apple</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.socialButton, { borderColor: colors.border, backgroundColor: colors.surface }]}
            onPress={() => handleSocialPress('google')}
          >
            <FontAwesome5 name="google" brand size={18} color="#DB4437" />
            <Text style={[styles.socialButtonText, { color: colors.text }]}>Google</Text>
          </TouchableOpacity>
        </View>
      </View>

      <View style={styles.footer}>
        <Text style={[styles.footerText, { color: colors.textSecondary }]}>
          Already have an account?{' '}
        </Text>
        <TouchableOpacity onPress={onNavigateToLogin}>
          <Text style={[styles.signInLink, { color: colors.primary }]}>Sign in</Text>
        </TouchableOpacity>
      </View>
      </View>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  content: {
    flex: 1,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
    paddingBottom: spacing.md,
  },
  header: {
    alignItems: 'center',
    marginBottom: spacing.md,
    marginTop: spacing.xs,
  },
  backButton: {
    marginBottom: spacing.lg,
  },
  backText: {
    ...typography.bodyMedium,
    fontWeight: '600',
  },
  logoContainer: {
    width: 44,
    height: 44,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: spacing.sm,
  },
  title: {
    ...typography.h2,
    marginBottom: spacing.xs,
  },
  subtitle: {
    ...typography.small,
  },
  form: {
    marginBottom: spacing.sm,
  },
  apiErrorText: {
    ...typography.small,
    marginTop: spacing.xs,
  },
  socialContainer: {
    marginBottom: spacing.sm,
  },
  divider: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: spacing.sm,
  },
  dividerLine: {
    flex: 1,
    height: 1,
  },
  dividerText: {
    ...typography.small,
    marginHorizontal: spacing.md,
  },
  socialButtons: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  socialButton: {
    flex: 1,
    borderWidth: 1.5,
    borderRadius: borderRadius.md,
    paddingVertical: spacing.sm + 1,
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'center',
    gap: spacing.sm,
  },
  socialButtonText: {
    ...typography.bodyMedium,
    fontWeight: '600',
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 'auto',
    paddingBottom: spacing.xs,
  },
  footerText: {
    ...typography.body,
  },
  signInLink: {
    ...typography.body,
    fontWeight: '700',
  },
});
