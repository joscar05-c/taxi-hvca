import { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Redirect } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';

import {
  CabeceraPantallaStitch,
  Icono,
  colores,
  obtenerInfoMetodoPago,
  radios,
  sombras,
  useAuthStore,
  useMetodoPagoPreferido,
  useToast,
  viajesRepository,
  type MetodoPago,
  type NombreIcono,
  type SolicitudViaje,
} from '@hvca/shared';

const METODOS_DISPONIBLES: Array<{
  id: MetodoPago;
  titulo: string;
  subtitulo: string;
  icono: NombreIcono;
  bgIcono: string;
  colorIcono: string;
}> = [
  {
    id: 'yape',
    titulo: 'Yape',
    subtitulo: 'Transferencia rápida directa al conductor',
    icono: 'billetera',
    bgIcono: colores.primario,
    colorIcono: '#FFFFFF',
  },
  {
    id: 'efectivo',
    titulo: 'Efectivo',
    subtitulo: 'Pago directo en mano al llegar',
    icono: 'billete',
    bgIcono: colores.acentoSuave,
    colorIcono: colores.texto,
  },
  {
    id: 'plin',
    titulo: 'Plin',
    subtitulo: 'Transferencia inmediata interbancaria',
    icono: 'billetera',
    bgIcono: colores.primarioSuave,
    colorIcono: colores.primario,
  },
];

export default function PantallaPagosPasajero() {
  const insets = useSafeAreaInsets();
  const { session, perfil } = useAuthStore();
  const toast = useToast();
  const { metodoPreferido, cambiarMetodoPreferido } = useMetodoPagoPreferido();
  const [viajes, setViajes] = useState<SolicitudViaje[]>([]);

  const userId = session?.user?.id;

  useEffect(() => {
    if (!userId) return;
    return viajesRepository.suscribirHistorialViajes(userId, 'pasajero', setViajes);
  }, [userId]);

  const resumenMes = useMemo(() => {
    const ahora = new Date();
    const mesActual = ahora.getMonth();
    const anioActual = ahora.getFullYear();

    const completados = viajes.filter((v) => v.estado === 'completado');
    const delMes = completados.filter((v) => {
      const f = new Date(v.created_at);
      return f.getMonth() === mesActual && f.getFullYear() === anioActual;
    });
    const totalMes = delMes.reduce(
      (acc, v) => acc + Number(v.precio_final ?? v.precio_inicial ?? 0),
      0,
    );
    return {
      totalMes,
      viajesMes: delMes.length,
      totalHistorico: completados.length,
    };
  }, [viajes]);

  if (!session) {
    return <Redirect href="/login" />;
  }

  const infoPrincipal = obtenerInfoMetodoPago(metodoPreferido);

  async function seleccionarMetodo(metodo: MetodoPago) {
    await cambiarMetodoPreferido(metodo);
    toast.exito(
      'Método predeterminado',
      `${obtenerInfoMetodoPago(metodo).etiqueta} se seleccionará automáticamente en tus próximos viajes.`,
    );
  }

  return (
    <View style={styles.pantalla}>
      <CabeceraPantallaStitch titulo="Pagos" rol="pasajero" />

      <ScrollView
        contentContainerStyle={[
          styles.contenido,
          { paddingBottom: Math.max(insets.bottom, 20) + 16 },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {/* Hero morado fiel a Stitch */}
        <View style={[styles.heroMorado, sombras.media]}>
          <View style={styles.montanasHero} pointerEvents="none">
            <Svg width="100%" height={54} viewBox="0 0 360 54" preserveAspectRatio="none">
              <Path
                d="M0 54 L0 32 L78 14 L152 36 L246 8 L320 30 L360 18 L360 54 Z"
                fill="#5B21B6"
                opacity={0.7}
              />
            </Svg>
          </View>

          <View style={styles.filaHeroTop}>
            <Text style={styles.labelHero}>Resumen mensual Haku Ride</Text>
            <View style={styles.badgePrincipal}>
              <Text style={styles.textoBadgePrincipal}>
                Principal: {infoPrincipal.etiqueta}
              </Text>
            </View>
          </View>

          <Text style={styles.montoHero}>S/ {resumenMes.totalMes.toFixed(2)}</Text>

          <View style={styles.filaHeroPie}>
            <Text style={styles.subHero}>
              {resumenMes.viajesMes}{' '}
              {resumenMes.viajesMes === 1 ? 'viaje este mes' : 'viajes este mes'} · Pago directo 0% recargo
            </Text>
          </View>
        </View>

        <Text style={styles.tituloSeccion}>Métodos de pago</Text>

        <View style={styles.listaMetodos}>
          {METODOS_DISPONIBLES.map((item) => {
            const activo = metodoPreferido === item.id;
            const detalle =
              item.id === 'yape' && perfil?.telefono
                ? `${perfil.telefono} · ${item.subtitulo}`
                : item.subtitulo;
            return (
              <Pressable
                key={item.id}
                onPress={() => void seleccionarMetodo(item.id)}
                style={({ pressed }) => [
                  styles.cardMetodo,
                  activo && styles.cardMetodoActivo,
                  sombras.suave,
                  pressed && { opacity: 0.9 },
                ]}
                accessibilityRole="radio"
                accessibilityState={{ selected: activo }}
              >
                <View
                  style={[styles.iconoMetodo, { backgroundColor: item.bgIcono }]}
                >
                  <Icono nombre={item.icono} size={20} color={item.colorIcono} />
                </View>

                <View style={{ flex: 1 }}>
                  <Text style={styles.tituloMetodo}>{item.titulo}</Text>
                  <Text style={styles.subMetodo} numberOfLines={1}>
                    {detalle}
                  </Text>
                </View>

                <View style={[styles.radio, activo && styles.radioActivo]}>
                  {activo ? (
                    <Icono nombre="check" size={14} color={colores.primario} />
                  ) : null}
                </View>
              </Pressable>
            );
          })}
        </View>

        <View style={styles.notaInfo}>
          <Icono nombre="escudo" size={16} color={colores.primario} />
          <Text style={styles.textoNotaInfo}>
            En Haku Ride acuerdas el precio antes de abordar y pagas directamente al conductor al finalizar tu viaje, sin comisiones ocultas ni recargos bancarios.
          </Text>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  pantalla: {
    flex: 1,
    backgroundColor: colores.superficie,
  },
  contenido: {
    padding: 18,
  },
  heroMorado: {
    backgroundColor: colores.primario,
    borderRadius: radios.xl,
    padding: 20,
    overflow: 'hidden',
    position: 'relative',
    marginBottom: 24,
  },
  montanasHero: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: 54,
  },
  filaHeroTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  labelHero: {
    fontSize: 13,
    fontWeight: '700',
    color: 'rgba(255,255,255,0.9)',
  },
  badgePrincipal: {
    backgroundColor: colores.acento,
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: radios.pill,
  },
  textoBadgePrincipal: {
    fontSize: 11,
    fontWeight: '900',
    color: colores.texto,
  },
  montoHero: {
    fontSize: 34,
    fontWeight: '900',
    fontStyle: 'italic',
    color: '#FFFFFF',
    marginTop: 12,
    letterSpacing: -0.6,
  },
  filaHeroPie: {
    marginTop: 6,
  },
  subHero: {
    fontSize: 12,
    fontWeight: '600',
    color: 'rgba(255,255,255,0.85)',
  },
  tituloSeccion: {
    fontSize: 19,
    fontWeight: '900',
    fontStyle: 'italic',
    color: colores.texto,
    marginBottom: 14,
  },
  listaMetodos: {
    gap: 12,
  },
  cardMetodo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    backgroundColor: colores.fondo,
    borderRadius: radios.lg,
    padding: 15,
    borderWidth: 1.4,
    borderColor: colores.borde,
  },
  cardMetodoActivo: {
    borderWidth: 2,
    borderColor: colores.primario,
  },
  iconoMetodo: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tituloMetodo: {
    fontSize: 15,
    fontWeight: '800',
    color: colores.texto,
  },
  subMetodo: {
    fontSize: 12,
    color: colores.textoSuave,
    marginTop: 2,
  },
  radio: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 1.6,
    borderColor: colores.borde,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioActivo: {
    borderColor: colores.primario,
    backgroundColor: colores.primarioSuave,
  },
  notaInfo: {
    marginTop: 20,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    backgroundColor: colores.primarioSuave,
    borderRadius: radios.lg,
    borderWidth: 1,
    borderColor: colores.borde,
    padding: 14,
  },
  textoNotaInfo: {
    flex: 1,
    fontSize: 12,
    lineHeight: 18,
    color: colores.textoSecundario,
  },
});
