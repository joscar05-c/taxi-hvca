import { Linking, Platform, Pressable, StyleSheet, Text, View } from 'react-native';

import { useDialog } from './HakuFeedbackProvider';
import { Icono } from './Icono';
import { colores, radios, sombras } from './theme';

export interface TarjetaCambioAppProps {
  /** Aplicación hacia la que se redirige al usuario. */
  destino: 'conductor' | 'pasajero';
  /** URL personalizada de descarga/tienda cuando la app esté publicada (opcional). */
  urlTienda?: string;
}

const CONFIG_DESTINO = {
  conductor: {
    scheme: 'app-conductor://',
    packageAndroid: 'com.joscar03.dev.appconductor',
    nombreApp: 'Haku Ride Conductor',
    badge: 'MODO CONDUCTOR',
    titulo: '¿Manejas taxi en Huancavelica?',
    descripcion:
      'Ingresa con tu misma cuenta en Haku Ride Conductor (tu teléfono verificado se conserva) y completa tus documentos para recibir carreras.',
    cta: 'Abrir Haku Ride Conductor',
    icono: 'volante' as const,
  },
  pasajero: {
    scheme: 'app-pasajero://',
    packageAndroid: 'com.joscar03.dev.apppasajero',
    nombreApp: 'Haku Ride',
    badge: 'MODO PASAJERO',
    titulo: '¿Necesitas pedir un taxi?',
    descripcion:
      'Usa tu misma cuenta en Haku Ride Pasajero para solicitar un viaje cuando no estés conduciendo.',
    cta: 'Abrir Haku Ride Pasajero',
    icono: 'mapa' as const,
  },
};

/**
 * Tarjeta puente entre Haku Ride Pasajero y Haku Ride Conductor con estética oficial y diálogo propio.
 */
export function TarjetaCambioApp({ destino, urlTienda }: TarjetaCambioAppProps) {
  const dialog = useDialog();
  const cfg = CONFIG_DESTINO[destino];
  const haciaConductor = destino === 'conductor';

  async function abrirOtraApp() {
    try {
      await Linking.openURL(cfg.scheme);
      return;
    } catch {
      // No está instalada; continuamos al diálogo propio de Haku Ride
    }

    const enlaceTienda =
      urlTienda?.trim() ||
      (Platform.OS === 'android'
        ? `https://play.google.com/store/apps/details?id=${cfg.packageAndroid}`
        : '');

    if (urlTienda?.trim()) {
      try {
        await Linking.openURL(urlTienda.trim());
        return;
      } catch {
        // Fallback al diálogo informativo propio
      }
    }

    dialog.mostrar({
      tipo: 'info',
      icono: cfg.icono,
      titulo: cfg.nombreApp,
      mensaje: `Aún no tienes instalada ${cfg.nombreApp} en este dispositivo. Cuando esté publicada en la tienda podrás descargarla desde aquí.`,
      botones: enlaceTienda
        ? [
            { texto: 'Cerrar', variante: 'secundario' },
            {
              texto: 'Ver en tienda',
              variante: 'primario',
              onPress: () => {
                void Linking.openURL(enlaceTienda).catch(() => undefined);
              },
            },
          ]
        : [{ texto: 'Entendido', variante: 'primario' }],
    });
  }

  return (
    <Pressable
      onPress={() => void abrirOtraApp()}
      style={({ pressed }) => [
        styles.card,
        haciaConductor ? styles.cardConductor : styles.cardPasajero,
        sombras.suave,
        pressed && styles.presionado,
      ]}
      accessibilityRole="button"
      accessibilityLabel={cfg.cta}
    >
      <View style={styles.filaSuperior}>
        <View
          style={[
            styles.emblema,
            haciaConductor ? styles.emblemaConductor : styles.emblemaPasajero,
          ]}
        >
          <Icono
            nombre={cfg.icono}
            size={22}
            color={haciaConductor ? colores.acento : colores.secundario}
            activo
          />
        </View>

        <View style={styles.contenido}>
          <View
            style={[
              styles.badge,
              haciaConductor ? styles.badgeConductor : styles.badgePasajero,
            ]}
          >
            <Text
              style={[
                styles.textoBadge,
                haciaConductor ? styles.textoBadgeConductor : styles.textoBadgePasajero,
              ]}
            >
              {cfg.badge}
            </Text>
          </View>
          <Text style={styles.titulo}>{cfg.titulo}</Text>
          <Text style={styles.descripcion}>{cfg.descripcion}</Text>
        </View>
      </View>

      <View
        style={[
          styles.barraCta,
          haciaConductor ? styles.barraCtaConductor : styles.barraCtaPasajero,
        ]}
      >
        <Text
          style={[
            styles.textoCta,
            haciaConductor ? styles.textoCtaConductor : styles.textoCtaPasajero,
          ]}
        >
          {cfg.cta}
        </Text>
        <Icono
          nombre="flechaDerecha"
          size={16}
          color={haciaConductor ? '#FFFFFF' : colores.secundario}
        />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: radios.lg,
    padding: 16,
    borderWidth: 1,
    marginTop: 4,
    marginBottom: 4,
    backgroundColor: colores.fondo,
  },
  cardConductor: {
    borderColor: colores.secundarioBorde,
  },
  cardPasajero: {
    borderColor: colores.primarioBorde,
  },
  presionado: {
    opacity: 0.92,
    transform: [{ scale: 0.99 }],
  },
  filaSuperior: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
  },
  emblema: {
    width: 44,
    height: 44,
    borderRadius: radios.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emblemaConductor: {
    backgroundColor: colores.secundario,
  },
  emblemaPasajero: {
    backgroundColor: colores.primario,
  },
  contenido: {
    flex: 1,
  },
  badge: {
    alignSelf: 'flex-start',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: radios.sm - 2,
    borderWidth: 1,
    marginBottom: 5,
  },
  badgeConductor: {
    backgroundColor: colores.acentoSuave,
    borderColor: colores.acentoBorde,
  },
  badgePasajero: {
    backgroundColor: colores.primarioSuave,
    borderColor: colores.primarioBorde,
  },
  textoBadge: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  textoBadgeConductor: {
    color: colores.acentoOscuro,
  },
  textoBadgePasajero: {
    color: colores.secundario,
  },
  titulo: {
    fontSize: 15,
    fontWeight: '800',
    color: colores.texto,
  },
  descripcion: {
    fontSize: 12,
    color: colores.textoSuave,
    marginTop: 3,
    lineHeight: 17,
  },
  barraCta: {
    marginTop: 12,
    borderRadius: radios.md,
    paddingVertical: 11,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  barraCtaConductor: {
    backgroundColor: colores.secundario,
  },
  barraCtaPasajero: {
    backgroundColor: colores.primario,
  },
  textoCta: {
    fontSize: 13,
    fontWeight: '800',
  },
  textoCtaConductor: {
    color: '#FFFFFF',
  },
  textoCtaPasajero: {
    color: colores.secundario,
  },
});
