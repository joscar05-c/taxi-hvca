import { useEffect, useMemo, useState } from 'react';
import {
  Image,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { Redirect } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';

import {
  Button,
  CabeceraPantallaStitch,
  Icono,
  Input,
  TARIFAS_POR_DEFECTO,
  billeteraRepository,
  colores,
  radios,
  sombras,
  useAlturaTeclado,
  useAuthStore,
  useToast,
  viajesRepository,
  type ConfiguracionTarifas,
  type MovimientoBilletera,
  type SolicitudRecarga,
  type SolicitudViaje,
} from '@hvca/shared';

const DIAS_SEMANA = ['L', 'M', 'M', 'J', 'V', 'S', 'D'] as const;

function indiceDiaLunes(fecha: Date): number {
  const d = fecha.getDay();
  return d === 0 ? 6 : d - 1;
}

function esMismoDia(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

export default function PantallaGananciasConductor() {
  const insets = useSafeAreaInsets();
  const alturaTeclado = useAlturaTeclado();
  const { session, perfil } = useAuthStore();
  const toast = useToast();

  const [viajes, setViajes] = useState<SolicitudViaje[]>([]);
  const [configPlataforma, setConfigPlataforma] =
    useState<ConfiguracionTarifas>(TARIFAS_POR_DEFECTO);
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

  const userId = session?.user?.id;
  const recargasHabilitadas = configPlataforma.recargas_habilitadas === true;

  useEffect(() => {
    return viajesRepository.suscribirConfiguracionTarifas(setConfigPlataforma);
  }, []);

  useEffect(() => {
    if (!userId) return;
    const u1 = viajesRepository.suscribirHistorialViajes(userId, 'conductor', setViajes);
    const u2 = billeteraRepository.suscribirMovimientosConductor(userId, setMovimientos);
    const u3 = billeteraRepository.suscribirRecargasConductor(userId, setRecargas);
    return () => {
      u1();
      u2();
      u3();
    };
  }, [userId]);

  const metricas = useMemo(() => {
    const ahora = new Date();
    const indiceHoy = indiceDiaLunes(ahora);
    const inicioSemana = new Date(ahora);
    inicioSemana.setHours(0, 0, 0, 0);
    inicioSemana.setDate(ahora.getDate() - indiceHoy);

    const completados = viajes.filter((v) => v.estado === 'completado');

    let hoyTotal = 0;
    let hoyViajes = 0;
    let efectivoTotal = 0;
    let digitalTotal = 0;
    const porDia = [0, 0, 0, 0, 0, 0, 0];

    for (const v of completados) {
      const monto = Number(v.precio_final ?? v.precio_inicial ?? 0);
      const fecha = new Date(v.created_at);

      if (esMismoDia(fecha, ahora)) {
        hoyTotal += monto;
        hoyViajes += 1;
        if (v.metodo_pago === 'yape' || v.metodo_pago === 'plin') {
          digitalTotal += monto;
        } else {
          efectivoTotal += monto;
        }
      }

      if (fecha >= inicioSemana) {
        const idx = indiceDiaLunes(fecha);
        porDia[idx] = (porDia[idx] ?? 0) + monto;
      }
    }

    const totalSemana = porDia.reduce((a, b) => a + b, 0);
    const maxDia = Math.max(...porDia, 1);

    return {
      hoyTotal,
      hoyViajes,
      efectivoTotal,
      digitalTotal,
      porDia,
      totalSemana,
      maxDia,
      indiceHoy,
    };
  }, [viajes]);

  if (!session) {
    return <Redirect href="/login" />;
  }

  const saldoComisiones =
    typeof perfil?.saldo_comisiones === 'number' ? perfil.saldo_comisiones : 0;
  const recargasPendientes = recargas.filter((r) => r.estado === 'pendiente').length;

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

  return (
    <View style={styles.pantalla}>
      <CabeceraPantallaStitch titulo="Ganancias" rol="conductor" />

      <ScrollView
        contentContainerStyle={[
          styles.contenido,
          { paddingBottom: Math.max(insets.bottom, 20) + 18 },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {/* Hero Morado Stitch: Ganancias de hoy */}
        <View style={[styles.heroMorado, sombras.media]}>
          <View style={styles.montanasHero} pointerEvents="none">
            <Svg width="100%" height={56} viewBox="0 0 360 56" preserveAspectRatio="none">
              <Path
                d="M0 56 L0 32 L78 14 L152 38 L244 8 L322 30 L360 18 L360 56 Z"
                fill="#5B21B6"
                opacity={0.7}
              />
            </Svg>
          </View>

          <View style={styles.filaHeroTop}>
            <Text style={styles.labelHero}>Ganancias de hoy</Text>
            <View style={styles.badgeViajes}>
              <Text style={styles.textoBadgeViajes}>
                {metricas.hoyViajes} {metricas.hoyViajes === 1 ? 'viaje' : 'viajes'}
              </Text>
            </View>
          </View>

          <Text style={styles.montoHero}>S/ {metricas.hoyTotal.toFixed(2)}</Text>

          <View style={styles.filaHeroBottom}>
            {recargasHabilitadas ? (
              <>
                <Text style={styles.subHero}>
                  Saldo billetera: S/ {saldoComisiones.toFixed(2)}
                </Text>
                <Pressable
                  onPress={() => setModalRecargaAbierto(true)}
                  style={({ pressed }) => [
                    styles.botonAmarilloHero,
                    pressed && { opacity: 0.88 },
                  ]}
                >
                  <Text style={styles.textoBotonAmarilloHero}>Recargar</Text>
                </Pressable>
              </>
            ) : (
              <Text style={styles.subHero}>
                Lanzamiento Huancavelica · 0% comisión (100% para ti)
              </Text>
            )}
          </View>
        </View>

        {/* Desglose Efectivo vs Yape / Plin */}
        <View style={styles.filaDesglose}>
          <View style={[styles.cardDesglose, sombras.suave]}>
            <View style={styles.filaIconoDesglose}>
              <Icono nombre="billete" size={16} color={colores.textoSecundario} />
              <Text style={styles.labelDesglose}>Efectivo</Text>
            </View>
            <Text style={styles.valorDesglose}>
              S/ {metricas.efectivoTotal.toFixed(2)}
            </Text>
          </View>

          <View style={[styles.cardDesglose, sombras.suave]}>
            <View style={styles.filaIconoDesglose}>
              <Icono nombre="billetera" size={16} color={colores.primario} />
              <Text style={styles.labelDesglose}>Yape / Plin</Text>
            </View>
            <Text style={[styles.valorDesglose, { color: colores.primario }]}>
              S/ {metricas.digitalTotal.toFixed(2)}
            </Text>
          </View>
        </View>

        {/* Gráfico semanal real (L M M J V S D) */}
        <View style={[styles.cardSemana, sombras.suave]}>
          <View style={styles.filaSemanaTop}>
            <Text style={styles.tituloSemana}>Esta semana</Text>
            <Text style={styles.totalSemana}>
              S/ {metricas.totalSemana.toFixed(2)}
            </Text>
          </View>

          <View style={styles.barrasWrap}>
            {DIAS_SEMANA.map((letra, idx) => {
              const monto = metricas.porDia[idx] ?? 0;
              const esHoy = idx === metricas.indiceHoy;
              const altura =
                monto > 0
                  ? Math.max(18, Math.round((monto / metricas.maxDia) * 96))
                  : 14;
              return (
                <View key={`${letra}-${idx}`} style={styles.columnaBarra}>
                  <View style={styles.barraFondo}>
                    <View
                      style={[
                        styles.barraRelleno,
                        { height: altura },
                        esHoy ? styles.barraActiva : styles.barraInactiva,
                      ]}
                    />
                  </View>
                  <Text
                    style={[
                      styles.labelDia,
                      esHoy && styles.labelDiaActivo,
                    ]}
                  >
                    {letra}
                  </Text>
                </View>
              );
            })}
          </View>
        </View>

        {/* Billetera de Comisiones y Recargas Yape/Plin (visible dinámicamente desde Panel Admin) */}
        {recargasHabilitadas ? (
          <View style={[styles.cardBilletera, sombras.suave]}>
          <Pressable
            onPress={() => setMostrarMovimientos((p) => !p)}
            style={styles.filaBilleteraHeader}
          >
            <View style={{ flex: 1 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <Icono nombre="billetera" size={17} color={colores.primario} />
                <Text style={styles.tituloBilletera}>Billetera de Comisiones</Text>
              </View>
              <Text style={styles.subBilletera}>
                {recargasPendientes > 0
                  ? `${recargasPendientes} recarga(s) en revisión · ${movimientos.length} mov.`
                  : `${movimientos.length} movimientos registrados · Toca para ${mostrarMovimientos ? 'ocultar' : 'ver'}`}
              </Text>
            </View>
            <Text
              style={[
                styles.saldoBilletera,
                saldoComisiones < 0 && { color: colores.peligro },
              ]}
            >
              S/ {saldoComisiones.toFixed(2)}
            </Text>
          </Pressable>

          {mostrarMovimientos ? (
            <View style={styles.listaMovs}>
              {recargas.slice(0, 3).map((rec) => (
                <View key={rec.id} style={styles.filaMov}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.descMov} numberOfLines={1}>
                      Recarga {rec.metodo.toUpperCase()} ({rec.estado})
                    </Text>
                    <Text style={styles.fechaMov}>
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
                      styles.montoMov,
                      rec.estado === 'aprobada'
                        ? { color: colores.exitoOscuro }
                        : rec.estado === 'rechazada'
                          ? { color: colores.peligro }
                          : { color: colores.acentoOscuro },
                    ]}
                  >
                    +S/ {rec.monto.toFixed(2)}
                  </Text>
                </View>
              ))}

              {movimientos.length === 0 && recargas.length === 0 ? (
                <Text style={styles.vacioMov}>
                  Aún no tienes movimientos ni recargas registradas.
                </Text>
              ) : (
                movimientos.slice(0, 8).map((mov) => (
                  <View key={mov.id} style={styles.filaMov}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.descMov} numberOfLines={1}>
                        {mov.descripcion}
                      </Text>
                      <Text style={styles.fechaMov}>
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
                        styles.montoMov,
                        mov.monto >= 0
                          ? { color: colores.exitoOscuro }
                          : { color: colores.peligro },
                      ]}
                    >
                      {mov.monto >= 0 ? '+' : ''}S/ {mov.monto.toFixed(2)}
                    </Text>
                  </View>
                ))
              )}
            </View>
          ) : null}
          </View>
        ) : null}
      </ScrollView>

      {/* Modal Recarga Yape / Plin con soporte real de teclado y barra de navegación Android */}
      <Modal
        visible={modalRecargaAbierto && recargasHabilitadas}
        transparent
        statusBarTranslucent
        animationType="slide"
        onRequestClose={() => setModalRecargaAbierto(false)}
      >
        <View
          style={[
            styles.modalBackdrop,
            { paddingBottom: alturaTeclado > 0 ? alturaTeclado : 0 },
          ]}
        >
          <View
            style={[
              styles.modalCard,
              sombras.fuerte,
              {
                paddingBottom:
                  alturaTeclado > 0 ? 18 : Math.max(insets.bottom, 24) + 18,
              },
            ]}
          >
            <View style={styles.modalHeader}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <Icono nombre="billetera" size={18} color={colores.primario} />
                <Text style={styles.modalTitulo}>Recargar Billetera</Text>
              </View>
              <Pressable onPress={() => setModalRecargaAbierto(false)} hitSlop={10}>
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
                      style={[styles.chipMetodo, activo && styles.chipMetodoActivo]}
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
                      style={[styles.chipMonto, activo && styles.chipMontoActivo]}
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
                tamano="lg"
                onPress={() => void enviarSolicitudRecarga()}
                cargando={enviandoRecarga}
                estilo={{ marginTop: 14 }}
              />
            </ScrollView>
          </View>
        </View>
      </Modal>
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
    gap: 16,
  },
  heroMorado: {
    backgroundColor: colores.primario,
    borderRadius: radios.xl,
    padding: 20,
    overflow: 'hidden',
    position: 'relative',
  },
  montanasHero: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: 56,
  },
  filaHeroTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  labelHero: {
    fontSize: 13,
    fontWeight: '700',
    color: 'rgba(255,255,255,0.9)',
  },
  badgeViajes: {
    backgroundColor: colores.acento,
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: radios.pill,
  },
  textoBadgeViajes: {
    fontSize: 11,
    fontWeight: '900',
    color: colores.texto,
  },
  montoHero: {
    fontSize: 36,
    fontWeight: '900',
    fontStyle: 'italic',
    color: '#FFFFFF',
    marginTop: 10,
    letterSpacing: -0.6,
  },
  filaHeroBottom: {
    marginTop: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  subHero: {
    fontSize: 12,
    fontWeight: '600',
    color: 'rgba(255,255,255,0.88)',
  },
  botonAmarilloHero: {
    backgroundColor: colores.acento,
    paddingHorizontal: 18,
    paddingVertical: 8,
    borderRadius: radios.pill,
  },
  textoBotonAmarilloHero: {
    fontSize: 13,
    fontWeight: '900',
    color: colores.primario,
  },
  filaDesglose: {
    flexDirection: 'row',
    gap: 12,
  },
  cardDesglose: {
    flex: 1,
    backgroundColor: colores.fondo,
    borderRadius: radios.lg,
    borderWidth: 1,
    borderColor: colores.borde,
    padding: 16,
  },
  filaIconoDesglose: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 8,
  },
  labelDesglose: {
    fontSize: 12,
    fontWeight: '700',
    color: colores.textoSecundario,
  },
  valorDesglose: {
    fontSize: 21,
    fontWeight: '900',
    fontStyle: 'italic',
    color: colores.texto,
  },
  cardSemana: {
    backgroundColor: colores.fondo,
    borderRadius: radios.xl,
    borderWidth: 1,
    borderColor: colores.borde,
    padding: 18,
  },
  filaSemanaTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 18,
  },
  tituloSemana: {
    fontSize: 19,
    fontWeight: '900',
    fontStyle: 'italic',
    color: colores.texto,
  },
  totalSemana: {
    fontSize: 14,
    fontWeight: '800',
    color: colores.primario,
  },
  barrasWrap: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: 8,
    height: 124,
  },
  columnaBarra: {
    flex: 1,
    alignItems: 'center',
    gap: 8,
  },
  barraFondo: {
    flex: 1,
    width: '100%',
    justifyContent: 'flex-end',
    alignItems: 'center',
  },
  barraRelleno: {
    width: '100%',
    borderRadius: 10,
  },
  barraActiva: {
    backgroundColor: colores.primario,
  },
  barraInactiva: {
    backgroundColor: colores.primarioSuave,
  },
  labelDia: {
    fontSize: 12,
    fontWeight: '700',
    color: colores.textoSuave,
  },
  labelDiaActivo: {
    color: colores.primario,
    fontWeight: '900',
  },
  cardBilletera: {
    backgroundColor: colores.fondo,
    borderRadius: radios.xl,
    borderWidth: 1,
    borderColor: colores.borde,
    padding: 16,
  },
  filaBilleteraHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  tituloBilletera: {
    fontSize: 14,
    fontWeight: '800',
    color: colores.texto,
  },
  subBilletera: {
    fontSize: 11,
    color: colores.textoSuave,
    marginTop: 3,
  },
  saldoBilletera: {
    fontSize: 19,
    fontWeight: '900',
    fontStyle: 'italic',
    color: colores.primario,
  },
  listaMovs: {
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colores.borde,
    gap: 10,
  },
  filaMov: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  descMov: {
    fontSize: 12,
    fontWeight: '700',
    color: colores.texto,
  },
  fechaMov: {
    fontSize: 10,
    color: colores.textoSuave,
    marginTop: 1,
  },
  montoMov: {
    fontSize: 13,
    fontWeight: '800',
  },
  vacioMov: {
    fontSize: 12,
    color: colores.textoSuave,
    textAlign: 'center',
    paddingVertical: 6,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 10, 30, 0.72)',
    justifyContent: 'flex-end',
  },
  modalCard: {
    backgroundColor: colores.fondo,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    padding: 22,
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
    fontSize: 18,
    fontWeight: '900',
    fontStyle: 'italic',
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
    borderRadius: radios.pill,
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
    borderRadius: radios.pill,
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
