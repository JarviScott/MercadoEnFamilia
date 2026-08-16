import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { LoginScreen } from '../screens/auth/LoginScreen';

export type AuthStackParamList = {
  Login: undefined;
};

const Stack = createNativeStackNavigator<AuthStackParamList>();

export const AuthStack: React.FC = () => {
  return (
    <Stack.Navigator
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: '#0f172a' }, // Slate-900
      }}
    >
      <Screen name="Login" component={LoginScreen} />
    </Stack.Navigator>
  );
};

// Pequeño helper para JSX estructurado con destructuración de react-navigation
const { Screen } = Stack;
