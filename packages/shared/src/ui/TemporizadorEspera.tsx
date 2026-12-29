import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Icono } from './Icono';
import { colores, radios } from './theme';

export interface TemporizadorEsperaProps {
  llegadaOrigenAt?: string | null;
  etiqueta?: string;
}

function formatearSegundos(segundosTotales: number): string {
  const s = Math.max(0, Math.floor(segundosTotales));
  const mins = Math.floor(s / 60);
  const segs = s % 60;
  return `${String(mins).padStart(2, '0')}:${String(segs).padStart(2, '0')}`;
}

/**
 * Muestra un contador sincronizado en tiempo real del tiempo de espera
 * desde que el conductor marcó "Llegué al punto de recojo".
 */
export function TemporizadorEspera({
  llegadaOrigenAt,
  etiqueta = 'Tiempo de espera en punto de recojo',
}: TemporizadorEsperaProps) {
  const [segundos, setSegundos] = useState(() => {
    if (!llegadaOrigenAt) return 0;
    const inicio = new Date(llegadaOrigenAt).getTime();
    if (Number.isNaN(inicio)) return 0;
    return Math.max(0, Math.floor((Date.now() - inicio) / 1000));
  });

  useEffect(() => {
    const inicio = llegadaOrigenAt
      ? new Date(llegadaOrigenAt).getTime()
      : Date.now();
    const baseMs = Number.isNaN(inicio) ? Date.now() : inicio;

    const actualizar = () => {
      setSegundos(Math.max(0, Math.floor((Date.now() - baseMs) / 1000)));
    };

    actualizar();
    const timer = setInterval(actualizar, 1000);
    return () => clearInterval(timer);
  }, [llegadaOrigenAt]);

  const alertaProlongada = segundos >= 180; // >= 3 minutos

  return (
    <View
      style={[
        styles.banner,
        alertaProlongada && styles.bannerAlerta,
      ]}
    >
      <Icono
        nombre="reloj"
        size={15}
        color={alertaProlongada ? colores.advertenciaOscuro : colores.primario}
      />
      <Text
        style={[
          styles.etiqueta,
          alertaProlongada && styles.etiquetaAlerta,
        ]}
        numberOfLines={1}
      >
        {etiqueta}
      </Text>
      <View
        style={[
          styles.pillTiempo,
          alertaProlongada && styles.pillTiempoAlerta,
        ]}
      >
        <Text
          style={[
            styles.tiempo,
            alertaProlongada && styles.tiempoAlerta,
          ]}
        >
          {formatearSegundos(segundos)}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: radios.md,
    backgroundColor: colores.primarioSuave,
    borderWidth: 1,
    borderColor: '#DDD6FE',
  },
  bannerAlerta: {
    backgroundColor: colores.advertenciaSuave,
    borderColor: '#FDE68A',
  },
  etiqueta: {
    flex: 1,
    fontSize: 12,
    fontWeight: '700',
    color: colores.primario,
  },
  etiquetaAlerta: {
    color: colores.advertenciaOscuro,
  },
  pillTiempo: {
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: radios.pill,
    backgroundColor: colores.primario,
  },
  pillTiempoAlerta: {
    backgroundColor: colores.advertenciaOscuro,
  },
  tiempo: {
    fontSize: 12,
    fontWeight: '800',
    color: colores.fondo,
    fontVariant: ['tabular-nums'],
  },
  tiempoAlerta: {
    color: colores.fondo,
  },
});
