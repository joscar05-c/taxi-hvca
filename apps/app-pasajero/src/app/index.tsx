import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { Redirect, useRouter } from 'expo-router';

import {
  OnboardingCarousel,
  colores,
  useAuthStore,
  useOnboarding,
  type OnboardingSlide,
} from '@hvca/shared';

const SLIDES_PASAJERO: OnboardingSlide[] = [
  {
    id: 'pasajero-mapa',
    etiqueta: 'Mapa en vivo',
    titulo: 'Pide tu Haku Ride al instante',
    descripcion:
      'Detectamos tu ubicación en Huancavelica, busca tu destino y solicita tu taxi en segundos sin llamadas.',
    icono: 'taxi',
    colorFondoIcono: colores.primarioSuave,
    colorAcento: colores.secundario,
  },
  {
    id: 'pasajero-precio',
    etiqueta: 'Tarifa justa',
    titulo: 'Acuerda el precio ideal',
    descripcion:
      'Propón tu tarifa, compara ofertas de conductores verificados cercanos y elige con libertad.',
    icono: 'acuerdo',
    colorFondoIcono: colores.acentoSuave,
    colorAcento: colores.acentoOscuro,
  },
  {
    id: 'pasajero-seguridad',
    etiqueta: 'Viaje protegido',
    titulo: 'Seguridad en cada recorrido',
    descripcion:
      'Sigue el trayecto en tiempo real, comparte tu ruta y viaja solo con conductores y teléfonos verificados.',
    icono: 'escudo',
    colorFondoIcono: colores.secundarioSuave,
    colorAcento: colores.secundario,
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
        <ActivityIndicator size="large" color={colores.secundario} />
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
    backgroundColor: colores.superficie,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
