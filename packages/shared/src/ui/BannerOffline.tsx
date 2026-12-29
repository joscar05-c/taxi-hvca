import { useEffect, useRef, useState } from 'react';
import { Platform, StyleSheet, Text, View } from 'react-native';
import * as Network from 'expo-network';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icono } from './Icono';
import { colores, radios, sombras } from './theme';

/**
 * Indicador flotante global de conectividad en campo.
 * Detecta cortes de señal móvil/Wi-Fi (frecuentes en zonas altas de Huancavelica)
 * y notifica automáticamente al restablecer la conexión.
 */
export function BannerOffline() {
  const insets = useSafeAreaInsets();
  const [sinConexion, setSinConexion] = useState(false);
  const [recuperoReciente, setRecuperoReciente] = useState(false);
  const estuvoSinConexionRef = useRef(false);

  useEffect(() => {
    if (Platform.OS === 'web') return;

    let activo = true;
    let timerRecupero: ReturnType<typeof setTimeout> | null = null;

    const aplicarEstado = (state: Network.NetworkState) => {
      if (!activo) return;
      const conectado =
        state.isConnected !== false && state.isInternetReachable !== false;

      if (!conectado) {
        estuvoSinConexionRef.current = true;
        setSinConexion(true);
        setRecuperoReciente(false);
      } else {
        setSinConexion(false);
        if (estuvoSinConexionRef.current) {
          estuvoSinConexionRef.current = false;
          setRecuperoReciente(true);
          if (timerRecupero) clearTimeout(timerRecupero);
          timerRecupero = setTimeout(() => {
            if (activo) setRecuperoReciente(false);
          }, 3000);
        }
      }
    };

    void Network.getNetworkStateAsync()
      .then(aplicarEstado)
      .catch(() => undefined);

    const sub = Network.addNetworkStateListener(aplicarEstado);

    return () => {
      activo = false;
      if (timerRecupero) clearTimeout(timerRecupero);
      sub.remove();
    };
  }, []);

  if (!sinConexion && !recuperoReciente) {
    return null;
  }

  return (
    <View
      pointerEvents="none"
      style={[
        styles.wrapper,
        { top: Math.max(insets.top, 8) + 4 },
      ]}
    >
      <View
        style={[
          styles.banner,
          sombras.media,
          sinConexion ? styles.bannerOffline : styles.bannerOnline,
        ]}
      >
        <Icono
          nombre={sinConexion ? 'wifiOff' : 'checkCirculo'}
          size={15}
          color="#FFFFFF"
        />
        <Text style={styles.texto}>
          {sinConexion
            ? 'Sin conexión a internet · Reconectando...'
            : 'Conexión restablecida · Datos sincronizados'}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    position: 'absolute',
    left: 16,
    right: 16,
    zIndex: 999,
    alignItems: 'center',
  },
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: radios.pill,
  },
  bannerOffline: {
    backgroundColor: '#B91C1C',
  },
  bannerOnline: {
    backgroundColor: colores.exitoOscuro,
  },
  texto: {
    fontSize: 12,
    fontWeight: '800',
    color: '#FFFFFF',
  },
});
