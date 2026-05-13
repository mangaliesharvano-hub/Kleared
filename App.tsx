import { StyleSheet, View } from 'react-native';
import { NavigationContainer, DefaultTheme } from '@react-navigation/native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { ScrollProvider } from './src/context/ScrollContext';
import BlobBackground from './src/components/BlobBackground';
import TabNavigator from './src/navigation/TabNavigator';

const navTheme = {
  ...DefaultTheme,
  colors: { ...DefaultTheme.colors, background: 'transparent' },
};

export default function App() {
  return (
    <SafeAreaProvider>
      <ScrollProvider>
        <View style={styles.root}>
          <BlobBackground />
          <StatusBar style="dark" />
          <NavigationContainer theme={navTheme}>
            <TabNavigator />
          </NavigationContainer>
        </View>
      </ScrollProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
});
