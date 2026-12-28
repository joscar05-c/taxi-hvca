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
    estiloSlide: 'morado-conductor-hero',
    imagen: ONBOARDING_IMAGENES.conductor1,
    titulo: 'Conduce y genera ingresos',
    descripcion:
      'Conéctate en Huancavelica y recibe viajes seguros cuando tú quieras.',
    etiquetaBoton: 'Siguiente',
  },
  {
    id: 'conductor-radar',
    estiloSlide: 'morado-conductor-mapa',
    imagen: ONBOARDING_IMAGENES.conductor2,
    titulo: 'Acepta viajes al instante',
    descripcion:
      'Visualiza el punto de recojo y la mejor ruta en tiempo real.',
    etiquetaBoton: 'Siguiente',
  },
  {
    id: 'conductor-ganancias',
    estiloSlide: 'amarillo-conductor-final',
    imagen: ONBOARDING_IMAGENES.conductor3,
    titulo: 'Más ganancias,\nsin sorpresas',
    descripcion:
      'Controla tus viajes diarios y cobra de forma justa y segura.',
    etiquetaBoton: 'Empezar a conducir',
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
