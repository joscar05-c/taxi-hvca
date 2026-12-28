import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { Redirect, useRouter } from 'expo-router';

import {
  ONBOARDING_IMAGENES,
  OnboardingCarousel,
  colores,
  useAuthStore,
  useOnboarding,
  type OnboardingSlide,
} from '@hvca/shared';

const SLIDES_PASAJERO: OnboardingSlide[] = [
  {
    id: 'pasajero-inicio',
    estiloSlide: 'amarillo-hero',
    imagen: ONBOARDING_IMAGENES.slide1,
    titulo: 'Tu viaje seguro en Huancavelica',
    descripcion:
      'Pide un taxi en segundos y llega a tu destino sin complicaciones.',
    etiquetaBoton: 'Siguiente',
  },
  {
    id: 'pasajero-mapa',
    estiloSlide: 'amarillo-sheet',
    imagen: ONBOARDING_IMAGENES.slide2,
    titulo: 'Rápido y en tiempo real',
    descripcion:
      'Sigue tu taxi en el mapa y conoce el tiempo exacto de llegada.',
    etiquetaBoton: 'Siguiente',
  },
  {
    id: 'pasajero-seguridad',
    estiloSlide: 'morado-hero',
    imagen: ONBOARDING_IMAGENES.slide3,
    titulo: 'Viaja con total confianza',
    descripcion:
      'Conductores verificados y tarifa justa en cada recorrido.',
    etiquetaBoton: 'Empezar',
  },
];

export default function PantallaInicialPasajero() {
  const router = useRouter();
  const { session } = useAuthStore();
  const { cargando, completado, marcarCompletado } = useOnboarding('pasajero');

  if (session) {
    return <Redirect href="/(tabs)/mapa" />;
  }

  if (cargando) {
    return (
      <View style={styles.cargando}>
        <ActivityIndicator size="large" color={colores.acento} />
      </View>
    );
  }

  if (completado) {
    return <Redirect href="/login" />;
  }

  return (
    <OnboardingCarousel
      rol="pasajero"
      slides={SLIDES_PASAJERO}
      onCompletar={async (destino) => {
        await marcarCompletado();
        router.replace(destino === 'registro' ? '/registro' : '/login');
      }}
    />
  );
}

const styles = StyleSheet.create({
  cargando: {
    flex: 1,
    backgroundColor: colores.primario,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
