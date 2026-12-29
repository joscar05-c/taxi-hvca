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
  Icono,
  RutaVisual,
  billeteraRepository,
  colores,
  formatearReferenciaHuancavelica,
  radios,
  sombras,
  useAuthStore,
  useToast,
  viajesRepository,
  type MovimientoBilletera,
  type SolicitudEstado,
  type SolicitudViaje,
} from '@hvca/shared';

type FiltroHistorial = 'todos' | 'completado' | 'cancelada';

function etiquetaEstado(estado: SolicitudEstado): { texto: string; bg: string; fg: string } {
  switch (estado) {
    case 'completado':
      return { texto: 'Completado', bg: colores.exitoSuave, fg: colores.exitoOscuro };
    case 'cancelada':
      return { texto: 'Cancelado', bg: colores.peligroSuave, fg: colores.peligroOscuro };
    case 'buscando':
      return { texto: 'Buscando', bg: colores.primarioSuave, fg: colores.secundario };
    case 'aceptado':
    case 'en_camino_origen':
    case 'en_punto_recojo':
    case 'en_curso':
      return { texto: 'En progreso', bg: colores.acentoSuave, fg: colores.acentoOscuro };
  }
}

export default function PantallaHistorialConductor() {
  const insets = useSafeAreaInsets();
  const { session, perfil } = useAuthStore();
  const toast = useToast();
  const [viajes, setViajes] = useState<SolicitudViaje[]>([]);
  const [movimientos, setMovimientos] = useState<MovimientoBilletera[]>([]);
  const [mostrarMovimientos, setMostrarMovimientos] = useState(false);
  const [cargando, setCargando] = useState(true);
  const [calificandoId, setCalificandoId] = useState<string | null>(null);
  const [filtro, setFiltro] = useState<FiltroHistorial>('todos');

  const userId = session?.user?.id;

  useEffect(() => {
    if (!userId) return;
    setCargando(true);
    const unsubViajes = viajesRepository.suscribirHistorialViajes(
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
    const unsubMovs = billeteraRepository.suscribirMovimientosConductor(
      userId,
      setMovimientos,
    );
    return () => {
      unsubViajes();
      unsubMovs();
    };
  }, [userId]);

  const saldoComisiones =
    typeof perfil?.saldo_comisiones === 'number' ? perfil.saldo_comisiones : 0;

  const resumen = useMemo(() => {
    const completados = viajes.filter((v) => v.estado === 'completado');
    const cancelados = viajes.filter((v) => v.estado === 'cancelada');
    const ingresos = completados.reduce(
      (acc, v) => acc + Number(v.precio_final ?? v.precio_inicial ?? 0),
      0,
    );
    return {
      totalTodos: viajes.length,
      totalCompletados: completados.length,
      totalCancelados: cancelados.length,
      totalIngresos: ingresos,
    };
  }, [viajes]);

  const viajesFiltrados = useMemo(() => {
    if (filtro === 'todos') return viajes;
    return viajes.filter((v) => v.estado === filtro);
  }, [viajes, filtro]);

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

  const opcionesFiltro: Array<{ id: FiltroHistorial; label: string; count: number }> = [
    { id: 'todos', label: 'Todos', count: resumen.totalTodos },
    { id: 'completado', label: 'Completados', count: resumen.totalCompletados },
    { id: 'cancelada', label: 'Cancelados', count: resumen.totalCancelados },
  ];

  return (
    <View style={styles.contenedor}>
      <View
        style={[
          styles.cabecera,
          { paddingTop: Math.max(insets.top, 16) + 4 },
        ]}
      >
        <Text style={styles.titulo}>Mis Viajes e Ingresos</Text>
        <Text style={styles.subtitulo}>
          Resumen en tiempo real de tus carreras en Haku Ride
        </Text>

        <View style={styles.filaResumen}>
          <View style={styles.cardResumen}>
            <Text style={styles.valorResumen}>{resumen.totalCompletados}</Text>
            <Text style={styles.etiquetaResumen}>Viajes Completados</Text>
          </View>
          <View style={[styles.cardResumen, styles.cardIngresos]}>
            <Text style={[styles.valorResumen, { color: colores.acento }]}>
              S/ {resumen.totalIngresos.toFixed(2)}
            </Text>
            <Text style={styles.etiquetaResumen}>Ingresos Totales</Text>
          </View>
        </View>

        {/* Tarjeta de Billetera de Comisiones */}
        <Pressable
          onPress={() => setMostrarMovimientos((prev) => !prev)}
          style={styles.cardBilletera}
        >
          <View style={styles.filaBilleteraTop}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Icono nombre="billetera" size={16} color={colores.acento} />
              <Text style={styles.tituloBilletera}>Billetera de Comisiones</Text>
            </View>
            <Text
              style={[
                styles.valorBilletera,
                saldoComisiones < 0 && styles.valorBilleteraDeuda,
              ]}
            >
              S/ {saldoComisiones.toFixed(2)}
            </Text>
          </View>
          <Text style={styles.subtituloBilletera}>
            {saldoComisiones < 0
              ? `Saldo por liquidar · Recarga vía Yape/Plin con Haku Ride Admin (${movimientos.length} mov.)`
              : `Saldo disponible a favor · Toca para ${mostrarMovimientos ? 'ocultar' : 'ver'} movimientos (${movimientos.length})`}
          </Text>

          {mostrarMovimientos ? (
            <View style={styles.listaMovimientos}>
              {movimientos.length === 0 ? (
                <Text style={styles.textoMovVacio}>
                  Aún no hay movimientos de comisiones o recargas.
                </Text>
              ) : (
                movimientos.slice(0, 8).map((mov) => (
                  <View key={mov.id} style={styles.filaMovimiento}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.descMovimiento} numberOfLines={1}>
                        {mov.descripcion}
                      </Text>
                      <Text style={styles.fechaMovimiento}>
                        {new Date(mov.created_at).toLocaleString('es-PE', {
                          day: '2-digit',
                          month: '2-digit',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </Text>
                    </View>
                    <Text
                      style={[
                        styles.montoMovimiento,
                        mov.monto >= 0
                          ? styles.montoPositivo
                          : styles.montoNegativo,
                      ]}
                    >
                      {mov.monto >= 0 ? '+' : ''}S/ {mov.monto.toFixed(2)}
                    </Text>
                  </View>
                ))
              )}
            </View>
          ) : null}
        </Pressable>

        <View style={styles.filaFiltros}>
          {opcionesFiltro.map((op) => {
            const activo = filtro === op.id;
            return (
              <Pressable
                key={op.id}
                onPress={() => setFiltro(op.id)}
                style={[styles.chipFiltro, activo && styles.chipFiltroActivo]}
              >
                <Text
                  style={[
                    styles.textoChipFiltro,
                    activo && styles.textoChipFiltroActivo,
                  ]}
                >
                  {op.label} ({op.count})
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      {cargando ? (
        <View style={styles.centrado}>
          <ActivityIndicator size="large" color={colores.secundario} />
          <Text style={styles.textoVacio}>Cargando historial...</Text>
        </View>
      ) : viajesFiltrados.length === 0 ? (
        <View style={styles.centrado}>
          <View style={styles.circuloVacio}>
            <Icono nombre="taxi" size={32} color={colores.secundario} />
          </View>
          <Text style={styles.tituloVacio}>
            {filtro === 'todos'
              ? 'Aún no tienes carreras registradas'
              : 'No hay carreras en esta categoría'}
          </Text>
          <Text style={styles.textoVacio}>
            {filtro === 'todos'
              ? 'Conéctate en la pestaña Inicio para aceptar solicitudes cercanas.'
              : 'Prueba seleccionar otro filtro para ver el resto de tus carreras.'}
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
            const badge = etiquetaEstado(v.estado);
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
                <View style={styles.filaSuperior}>
                  <View style={[styles.badge, { backgroundColor: badge.bg }]}>
                    <Text style={[styles.textoBadge, { color: badge.fg }]}>
                      {badge.texto}
                    </Text>
                  </View>
                  <Text style={styles.fecha}>
                    {new Date(v.created_at).toLocaleString('es-PE', {
                      day: '2-digit',
                      month: '2-digit',
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </Text>
                </View>

                <RutaVisual origen={origenTxt} destino={destinoTxt} compacto />

                <View style={styles.filaInferior}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                    <Text style={styles.precio}>
                      S/ {Number(precioMostrado).toFixed(2)}
                    </Text>
                    <BadgeMetodoPago metodo={v.metodo_pago} compacto />
                  </View>
                  {v.distancia_km ? (
                    <Text style={styles.distancia}>
                      {v.distancia_km.toFixed(1)} km
                    </Text>
                  ) : null}
                </View>

                {v.estado === 'completado' ? (
                  v.calificacion_pasajero ? (
                    <View style={styles.filaCalificado}>
                      <Text style={styles.calificado}>Calificaste al pasajero:</Text>
                      <View style={styles.estrellasPequenas}>
                        {Array.from({ length: v.calificacion_pasajero }).map((_, i) => (
                          <Icono
                            key={i}
                            nombre="estrella"
                            size={13}
                            color={colores.acento}
                            relleno
                          />
                        ))}
                      </View>
                      <Text style={styles.calificado}>
                        ({v.calificacion_pasajero}/5)
                      </Text>
                    </View>
                  ) : (
                    <View style={styles.filaCalificar}>
                      <Text style={styles.textoCalificar}>Calificar pasajero:</Text>
                      <View style={styles.estrellas}>
                        {[1, 2, 3, 4, 5].map((n) => (
                          <Pressable
                            key={n}
                            disabled={calificandoId === v.id}
                            onPress={() => void calificarPasajeroDesdeHistorial(v, n)}
                            style={styles.botonEstrella}
                            accessibilityLabel={`Calificar con ${n} estrellas`}
                          >
                            <Icono
                              nombre="estrella"
                              size={20}
                              color={colores.acento}
                              relleno
                            />
                          </Pressable>
                        ))}
                      </View>
                    </View>
                  )
                ) : null}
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
  cabecera: {
    paddingHorizontal: 20,
    paddingBottom: 14,
    backgroundColor: colores.secundario,
    borderBottomWidth: 1,
    borderBottomColor: colores.secundarioMedio,
  },
  titulo: {
    fontSize: 22,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: -0.3,
  },
  subtitulo: {
    fontSize: 13,
    color: 'rgba(247, 248, 250, 0.78)',
    marginTop: 2,
  },
  filaResumen: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 12,
  },
  cardResumen: {
    flex: 1,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    borderRadius: radios.md,
    padding: 12,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.14)',
  },
  cardIngresos: {
    backgroundColor: 'rgba(0, 194, 168, 0.14)',
    borderColor: 'rgba(0, 194, 168, 0.35)',
  },
  valorResumen: {
    fontSize: 18,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  etiquetaResumen: {
    fontSize: 11,
    color: 'rgba(247, 248, 250, 0.78)',
    marginTop: 2,
    fontWeight: '600',
  },
  filaFiltros: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 12,
  },
  chipFiltro: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: radios.pill,
    backgroundColor: 'rgba(255, 255, 255, 0.14)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.2)',
  },
  chipFiltroActivo: {
    backgroundColor: colores.acento,
    borderColor: colores.acento,
  },
  textoChipFiltro: {
    fontSize: 12,
    fontWeight: '600',
    color: 'rgba(255, 255, 255, 0.88)',
  },
  textoChipFiltroActivo: {
    color: colores.texto,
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
    borderColor: colores.primarioBorde,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  tituloVacio: {
    fontSize: 16,
    fontWeight: '700',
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
    padding: 16,
    gap: 12,
  },
  tarjeta: {
    backgroundColor: colores.fondo,
    borderRadius: radios.lg,
    padding: 15,
    borderWidth: 1,
    borderColor: colores.borde,
  },
  filaSuperior: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  badge: {
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: radios.pill,
  },
  textoBadge: {
    fontSize: 11,
    fontWeight: '700',
  },
  fecha: {
    fontSize: 12,
    color: colores.textoSuave,
  },
  filaInferior: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colores.borde,
  },
  precio: {
    fontSize: 17,
    fontWeight: '800',
    color: colores.secundario,
  },
  distancia: {
    fontSize: 12,
    color: colores.textoSuave,
    fontWeight: '600',
  },
  filaCalificado: {
    marginTop: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  estrellasPequenas: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  calificado: {
    fontSize: 12,
    fontWeight: '700',
    color: colores.advertenciaOscuro,
  },
  filaCalificar: {
    marginTop: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  textoCalificar: {
    fontSize: 12,
    fontWeight: '600',
    color: colores.textoSuave,
  },
  estrellas: {
    flexDirection: 'row',
    gap: 6,
  },
  botonEstrella: {
    padding: 3,
  },
  cardBilletera: {
    marginTop: 10,
    backgroundColor: 'rgba(109, 40, 217, 0.25)',
    borderRadius: radios.md,
    borderWidth: 1,
    borderColor: 'rgba(250, 204, 21, 0.35)',
    padding: 12,
  },
  filaBilleteraTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  tituloBilletera: {
    fontSize: 13,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  valorBilletera: {
    fontSize: 17,
    fontWeight: '900',
    color: '#86EFAC',
  },
  valorBilleteraDeuda: {
    color: '#FCA5A5',
  },
  subtituloBilletera: {
    fontSize: 11,
    color: 'rgba(255,255,255,0.82)',
    marginTop: 4,
  },
  listaMovimientos: {
    marginTop: 10,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.16)',
    gap: 8,
  },
  textoMovVacio: {
    fontSize: 11,
    color: 'rgba(255,255,255,0.72)',
    textAlign: 'center',
    paddingVertical: 4,
  },
  filaMovimiento: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  descMovimiento: {
    fontSize: 12,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  fechaMovimiento: {
    fontSize: 10,
    color: 'rgba(255,255,255,0.68)',
  },
  montoMovimiento: {
    fontSize: 12,
    fontWeight: '800',
  },
  montoPositivo: {
    color: '#86EFAC',
  },
  montoNegativo: {
    color: '#FCA5A5',
  },
});
