import { Image, StyleSheet, Text, View, type ViewStyle } from 'react-native';

import { MARCA, colores } from './theme';

const HAKU_LOGO_IMG = require('../../assets/haku-logo.png');
const HAKU_LOGO_CONDUCTOR_IMG = require('../../assets/haku-logo-conductor.png');

export interface LogoHakuProps {
  /** Tamaño del isotipo cuadrado en píxeles. */
  size?: number;
  /** Variante visual: 'conductor' usa el logo oficial DRIVER (#6D28D9 + pin #FACC15); resto usa el logo principal. */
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
 * - Pasajero / principal: squircle amarillo (#FACC15) + pin morado (#6D28D9) + H blanca con flecha amarilla.
 * - Conductor (`variante="conductor"`): squircle morado (#6D28D9) + pin amarillo (#FACC15) + H blanca + badge DRIVER.
 */
export function LogoHaku({
  size = 48,
  variante = 'oficial',
  mostrarTexto = false,
  temaTexto = 'oscuro',
  subtitulo,
  estilo,
}: LogoHakuProps) {
  const esConductor = variante === 'conductor';
  const fuenteLogo = esConductor ? HAKU_LOGO_CONDUCTOR_IMG : HAKU_LOGO_IMG;

  const isotipo = (
    <View
      style={[
        styles.marcoLogo,
        { width: size, height: size, borderRadius: Math.round(size * 0.24) },
      ]}
    >
      <Image
        source={fuenteLogo}
        style={{ width: size, height: size, borderRadius: Math.round(size * 0.24) }}
        resizeMode="contain"
        accessibilityLabel={
          esConductor ? 'Logo oficial Haku Ride Conductor' : 'Logo oficial Haku Ride'
        }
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
