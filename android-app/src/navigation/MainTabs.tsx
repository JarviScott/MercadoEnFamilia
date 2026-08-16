import React from 'react';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';
import { ActiveListScreen } from '../screens/shopping/ActiveListScreen';
import { GroupDetailsScreen } from '../screens/group/GroupDetailsScreen';
import { HistoryScreen } from '../screens/history/HistoryScreen';
import { ProfileScreen } from '../screens/profile/ProfileScreen';
import { GroupStatsScreen } from '../screens/group/GroupStatsScreen';
import { GroupSelectScreen } from '../screens/group/GroupSelectScreen';
import { PrivateDashboardScreen } from '../screens/profile/PrivateDashboardScreen';
import { useGroup } from '../context/GroupContext';

export type MainTabParamList = {
  ListaTab: undefined;
  GrupoTab: undefined;
  PerfilTab: undefined;
};

export type GroupStackParamList = {
  GroupSelect: undefined;
  GroupDetails: undefined;
  History: undefined;
  GroupStats: undefined;
};

export type ProfileStackParamList = {
  Profile: undefined;
  PrivateDashboard: undefined;
};

const Tab = createBottomTabNavigator<MainTabParamList>();
const Stack = createNativeStackNavigator<GroupStackParamList>();

// Stack Navigator interno para el Tab de Grupo (Detalles + Historial + Estadísticas)
const GroupNavigator: React.FC = () => {
  const { group } = useGroup();

  return (
    <Stack.Navigator
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: '#0f172a' },
      }}
    >
      {!group ? (
        <Stack.Screen name="GroupSelect" component={GroupSelectScreen} />
      ) : (
        <>
          <Stack.Screen name="GroupDetails" component={GroupDetailsScreen} />
          <Stack.Screen name="History" component={HistoryScreen} />
          <Stack.Screen name="GroupStats" component={GroupStatsScreen} />
        </>
      )}
    </Stack.Navigator>
  );
};

const ProfileStack = createNativeStackNavigator<ProfileStackParamList>();

// Stack Navigator interno para el Tab de Perfil (Perfil + CarritoPropio)
const ProfileNavigator: React.FC = () => {
  return (
    <ProfileStack.Navigator
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: '#0f172a' },
      }}
    >
      <ProfileStack.Screen name="Profile" component={ProfileScreen} />
      <ProfileStack.Screen name="PrivateDashboard" component={PrivateDashboardScreen} />
    </ProfileStack.Navigator>
  );
};

export const MainTabs: React.FC = () => {
  const insets = useSafeAreaInsets();

  return (
    <Tab.Navigator
      initialRouteName="PerfilTab"
      screenOptions={({ route }) => ({
        headerShown: false, // Cabeceras personalizadas dentro de cada pantalla
        tabBarStyle: {
          backgroundColor: '#1e293b', // Slate-800
          borderTopColor: '#334155', // Slate-700
          borderTopWidth: 1,
          height: 60 + insets.bottom,
          paddingBottom: 8 + insets.bottom,
          paddingTop: 8,
        },
        tabBarActiveTintColor: '#10b981', // Emerald-500
        tabBarInactiveTintColor: '#64748b', // Slate-500
        tabBarLabelStyle: {
          fontSize: 12,
          fontWeight: '600',
        },
      })}
    >
      <Tab.Screen
        name="PerfilTab"
        component={ProfileNavigator}
        options={{
          title: 'Perfil',
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="person-outline" size={size} color={color} />
          ),
        }}
      />
      <Tab.Screen
        name="GrupoTab"
        component={GroupNavigator}
        options={{
          title: 'Mi Grupo',
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="people-outline" size={size} color={color} />
          ),
        }}
      />
      <Tab.Screen
        name="ListaTab"
        component={ActiveListScreen}
        options={{
          title: 'Lista',
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="cart-outline" size={size} color={color} />
          ),
        }}
      />
    </Tab.Navigator>
  );
};
