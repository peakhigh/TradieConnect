import React from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { Platform } from 'react-native';
import { LayoutDashboard } from 'lucide-react-native';
import { useAuth } from '../context/AuthContext';
import LoginScreen from '../screens/auth/LoginScreen';
import SignupScreen from '../screens/auth/SignupScreen';
import CustomerTabs from './CustomerTabs';
import TradieTabs from './TradieTabs';
import AppShell, { ShellRoute } from './AppShell';
import AdminDashboard from '../screens/admin/AdminDashboard';
import LoadingScreen from '../screens/LoadingScreen';
import UserTypeSelectionScreen from '../screens/UserTypeSelectionScreen';
import HomeScreen from '../screens/HomeScreen';
import TradieOnboardingScreen from '../screens/tradie/TradieOnboardingScreen';
import CustomerWelcomeScreen from '../screens/customer/CustomerWelcomeScreen';

const Stack = createNativeStackNavigator();

// Signed-out screens use React Navigation (with web links). The signed-in
// app shells (customer / tradie / admin) keep the address bar in sync
// themselves — see AppShell.
const publicLinking = Platform.OS === 'web'
  ? {
      prefixes: ['http://localhost:8086', 'https://tradie-mate-f852a.web.app'],
      config: {
        screens: {
          Home: '/',
          UserTypeSelection: '/select',
          Login: '/login',
          Signup: '/signup',
        },
      },
    }
  : undefined;

const ADMIN_ROUTES: ShellRoute[] = [
  { name: 'AdminDashboard', path: '/admin', component: AdminDashboard, title: 'Admin' },
];
const ADMIN_NAV = [{ route: 'AdminDashboard', label: 'Dashboard', icon: LayoutDashboard }];

export const AppNavigator: React.FC = () => {
  const { user, loading } = useAuth();

  if (loading) {
    return <LoadingScreen />;
  }

  if (!user) {
    return (
      <NavigationContainer linking={publicLinking}>
        <Stack.Navigator initialRouteName="Home" screenOptions={{ headerShown: false }}>
          <Stack.Screen name="Home" component={HomeScreen} />
          <Stack.Screen name="UserTypeSelection" component={UserTypeSelectionScreen} />
          <Stack.Screen name="Login" component={LoginScreen} />
          <Stack.Screen name="Signup" component={SignupScreen} />
        </Stack.Navigator>
      </NavigationContainer>
    );
  }

  if (user.userType === 'tradie' && !user.onboardingCompleted) {
    return (
      <NavigationContainer>
        <Stack.Navigator screenOptions={{ headerShown: false }}>
          <Stack.Screen name="TradieOnboarding" component={TradieOnboardingScreen} />
        </Stack.Navigator>
      </NavigationContainer>
    );
  }

  // Customers have no onboarding; the one question screen shows until they
  // have a first name (new sign-ups are created with an empty one).
  if (user.userType === 'customer' && !user.firstName?.trim()) {
    return <CustomerWelcomeScreen />;
  }

  return (
    <NavigationContainer>
      {user.userType === 'tradie' ? (
        <TradieTabs />
      ) : user.userType === 'admin' ? (
        <AppShell routes={ADMIN_ROUTES} home="AdminDashboard" roleLabel="Admin" primary={ADMIN_NAV} secondary={[]} tabs={ADMIN_NAV} />
      ) : (
        <CustomerTabs />
      )}
    </NavigationContainer>
  );
};
