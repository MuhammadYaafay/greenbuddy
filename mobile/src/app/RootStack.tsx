import React, { useState, useEffect } from 'react';
import { NavigationContainer, DefaultTheme } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { SplashScreen } from '@/src/features/auth/screens/SplashScreen';
import { OnboardingScreen } from '@/src/features/auth/screens/OnboardingScreen';
import { LoginScreen } from '@/src/features/auth/screens/LoginScreen';
import { RegisterScreen } from '@/src/features/auth/screens/RegisterScreen';
import { BottomTabs } from './BottomTabs';
import { useUserStore } from '@/src/stores/userStore';
import { usePlantsStore } from '@/src/stores/plantsStore';
import { useAlertsStore } from '@/src/stores/alertsStore';
import { useCareScheduleStore } from '@/src/stores/careScheduleStore';
import { useScansStore } from '@/src/stores/scansStore';
import { useTheme } from '@/src/shared/theme/ThemeContext';

const Stack = createNativeStackNavigator();

export function RootStack() {
  const [appState, setAppState] = useState<'splash' | 'onboarding' | 'auth' | 'app'>('splash');
  const [currentAuthScreen, setCurrentAuthScreen] = useState<'login' | 'register'>('login');
  const isLoggedIn = useUserStore((state) => state.isLoggedIn);
  const isHydrating = useUserStore((state) => state.isHydrating);
  const hydrateSession = useUserStore((state) => state.hydrateSession);
  const loadProfile = useUserStore((state) => state.loadProfile);
  const logout = useUserStore((state) => state.logout);
  const loadPlants = usePlantsStore((state) => state.loadPlants);
  const loadAlerts = useAlertsStore((state) => state.loadAlerts);
  const loadTasks = useCareScheduleStore((state) => state.loadTasks);
  const loadScans = useScansStore((state) => state.loadScans);
  const { colors, isDark } = useTheme();

  // Hydrate session on first mount
  useEffect(() => {
    hydrateSession();
  }, []);

  // Once hydration completes, decide where to navigate
  useEffect(() => {
    if (isHydrating) return;
    if (isLoggedIn) {
      setAppState('app');
    }
    // If not logged in after hydration, splash screen's onDone will transition to auth
  }, [isHydrating, isLoggedIn]);
  
  const navTheme = {
    ...DefaultTheme,
    dark: isDark,
    colors: {
      ...DefaultTheme.colors,
      primary: colors.primary,
      background: colors.background,
      card: colors.background,
      text: colors.text,
      border: 'transparent',
      notification: colors.primary,
    },
  };

  // Load data when user becomes logged in
  useEffect(() => {
    if (isLoggedIn && appState === 'app') {
      loadProfile();
      loadPlants().then(() => {
        loadScans();
      });
      loadAlerts();
      loadTasks();
    }
  }, [isLoggedIn, appState, loadAlerts, loadPlants, loadProfile, loadScans, loadTasks]);

  const handleLogout = () => {
    logout();
    setAppState('auth');
    setCurrentAuthScreen('login');
  };

  return (
    <NavigationContainer theme={navTheme}>
      <Stack.Navigator
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: colors.background },
          animation: 'slide_from_right',
        }}
      >
        {appState === 'splash' && (
          <Stack.Screen 
            name="Splash"
            options={{ animation: 'fade' }}
          >
            {() => (
              <SplashScreen
                onDone={() => {
                  // If hydration already determined user is logged in, app state is already 'app'
                  if (useUserStore.getState().isLoggedIn) {
                    setAppState('app');
                  } else {
                    setAppState('auth');
                  }
                }}
              />
            )}
          </Stack.Screen>
        )}

        {appState === 'onboarding' && (
          <Stack.Screen name="Onboarding">
            {() => (
              <OnboardingScreen
                onComplete={() => setAppState('auth')}
              />
            )}
          </Stack.Screen>
        )}

        {appState === 'auth' && (
          <>
            {currentAuthScreen === 'login' && (
              <Stack.Screen name="Login">
                {() => (
                  <LoginScreen
                    onLoginSuccess={() => setAppState('app')}
                    onNavigateToRegister={() => setCurrentAuthScreen('register')}
                  />
                )}
              </Stack.Screen>
            )}
            {currentAuthScreen === 'register' && (
              <Stack.Screen name="Register">
                {() => (
                  <RegisterScreen
                    onRegisterSuccess={() => setAppState('app')}
                    onNavigateToLogin={() => setCurrentAuthScreen('login')}
                  />
                )}
              </Stack.Screen>
            )}
          </>
        )}

        {appState === 'app' && (
          <Stack.Screen name="MainTabs">
            {() => <BottomTabs onLogout={handleLogout} />}
          </Stack.Screen>
        )}
      </Stack.Navigator>
    </NavigationContainer>
  );
}
