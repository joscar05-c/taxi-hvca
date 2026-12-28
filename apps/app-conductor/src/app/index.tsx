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

const SLIDES_CONDUCTOR: OnboardingSlide[] = [
  {
    id: 'conductor-inicio',
    estiloSlide: 'amarillo-hero',
    imagen: ONBOARDING_IMAGENES.slide1,
    titulo: 'Genera ingresos en Huancavelica',
    descripcion:
      'Conéctate cuando tú decidas y recibe carreras cerca de tu ubicación.',
    etiquetaBoton: 'Siguiente',
  },
  {
    id: 'conductor-radar',
    estiloSlide: 'amarillo-sheet',
    imagen: ONBOARDING_IMAGENES.slide2,
    titulo: 'Solicitudes en tiempo real',
    descripcion:
      'Revisa origen, destino y tarifa antes de aceptar o enviar tu oferta.',
    etiquetaBoton: 'Siguiente',
  },
  {
    id: 'conductor-seguridad',
    estiloSlide: 'morado-hero',
    imagen: ONBOARDING_IMAGENES.slide3,
    titulo: 'Conduce con total confianza',
    descripcion:
      'Pasajeros con teléfono verificado y tarifas claras en cada viaje.',
    etiquetaBoton: 'Empezar',
  },
];

export default function PantallaInicialConductor() {
  const router = useRouter();
  const { session } = useAuthStore();
  const { cargando, completado, marcarCompletado } = useOnboarding('conductor');

  if (session) {
    return <Redirect href="/(tabs)/inicio" />;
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
      rol="conductor"
      slides={SLIDES_CONDUCTOR}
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
