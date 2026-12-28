import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import {
  Animated,
  Modal,
  Platform,
  Pressable,
  StatusBar,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { Button } from './Button';
import { Icono, type NombreIcono } from './Icono';
import { colores, radios, sombras } from './theme';

export type TipoFeedback = 'exito' | 'error' | 'advertencia' | 'info';

export interface ToastOpciones {
  tipo?: TipoFeedback;
  titulo: string;
  mensaje?: string;
  duracionMs?: number;
}

export interface DialogBoton {
  texto: string;
  variante?: 'primario' | 'oscuro' | 'secundario' | 'peligro' | 'acento';
  onPress?: () => void | Promise<void>;
}

export interface DialogOpciones {
  tipo?: TipoFeedback;
  icono?: NombreIcono;
  titulo: string;
  mensaje: string;
  botones?: DialogBoton[];
  permitirCerrarFondo?: boolean;
}

export interface ConfirmarOpciones {
  tipo?: TipoFeedback;
  icono?: NombreIcono;
  titulo: string;
  mensaje: string;
  textoConfirmar?: string;
  textoCancelar?: string;
  varianteConfirmar?: 'primario' | 'oscuro' | 'peligro' | 'acento';
  onConfirmar: () => void | Promise<void>;
}

export interface ToastApi {
  mostrar: (opciones: ToastOpciones) => void;
  exito: (titulo: string, mensaje?: string) => void;
  error: (titulo: string, mensaje?: string) => void;
  advertencia: (titulo: string, mensaje?: string) => void;
  info: (titulo: string, mensaje?: string) => void;
  ocultar: () => void;
}

export interface DialogApi {
  mostrar: (opciones: DialogOpciones) => void;
  confirmar: (opciones: ConfirmarOpciones) => void;
  cerrar: () => void;
}

interface FeedbackContextValue {
  toast: ToastApi;
  dialog: DialogApi;
}

const FeedbackContext = createContext<FeedbackContextValue | null>(null);

interface ToastEstado extends ToastOpciones {
  id: number;
  tipo: TipoFeedback;
}

const CONFIG_TIPO: Record<
  TipoFeedback,
  {
    icono: NombreIcono;
    acento: string;
    fondoIconoToast: string;
    fondoIconoDialog: string;
    colorIconoDialog: string;
  }
> = {
  exito: {
    icono: 'checkCirculo',
    acento: colores.acento,
    fondoIconoToast: 'rgba(0, 194, 168, 0.18)',
    fondoIconoDialog: colores.acentoSuave,
    colorIconoDialog: colores.acentoOscuro,
  },
  error: {
    icono: 'error',
    acento: '#F87171',
    fondoIconoToast: 'rgba(248, 113, 113, 0.18)',
    fondoIconoDialog: colores.peligroSuave,
    colorIconoDialog: colores.peligro,
  },
  advertencia: {
    icono: 'alerta',
    acento: colores.primario,
    fondoIconoToast: 'rgba(255, 184, 0, 0.2)',
    fondoIconoDialog: colores.primarioSuave,
    colorIconoDialog: colores.advertenciaOscuro,
  },
  info: {
    icono: 'campana',
    acento: colores.acento,
    fondoIconoToast: 'rgba(0, 194, 168, 0.18)',
    fondoIconoDialog: colores.secundarioSuave,
    colorIconoDialog: colores.secundario,
  },
};

/**
 * Proveedor global de notificaciones in-app (Toast) y modales/diálogos propios de Haku Ride.
 * Reemplaza por completo a los `Alert.alert` nativos del sistema operativo.
 */
export function HakuFeedbackProvider({ children }: { children: ReactNode }) {
  const [toastActual, setToastActual] = useState<ToastEstado | null>(null);
  const [dialogActual, setDialogActual] = useState<DialogOpciones | null>(null);
  const [ejecutandoBotonIdx, setEjecutandoBotonIdx] = useState<number | null>(null);

  const toastAnim = useRef(new Animated.Value(0)).current;
  const dialogAnim = useRef(new Animated.Value(0)).current;
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const idCounterRef = useRef(1);

  const ocultarToast = useCallback(() => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    Animated.timing(toastAnim, {
      toValue: 0,
      duration: 180,
      useNativeDriver: true,
    }).start(({ finished }) => {
      if (finished) {
        setToastActual(null);
      }
    });
  }, [toastAnim]);

  const mostrarToast = useCallback(
    (opciones: ToastOpciones) => {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
        timerRef.current = null;
      }

      const id = ++idCounterRef.current;
      const tipo: TipoFeedback = opciones.tipo ?? 'info';
      const duracionMs = opciones.duracionMs ?? 3800;

      setToastActual({ ...opciones, id, tipo });
      toastAnim.setValue(0);
      Animated.spring(toastAnim, {
        toValue: 1,
        tension: 85,
        friction: 11,
        useNativeDriver: true,
      }).start();

      timerRef.current = setTimeout(() => {
        ocultarToast();
      }, duracionMs);
    },
    [ocultarToast, toastAnim],
  );

  const cerrarDialog = useCallback(() => {
    setEjecutandoBotonIdx(null);
    setDialogActual(null);
  }, []);

  const mostrarDialog = useCallback(
    (opciones: DialogOpciones) => {
      setEjecutandoBotonIdx(null);
      setDialogActual(opciones);
      dialogAnim.setValue(0);
      Animated.spring(dialogAnim, {
        toValue: 1,
        tension: 90,
        friction: 11,
        useNativeDriver: true,
      }).start();
    },
    [dialogAnim],
  );

  const confirmarDialog = useCallback(
    (opciones: ConfirmarOpciones) => {
      mostrarDialog({
        tipo: opciones.tipo ?? 'advertencia',
        icono: opciones.icono,
        titulo: opciones.titulo,
        mensaje: opciones.mensaje,
        permitirCerrarFondo: true,
        botones: [
          {
            texto: opciones.textoCancelar ?? 'Cancelar',
            variante: 'secundario',
          },
          {
            texto: opciones.textoConfirmar ?? 'Confirmar',
            variante: opciones.varianteConfirmar ?? 'primario',
            onPress: opciones.onConfirmar,
          },
        ],
      });
    },
    [mostrarDialog],
  );

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  const value = useMemo<FeedbackContextValue>(
    () => ({
      toast: {
        mostrar: mostrarToast,
        exito: (titulo, mensaje) =>
          mostrarToast({ tipo: 'exito', titulo, mensaje }),
        error: (titulo, mensaje) =>
          mostrarToast({ tipo: 'error', titulo, mensaje, duracionMs: 4600 }),
        advertencia: (titulo, mensaje) =>
          mostrarToast({ tipo: 'advertencia', titulo, mensaje, duracionMs: 4200 }),
        info: (titulo, mensaje) =>
          mostrarToast({ tipo: 'info', titulo, mensaje }),
        ocultar: ocultarToast,
      },
      dialog: {
        mostrar: mostrarDialog,
        confirmar: confirmarDialog,
        cerrar: cerrarDialog,
      },
    }),
    [mostrarToast, ocultarToast, mostrarDialog, confirmarDialog, cerrarDialog],
  );

  const topOffset =
    Platform.OS === 'android' ? (StatusBar.currentHeight ?? 24) + 10 : 54;

  const cfgToast = toastActual ? CONFIG_TIPO[toastActual.tipo] : null;
  const cfgDialog = dialogActual
    ? CONFIG_TIPO[dialogActual.tipo ?? 'info']
    : null;
  const botonesDialog: DialogBoton[] =
    dialogActual?.botones && dialogActual.botones.length > 0
      ? dialogActual.botones
      : [{ texto: 'Entendido', variante: 'primario' }];

  async function manejarPresionBoton(boton: DialogBoton, index: number) {
    if (ejecutandoBotonIdx !== null) return;
    if (!boton.onPress) {
      cerrarDialog();
      return;
    }
    try {
      setEjecutandoBotonIdx(index);
      await boton.onPress();
      cerrarDialog();
    } catch (err) {
      cerrarDialog();
      mostrarToast({
        tipo: 'error',
        titulo: 'Ocurrió un problema',
        mensaje:
          err instanceof Error
            ? err.message
            : 'No se pudo completar la acción solicitada.',
      });
    }
  }

  return (
    <FeedbackContext.Provider value={value}>
      {children}

      {/* Notificación superior propia de Haku Ride (Toast) */}
      {toastActual && cfgToast ? (
        <View pointerEvents="box-none" style={[styles.capaToast, { top: topOffset }]}>
          <Animated.View
            style={[
              styles.toastCard,
              sombras.fuerte,
              {
                opacity: toastAnim,
                transform: [
                  {
                    translateY: toastAnim.interpolate({
                      inputRange: [0, 1],
                      outputRange: [-24, 0],
                    }),
                  },
                  {
                    scale: toastAnim.interpolate({
                      inputRange: [0, 1],
                      outputRange: [0.96, 1],
                    }),
                  },
                ],
              },
            ]}
          >
            <View style={[styles.barraLateralToast, { backgroundColor: cfgToast.acento }]} />
            <Pressable
              onPress={ocultarToast}
              style={styles.cuerpoToast}
              accessibilityRole="alert"
            >
              <View
                style={[
                  styles.circuloIconoToast,
                  { backgroundColor: cfgToast.fondoIconoToast },
                ]}
              >
                <Icono nombre={cfgToast.icono} size={19} color={cfgToast.acento} />
              </View>
              <View style={styles.textosToast}>
                <Text style={styles.tituloToast} numberOfLines={2}>
                  {toastActual.titulo}
                </Text>
                {toastActual.mensaje ? (
                  <Text style={styles.mensajeToast} numberOfLines={3}>
                    {toastActual.mensaje}
                  </Text>
                ) : null}
              </View>
              <Pressable
                onPress={ocultarToast}
                hitSlop={10}
                style={styles.botonCerrarToast}
                accessibilityLabel="Cerrar notificación"
              >
                <Icono nombre="cerrar" size={16} color="rgba(255,255,255,0.65)" />
              </Pressable>
            </Pressable>
          </Animated.View>
        </View>
      ) : null}

      {/* Modal / Diálogo propio de Haku Ride */}
      <Modal
        visible={Boolean(dialogActual)}
        transparent
        animationType="fade"
        statusBarTranslucent
        onRequestClose={() => {
          if (dialogActual?.permitirCerrarFondo !== false && ejecutandoBotonIdx === null) {
            cerrarDialog();
          }
        }}
      >
        <View style={styles.backdropDialog}>
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={() => {
              if (
                dialogActual?.permitirCerrarFondo !== false &&
                ejecutandoBotonIdx === null
              ) {
                cerrarDialog();
              }
            }}
          />

          {dialogActual && cfgDialog ? (
            <Animated.View
              style={[
                styles.tarjetaDialog,
                sombras.fuerte,
                {
                  opacity: dialogAnim,
                  transform: [
                    {
                      scale: dialogAnim.interpolate({
                        inputRange: [0, 1],
                        outputRange: [0.92, 1],
                      }),
                    },
                  ],
                },
              ]}
            >
              <View style={styles.franjaSuperiorDialog} />

              <View
                style={[
                  styles.medallonIconoDialog,
                  { backgroundColor: cfgDialog.fondoIconoDialog },
                ]}
              >
                <Icono
                  nombre={dialogActual.icono ?? cfgDialog.icono}
                  size={28}
                  color={cfgDialog.colorIconoDialog}
                />
              </View>

              <Text style={styles.tituloDialog}>{dialogActual.titulo}</Text>
              <Text style={styles.mensajeDialog}>{dialogActual.mensaje}</Text>

              <View
                style={[
                  styles.accionesDialog,
                  botonesDialog.length === 2 && styles.accionesDialogFila,
                ]}
              >
                {botonesDialog.map((btn, idx) => (
                  <Button
                    key={`${btn.texto}-${idx}`}
                    label={btn.texto}
                    variante={btn.variante ?? 'primario'}
                    tamano="md"
                    cargando={ejecutandoBotonIdx === idx}
                    deshabilitado={
                      ejecutandoBotonIdx !== null && ejecutandoBotonIdx !== idx
                    }
                    onPress={() => void manejarPresionBoton(btn, idx)}
                    estilo={botonesDialog.length === 2 ? styles.botonDialogMitad : styles.botonDialogCompleto}
                  />
                ))}
              </View>
            </Animated.View>
          ) : null}
        </View>
      </Modal>
    </FeedbackContext.Provider>
  );
}

/**
 * Hook para mostrar notificaciones in-app (Toast) con estética Haku Ride.
 */
export function useToast(): ToastApi {
  const ctx = useContext(FeedbackContext);
  if (!ctx) {
    return {
      mostrar: () => undefined,
      exito: () => undefined,
      error: () => undefined,
      advertencia: () => undefined,
      info: () => undefined,
      ocultar: () => undefined,
    };
  }
  return ctx.toast;
}

/**
 * Hook para abrir modales/diálogos propios de Haku Ride (reemplaza `Alert.alert`).
 */
export function useDialog(): DialogApi {
  const ctx = useContext(FeedbackContext);
  if (!ctx) {
    return {
      mostrar: () => undefined,
      confirmar: () => undefined,
      cerrar: () => undefined,
    };
  }
  return ctx.dialog;
}

const styles = StyleSheet.create({
  capaToast: {
    position: 'absolute',
    left: 16,
    right: 16,
    zIndex: 9999,
    alignItems: 'center',
  },
  toastCard: {
    width: '100%',
    maxWidth: 460,
    flexDirection: 'row',
    backgroundColor: colores.secundario,
    borderRadius: radios.lg,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
  },
  barraLateralToast: {
    width: 4,
  },
  cuerpoToast: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 14,
    gap: 12,
  },
  circuloIconoToast: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  textosToast: {
    flex: 1,
  },
  tituloToast: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '800',
    lineHeight: 18,
  },
  mensajeToast: {
    color: 'rgba(247, 248, 250, 0.82)',
    fontSize: 12,
    fontWeight: '500',
    marginTop: 2,
    lineHeight: 17,
  },
  botonCerrarToast: {
    padding: 4,
  },
  backdropDialog: {
    flex: 1,
    backgroundColor: 'rgba(9, 26, 21, 0.62)',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 22,
  },
  tarjetaDialog: {
    width: '100%',
    maxWidth: 390,
    backgroundColor: colores.fondo,
    borderRadius: radios.xxl,
    paddingHorizontal: 22,
    paddingTop: 24,
    paddingBottom: 20,
    alignItems: 'center',
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: colores.borde,
  },
  franjaSuperiorDialog: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 5,
    backgroundColor: colores.primario,
  },
  medallonIconoDialog: {
    width: 58,
    height: 58,
    borderRadius: 29,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  tituloDialog: {
    fontSize: 18,
    fontWeight: '800',
    color: colores.texto,
    textAlign: 'center',
    letterSpacing: -0.2,
  },
  mensajeDialog: {
    fontSize: 14,
    color: colores.textoSecundario,
    textAlign: 'center',
    lineHeight: 20,
    marginTop: 8,
    marginBottom: 20,
  },
  accionesDialog: {
    width: '100%',
    gap: 10,
  },
  accionesDialogFila: {
    flexDirection: 'row',
    gap: 10,
  },
  botonDialogMitad: {
    flex: 1,
  },
  botonDialogCompleto: {
    width: '100%',
  },
});
