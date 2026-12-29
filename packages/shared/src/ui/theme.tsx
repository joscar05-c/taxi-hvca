import type { ReactNode } from 'react';
import { StyleSheet, Text, View, type ViewStyle } from 'react-native';

/** Identidad comercial oficial de la marca. */
export const MARCA = {
  nombre: 'Haku Ride',
  nombreCorto: 'Haku',
  nombrePasajero: 'Haku Ride',
  nombreConductor: 'Haku Ride Conductor',
  lema: 'Tu viaje seguro en Huancavelica',
} as const;

/**
 * Paleta oficial de Haku Ride:
 * - Fondo principal (modo claro): Humo Claro (#F7F8FA)
 * - Texto principal: Grafito Zinc (#18181B)
 * - Primario (Botón principal, ruta en mapa, splash, "En camino"): Morado Eléctrico (#6D28D9)
 * - Acento (Marca, pines, máximo destaque): Amarillo Sol (#FACC15)
 */
export const colores = {
  // Primario — Morado Eléctrico (#6D28D9)
  primario: '#6D28D9',
  primarioOscuro: '#5B21B6',
  primarioProfundo: '#3B0764',
  primarioSuave: '#F3EEFF',
  primarioBorde: '#DDD6FE',
  textoSobrePrimario: '#FFFFFF',

  // Secundario — Morado Profundo / Contraste oscuro (Splash, headers, toasts)
  secundario: '#6D28D9',
  secundarioOscuro: '#2E1065',
  secundarioMedio: '#5B21B6',
  secundarioSuave: '#F3EEFF',
  secundarioBorde: '#DDD6FE',

  // Acento — Amarillo Sol (#FACC15)
  acento: '#FACC15',
  acentoOscuro: '#A16207',
  acentoSuave: '#FEF9C3',
  acentoBorde: '#FDE047',

  // Alias retrocompatibles para componentes existentes
  accent: '#FACC15',
  accentSuave: '#FEF9C3',
  accentOscuro: '#92400E',

  // Base (Modo claro Stitch "Haku Kinetic") — Lavanda suave y tarjetas blancas
  fondo: '#FFFFFF',
  superficie: '#F7F5FF',
  superficieSecundaria: '#EFEAFF',

  // Texto / Neutro — Tinta Índigo Profunda (#1E1038)
  texto: '#1E1038',
  textoSecundario: '#473B63',
  textoSuave: '#746A8C',
  borde: '#E9E3FF',
  bordeSuave: '#F3EEFF',

  // Semánticos
  peligro: '#DC2626',
  peligroSuave: '#FEF2F2',
  peligroOscuro: '#991B1B',
  peligroBorde: '#FCA5A5',
  exito: '#16A34A',
  exitoSuave: '#DCFCE7',
  exitoOscuro: '#166534',
  exitoBorde: '#86EFAC',
  advertencia: '#D97706',
  advertenciaSuave: '#FFFBEB',
  advertenciaOscuro: '#92400E',
  advertenciaBorde: '#FCD34D',
} as const;

export const radios = {
  sm: 10,
  md: 16,
  lg: 20,
  xl: 26,
  xxl: 32,
  pill: 999,
} as const;

export const sombras: { suave: ViewStyle; media: ViewStyle; fuerte: ViewStyle } = {
  suave: {
    shadowColor: '#2E1065',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 2,
  },
  media: {
    shadowColor: '#2E1065',
    shadowOffset: { width: 0, height: 5 },
    shadowOpacity: 0.14,
    shadowRadius: 14,
    elevation: 5,
  },
  fuerte: {
    shadowColor: '#1E0845',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.24,
    shadowRadius: 22,
    elevation: 10,
  },
};

export function PantallaCentrada({
  children,
  fondo = colores.superficie,
}: {
  children: ReactNode;
  fondo?: string;
}) {
  return (
    <View style={[styles.centrado, { backgroundColor: fondo }]}>{children}</View>
  );
}

export function Etiqueta({ children }: { children: ReactNode }) {
  return <Text style={styles.etiqueta}>{children}</Text>;
}

const styles = StyleSheet.create({
  centrado: {
    flex: 1,
    backgroundColor: colores.superficie,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  etiqueta: {
    fontSize: 12,
    fontWeight: '600',
    color: colores.textoSuave,
    marginBottom: 4,
  },
});
