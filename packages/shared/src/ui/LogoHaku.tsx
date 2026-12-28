import { StyleSheet, Text, View, type ViewStyle } from 'react-native';
import Svg, { Circle, Path, Rect } from 'react-native-svg';

import { MARCA, colores } from './theme';

export interface LogoHakuProps {
  /** Tamaño del isotipo cuadrado en píxeles. */
  size?: number;
  /** Variante de fondo del isotipo: 'inti' (amarillo), 'ande' (verde oscuro), 'conductor'. */
  variante?: 'inti' | 'ande' | 'conductor';
  /** Muestra el nombre "Haku Ride" junto al isotipo. */
  mostrarTexto?: boolean;
  /** Color del texto del lockup cuando `mostrarTexto` es true. */
  temaTexto?: 'claro' | 'oscuro';
  /** Etiqueta pequeña opcional debajo del nombre (ej. "PASAJERO" o "CONDUCTOR"). */
  subtitulo?: string;
  estilo?: ViewStyle;
}

/**
 * Isotipo vectorial original de Haku Ride:
 * Monograma geométrico "H" dinámico inspirado en rutas andinas en ascenso,
 * con destello solar Inti (#FFB800) y pulso de ruta Teal Eléctrico (#00C2A8).
 */
export function LogoHaku({
  size = 48,
  variante = 'inti',
  mostrarTexto = false,
  temaTexto = 'oscuro',
  subtitulo,
  estilo,
}: LogoHakuProps) {
  const esFondoAmarillo = variante === 'inti';
  const esConductor = variante === 'conductor';

  const fondoBadge = esFondoAmarillo ? colores.primario : colores.secundario;
  const colorMonograma = esFondoAmarillo ? colores.secundario : '#FFFFFF';
  const colorAcentoRuta = esConductor ? colores.acento : esFondoAmarillo ? colores.secundario : colores.acento;
  const colorSolInti = esFondoAmarillo ? colores.acento : colores.primario;

  const isotipo = (
    <Svg width={size} height={size} viewBox="0 0 100 100" accessibilityLabel="Logo Haku Ride">
      {/* Contenedor squircle de marca */}
      <Rect x="2" y="2" width="96" height="96" rx="26" fill={fondoBadge} />

      {/* Borde sutil interior para contraste sobre cualquier fondo */}
      <Rect
        x="4"
        y="4"
        width="92"
        height="92"
        rx="24"
        fill="none"
        stroke={esFondoAmarillo ? 'rgba(15,41,34,0.12)' : 'rgba(0,194,168,0.28)'}
        strokeWidth="2"
      />

      {/* Pilar izquierdo inclinado (movimiento hacia adelante) */}
      <Path
        d="M27 72 L34 28 C34.8 24 38 22 41.5 22 C45.2 22 47.4 25 46.7 28.8 L39.8 72 C39.2 75.5 36.2 78 32.6 78 C28.8 78 26.4 75.5 27 72 Z"
        fill={colorMonograma}
      />

      {/* Pilar derecho inclinado */}
      <Path
        d="M54.5 72 L61.5 28 C62.3 24 65.5 22 69 22 C72.7 22 74.9 25 74.2 28.8 L67.3 72 C66.7 75.5 63.7 78 60.1 78 C56.3 78 53.9 75.5 54.5 72 Z"
        fill={colorMonograma}
      />

      {/* Puente de ruta curvo ascendente (conecta ambos pilares en forma de H dinámica) */}
      <Path
        d="M36 53 C46 47 56 44 68 41"
        stroke={colorAcentoRuta}
        strokeWidth="9.5"
        strokeLinecap="round"
        fill="none"
      />

      {/* Destello / Pin Inti en el extremo de llegada */}
      <Circle cx="72" cy="27" r="7.2" fill={colorSolInti} />
      <Circle
        cx="72"
        cy="27"
        r="2.8"
        fill={esFondoAmarillo ? '#FFFFFF' : colores.secundario}
      />
    </Svg>
  );

  if (!mostrarTexto) {
    return <View style={estilo}>{isotipo}</View>;
  }

  const colorTitulo = temaTexto === 'claro' ? '#FFFFFF' : colores.secundario;
  const colorSub = temaTexto === 'claro' ? colores.acento : colores.acentoOscuro;

  return (
    <View style={[styles.lockup, estilo]}>
      {isotipo}
      <View style={styles.bloqueTexto}>
        <View style={styles.filaNombre}>
          <Text style={[styles.nombreHaku, { color: colorTitulo }]}>
            {MARCA.nombreCorto}
          </Text>
          <Text
            style={[
              styles.nombreRide,
              { color: temaTexto === 'claro' ? colores.primario : colores.acentoOscuro },
            ]}
          >
            Ride
          </Text>
        </View>
        {subtitulo ? (
          <Text style={[styles.subtitulo, { color: colorSub }]}>{subtitulo}</Text>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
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
    letterSpacing: -0.5,
  },
  nombreRide: {
    fontSize: 20,
    fontWeight: '700',
    letterSpacing: -0.4,
  },
  subtitulo: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.9,
    textTransform: 'uppercase',
    marginTop: 1,
  },
});
