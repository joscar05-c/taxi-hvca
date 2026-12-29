import { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Redirect } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  BadgeMetodoPago,
  CabeceraPantallaStitch,
  Icono,
  colores,
  formatearReferenciaHuancavelica,
  radios,
  sombras,
  useAuthStore,
  useToast,
  viajesRepository,
  type SolicitudViaje,
} from '@hvca/shared';

type TabViajes = 'hoy' | 'historial';

function esHoy(iso: string): boolean {
  const f = new Date(iso);
  const ahora = new Date();
  return (
    f.getFullYear() === ahora.getFullYear() &&
    f.getMonth() === ahora.getMonth() &&
    f.getDate() === ahora.getDate()
  );
}

export default function PantallaViajesConductor() {
  const insets = useSafeAreaInsets();
  const { session } = useAuthStore();
  const toast = useToast();
  const [viajes, setViajes] = useState<SolicitudViaje[]>([]);
  const [cargando, setCargando] = useState(true);
  const [calificandoId, setCalificandoId] = useState<string | null>(null);
  const [tab, setTab] = useState<TabViajes>('hoy');

  const userId = session?.user?.id;

  useEffect(() => {
    if (!userId) return;
    setCargando(true);
    return viajesRepository.suscribirHistorialViajes(
      userId,
      'conductor',
      (lista) => {
        setViajes(lista);
        setCargando(false);
      },
      () => {
        setCargando(false);
      },
    );
  }, [userId]);

  const resumenHoy = useMemo(() => {
    const completadosHoy = viajes.filter(
      (v) => v.estado === 'completado' && esHoy(v.created_at),
    );
    const totalHoy = completadosHoy.reduce(
      (acc, v) => acc + Number(v.precio_final ?? v.precio_inicial ?? 0),
      0,
    );
    return {
      cantidad: completadosHoy.length,
      total: totalHoy,
    };
  }, [viajes]);

  const viajesMostrados = useMemo(() => {
    if (tab === 'hoy') {
      return viajes.filter((v) => esHoy(v.created_at));
    }
    return viajes;
  }, [viajes, tab]);

  if (!session) {
    return <Redirect href="/login" />;
  }

  async function calificarPasajeroDesdeHistorial(
    viaje: SolicitudViaje,
    estrellas: number,
  ) {
    if (!userId) return;
    setCalificandoId(viaje.id);
    try {
      await viajesRepository.calificarViaje({
        solicitudId: viaje.id,
        evaluadorId: userId,
        evaluadoId: viaje.pasajero_id,
        rolEvaluador: 'conductor',
        estrellas,
      });
      toast.exito(
        'Calificación enviada',
        `Calificaste al pasajero con ${estrellas} de 5 estrellas.`,
      );
    } catch (e) {
      toast.error(
        'No se pudo calificar',
        e instanceof Error ? e.message : 'No se pudo registrar la calificación.',
      );
    } finally {
      setCalificandoId(null);
    }
  }

  return (
    <View style={styles.contenedor}>
      <CabeceraPantallaStitch titulo="Viajes" rol="conductor">
        <View style={styles.segmentadoWrap}>
          {(
            [
              { id: 'hoy', label: 'Hoy' },
              { id: 'historial', label: 'Historial' },
            ] as const
          ).map((op) => {
            const activo = tab === op.id;
            return (
              <Pressable
                key={op.id}
                onPress={() => setTab(op.id)}
                style={[styles.segmentoBtn, activo && styles.segmentoBtnActivo]}
              >
                <Text
                  style={[
                    styles.segmentoTexto,
                    activo && styles.segmentoTextoActivo,
                  ]}
                >
                  {op.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </CabeceraPantallaStitch>

      {cargando ? (
        <View style={styles.centrado}>
          <ActivityIndicator size="large" color={colores.primario} />
          <Text style={styles.textoVacio}>Cargando tus viajes...</Text>
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={[
            styles.lista,
            { paddingBottom: Math.max(insets.bottom, 24) },
          ]}
          showsVerticalScrollIndicator={false}
        >
          {/* Barra resumen del día fiel a Stitch */}
          <View style={[styles.barraResumenHoy, sombras.suave]}>
            <Text style={styles.textoResumenHoy}>
              {resumenHoy.cantidad}{' '}
              {resumenHoy.cantidad === 1
                ? 'viaje completado hoy'
                : 'viajes completados hoy'}
            </Text>
            <Text style={styles.montoResumenHoy}>
              S/ {resumenHoy.total.toFixed(2)}
            </Text>
          </View>

          {viajesMostrados.length === 0 ? (
            <View style={styles.centradoVacio}>
              <View style={styles.circuloVacio}>
                <Icono nombre="taxi" size={28} color={colores.primario} />
              </View>
              <Text style={styles.tituloVacio}>
                {tab === 'hoy'
                  ? 'Aún no registras viajes hoy'
                  : 'Aún no tienes viajes en tu historial'}
              </Text>
              <Text style={styles.textoVacio}>
                Conéctate en Inicio para recibir solicitudes cercanas en Huancavelica.
              </Text>
            </View>
          ) : (
            viajesMostrados.map((v) => {
              const origenTxt =
                v.origen_direccion ??
                formatearReferenciaHuancavelica({
                  latitude: v.origen_lat,
                  longitude: v.origen_lng,
                });
              const destinoTxt =
                v.destino_direccion ??
                formatearReferenciaHuancavelica({
                  latitude: v.destino_lat,
                  longitude: v.destino_lng,
                });
              const precioMostrado = v.precio_final ?? v.precio_inicial;

              return (
                <View key={v.id} style={[styles.tarjeta, sombras.suave]}>
                  <View style={styles.filaTop}>
                    <Text style={styles.fecha}>
                      {new Date(v.created_at).toLocaleString('es-PE', {
                        day: '2-digit',
                        month: 'short',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </Text>
                    <View style={styles.filaPrecioPago}>
                      <BadgeMetodoPago metodo={v.metodo_pago} compacto />
                      <Text style={styles.precio}>
                        S/ {Number(precioMostrado).toFixed(2)}
                      </Text>
                    </View>
                  </View>

                  <View style={styles.filaRuta}>
                    <View style={styles.pinAmarillo}>
                      <Icono nombre="mapa" size={16} color={colores.texto} />
                    </View>
                    <Text style={styles.textoRuta} numberOfLines={2}>
                      {origenTxt} → {destinoTxt}
                    </Text>
                  </View>

                  <View style={styles.filaPie}>
                    <Text style={styles.estadoTexto}>
                      {v.estado === 'completado'
                        ? v.distancia_km
                          ? `Completado · ${v.distancia_km.toFixed(1)} km`
                          : 'Completado'
                        : v.estado === 'cancelada'
                          ? 'Cancelado'
                          : 'En progreso'}
                    </Text>

                    {v.estado === 'completado' ? (
                      v.calificacion_pasajero ? (
                        <View style={styles.pillRating}>
                          <Icono
                            nombre="estrella"
                            size={12}
                            color={colores.acentoOscuro}
                            relleno
                          />
                          <Text style={styles.textoRating}>
                            {Number(v.calificacion_pasajero).toFixed(1)}
                          </Text>
                        </View>
                      ) : (
                        <View style={styles.estrellas}>
                          {[1, 2, 3, 4, 5].map((n) => (
                            <Pressable
                              key={n}
                              disabled={calificandoId === v.id}
                              onPress={() =>
                                void calificarPasajeroDesdeHistorial(v, n)
                              }
                              style={styles.botonEstrella}
                              accessibilityLabel={`Calificar con ${n} estrellas`}
                            >
                              <Icono
                                nombre="estrella"
                                size={17}
                                color={colores.acento}
                                relleno
                              />
                            </Pressable>
                          ))}
                        </View>
                      )
                    ) : null}
                  </View>
                </View>
              );
            })
          )}
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  contenedor: {
    flex: 1,
    backgroundColor: colores.superficie,
  },
  segmentadoWrap: {
    flexDirection: 'row',
    backgroundColor: colores.primarioSuave,
    borderRadius: radios.pill,
    padding: 4,
    borderWidth: 1,
    borderColor: colores.borde,
  },
  segmentoBtn: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: radios.pill,
    alignItems: 'center',
  },
  segmentoBtnActivo: {
    backgroundColor: colores.primario,
  },
  segmentoTexto: {
    fontSize: 13,
    fontWeight: '700',
    color: colores.textoSecundario,
  },
  segmentoTextoActivo: {
    color: '#FFFFFF',
    fontWeight: '800',
  },
  centrado: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 32,
  },
  centradoVacio: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 48,
    paddingHorizontal: 20,
  },
  circuloVacio: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: colores.primarioSuave,
    borderWidth: 1,
    borderColor: colores.borde,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  tituloVacio: {
    fontSize: 16,
    fontWeight: '800',
    color: colores.texto,
    textAlign: 'center',
  },
  textoVacio: {
    fontSize: 13,
    color: colores.textoSuave,
    textAlign: 'center',
    marginTop: 4,
    lineHeight: 19,
  },
  lista: {
    padding: 18,
    gap: 14,
  },
  barraResumenHoy: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colores.fondo,
    borderRadius: radios.lg,
    borderWidth: 1,
    borderColor: colores.borde,
    paddingHorizontal: 16,
    paddingVertical: 13,
  },
  textoResumenHoy: {
    fontSize: 13,
    fontWeight: '700',
    color: colores.textoSecundario,
  },
  montoResumenHoy: {
    fontSize: 18,
    fontWeight: '900',
    fontStyle: 'italic',
    color: colores.primario,
  },
  tarjeta: {
    backgroundColor: colores.fondo,
    borderRadius: radios.xl - 2,
    padding: 16,
    borderWidth: 1,
    borderColor: colores.borde,
  },
  filaTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  fecha: {
    fontSize: 12,
    fontWeight: '600',
    color: colores.textoSuave,
  },
  filaPrecioPago: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  precio: {
    fontSize: 19,
    fontWeight: '900',
    fontStyle: 'italic',
    color: colores.primario,
  },
  filaRuta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 14,
  },
  pinAmarillo: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: colores.acento,
    alignItems: 'center',
    justifyContent: 'center',
  },
  textoRuta: {
    flex: 1,
    fontSize: 14,
    fontWeight: '800',
    color: colores.texto,
    lineHeight: 20,
  },
  filaPie: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colores.borde,
  },
  estadoTexto: {
    fontSize: 12,
    fontWeight: '600',
    color: colores.textoSuave,
  },
  pillRating: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colores.acentoSuave,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: radios.pill,
  },
  textoRating: {
    fontSize: 12,
    fontWeight: '800',
    color: colores.texto,
  },
  estrellas: {
    flexDirection: 'row',
    gap: 4,
  },
  botonEstrella: {
    padding: 2,
  },
});
