import React, { useState, useCallback, useRef } from 'react';
import { View, StyleSheet, Platform, Animated } from 'react-native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { useNavigation } from '@react-navigation/native';
import { Home, Leaf, Camera, Bell, User } from 'lucide-react-native';
import { useTheme } from '@/src/shared/theme/ThemeContext';
import { spacing, borderRadius } from '@/src/shared/theme/spacing';

import { HomeScreen } from '@/src/features/home/screens/HomeScreen';
import { MyPlantsScreen } from '@/src/features/plants/screens/MyPlantsScreen';
import { usePlantsStore } from '@/src/stores/plantsStore';
import { useScansStore } from '@/src/stores/scansStore';
import { PlantDetailsScreen } from '@/src/features/plants/screens/PlantDetailsScreen';
import { AddPlantScreen } from '@/src/features/plants/screens/AddPlantScreen';
import { ViewAnalyticsScreen } from '@/src/features/plants/screens/ViewAnalyticsScreen';
import { PlantScanHistoryScreen } from '@/src/features/plants/screens/PlantScanHistoryScreen';
import { CameraScanScreen } from '@/src/features/scan/screens/CameraScanScreen';
import { ProcessingScanScreen } from '@/src/features/scan/screens/ProcessingScanScreen';
import { ScanResultsScreen } from '@/src/features/scan/screens/ScanResultsScreen';
import { ScanErrorScreen } from '@/src/features/scan/screens/ScanErrorScreen';
import { ExplainableDiagnosisScreen } from '@/src/features/scan/screens/ExplainableDiagnosisScreen';
import { PlantSelectForScanScreen } from '@/src/features/scan/screens/PlantSelectForScanScreen';
import type { Plant } from '@/src/features/plants/data/plants.mock';
import { AlertsScreen } from '@/src/features/alerts/screens/AlertsScreen';
import { ProfileSettingsScreen } from '@/src/features/profile/screens/ProfileSettingsScreen';
import { UserProfileScreen } from '@/src/features/profile/screens/UserProfileScreen';
import { EditProfileScreen } from '@/src/features/profile/screens/EditProfileScreen';
import { PrivacyPolicyScreen } from '@/src/features/profile/screens/PrivacyPolicyScreen';
import { TermsOfServiceScreen } from '@/src/features/profile/screens/TermsOfServiceScreen';
import { ChatAssistantScreen } from '@/src/features/assistant/screens/ChatAssistantScreen';
import { PlantSelectForChatScreen } from '@/src/features/assistant/screens/PlantSelectForChatScreen';
import { PlantSelectForAnalyticsScreen } from '@/src/features/plants/screens/PlantSelectForAnalyticsScreen';
import { RecommendationsScreen } from '@/src/features/care/screens/RecommendationsScreen';
import { CareScheduleScreen } from '@/src/features/care/screens/CareScheduleScreen';
import { useAlertsStore } from '@/src/stores/alertsStore';
import { useToastStore } from '@/src/stores/toastStore';

const Tab = createBottomTabNavigator();
const HomeStackNav = createNativeStackNavigator();
const PlantsStackNav = createNativeStackNavigator();
const ScanStackNav = createNativeStackNavigator();
const ProfileStackNav = createNativeStackNavigator();

function HomeStack({ resetKey }: { resetKey: number }) {
  const { colors } = useTheme();
  const plants = usePlantsStore((state) => state.plants);
  const navigation = useNavigation();
  const stackNavigationRef = useRef<any>(null);

  // Reset to home when resetKey changes
  React.useEffect(() => {
    if (resetKey > 0 && stackNavigationRef.current) {
      stackNavigationRef.current.reset({
        index: 0,
        routes: [{ name: 'Home' }],
      });
    }
  }, [resetKey]);

  return (
    <HomeStackNav.Navigator
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: colors.background },
        animation: 'slide_from_right',
      }}
      screenListeners={{
        state: (e) => {
          // Keep a reference to the nested navigation object
          stackNavigationRef.current = (e.target as any);
        },
      }}
    >
      <HomeStackNav.Screen name="Home">
        {(props) => (
          <HomeScreen
            onViewInsights={() => props.navigation.navigate('PlantSelectAnalytics')}
            onAskAI={() => props.navigation.navigate('PlantSelectChat', { origin: 'list' })}
            onViewAlerts={() => (navigation as any).navigate('AlertsTab')}
            onSelectPlant={(id) => props.navigation.navigate('PlantDetails', { plantId: id })}
            onAddPlant={() => props.navigation.navigate('AddPlant')}
            onViewSchedule={() => props.navigation.navigate('Schedule')}
            onViewAllPlants={() => (navigation as any).navigate('PlantsTab')}
          />
        )}
      </HomeStackNav.Screen>

      <HomeStackNav.Screen name="PlantDetails">
        {(props: any) => (
          <PlantDetailsScreen
            plantId={props.route.params.plantId}
            onBack={() => props.navigation.goBack()}
            onScan={() => {
              const plant = plants.find((p: Plant) => p.id === props.route.params.plantId);
              props.navigation.navigate('Scan', { selectedPlant: plant });
            }}
            onChat={() => {
              const plant = plants.find((p: Plant) => p.id === props.route.params.plantId);
              props.navigation.navigate('Chat', { selectedChatPlant: plant, origin: 'details' });
            }}
            onAnalytics={() => props.navigation.navigate('Analytics', { plantId: props.route.params.plantId, origin: 'details' })}
            onViewScanHistory={() => props.navigation.navigate('History', { plantId: props.route.params.plantId })}
            onDeletePlant={async (id) => {
              await usePlantsStore.getState().deletePlant(id);
              props.navigation.goBack();
            }}
          />
        )}
      </HomeStackNav.Screen>

      <HomeStackNav.Screen name="Analytics">
        {(props: any) => (
          <ViewAnalyticsScreen
            plantId={props.route.params.plantId}
            onBack={() => props.navigation.goBack()}
          />
        )}
      </HomeStackNav.Screen>

      <HomeStackNav.Screen name="PlantSelectAnalytics">
        {(props) => (
          <PlantSelectForAnalyticsScreen
            onSelectPlant={(plant) => props.navigation.navigate('Analytics', { plantId: plant.id, origin: 'list' })}
            onBack={() => props.navigation.goBack()}
          />
        )}
      </HomeStackNav.Screen>

      <HomeStackNav.Screen name="History">
        {(props: any) => (
          <PlantScanHistoryScreen
            plantId={props.route.params.plantId}
            onBack={() => props.navigation.goBack()}
            onSelectScan={(scanId) => props.navigation.navigate('ScanResults', { scanId })}
          />
        )}
      </HomeStackNav.Screen>

      <HomeStackNav.Screen name="ScanResults">
        {(props: any) => (
          <ScanResultsScreen
            scanId={props.route.params.scanId}
            onBack={() => props.navigation.goBack()}
            onViewTreatment={(scanId) => props.navigation.navigate('Treatment', { scanId })}
            onAskAI={() => {
              const plant = plants.find((p: Plant) => p.id === props.route.params.plantId);
              props.navigation.navigate('Chat', { selectedChatPlant: plant, origin: 'details' });
            }}
          />
        )}
      </HomeStackNav.Screen>

      <HomeStackNav.Screen name="Treatment">
        {(props: any) => (
          <RecommendationsScreen
            scanId={props.route.params?.scanId}
            onBack={() => props.navigation.goBack()}
            onAddToSchedule={() => props.navigation.navigate('Schedule')}
          />
        )}
      </HomeStackNav.Screen>

      <HomeStackNav.Screen name="Scan">
        {(props: any) => (
          <CameraScanScreen
            selectedPlant={props.route.params?.selectedPlant}
            onCapture={(imageData) => {
              useScansStore.getState().setPendingScanImage(imageData);
              props.navigation.navigate('ScanProcessing', {
                imageData,
                selectedPlant: props.route.params?.selectedPlant,
              });
            }}
            onUpload={(imageData) => {
              useScansStore.getState().setPendingScanImage(imageData);
              props.navigation.navigate('ScanProcessing', {
                imageData,
                selectedPlant: props.route.params?.selectedPlant,
              });
            }}
            onBack={() => props.navigation.goBack()}
            onSelectScan={() => props.navigation.navigate('History')}
          />
        )}
      </HomeStackNav.Screen>

      <HomeStackNav.Screen name="ScanProcessing">
        {(props: any) => (
          <ProcessingScanScreen
            selectedPlant={props.route.params?.selectedPlant}
            imageData={props.route.params?.imageData}
            onComplete={(scanId) => props.navigation.replace('ScanResults', { scanId })}
            onError={(message) =>
              props.navigation.navigate('Error', {
                message,
                selectedPlant: props.route.params?.selectedPlant,
              })
            }
            onCancel={() => props.navigation.goBack()}
          />
        )}
      </HomeStackNav.Screen>

      <HomeStackNav.Screen name="Error">
        {(props: any) => (
          <ScanErrorScreen
            message={props.route.params?.message}
            onRetry={() => props.navigation.navigate('Scan', { selectedPlant: props.route.params?.selectedPlant })}
            onBack={() => props.navigation.goBack()}
          />
        )}
      </HomeStackNav.Screen>

      <HomeStackNav.Screen name="PlantSelectChat">
        {(props) => (
          <PlantSelectForChatScreen
            onSelectPlant={(plant) => props.navigation.navigate('Chat', { selectedChatPlant: plant, origin: 'list' })}
            onBack={() => props.navigation.goBack()}
          />
        )}
      </HomeStackNav.Screen>

      <HomeStackNav.Screen name="Chat">
        {(props: any) => (
          <ChatAssistantScreen
            onBack={() => props.navigation.goBack()}
            selectedPlant={props.route.params?.selectedChatPlant ?? undefined}
          />
        )}
      </HomeStackNav.Screen>

      <HomeStackNav.Screen name="Schedule">
        {(props) => <CareScheduleScreen onBack={() => props.navigation.goBack()} />}
      </HomeStackNav.Screen>

      <HomeStackNav.Screen name="AddPlant">
        {(props) => (
          <AddPlantScreen
            onSuccess={() => props.navigation.goBack()}
            onCancel={() => props.navigation.goBack()}
          />
        )}
      </HomeStackNav.Screen>
    </HomeStackNav.Navigator>
  );
}

function PlantsStack({ resetKey }: { resetKey: number }) {
  const { colors } = useTheme();
  const plants = usePlantsStore((state) => state.plants);
  const navigation = useNavigation();
  const stackNavigationRef = useRef<any>(null);

  React.useEffect(() => {
    if (resetKey > 0 && stackNavigationRef.current) {
      stackNavigationRef.current.reset({
        index: 0,
        routes: [{ name: 'List' }],
      });
    }
  }, [resetKey]);

  return (
    <PlantsStackNav.Navigator
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: colors.background },
        animation: 'slide_from_right',
      }}
      screenListeners={{
        state: (e) => {
          stackNavigationRef.current = (e.target as any);
        },
      }}
    >
      <PlantsStackNav.Screen name="List">
        {(props) => (
          <MyPlantsScreen
            onBack={() => {}}
            onAddPlant={() => props.navigation.navigate('AddPlant')}
            onSelectPlant={(id) => props.navigation.navigate('Details', { plantId: id })}
          />
        )}
      </PlantsStackNav.Screen>

      <PlantsStackNav.Screen name="Details">
        {(props: any) => (
          <PlantDetailsScreen
            plantId={props.route.params.plantId}
            onBack={() => props.navigation.goBack()}
            onScan={() => {
              const plant = plants.find((p: Plant) => p.id === props.route.params.plantId);
              props.navigation.navigate('Scan', { selectedPlant: plant });
            }}
            onChat={() => {
              const plant = plants.find((p: Plant) => p.id === props.route.params.plantId);
              props.navigation.navigate('Chat', { selectedChatPlant: plant });
            }}
            onViewScanHistory={() => props.navigation.navigate('History', { plantId: props.route.params.plantId })}
            onAnalytics={() => props.navigation.navigate('Analytics', { plantId: props.route.params.plantId })}
            onDeletePlant={async (id) => {
              await usePlantsStore.getState().deletePlant(id);
              props.navigation.goBack();
            }}
          />
        )}
      </PlantsStackNav.Screen>

      <PlantsStackNav.Screen name="Chat">
        {(props: any) => (
          <ChatAssistantScreen
            onBack={() => props.navigation.goBack()}
            selectedPlant={props.route.params?.selectedChatPlant ?? undefined}
          />
        )}
      </PlantsStackNav.Screen>

      <PlantsStackNav.Screen name="Analytics">
        {(props: any) => (
          <ViewAnalyticsScreen
            plantId={props.route.params.plantId}
            onBack={() => props.navigation.goBack()}
          />
        )}
      </PlantsStackNav.Screen>

      <PlantsStackNav.Screen name="History">
        {(props: any) => (
          <PlantScanHistoryScreen
            plantId={props.route.params.plantId}
            onBack={() => props.navigation.goBack()}
            onSelectScan={(scanId) => props.navigation.navigate('ScanResults', { scanId, plantId: props.route.params.plantId })}
          />
        )}
      </PlantsStackNav.Screen>

      <PlantsStackNav.Screen name="ScanResults">
        {(props: any) => (
          <ScanResultsScreen
            scanId={props.route.params.scanId}
            onBack={() => props.navigation.goBack()}
            onViewTreatment={(scanId) => props.navigation.navigate('Treatment', { scanId })}
            onAskAI={() => {
              const plant = plants.find((p: Plant) => p.id === props.route.params.plantId);
              props.navigation.navigate('Chat', { selectedChatPlant: plant });
            }}
          />
        )}
      </PlantsStackNav.Screen>

      <PlantsStackNav.Screen name="Treatment">
        {(props: any) => (
          <RecommendationsScreen
            scanId={props.route.params?.scanId}
            onBack={() => props.navigation.goBack()}
            onAddToSchedule={() => props.navigation.navigate('Schedule')}
          />
        )}
      </PlantsStackNav.Screen>

      <PlantsStackNav.Screen name="Schedule">
        {(props) => <CareScheduleScreen onBack={() => props.navigation.goBack()} />}
      </PlantsStackNav.Screen>

      <PlantsStackNav.Screen name="Scan">
        {(props: any) => (
          <CameraScanScreen
            selectedPlant={props.route.params?.selectedPlant}
            onCapture={(imageData) => {
              useScansStore.getState().setPendingScanImage(imageData);
              props.navigation.navigate('ScanProcessing', {
                imageData,
                selectedPlant: props.route.params?.selectedPlant,
              });
            }}
            onUpload={(imageData) => {
              useScansStore.getState().setPendingScanImage(imageData);
              props.navigation.navigate('ScanProcessing', {
                imageData,
                selectedPlant: props.route.params?.selectedPlant,
              });
            }}
            onBack={() => props.navigation.goBack()}
            onSelectScan={() => props.navigation.navigate('History')}
          />
        )}
      </PlantsStackNav.Screen>

      <PlantsStackNav.Screen name="ScanProcessing">
        {(props: any) => (
          <ProcessingScanScreen
            selectedPlant={props.route.params?.selectedPlant}
            imageData={props.route.params?.imageData}
            onComplete={(scanId) => props.navigation.replace('ScanResults', { scanId })}
            onError={(message) =>
              props.navigation.navigate('Error', {
                message,
                selectedPlant: props.route.params?.selectedPlant,
              })
            }
            onCancel={() => props.navigation.goBack()}
          />
        )}
      </PlantsStackNav.Screen>

      <PlantsStackNav.Screen name="Error">
        {(props: any) => (
          <ScanErrorScreen
            message={props.route.params?.message}
            onRetry={() => props.navigation.navigate('Scan', { selectedPlant: props.route.params?.selectedPlant })}
            onBack={() => props.navigation.goBack()}
          />
        )}
      </PlantsStackNav.Screen>

      <PlantsStackNav.Screen name="AddPlant">
        {(props) => (
          <AddPlantScreen
            onSuccess={() => props.navigation.goBack()}
            onCancel={() => props.navigation.goBack()}
          />
        )}
      </PlantsStackNav.Screen>
    </PlantsStackNav.Navigator>
  );
}

function ScanStack({ resetKey }: { resetKey: number }) {
  const { colors } = useTheme();
  const navigation = useNavigation();
  const stackNavigationRef = useRef<any>(null);

  React.useEffect(() => {
    if (resetKey > 0 && stackNavigationRef.current) {
      stackNavigationRef.current.reset({
        index: 0,
        routes: [{ name: 'SelectPlant' }],
      });
    }
  }, [resetKey]);

  return (
    <ScanStackNav.Navigator
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: colors.background },
        animation: 'slide_from_right',
      }}
      screenListeners={{
        state: (e) => {
          stackNavigationRef.current = (e.target as any);
        },
      }}
    >
      <ScanStackNav.Screen name="SelectPlant">
        {(props) => (
          <PlantSelectForScanScreen
            onSelectPlant={(plant) => props.navigation.navigate('Camera', { selectedPlant: plant })}
          />
        )}
      </ScanStackNav.Screen>

      <ScanStackNav.Screen name="Camera">
        {(props: any) => (
          <CameraScanScreen
            selectedPlant={props.route.params?.selectedPlant}
            onCapture={(imageData) => {
              useScansStore.getState().setPendingScanImage(imageData);
              props.navigation.navigate('Processing', { imageData, selectedPlant: props.route.params?.selectedPlant });
            }}
            onUpload={(imageData) => {
              useScansStore.getState().setPendingScanImage(imageData);
              props.navigation.navigate('Processing', { imageData, selectedPlant: props.route.params?.selectedPlant });
            }}
            onBack={() => props.navigation.goBack()}
            onSelectScan={(scanId) => props.navigation.navigate('Results', { scanId })}
          />
        )}
      </ScanStackNav.Screen>

      <ScanStackNav.Screen name="Processing">
        {(props: any) => (
          <ProcessingScanScreen
            selectedPlant={props.route.params?.selectedPlant}
            imageData={props.route.params?.imageData}
            onComplete={(scanId) => props.navigation.replace('Results', { scanId, selectedPlant: props.route.params?.selectedPlant })}
            onError={(message) =>
              props.navigation.navigate('Error', {
                message,
                selectedPlant: props.route.params?.selectedPlant,
              })
            }
            onCancel={() => props.navigation.goBack()}
          />
        )}
      </ScanStackNav.Screen>

      <ScanStackNav.Screen name="Results">
        {(props: any) => (
          <ScanResultsScreen
            scanId={props.route.params.scanId}
            onBack={() => props.navigation.goBack()}
            onViewTreatment={(scanId) => props.navigation.navigate('Recommendations', { scanId })}
            onAskAI={() => props.navigation.navigate('Chat', { selectedPlant: props.route.params?.selectedPlant })}
          />
        )}
      </ScanStackNav.Screen>

      <ScanStackNav.Screen name="Recommendations">
        {(props: any) => (
          <RecommendationsScreen
            scanId={props.route.params?.scanId}
            onBack={() => props.navigation.goBack()}
            onAddToSchedule={() => props.navigation.navigate('Schedule')}
          />
        )}
      </ScanStackNav.Screen>

      <ScanStackNav.Screen name="Schedule">
        {(props) => <CareScheduleScreen onBack={() => props.navigation.goBack()} />}
      </ScanStackNav.Screen>

      <ScanStackNav.Screen name="Explain">
        {(props) => <ExplainableDiagnosisScreen onBack={() => props.navigation.goBack()} />}
      </ScanStackNav.Screen>

      <ScanStackNav.Screen name="Chat">
        {(props: any) => (
          <ChatAssistantScreen
            onBack={() => props.navigation.goBack()}
            selectedPlant={props.route.params?.selectedPlant}
          />
        )}
      </ScanStackNav.Screen>

      <ScanStackNav.Screen name="Error">
        {(props: any) => (
          <ScanErrorScreen
            message={props.route.params?.message}
            onRetry={() => props.navigation.navigate('Camera', { selectedPlant: props.route.params?.selectedPlant })}
            onBack={() => props.navigation.goBack()}
          />
        )}
      </ScanStackNav.Screen>
    </ScanStackNav.Navigator>
  );
}

function AlertsStack() {
  return <AlertsScreen onBack={() => {}} />;
}

function ProfileStack({ onLogout, resetKey }: { onLogout: () => void; resetKey: number }) {
  const { colors } = useTheme();
  const stackNavigationRef = useRef<any>(null);

  React.useEffect(() => {
    if (resetKey > 0 && stackNavigationRef.current) {
      stackNavigationRef.current.reset({
        index: 0,
        routes: [{ name: 'Settings' }],
      });
    }
  }, [resetKey]);

  return (
    <ProfileStackNav.Navigator
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: colors.background },
        animation: 'slide_from_right',
      }}
      screenListeners={{
        state: (e) => {
          stackNavigationRef.current = (e.target as any);
        },
      }}
    >
      <ProfileStackNav.Screen name="Settings">
        {(props) => (
          <ProfileSettingsScreen
            onBack={() => {}}
            onLogout={onLogout}
            onViewProfile={() => props.navigation.navigate('Profile')}
            onEditProfile={() => props.navigation.navigate('Edit')}
            onPrivacyPolicy={() => props.navigation.navigate('PrivacyPolicy')}
            onTermsOfService={() => props.navigation.navigate('TermsOfService')}
          />
        )}
      </ProfileStackNav.Screen>

      <ProfileStackNav.Screen name="Profile">
        {(props) => (
          <UserProfileScreen
            onBack={() => props.navigation.goBack()}
            onLogout={onLogout}
            onEditProfile={() => props.navigation.navigate('Edit')}
          />
        )}
      </ProfileStackNav.Screen>

      <ProfileStackNav.Screen name="Edit">
        {(props) => (
          <EditProfileScreen
            onBack={() => props.navigation.goBack()}
            onSave={() => props.navigation.goBack()}
          />
        )}
      </ProfileStackNav.Screen>

      <ProfileStackNav.Screen name="PrivacyPolicy">
        {(props) => <PrivacyPolicyScreen onBack={() => props.navigation.goBack()} />}
      </ProfileStackNav.Screen>

      <ProfileStackNav.Screen name="TermsOfService">
        {(props) => <TermsOfServiceScreen onBack={() => props.navigation.goBack()} />}
      </ProfileStackNav.Screen>
    </ProfileStackNav.Navigator>
  );
}

function TabIcon({ Icon, color, focused }: { Icon: any; color: string; focused: boolean }) {
  const scaleAnim = useRef(new Animated.Value(1)).current;
  const translateYAnim = useRef(new Animated.Value(0)).current;
  const backgroundOpacityAnim = useRef(new Animated.Value(0)).current;
  const { colors } = useTheme();

  React.useEffect(() => {
    if (focused) {
      Animated.parallel([
        Animated.sequence([
          Animated.timing(scaleAnim, { 
            toValue: 1.2, 
            duration: 150, 
            useNativeDriver: true 
          }),
          Animated.spring(scaleAnim, { 
            toValue: 1, 
            friction: 3, 
            tension: 40,
            useNativeDriver: true 
          }),
        ]),
        Animated.sequence([
          Animated.timing(translateYAnim, { 
            toValue: -3, 
            duration: 150, 
            useNativeDriver: true 
          }),
          Animated.spring(translateYAnim, { 
            toValue: 0, 
            friction: 3, 
            tension: 40,
            useNativeDriver: true 
          }),
        ]),
        Animated.timing(backgroundOpacityAnim, {
          toValue: 1,
          duration: 200,
          useNativeDriver: true,
        }),
      ]).start();
    } else {
      Animated.timing(backgroundOpacityAnim, {
        toValue: 0,
        duration: 200,
        useNativeDriver: true,
      }).start();
    }
  }, [focused]);

  return (
    <View style={styles.iconContainer}>
      <Animated.View
        style={[
          styles.hoverBackground,
          {
            backgroundColor: color,
            opacity: backgroundOpacityAnim.interpolate({
              inputRange: [0, 1],
              outputRange: [0, 0.12],
            }),
          },
        ]}
      />
      <Animated.View 
        style={{ 
          transform: [
            { scale: scaleAnim },
            { translateY: translateYAnim }
          ] 
        }}
      >
        <Icon size={24} color={color} strokeWidth={focused ? 2.5 : 2} />
        {focused && (
          <Animated.View 
            style={[
              styles.activeIndicator,
              { backgroundColor: color }
            ]} 
          />
        )}
      </Animated.View>
    </View>
  );
}

function ScanTabIcon({ color, focused }: { color: string; focused: boolean }) {
  const scaleAnim = useRef(new Animated.Value(1)).current;
  const translateYAnim = useRef(new Animated.Value(0)).current;
  const backgroundOpacityAnim = useRef(new Animated.Value(0)).current;

  React.useEffect(() => {
    if (focused) {
      Animated.parallel([
        Animated.sequence([
          Animated.timing(scaleAnim, { 
            toValue: 1.2, 
            duration: 150, 
            useNativeDriver: true 
          }),
          Animated.spring(scaleAnim, { 
            toValue: 1, 
            friction: 3, 
            tension: 40,
            useNativeDriver: true 
          }),
        ]),
        Animated.sequence([
          Animated.timing(translateYAnim, { 
            toValue: -3, 
            duration: 150, 
            useNativeDriver: true 
          }),
          Animated.spring(translateYAnim, { 
            toValue: 0, 
            friction: 3, 
            tension: 40,
            useNativeDriver: true 
          }),
        ]),
        Animated.timing(backgroundOpacityAnim, {
          toValue: 1,
          duration: 200,
          useNativeDriver: true,
        }),
      ]).start();
    } else {
      Animated.timing(backgroundOpacityAnim, {
        toValue: 0,
        duration: 200,
        useNativeDriver: true,
      }).start();
    }
  }, [focused]);

  return (
    <View style={styles.iconContainer}>
      <Animated.View
        style={[
          styles.hoverBackground,
          {
            backgroundColor: color,
            opacity: backgroundOpacityAnim.interpolate({
              inputRange: [0, 1],
              outputRange: [0, 0.12],
            }),
          },
        ]}
      />
      <Animated.View 
        style={{ 
          transform: [
            { scale: scaleAnim },
            { translateY: translateYAnim }
          ] 
        }}
      >
        <Camera size={24} color={color} strokeWidth={focused ? 2.5 : 2} />
        {focused && (
          <Animated.View 
            style={[
              styles.activeIndicator,
              { backgroundColor: color }
            ]} 
          />
        )}
      </Animated.View>
    </View>
  );
}

interface BottomTabsProps {
  onLogout?: () => void;
}

export function BottomTabs({ onLogout = () => {} }: BottomTabsProps) {
  const { colors, shadows } = useTheme();
  const alerts = useAlertsStore((state) => state.alerts);
  const showToast = useToastStore((state) => state.showToast);
  const lastAlertToastId = useRef<string | null>(null);
  const [homeResetKey, setHomeResetKey] = useState(0);
  const [plantsResetKey, setPlantsResetKey] = useState(0);
  const [scanResetKey, setScanResetKey] = useState(0);
  const [profileResetKey, setProfileResetKey] = useState(0);

  React.useEffect(() => {
    const nextUnread = alerts.find((alert) => !alert.isRead);
    if (!nextUnread) return;

    if (lastAlertToastId.current === nextUnread.id) return;

    lastAlertToastId.current = nextUnread.id;
    showToast({
      message: `${nextUnread.title}: ${nextUnread.description}`,
      kind: nextUnread.priority === 'urgent' || nextUnread.priority === 'high' ? 'error' : 'info',
      durationMs: 3000,
    });
  }, [alerts, showToast]);

  return (
    <View style={[styles.tabsRoot, { backgroundColor: colors.background }]}>
      <Tab.Navigator
        screenOptions={{
          headerShown: false,
          tabBarActiveTintColor: colors.tabBarActive,
          tabBarInactiveTintColor: colors.tabBarInactive,
          tabBarHideOnKeyboard: true,
          sceneContainerStyle: { backgroundColor: colors.background, flex: 1 },
          detachInactiveScreens: false,
          tabBarStyle: {
            backgroundColor: colors.tabBar,
            borderTopWidth: 0,
            paddingBottom: Platform.OS === 'ios' ? spacing.lg : spacing.sm,
            paddingTop: spacing.sm,
            height: Platform.OS === 'ios' ? 88 : 64,
            elevation: 20,
            shadowColor: colors.shadow,
            shadowOffset: { width: 0, height: -4 },
            shadowOpacity: 0.08,
            shadowRadius: 12,
          },
          tabBarLabelStyle: {
            fontFamily: 'Inter_600SemiBold',
            fontSize: 11,
            letterSpacing: 0.3,
            marginTop: 2,
          },
        }}
        lazy={false}
      >
      <Tab.Screen
        name="HomeTab"
        options={{
          title: 'Home',
          tabBarIcon: ({ color, focused }) => (
            <TabIcon Icon={Home} color={color} focused={focused} />
          ),
        }}
        listeners={{
          tabPress: (e) => {
            setHomeResetKey((k) => k + 1);
          },
        }}
      >
        {() => <HomeStack resetKey={homeResetKey} />}
      </Tab.Screen>
      <Tab.Screen
        name="PlantsTab"
        options={{
          title: 'Plants',
          tabBarIcon: ({ color, focused }) => (
            <TabIcon Icon={Leaf} color={color} focused={focused} />
          ),
        }}
        listeners={{
          tabPress: () => {
            setPlantsResetKey((k) => k + 1);
          },
        }}
      >
        {() => <PlantsStack resetKey={plantsResetKey} />}
      </Tab.Screen>
      <Tab.Screen
        name="ScanTab"
        options={{
          title: 'Scan',
          tabBarIcon: ({ color, focused }) => (
            <ScanTabIcon color={color} focused={focused} />
          ),
        }}
        listeners={{
          tabPress: () => {
            setScanResetKey((k) => k + 1);
          },
        }}
      >
        {() => <ScanStack resetKey={scanResetKey} />}
      </Tab.Screen>
      <Tab.Screen
        name="AlertsTab"
        component={AlertsStack}
        options={{
          title: 'Alerts',
          tabBarIcon: ({ color, focused }) => (
            <TabIcon Icon={Bell} color={color} focused={focused} />
          ),
        }}
      />
      <Tab.Screen
        name="ProfileTab"
        options={{
          title: 'Profile',
          tabBarIcon: ({ color, focused }) => (
            <TabIcon Icon={User} color={color} focused={focused} />
          ),
        }}
        listeners={{
          tabPress: () => {
            setProfileResetKey((k) => k + 1);
          },
        }}
      >
        {() => <ProfileStack onLogout={onLogout} resetKey={profileResetKey} />}
      </Tab.Screen>
      </Tab.Navigator>
    </View>
  );
}

const styles = StyleSheet.create({
  tabsRoot: {
    flex: 1,
  },
  iconContainer: {
    position: 'relative',
    justifyContent: 'center',
    alignItems: 'center',
    width: 56,
    height: 40,
  },
  hoverBackground: {
    position: 'absolute',
    width: 56,
    height: 40,
    borderRadius: 16,
  },
  activeIndicator: {
    position: 'absolute',
    bottom: -8,
    width: 4,
    height: 4,
    borderRadius: 2,
    alignSelf: 'center',
  },
});
