import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { LogoHaku } from './LogoHaku';
import { colores } from './theme';

export interface CabeceraPantallaStitchProps {
  titulo: string;
  rol: 'pasajero' | 'conductor';
  /** Contenido adicional debajo de la fila título+logo (ej. segmented control). */
  children?: ReactNode;
}

/**
 * Cabecera blanca limpia fiel a Stitch ("Haku Kinetic"):
 * Título Black Italic morado a la izquierda + lockup compacto del logo Haku Ride a la derecha.
 */
export function CabeceraPantallaStitch({
  titulo,
  rol,
  children,
}: CabeceraPantallaStitchProps) {
  const insets = useSafeAreaInsets();
  const esConductor = rol === 'conductor';

  return (
    <View
      style={[
        styles.contenedor,
        { paddingTop: Math.max(insets.top, 14) + 8 },
      ]}
    >
      <View style={styles.filaSuperior}>
        <Text style={styles.titulo} numberOfLines={1}>
          {titulo}
        </Text>
        <View style={styles.marcaLockup}>
          <LogoHaku
            size={28}
            variante={esConductor ? 'conductor' : 'oficial'}
          />
          <Text style={styles.wordmark}>HAKU RIDE</Text>
        </View>
      </View>
      {children ? <View style={styles.bloqueExtra}>{children}</View> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  contenedor: {
    backgroundColor: colores.fondo,
    paddingHorizontal: 20,
    paddingBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: colores.borde,
  },
  filaSuperior: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  titulo: {
    fontSize: 24,
    fontWeight: '900',
    fontStyle: 'italic',
    color: colores.primario,
    letterSpacing: -0.4,
    flexShrink: 1,
  },
  marcaLockup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  wordmark: {
    fontSize: 13,
    fontWeight: '900',
    fontStyle: 'italic',
    color: colores.primario,
    letterSpacing: 0.4,
  },
  bloqueExtra: {
    marginTop: 14,
  },
});
