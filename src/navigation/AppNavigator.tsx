import React from 'react';
import { View, ActivityIndicator, StyleSheet } from 'react-native';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { useAuth } from '../context/AuthContext';
import { useGroup } from '../context/GroupContext';
import { AuthStack } from './AuthStack';
import { MainTabs } from './MainTabs';
import { GroupSelectScreen } from '../screens/group/GroupSelectScreen';

export type RootStackParamList = {
  Auth: undefined;
  NoGroup: undefined;
  Main: undefined;
};

const Stack = createNativeStackNavigator<RootStackParamList>();

export const AppNavigator: React.FC = () => {
  const { session, isLoading: isAuthLoading } = useAuth();
  const { group, isLoadingGroup } = useGroup();

  const isLoading = isAuthLoading || isLoadingGroup;

  if (isLoading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#10b981" />
      </View>
    );
  }

  return (
    <NavigationContainer>
      <Stack.Navigator screenOptions={{ headerShown: false }}>
        {!session ? (
          <Stack.Screen name="Auth" component={AuthStack} />
        ) : !group ? (
          <Stack.Screen name="NoGroup" component={GroupSelectScreen} />
        ) : (
          <Stack.Screen name="Main" component={MainTabs} />
        )}
      </Stack.Navigator>
    </NavigationContainer>
  );
};

const styles = StyleSheet.create({
  loadingContainer: {
    flex: 1,
    backgroundColor: '#0f172a', // Slate-900
    justifyContent: 'center',
    alignItems: 'center',
  },
});
