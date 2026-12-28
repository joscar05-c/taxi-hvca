import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { Redirect, useRouter } from 'expo-router';

import {
  OnboardingCarousel,
  colores,
  useAuthStore,
  useOnboarding,
  type OnboardingSlide,
} from '@hvca/shared';

const SLIDES_CONDUCTOR: OnboardingSlide[] = [
  {
    id: 'conductor-radar',
    etiqueta: 'Radar en vivo',
    titulo: 'Conéctate cuando tú decidas',
    descripcion:
      'Activa tu estado disponible en Haku Ride Conductor y recibe solicitudes de pasajeros en toda Huancavelica.',
    icono: 'brujula',
    colorFondoIcono: colores.acentoSuave,
    colorAcento: colores.acentoOscuro,
  },
  {
    id: 'conductor-ofertas',
    etiqueta: 'Control total',
    titulo: 'Envía tu oferta al instante',
    descripcion:
      'Revisa origen, destino y tarifa sugerida antes de aceptar o enviar tu contraoferta con total claridad.',
    icono: 'rayo',
    colorFondoIcono: colores.primarioSuave,
    colorAcento: colores.secundario,
  },
  {
    id: 'conductor-documentos',
    etiqueta: 'Confianza',
    titulo: 'Perfil y documentos en regla',
    descripcion:
      'Valida tu celular y registra tu vehículo, DNI, brevete y SOAT para brindar seguridad y concretar más carreras.',
    icono: 'credencial',
    colorFondoIcono: colores.secundarioSuave,
    colorAcento: colores.secundario,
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
        <ActivityIndicator size="large" color={colores.secundario} />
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
    backgroundColor: colores.superficie,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
