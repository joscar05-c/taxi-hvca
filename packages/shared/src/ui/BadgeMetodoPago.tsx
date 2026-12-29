import { Pressable, StyleSheet, Text, View } from 'react-native';

import {
  METODOS_PAGO,
  obtenerInfoMetodoPago,
  type MetodoPago,
} from '../domain/types';
import { Icono, type NombreIcono } from './Icono';
import { colores, radios } from './theme';

function iconoPorMetodo(metodo: MetodoPago): NombreIcono {
  switch (metodo) {
    case 'yape':
      return 'qr';
    case 'plin':
      return 'smartphone';
    default:
      return 'billete';
  }
}

export interface BadgeMetodoPagoProps {
  metodo?: MetodoPago | null;
  compacto?: boolean;
}

/**
 * Etiqueta visual del método de pago del viaje (Efectivo / Yape / Plin).
 */
export function BadgeMetodoPago({ metodo, compacto = false }: BadgeMetodoPagoProps) {
  const info = obtenerInfoMetodoPago(metodo);
  return (
    <View
      style={[
        styles.badge,
        compacto && styles.badgeCompacto,
        { backgroundColor: info.fondo, borderColor: `${info.color}33` },
      ]}
    >
      <Icono
        nombre={iconoPorMetodo(info.id)}
        size={compacto ? 12 : 13}
        color={info.color}
      />
      <Text
        style={[
          styles.textoBadge,
          compacto && styles.textoBadgeCompacto,
          { color: info.color },
        ]}
      >
        {info.etiqueta}
      </Text>
    </View>
  );
}

export interface SelectorMetodoPagoProps {
  valor: MetodoPago;
  onCambiar: (metodo: MetodoPago) => void;
}

/**
 * Selector compacto en 1 toque para que el pasajero elija Efectivo, Yape o Plin.
 */
export function SelectorMetodoPago({
  valor,
  onCambiar,
}: SelectorMetodoPagoProps) {
  return (
    <View style={styles.filaSelector}>
      {METODOS_PAGO.map((m) => {
        const activo = valor === m.id;
        return (
          <Pressable
            key={m.id}
            onPress={() => onCambiar(m.id)}
            style={({ pressed }) => [
              styles.opcion,
              activo && {
                backgroundColor: m.fondo,
                borderColor: m.color,
              },
              pressed && styles.presionado,
            ]}
            accessibilityRole="radio"
            accessibilityState={{ selected: activo }}
          >
            <Icono
              nombre={iconoPorMetodo(m.id)}
              size={14}
              color={activo ? m.color : colores.textoSecundario}
            />
            <Text
              style={[
                styles.textoOpcion,
                activo && { color: m.color, fontWeight: '800' },
              ]}
            >
              {m.etiqueta}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: radios.pill,
    borderWidth: 1,
    alignSelf: 'flex-start',
  },
  badgeCompacto: {
    paddingHorizontal: 7,
    paddingVertical: 3,
    gap: 4,
  },
  textoBadge: {
    fontSize: 12,
    fontWeight: '800',
  },
  textoBadgeCompacto: {
    fontSize: 11,
  },
  filaSelector: {
    flexDirection: 'row',
    gap: 8,
  },
  opcion: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingVertical: 9,
    paddingHorizontal: 8,
    borderRadius: radios.md,
    borderWidth: 1.5,
    borderColor: colores.borde,
    backgroundColor: colores.superficie,
  },
  textoOpcion: {
    fontSize: 12,
    fontWeight: '700',
    color: colores.textoSecundario,
  },
  presionado: {
    opacity: 0.78,
  },
});
