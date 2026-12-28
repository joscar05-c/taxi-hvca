import '../locationTask';

import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';

import {
  HakuFeedbackProvider,
  LogoHaku,
  colores,
  sombras,
  useAuthInit,
  useAuthStore,
} from '@hvca/shared';

export default function RootLayout() {
  useAuthInit('conductor');
  const { isInitialized } = useAuthStore();

  // Splash de marca Haku Ride Conductor en Verde Ande Oscuro (#0F2922)
  if (!isInitialized) {
    return (
      <View style={styles.splash}>
        <StatusBar style="light" />
        <View style={[styles.emblemaWrap, sombras.fuerte]}>
          <LogoHaku size={84} variante="conductor" />
        </View>
        <View style={styles.filaMarca}>
          <Text style={styles.marcaHaku}>Haku</Text>
          <Text style={styles.marcaRide}>Ride</Text>
        </View>
        <Text style={styles.submarca}>Huancavelica · Conductor</Text>
        <ActivityIndicator
          size="small"
          color={colores.acento}
          style={styles.spinner}
        />
      </View>
    );
  }

  return (
    <HakuFeedbackProvider>
      <StatusBar style="dark" />
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="index" />
        <Stack.Screen name="login" />
        <Stack.Screen name="registro" />
        <Stack.Screen name="oauthredirect" />
        <Stack.Screen name="verificacion-telefono" />
        <Stack.Screen name="(tabs)" />
      </Stack>
    </HakuFeedbackProvider>
  );
}

const styles = StyleSheet.create({
  splash: {
    flex: 1,
    backgroundColor: colores.secundario,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emblemaWrap: {
    marginBottom: 16,
  },
  filaMarca: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 5,
  },
  marcaHaku: {
    fontSize: 28,
    fontWeight: '900',
    color: '#FFFFFF',
    letterSpacing: -0.6,
  },
  marcaRide: {
    fontSize: 28,
    fontWeight: '700',
    color: colores.primario,
    letterSpacing: -0.5,
  },
  submarca: {
    fontSize: 13,
    fontWeight: '600',
    color: colores.acento,
    marginTop: 4,
    letterSpacing: 0.4,
  },
  spinner: {
    marginTop: 28,
  },
});
