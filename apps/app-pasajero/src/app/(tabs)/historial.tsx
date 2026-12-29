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

type TabFiltro = 'en_curso' | 'completado' | 'cancelada';

const ESTADOS_ACTIVOS = new Set([
  'buscando',
  'aceptado',
  'en_camino_origen',
  'en_punto_recojo',
  'en_curso',
]);

export default function PantallaHistorialPasajero() {
  const insets = useSafeAreaInsets();
  const { session } = useAuthStore();
  const toast = useToast();
  const [viajes, setViajes] = useState<SolicitudViaje[]>([]);
  const [cargando, setCargando] = useState(true);
  const [calificandoId, setCalificandoId] = useState<string | null>(null);
  const [filtro, setFiltro] = useState<TabFiltro>('completado');

  const userId = session?.user?.id;

  useEffect(() => {
    if (!userId) return;
    setCargando(true);
    return viajesRepository.suscribirHistorialViajes(
      userId,
      'pasajero',
      (lista) => {
        setViajes(lista);
        setCargando(false);
      },
      () => {
        setCargando(false);
      },
    );
  }, [userId]);

  const viajesFiltrados = useMemo(() => {
    if (filtro === 'en_curso') {
      return viajes.filter((v) => ESTADOS_ACTIVOS.has(v.estado));
    }
    return viajes.filter((v) => v.estado === filtro);
  }, [viajes, filtro]);

  if (!session) {
    return <Redirect href="/login" />;
  }

  async function calificarDesdeHistorial(viaje: SolicitudViaje, estrellas: number) {
    if (!userId || !viaje.conductor_id) return;
    setCalificandoId(viaje.id);
    try {
      await viajesRepository.calificarViaje({
        solicitudId: viaje.id,
        evaluadorId: userId,
        evaluadoId: viaje.conductor_id,
        rolEvaluador: 'pasajero',
        estrellas,
      });
      toast.exito(
        'Calificación enviada',
        `Calificaste este viaje con ${estrellas} de 5 estrellas.`,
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

  const tabs: Array<{ id: TabFiltro; label: string }> = [
    { id: 'en_curso', label: 'En curso' },
    { id: 'completado', label: 'Completados' },
    { id: 'cancelada', label: 'Cancelados' },
  ];

  return (
    <View style={styles.contenedor}>
      <CabeceraPantallaStitch titulo="Mis viajes" rol="pasajero">
        <View style={styles.segmentadoWrap}>
          {tabs.map((tab) => {
            const activo = filtro === tab.id;
            return (
              <Pressable
                key={tab.id}
                onPress={() => setFiltro(tab.id)}
                style={[styles.segmentoBtn, activo && styles.segmentoBtnActivo]}
              >
                <Text
                  style={[
                    styles.segmentoTexto,
                    activo && styles.segmentoTextoActivo,
                  ]}
                >
                  {tab.label}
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
      ) : viajesFiltrados.length === 0 ? (
        <View style={styles.centrado}>
          <View style={styles.circuloVacio}>
            <Icono nombre="taxi" size={30} color={colores.primario} />
          </View>
          <Text style={styles.tituloVacio}>Sin viajes en esta sección</Text>
          <Text style={styles.textoVacio}>
            Tus recorridos por Huancavelica aparecerán aquí automáticamente.
          </Text>
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={[
            styles.lista,
            { paddingBottom: Math.max(insets.bottom, 24) },
          ]}
          showsVerticalScrollIndicator={false}
        >
          {viajesFiltrados.map((v) => {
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
                  <Text style={styles.precio}>
                    S/ {Number(precioMostrado).toFixed(2)}
                  </Text>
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
                  <View style={styles.filaMetaIzq}>
                    <BadgeMetodoPago metodo={v.metodo_pago} compacto />
                    {v.distancia_km ? (
                      <Text style={styles.distancia}>
                        {v.distancia_km.toFixed(1)} km
                      </Text>
                    ) : null}
                  </View>

                  {v.estado === 'completado' && v.conductor_id ? (
                    v.calificacion_conductor ? (
                      <View style={styles.pillRating}>
                        <Icono
                          nombre="estrella"
                          size={12}
                          color={colores.acentoOscuro}
                          relleno
                        />
                        <Text style={styles.textoRating}>
                          {Number(v.calificacion_conductor).toFixed(1)}
                        </Text>
                      </View>
                    ) : (
                      <View style={styles.estrellas}>
                        {[1, 2, 3, 4, 5].map((n) => (
                          <Pressable
                            key={n}
                            disabled={calificandoId === v.id}
                            onPress={() => void calificarDesdeHistorial(v, n)}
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
          })}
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
    fontSize: 12,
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
  circuloVacio: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: colores.primarioSuave,
    borderWidth: 1,
    borderColor: colores.borde,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  tituloVacio: {
    fontSize: 16,
    fontWeight: '800',
    color: colores.texto,
    marginBottom: 4,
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
  filaMetaIzq: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  distancia: {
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
