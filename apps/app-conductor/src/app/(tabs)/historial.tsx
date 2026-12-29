import { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { Redirect } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  BadgeMetodoPago,
  Button,
  Icono,
  Input,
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
  type SolicitudRecarga,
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
  const [recargas, setRecargas] = useState<SolicitudRecarga[]>([]);
  const [mostrarMovimientos, setMostrarMovimientos] = useState(false);
  const [modalRecargaAbierto, setModalRecargaAbierto] = useState(false);
  const [metodoRecarga, setMetodoRecarga] = useState<'yape' | 'plin'>('yape');
  const [montoRecarga, setMontoRecarga] = useState('20');
  const [numeroOperacion, setNumeroOperacion] = useState('');
  const [comprobante, setComprobante] = useState<{
    uri: string;
    base64?: string | null;
  } | null>(null);
  const [enviandoRecarga, setEnviandoRecarga] = useState(false);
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
    const unsubRecargas = billeteraRepository.suscribirRecargasConductor(
      userId,
      setRecargas,
    );
    return () => {
      unsubViajes();
      unsubMovs();
      unsubRecargas();
    };
  }, [userId]);

  const saldoComisiones =
    typeof perfil?.saldo_comisiones === 'number' ? perfil.saldo_comisiones : 0;
  const recargasPendientes = recargas.filter((r) => r.estado === 'pendiente').length;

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

  async function elegirComprobante(origen: 'galeria' | 'camara') {
    try {
      const permiso =
        origen === 'camara'
          ? await ImagePicker.requestCameraPermissionsAsync()
          : await ImagePicker.requestMediaLibraryPermissionsAsync();

      if (!permiso.granted) {
        toast.advertencia(
          'Permiso requerido',
          'Autoriza acceso a tus fotos o cámara para adjuntar el comprobante Yape/Plin.',
        );
        return;
      }

      const opciones: ImagePicker.ImagePickerOptions = {
        mediaTypes: ['images'],
        allowsEditing: false,
        quality: 0.4,
        base64: true,
      };
      const res =
        origen === 'camara'
          ? await ImagePicker.launchCameraAsync(opciones)
          : await ImagePicker.launchImageLibraryAsync(opciones);

      if (res.canceled || !res.assets?.[0]?.uri) return;
      setComprobante({
        uri: res.assets[0].uri,
        base64: res.assets[0].base64,
      });
    } catch {
      toast.error('Error de imagen', 'No se pudo cargar la captura del comprobante.');
    }
  }

  async function enviarSolicitudRecarga() {
    if (!userId) return;
    const montoNum = Number(montoRecarga.replace(',', '.'));
    if (!Number.isFinite(montoNum) || montoNum < 5) {
      toast.advertencia('Monto inválido', 'El monto mínimo de recarga es S/ 5.00.');
      return;
    }
    if (!comprobante) {
      toast.advertencia(
        'Falta comprobante',
        'Adjunta la captura de tu transferencia Yape o Plin.',
      );
      return;
    }

    setEnviandoRecarga(true);
    try {
      await billeteraRepository.crearSolicitudRecarga({
        conductorId: userId,
        conductorNombre: perfil?.nombre || session?.user.email || 'Conductor',
        monto: montoNum,
        metodo: metodoRecarga,
        numeroOperacion,
        uri: comprobante.uri,
        base64: comprobante.base64,
      });
      setModalRecargaAbierto(false);
      setComprobante(null);
      setNumeroOperacion('');
      setMontoRecarga('20');
      toast.exito(
        'Recarga enviada',
        'Tu comprobante fue enviado al equipo de Haku Ride para acreditación.',
      );
    } catch (e) {
      toast.error(
        'No se pudo enviar',
        e instanceof Error ? e.message : 'Intenta nuevamente.',
      );
    } finally {
      setEnviandoRecarga(false);
    }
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
              ? `Saldo por liquidar · Recarga vía Yape/Plin (${movimientos.length} mov.)`
              : `Saldo disponible a favor · Toca para ${mostrarMovimientos ? 'ocultar' : 'ver'} movimientos (${movimientos.length})`}
          </Text>

          <View style={styles.filaAccionesBilletera}>
            <Pressable
              onPress={() => setModalRecargaAbierto(true)}
              style={({ pressed }) => [
                styles.botonRecargar,
                pressed && { opacity: 0.85 },
              ]}
            >
              <Icono nombre="billetera" size={14} color={colores.texto} />
              <Text style={styles.textoBotonRecargar}>Recargar Yape / Plin</Text>
            </Pressable>
            {recargasPendientes > 0 ? (
              <View style={styles.pillRecargaPendiente}>
                <Text style={styles.textoPillRecarga}>
                  {recargasPendientes} en revisión
                </Text>
              </View>
            ) : null}
          </View>

          {mostrarMovimientos ? (
            <View style={styles.listaMovimientos}>
              {recargas.slice(0, 3).map((rec) => (
                <View key={rec.id} style={styles.filaMovimiento}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.descMovimiento} numberOfLines={1}>
                      Recarga {rec.metodo.toUpperCase()} ({rec.estado})
                    </Text>
                    <Text style={styles.fechaMovimiento}>
                      {new Date(rec.created_at).toLocaleString('es-PE', {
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
                      rec.estado === 'aprobada'
                        ? styles.montoPositivo
                        : rec.estado === 'rechazada'
                          ? styles.montoNegativo
                          : { color: colores.acento },
                    ]}
                  >
                    +S/ {rec.monto.toFixed(2)}
                  </Text>
                </View>
              ))}
              {movimientos.length === 0 && recargas.length === 0 ? (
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

      {/* Modal de Recarga Yape / Plin */}
      <Modal
        visible={modalRecargaAbierto}
        transparent
        animationType="slide"
        onRequestClose={() => setModalRecargaAbierto(false)}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={styles.modalBackdrop}
        >
          <View style={[styles.modalCard, sombras.fuerte]}>
            <View style={styles.modalHeader}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <Icono nombre="billetera" size={18} color={colores.primario} />
                <Text style={styles.modalTitulo}>Recargar Billetera</Text>
              </View>
              <Pressable
                onPress={() => setModalRecargaAbierto(false)}
                hitSlop={10}
              >
                <Icono nombre="cerrar" size={20} color={colores.textoSuave} />
              </Pressable>
            </View>

            <ScrollView
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
            >
              <Text style={styles.modalAyuda}>
                Transfiere por Yape o Plin a la cuenta oficial de Haku Ride y adjunta tu captura para acreditación rápida.
              </Text>

              <View style={styles.filaMetodos}>
                {(['yape', 'plin'] as const).map((m) => {
                  const activo = metodoRecarga === m;
                  return (
                    <Pressable
                      key={m}
                      onPress={() => setMetodoRecarga(m)}
                      style={[
                        styles.chipMetodo,
                        activo && styles.chipMetodoActivo,
                      ]}
                    >
                      <Text
                        style={[
                          styles.textoChipMetodo,
                          activo && styles.textoChipMetodoActivo,
                        ]}
                      >
                        {m.toUpperCase()}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              <View style={styles.filaMontosRapidos}>
                {['10', '20', '30', '50'].map((val) => {
                  const activo = montoRecarga === val;
                  return (
                    <Pressable
                      key={val}
                      onPress={() => setMontoRecarga(val)}
                      style={[
                        styles.chipMonto,
                        activo && styles.chipMontoActivo,
                      ]}
                    >
                      <Text
                        style={[
                          styles.textoChipMonto,
                          activo && styles.textoChipMontoActivo,
                        ]}
                      >
                        S/ {val}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              <Input
                etiqueta="Monto transferido (S/)"
                value={montoRecarga}
                onChangeText={setMontoRecarga}
                keyboardType="decimal-pad"
                placeholder="20.00"
                contenedorEstilo={{ marginBottom: 10 }}
              />

              <Input
                etiqueta="N.° de operación (opcional)"
                value={numeroOperacion}
                onChangeText={setNumeroOperacion}
                placeholder="Ej. 0847291"
                contenedorEstilo={{ marginBottom: 12 }}
              />

              {comprobante ? (
                <View style={styles.previewComprobanteWrap}>
                  <Image
                    source={{ uri: comprobante.uri }}
                    style={styles.previewComprobante}
                    resizeMode="cover"
                  />
                  <Pressable
                    onPress={() => setComprobante(null)}
                    style={styles.botonQuitarComprobante}
                  >
                    <Text style={styles.textoQuitarComprobante}>Cambiar captura</Text>
                  </Pressable>
                </View>
              ) : (
                <View style={styles.filaBotonesFoto}>
                  <Pressable
                    onPress={() => void elegirComprobante('galeria')}
                    style={styles.botonAdjuntar}
                  >
                    <Icono nombre="camara" size={16} color={colores.primario} />
                    <Text style={styles.textoAdjuntar}>Subir captura</Text>
                  </Pressable>
                  <Pressable
                    onPress={() => void elegirComprobante('camara')}
                    style={styles.botonAdjuntar}
                  >
                    <Icono nombre="camara" size={16} color={colores.primario} />
                    <Text style={styles.textoAdjuntar}>Tomar foto</Text>
                  </Pressable>
                </View>
              )}

              <Button
                label="Enviar comprobante"
                onPress={() => void enviarSolicitudRecarga()}
                cargando={enviandoRecarga}
                estilo={{ marginTop: 14 }}
              />
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>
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
  filaAccionesBilletera: {
    marginTop: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  botonRecargar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colores.acento,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: radios.pill,
  },
  textoBotonRecargar: {
    fontSize: 12,
    fontWeight: '800',
    color: colores.texto,
  },
  pillRecargaPendiente: {
    backgroundColor: 'rgba(250, 204, 21, 0.2)',
    borderWidth: 1,
    borderColor: 'rgba(250, 204, 21, 0.45)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: radios.pill,
  },
  textoPillRecarga: {
    fontSize: 11,
    fontWeight: '700',
    color: colores.acento,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 10, 30, 0.72)',
    justifyContent: 'flex-end',
  },
  modalCard: {
    backgroundColor: colores.fondo,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 20,
    maxHeight: '88%',
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: 12,
    marginBottom: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colores.borde,
  },
  modalTitulo: {
    fontSize: 17,
    fontWeight: '800',
    color: colores.texto,
  },
  modalAyuda: {
    fontSize: 12,
    color: colores.textoSuave,
    lineHeight: 18,
    marginBottom: 12,
  },
  filaMetodos: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 10,
  },
  chipMetodo: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: radios.md,
    borderWidth: 1.5,
    borderColor: colores.borde,
    alignItems: 'center',
    backgroundColor: colores.superficie,
  },
  chipMetodoActivo: {
    backgroundColor: colores.primario,
    borderColor: colores.primario,
  },
  textoChipMetodo: {
    fontSize: 13,
    fontWeight: '800',
    color: colores.texto,
  },
  textoChipMetodoActivo: {
    color: '#FFFFFF',
  },
  filaMontosRapidos: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 12,
  },
  chipMonto: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: radios.sm + 2,
    borderWidth: 1,
    borderColor: colores.borde,
    alignItems: 'center',
    backgroundColor: colores.superficie,
  },
  chipMontoActivo: {
    backgroundColor: colores.acento,
    borderColor: colores.acentoOscuro,
  },
  textoChipMonto: {
    fontSize: 12,
    fontWeight: '700',
    color: colores.texto,
  },
  textoChipMontoActivo: {
    color: colores.texto,
    fontWeight: '900',
  },
  filaBotonesFoto: {
    flexDirection: 'row',
    gap: 10,
  },
  botonAdjuntar: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: colores.primarioBorde,
    backgroundColor: colores.primarioSuave,
    borderRadius: radios.md,
    paddingVertical: 14,
  },
  textoAdjuntar: {
    fontSize: 12,
    fontWeight: '800',
    color: colores.primario,
  },
  previewComprobanteWrap: {
    alignItems: 'center',
    gap: 8,
  },
  previewComprobante: {
    width: '100%',
    height: 160,
    borderRadius: radios.md,
    backgroundColor: colores.superficie,
  },
  botonQuitarComprobante: {
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  textoQuitarComprobante: {
    fontSize: 12,
    fontWeight: '700',
    color: colores.primario,
  },
});
