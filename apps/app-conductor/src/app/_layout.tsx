import '../locationTask';

import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';

import {
  BannerOffline,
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

  // Splash oficial Haku Ride Conductor: fondo #6D28D9 + marca en #FACC15 + detalles en #FFFFFF
  if (!isInitialized) {
    return (
      <View style={styles.splash}>
        <StatusBar style="light" />
        <View style={[styles.emblemaWrap, sombras.fuerte]}>
          <LogoHaku size={92} variante="conductor" />
        </View>
        <View style={styles.filaMarca}>
          <Text style={styles.marcaHaku}>HAKU</Text>
          <Text style={styles.marcaRide}>RIDE</Text>
        </View>
        <View style={styles.badgeConductor}>
          <Text style={styles.textoBadgeConductor}>CONDUCTOR</Text>
        </View>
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
      <BannerOffline />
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
    backgroundColor: colores.primario,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emblemaWrap: {
    marginBottom: 16,
  },
  filaMarca: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 6,
  },
  marcaHaku: {
    fontSize: 30,
    fontWeight: '900',
    fontStyle: 'italic',
    color: colores.acento,
    letterSpacing: 0.4,
  },
  marcaRide: {
    fontSize: 30,
    fontWeight: '900',
    fontStyle: 'italic',
    color: '#FFFFFF',
    letterSpacing: 0.4,
  },
  badgeConductor: {
    marginTop: 8,
    backgroundColor: colores.acento,
    paddingHorizontal: 14,
    paddingVertical: 4,
    borderRadius: 999,
  },
  textoBadgeConductor: {
    fontSize: 11,
    fontWeight: '900',
    color: colores.primario,
    letterSpacing: 1,
  },
  spinner: {
    marginTop: 28,
  },
});
