import { Image, StyleSheet, Text, View, type ViewStyle } from 'react-native';

import { MARCA, colores } from './theme';

const HAKU_LOGO_IMG = require('../../assets/haku-logo.png');

export interface LogoHakuProps {
  /** Tamaño del isotipo cuadrado en píxeles. */
  size?: number;
  /** Variante visual (conservado por retrocompatibilidad; siempre usa el isotipo oficial). */
  variante?: 'inti' | 'ande' | 'conductor' | 'oficial';
  /** Muestra el nombre "Haku Ride" junto al isotipo. */
  mostrarTexto?: boolean;
  /** Tema del texto del lockup: 'claro' (sobre fondo morado), 'amarillo' (sobre amarillo) u 'oscuro' (sobre blanco). */
  temaTexto?: 'claro' | 'oscuro' | 'amarillo';
  /** Etiqueta pequeña opcional debajo del nombre (ej. "PASAJERO" o "CONDUCTOR"). */
  subtitulo?: string;
  estilo?: ViewStyle;
}

/**
 * Logotipo oficial de Haku Ride:
 * Pin de ubicación morado eléctrico (#6D28D9) con "H" geométrica blanca y flecha de ruta amarilla
 * sobre squircle amarillo sol (#FACC15).
 */
export function LogoHaku({
  size = 48,
  mostrarTexto = false,
  temaTexto = 'oscuro',
  subtitulo,
  estilo,
}: LogoHakuProps) {
  const isotipo = (
    <View
      style={[
        styles.marcoLogo,
        { width: size, height: size, borderRadius: Math.round(size * 0.24) },
      ]}
    >
      <Image
        source={HAKU_LOGO_IMG}
        style={{ width: size, height: size, borderRadius: Math.round(size * 0.24) }}
        resizeMode="contain"
        accessibilityLabel="Logo oficial Haku Ride"
      />
    </View>
  );

  if (!mostrarTexto) {
    return <View style={estilo}>{isotipo}</View>;
  }

  const colorHaku =
    temaTexto === 'claro'
      ? colores.acento
      : colores.primario;
  const colorRide =
    temaTexto === 'claro' || temaTexto === 'amarillo'
      ? '#FFFFFF'
      : colores.texto;
  const colorSub =
    temaTexto === 'claro'
      ? 'rgba(255,255,255,0.82)'
      : temaTexto === 'amarillo'
        ? colores.primarioOscuro
        : colores.primario;

  return (
    <View style={[styles.lockup, estilo]}>
      {isotipo}
      <View style={styles.bloqueTexto}>
        <View style={styles.filaNombre}>
          <Text style={[styles.nombreHaku, { color: colorHaku }]}>
            {MARCA.nombreCorto}
          </Text>
          <Text style={[styles.nombreRide, { color: colorRide }]}>Ride</Text>
        </View>
        {subtitulo ? (
          <Text style={[styles.subtitulo, { color: colorSub }]}>{subtitulo}</Text>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  marcoLogo: {
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  lockup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  bloqueTexto: {
    justifyContent: 'center',
  },
  filaNombre: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 4,
  },
  nombreHaku: {
    fontSize: 20,
    fontWeight: '900',
    letterSpacing: -0.4,
  },
  nombreRide: {
    fontSize: 20,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  subtitulo: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.9,
    textTransform: 'uppercase',
    marginTop: 1,
  },
});
