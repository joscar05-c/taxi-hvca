import type { ReactNode } from 'react';
import { StyleSheet, Text, View, type ViewStyle } from 'react-native';

/** Identidad comercial oficial de la marca. */
export const MARCA = {
  nombre: 'Haku Ride',
  nombreCorto: 'Haku',
  nombrePasajero: 'Haku Ride',
  nombreConductor: 'Haku Ride Conductor',
  lema: 'Muévete seguro por Huancavelica',
} as const;

/**
 * Paleta oficial de Haku Ride:
 * - Primario: Amarillo Inti (#FFB800)
 * - Secundario: Verde Ande Oscuro (#0F2922)
 * - Acento: Teal Eléctrico (#00C2A8)
 * - Base: Humo Claro (#F7F8FA)
 * - Texto / Neutro: Grafito (#1E2421)
 */
export const colores = {
  // Primario — Amarillo Inti
  primario: '#FFB800',
  primarioOscuro: '#E0A100',
  primarioSuave: '#FFF8E1',
  primarioBorde: '#FFE082',
  textoSobrePrimario: '#0F2922',

  // Secundario — Verde Ande Oscuro
  secundario: '#0F2922',
  secundarioOscuro: '#091A15',
  secundarioMedio: '#173C32',
  secundarioSuave: '#E6F0EC',
  secundarioBorde: '#BDD4CB',

  // Acento — Teal Eléctrico
  acento: '#00C2A8',
  acentoOscuro: '#008F7A',
  acentoSuave: '#E6FBF8',
  acentoBorde: '#8CEAE0',

  // Alias retrocompatibles para componentes existentes
  accent: '#FFB800',
  accentSuave: '#FFF8E1',
  accentOscuro: '#92400E',

  // Base (Claro) — Humo Claro y tarjetas
  fondo: '#FFFFFF',
  superficie: '#F7F8FA',
  superficieSecundaria: '#EEF1F4',

  // Texto / Neutro — Grafito
  texto: '#1E2421',
  textoSecundario: '#46524C',
  textoSuave: '#6B7872',
  borde: '#DCE2DF',
  bordeSuave: '#EEF1F4',

  // Semánticos
  peligro: '#DC2626',
  peligroSuave: '#FEF2F2',
  peligroOscuro: '#991B1B',
  peligroBorde: '#FCA5A5',
  exito: '#00A890',
  exitoSuave: '#E6FBF8',
  exitoOscuro: '#006B5C',
  exitoBorde: '#8CEAE0',
  advertencia: '#D97706',
  advertenciaSuave: '#FFFBEB',
  advertenciaOscuro: '#92400E',
  advertenciaBorde: '#FCD34D',
} as const;

export const radios = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  pill: 999,
} as const;

export const sombras: { suave: ViewStyle; media: ViewStyle; fuerte: ViewStyle } = {
  suave: {
    shadowColor: '#0F2922',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.07,
    shadowRadius: 8,
    elevation: 2,
  },
  media: {
    shadowColor: '#0F2922',
    shadowOffset: { width: 0, height: 5 },
    shadowOpacity: 0.12,
    shadowRadius: 14,
    elevation: 5,
  },
  fuerte: {
    shadowColor: '#091A15',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.22,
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
