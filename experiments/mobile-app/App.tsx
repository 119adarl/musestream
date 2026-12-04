// =============================================================================
// D14 Museum Visitor App — Entry Point
// React Navigation + AppProvider + Accessibility
// =============================================================================

import React from 'react';
import { StatusBar } from 'react-native';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { AppProvider } from './src/context/AppContext';
import { HomeScreen } from './src/screens/HomeScreen';
import { MuseumSelectScreen } from './src/screens/MuseumSelectScreen';
import { TourScreen } from './src/screens/TourScreen';
import { QuestionScreen } from './src/screens/QuestionScreen';
import { InsightStreamScreen } from './src/screens/InsightStreamScreen';
import { SettingsScreen } from './src/screens/SettingsScreen';
import { RootStackParamList } from './src/types';

const Stack = createNativeStackNavigator<RootStackParamList>();

export default function App() {
  return (
    <AppProvider>
      <NavigationContainer>
        <StatusBar barStyle="light-content" />
        <Stack.Navigator
          initialRouteName="Home"
          screenOptions={{
            headerShown: false,
            animation: 'slide_from_right',
            contentStyle: { backgroundColor: '#121212' },
          }}
        >
          <Stack.Screen name="Home" component={HomeScreen} />
          <Stack.Screen
            name="MuseumSelect"
            component={MuseumSelectScreen}
            options={{
              headerShown: true,
              headerTitle: 'Select Museum',
              headerStyle: { backgroundColor: '#1E1E2E' },
              headerTintColor: '#EAEAEA',
            }}
          />
          <Stack.Screen name="Tour" component={TourScreen} />
          <Stack.Screen
            name="Question"
            component={QuestionScreen}
            options={{
              headerShown: true,
              headerTitle: 'Ask a Question',
              headerStyle: { backgroundColor: '#1E1E2E' },
              headerTintColor: '#EAEAEA',
              presentation: 'modal',
            }}
          />
          <Stack.Screen
            name="InsightStream"
            component={InsightStreamScreen}
            options={{
              headerShown: true,
              headerTitle: 'Community',
              headerStyle: { backgroundColor: '#1E1E2E' },
              headerTintColor: '#EAEAEA',
            }}
          />
          <Stack.Screen
            name="Settings"
            component={SettingsScreen}
            options={{
              headerShown: true,
              headerTitle: 'Settings',
              headerStyle: { backgroundColor: '#1E1E2E' },
              headerTintColor: '#EAEAEA',
              presentation: 'modal',
            }}
          />
        </Stack.Navigator>
      </NavigationContainer>
    </AppProvider>
  );
}
