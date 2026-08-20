/**
 * _layout.tsx — app root. Wires the three providers every screen needs:
 *   · GestureHandlerRootView — required for react-native-gesture-handler
 *   · SafeAreaProvider      — feeds the HUD its safe-area insets
 *   · Stack (headerless)    — expo-router file-based nav (Home → games)
 */
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';

export default function RootLayout() {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        {/* dark icons on the light paper hub + light game skies */}
        <StatusBar style="dark" />
        <Stack
          screenOptions={{
            headerShown: false,
            contentStyle: { backgroundColor: '#fffdf7' },
            animation: 'fade',
          }}
        />
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
