import React, { useEffect, useState } from 'react';
import { View, StyleSheet, Text, TouchableOpacity, Platform } from 'react-native';
import { Leaf, Mail, Lock } from 'lucide-react-native';
import { FontAwesome5 } from '@expo/vector-icons';
import { GoogleLogo } from '@/src/shared/components/GoogleLogo';
import { useTheme } from '@/src/shared/theme/ThemeContext';
import { spacing, borderRadius } from '@/src/shared/theme/spacing';
import { typography } from '@/src/shared/theme/typography';
import { InputField, PrimaryButton, ScreenContainer } from '@/src/shared/components';
import { validateEmail } from '@/src/shared/utils';
import { useUserStore } from '@/src/stores/userStore';
import { useToastStore } from '@/src/stores/toastStore';

interface LoginScreenProps {
  onLoginSuccess: () => void;
  onNavigateToRegister: () => void;
}

export function LoginScreen({ onLoginSuccess, onNavigateToRegister }: LoginScreenProps) {
  const { colors } = useTheme();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<{ email?: string; password?: string }>({});
  const [isLoading, setIsLoading] = useState(false);
  const login = useUserStore((state) => state.login);
  const authError = useUserStore((state) => state.authError);
  const clearAuthError = useUserStore((state) => state.clearAuthError);
  const showToast = useToastStore((state) => state.showToast);

  useEffect(() => {
    if (!authError) return;
    const timer = setTimeout(() => {
      clearAuthError();
    }, 3000);
    return () => clearTimeout(timer);
  }, [authError, clearAuthError]);

  const handleSocialPress = (provider: 'apple' | 'google') => {
    showToast({
      message: `${provider === 'apple' ? 'Apple' : 'Google'} sign-in is coming soon`,
      kind: 'info',
      durationMs: 2200,
    });
  };

  const handleLogin = async () => {
    const newErrors: typeof errors = {};
    if (!email) newErrors.email = 'Email is required';
    else if (!validateEmail(email)) newErrors.email = 'Please enter a valid email';
    if (!password) newErrors.password = 'Password is required';

    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      return;
    }

    setIsLoading(true);
    try {
      await login(email, password);
      onLoginSuccess();
    } catch {
      // Store already captures API error message.
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <ScreenContainer scrollable>
      <View style={styles.header}>
        <View style={[styles.logoContainer, { backgroundColor: colors.primaryLight }]}>
          <Leaf size={28} color={colors.primary} strokeWidth={2} />
        </View>
        <Text style={[styles.title, { color: colors.text }]}>Welcome Back</Text>
        <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
          Sign in to continue caring for your plants
        </Text>
      </View>

      <View style={styles.form}>
        <InputField
          label="Email Address"
          placeholder="your@email.com"
          value={email}
          onChangeText={(text) => {
            setEmail(text);
            setErrors({ ...errors, email: '' });
            if (authError) clearAuthError();
          }}
          error={errors.email}
          icon={<Mail size={18} color={colors.textTertiary} />}
        />

        <InputField
          label="Password"
          placeholder="Enter your password"
          value={password}
          onChangeText={(text) => {
            setPassword(text);
            setErrors({ ...errors, password: '' });
            if (authError) clearAuthError();
          }}
          secureTextEntry
          error={errors.password}
          icon={<Lock size={18} color={colors.textTertiary} />}
        />

        <TouchableOpacity style={styles.forgotPasswordButton}>
          <Text style={[styles.forgotPasswordText, { color: colors.primary }]}>
            Forgot Password?
          </Text>
        </TouchableOpacity>

        <PrimaryButton
          label="Sign In"
          onPress={handleLogin}
          loading={isLoading}
          size="lg"
        />

        {!!authError && (
          <Text style={[styles.apiErrorText, { color: colors.error }]}>{authError}</Text>
        )}
      </View>

      <View style={styles.socialContainer}>
        <View style={styles.divider}>
          <View style={[styles.dividerLine, { backgroundColor: colors.border }]} />
          <Text style={[styles.dividerText, { color: colors.textTertiary }]}>
            or continue with
          </Text>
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
            <GoogleLogo size={18} />
            <Text style={[styles.socialButtonText, { color: colors.text }]}>Google</Text>
          </TouchableOpacity>
        </View>
      </View>

      <View style={styles.footer}>
        <Text style={[styles.footerText, { color: colors.textSecondary }]}>
          {"Don't have an account? "}
        </Text>
        <TouchableOpacity onPress={onNavigateToRegister}>
          <Text style={[styles.signUpLink, { color: colors.primary }]}>Sign up</Text>
        </TouchableOpacity>
      </View>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  header: {
    alignItems: 'center',
    marginBottom: spacing.xl,
    marginTop: spacing.lg,
  },
  logoContainer: {
    width: 56,
    height: 56,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: spacing.lg,
  },
  title: {
    ...typography.h1,
    marginBottom: spacing.sm,
  },
  subtitle: {
    ...typography.body,
    textAlign: 'center',
  },
  form: {
    marginBottom: spacing.xl,
  },
  forgotPasswordButton: {
    marginBottom: spacing.lg,
    alignSelf: 'flex-end',
  },
  forgotPasswordText: {
    ...typography.bodyMedium,
    fontWeight: '600',
  },
  apiErrorText: {
    ...typography.small,
    marginTop: spacing.sm,
  },
  socialContainer: {
    marginBottom: spacing.xl,
  },
  divider: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: spacing.lg,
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
    paddingVertical: spacing.md,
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
    paddingBottom: spacing.lg,
  },
  footerText: {
    ...typography.body,
  },
  signUpLink: {
    ...typography.body,
    fontWeight: '700',
  },
});
