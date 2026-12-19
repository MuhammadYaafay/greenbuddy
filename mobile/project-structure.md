# GreenBuddy Mobile UI - Project Structure

```
GreenBuddy_Mobile_UI/
├── .expo/                          # Expo configuration
├── .git/                           # Git version control
├── .gitignore                      # Git ignore file
├── README.md                       # Project documentation
├── app.json                        # Expo app configuration
├── assets/                         # Static assets (images, fonts)
├── expo-env.d.ts                   # TypeScript environment definitions
├── hooks/                          # Custom React hooks
├── index.js                        # App entry point
├── node_modules/                   # Dependencies
├── package.json                    # Project dependencies and scripts
├── package-lock.json               # NPM lock file
├── pnpm-lock.yaml                  # PNPM lock file
├── tsconfig.json                   # TypeScript configuration
│
├── app/                            # Expo Router app directory
│   ├── _layout.tsx                 # Root layout configuration
│   └── +not-found.tsx              # 404 error page
│
└── src/                            # Main source code
    ├── app/                        # Navigation configuration
    │   ├── BottomTabs.tsx          # Bottom tab navigation
    │   └── RootStack.tsx           # Root stack navigator
    │
    ├── features/                   # Feature-based modules
    │   ├── alerts/                 # Alert/Notification system
    │   │   ├── components/         # Alert-specific components
    │   │   ├── screens/            # Alert screens
    │   │   └── types/              # Alert type definitions
    │   │
    │   ├── assistant/              # AI Assistant feature
    │   │   ├── components/         # Assistant UI components
    │   │   └── screens/            # Assistant chat screens
    │   │
    │   ├── auth/                   # Authentication system
    │   │   └── screens/            # Auth screens
    │   │       ├── LoginScreen.tsx         # User login
    │   │       ├── OnboardingScreen.tsx    # App onboarding flow
    │   │       ├── RegisterScreen.tsx      # User registration
    │   │       └── SplashScreen.tsx       # App splash screen
    │   │
    │   ├── care/                   # Plant care management
    │   │   ├── components/         # Care-specific components
    │   │   ├── screens/            # Care scheduling screens
    │   │   └── types/              # Care type definitions
    │   │
    │   ├── home/                   # Home dashboard
    │   │   └── screens/
    │   │       └── HomeScreen.tsx  # Main home screen
    │   │
    │   ├── plants/                 # Plant management
    │   │   ├── components/         # Plant-related components
    │   │   ├── data/               # Plant data/models
    │   │   └── screens/            # Plant screens
    │   │       ├── AddPlantScreen.tsx       # Add new plant
    │   │       ├── MyPlantsScreen.tsx       # User's plant collection
    │   │       ├── PlantDetailsScreen.tsx   # Plant details view
    │   │       ├── PlantScanHistoryScreen.tsx # Scan history for plants
    │   │       └── ViewAnalyticsScreen.tsx  # Plant analytics
    │   │
    │   ├── profile/                # User profile management
    │   │   ├── components/         # Profile components
    │   │   ├── screens/            # Profile screens
    │   │   └── types/              # Profile type definitions
    │   │
    │   └── scan/                   # Plant scanning/diagnosis
    │       ├── data/               # Scan data/models
    │       └── screens/            # Scan flow screens
    │           ├── CameraScanScreen.tsx           # Camera interface for scanning
    │           ├── ExplainableDiagnosisScreen.tsx # AI diagnosis explanation
    │           ├── ProcessingScanScreen.tsx      # Scan processing UI
    │           ├── ScanErrorScreen.tsx           # Error handling for scans
    │           └── ScanResultsScreen.tsx         # Scan results display
    │
    ├── shared/                     # Shared utilities and components
    │   ├── components/             # Reusable UI components
    │   │   ├── AppHeader.tsx      # App header component
    │   │   ├── Badge.tsx          # Badge component
    │   │   ├── Card.tsx           # Card component
    │   │   ├── EmptyState.tsx     # Empty state component
    │   │   ├── InputField.tsx     # Text input component
    │   │   ├── LoadingSpinner.tsx # Loading indicator
    │   │   ├── PrimaryButton.tsx  # Main button component
    │   │   ├── ScreenContainer.tsx # Screen wrapper
    │   │   └── index.ts           # Component exports
    │   │
    │   ├── theme/                  # Design system and theming
    │   │   ├── ThemeContext.tsx   # Theme context provider
    │   │   ├── colors.ts          # Color palette
    │   │   ├── shadows.ts         # Shadow definitions
    │   │   ├── spacing.ts         # Spacing constants
    │   │   ├── typography.ts      # Typography definitions
    │   │   └── index.ts           # Theme exports
    │   │
    │   └── utils/                  # Utility functions
    │       ├── constants/         # App constants
    │       ├── helpers/           # Helper functions
    │       ├── types/             # Shared type definitions
    │       └── validators/        # Form validation utilities
    │
    └── stores/                     # State management (Zustand)
        ├── alertsStore.ts         # Alert notifications state
        ├── careScheduleStore.ts   # Plant care scheduling state
        ├── chatStore.ts           # AI assistant chat state
        ├── plantsStore.ts         # Plant management state
        ├── scansStore.ts          # Scan history/results state
        └── userStore.ts           # User authentication/profile state
```

## Technology Stack

- **Framework**: React Native with Expo
- **Navigation**: Expo Router + React Navigation
- **State Management**: Zustand
- **Backend**: Supabase
- **UI**: Custom components with Lucide icons
- **Styling**: StyleSheet with design system
- **Language**: TypeScript

## Key Features

1. **Authentication**: Login, registration, onboarding
2. **Plant Scanning**: Camera-based plant disease diagnosis with AI
3. **Plant Management**: Add, view, and track plant collection
4. **Care Scheduling**: Reminders for plant care activities
5. **AI Assistant**: Chat-based plant care guidance
6. **Analytics**: Plant health and care analytics
7. **User Profile**: Personal settings and preferences

## Screen Flow

1. **Splash** → **Onboarding** → **Auth (Login/Register)**
2. **Main App** (Bottom Tabs):
   - **Home**: Dashboard with quick actions
   - **Plants**: Plant collection and management
   - **Scan**: Camera scanning for plant diagnosis
   - **Care**: Care schedule and reminders
   - **Profile**: User settings and preferences

This structure follows a feature-based architecture with clear separation of concerns, making it easy to maintain and scale.
