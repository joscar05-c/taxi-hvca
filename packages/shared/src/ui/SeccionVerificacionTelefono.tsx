import { useEffect, useRef, useState } from 'react';
import {
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { RecaptchaVerifier } from 'firebase/auth';

import type { Profile } from '../domain/types';
import {
  authRepository,
  normalizarTelefonoPeruE164,
} from '../data/auth.repository';
import { auth } from '../data/firebaseClient';
import { useAuthStore } from '../store/useAuthStore';
import {
  esErrorSesionOtpInvalida,
  esErrorTelefonoEnUso,
  traducirErrorFirebaseAuth,
  validarCodigoOtp,
} from '../utils/validation';
import { Button } from './Button';
import { useToast } from './HakuFeedbackProvider';
import { Icono } from './Icono';
import { colores, radios, sombras } from './theme';

const RECAPTCHA_WEB_CONTAINER_ID = 'recaptcha-phone-web';
const MAX_INTENTOS_OTP = 5;

export interface SeccionVerificacionTelefonoProps {
  perfil: Profile | null;
  onPerfilActualizado?: (perfil: Profile) => void;
}

export function SeccionVerificacionTelefono({
  perfil,
  onPerfilActualizado,
}: SeccionVerificacionTelefonoProps) {
  const setPerfilStore = useAuthStore((s) => s.setPerfil);
  const toast = useToast();

  const [modoEdicion, setModoEdicion] = useState(
    !perfil?.telefono || !perfil?.telefono_verificado,
  );
  const [paso, setPaso] = useState<'ingreso_numero' | 'ingreso_codigo'>('ingreso_numero');
  const [numeroTelefono, setNumeroTelefono] = useState(
    perfil?.telefono ? perfil.telefono.replace(/^\+51\s?/, '').replace(/\D/g, '') : '',
  );
  const [codigoOtp, setCodigoOtp] = useState('');
  const [verificationId, setVerificationId] = useState<string | null>(null);
  const [telefonoPendiente, setTelefonoPendiente] = useState<string | null>(null);
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [exito, setExito] = useState<string | null>(null);
  const [segundosRestantes, setSegundosRestantes] = useState(0);
  const [intentosFallidosOtp, setIntentosFallidosOtp] = useState(0);

  const recaptchaWebRef = useRef<RecaptchaVerifier | null>(null);
  const otpInputRef = useRef<TextInput>(null);

  // Temporizador para reenvío de código
  useEffect(() => {
    if (segundosRestantes <= 0) return;
    const interval = setInterval(() => {
      setSegundosRestantes((prev) => prev - 1);
    }, 1000);
    return () => clearInterval(interval);
  }, [segundosRestantes]);

  // Limpiar reCAPTCHA web al desmontar
  useEffect(() => {
    return () => {
      if (recaptchaWebRef.current) {
        try {
          recaptchaWebRef.current.clear();
        } catch {
          // Ignorar si ya fue desmontado
        }
        recaptchaWebRef.current = null;
      }
    };
  }, []);

  // Si el perfil cambia externamente
  useEffect(() => {
    if (perfil?.telefono_verificado) {
      setModoEdicion(false);
    }
  }, [perfil?.telefono_verificado]);

  // Sincroniza el campo de teléfono cuando llega el perfil y no hay texto en edición activa
  useEffect(() => {
    if (perfil?.telefono) {
      const limpioPerfil = perfil.telefono
        .replace(/^\+51\s?/, '')
        .replace(/\D/g, '');
      setNumeroTelefono((actual) => (actual.trim().length === 0 ? limpioPerfil : actual));
    }
  }, [perfil?.telefono]);

  function completarVerificacionLocal(perfilActualizado: Profile, mensajeExito: string) {
    setPerfilStore(perfilActualizado);
    onPerfilActualizado?.(perfilActualizado);
    setModoEdicion(false);
    setPaso('ingreso_numero');
    setCodigoOtp('');
    setVerificationId(null);
    setTelefonoPendiente(null);
    setIntentosFallidosOtp(0);
    setExito(mensajeExito);
  }

  function prepararIngresoCodigo(idVerificacion: string, telefonoE164: string) {
    setVerificationId(idVerificacion);
    setTelefonoPendiente(telefonoE164);
    setPaso('ingreso_codigo');
    setCodigoOtp('');
    setIntentosFallidosOtp(0);
    setSegundosRestantes(60);
    setExito(`Código de 6 dígitos enviado por SMS a ${telefonoE164}`);
    toast.info(
      'Código SMS enviado',
      `Revisa el código de 6 dígitos enviado a ${telefonoE164}.`,
    );
  }

  async function handleSolicitarCodigo() {
    setError(null);
    setExito(null);

    let telefonoE164: string;
    try {
      telefonoE164 = normalizarTelefonoPeruE164(numeroTelefono);
    } catch (e: unknown) {
      setError(
        e instanceof Error
          ? e.message
          : 'Por favor ingresa un número de celular de 9 dígitos que comience con 9.',
      );
      return;
    }

    // Evitar re-verificar el mismo número que ya está verificado en el perfil actual
    const telefonoPerfilNormalizado = (() => {
      if (!perfil?.telefono) return null;
      try {
        return normalizarTelefonoPeruE164(perfil.telefono);
      } catch {
        return null;
      }
    })();

    if (
      perfil?.telefono_verificado &&
      telefonoPerfilNormalizado === telefonoE164 &&
      auth.currentUser?.phoneNumber === telefonoE164
    ) {
      setError('Este número ya está verificado en tu cuenta actual. Ingresa uno diferente si deseas cambiarlo.');
      return;
    }

    setCargando(true);
    try {
      // 1. Verificar disponibilidad ANTES de enviar SMS para no pasar al código si ya está en uso
      const disponibilidad =
        await authRepository.verificarDisponibilidadTelefono(telefonoE164);
      if (!disponibilidad.disponible) {
        setError(
          'Este número de celular ya está registrado y verificado en otra cuenta. Inicia sesión con esa cuenta o utiliza otro número.',
        );
        return;
      }

      // 2. Si Firebase Auth ya tiene ese mismo número vinculado a esta cuenta, sincronizar sin re-enviar SMS
      if (auth.currentUser?.phoneNumber === telefonoE164) {
        const actualizado = await authRepository.sincronizarTelefonoYaVerificadoEnAuth();
        if (actualizado) {
          completarVerificacionLocal(
            actualizado,
            '¡Tu número telefónico ya estaba verificado y fue sincronizado!',
          );
          return;
        }
      }

      if (Platform.OS === 'web') {
        if (recaptchaWebRef.current) {
          try {
            recaptchaWebRef.current.clear();
          } catch {
            // Ignorar
          }
          recaptchaWebRef.current = null;
        }
        const verifier = new RecaptchaVerifier(auth, RECAPTCHA_WEB_CONTAINER_ID, {
          size: 'invisible',
        });
        recaptchaWebRef.current = verifier;
        const res = await authRepository.enviarCodigoSmsWeb(telefonoE164, verifier);
        prepararIngresoCodigo(res.verificationId, res.telefonoE164);
      } else {
        const res = await authRepository.enviarCodigoSmsNativo(
          telefonoE164,
          paso === 'ingreso_codigo',
        );
        const codigoAuto = res.codigoAutoVerificado?.trim() ?? '';
        if (res.verificationId && /^\d{6}$/.test(codigoAuto)) {
          const perfilActualizado =
            await authRepository.confirmarCodigoTelefonoFirebase(
              res.verificationId,
              codigoAuto,
              res.telefonoE164,
            );
          completarVerificacionLocal(
            perfilActualizado,
            '¡Tu número telefónico ha sido verificado automáticamente!',
          );
          toast.exito(
            'Teléfono verificado',
            'Tu número quedó verificado y guardado en tu cuenta Haku Ride.',
          );
          return;
        }
        prepararIngresoCodigo(res.verificationId, res.telefonoE164);
      }
    } catch (e: unknown) {
      setError(traducirErrorFirebaseAuth(e, 'telefono'));
    } finally {
      setCargando(false);
    }
  }

  async function handleConfirmarCodigo() {
    setError(null);
    setExito(null);

    let limpio: string;
    try {
      limpio = validarCodigoOtp(codigoOtp);
    } catch (e: unknown) {
      setError(
        e instanceof Error ? e.message : 'Ingresa el código completo de 6 dígitos.',
      );
      return;
    }

    if (!verificationId || !telefonoPendiente) {
      setError('La sesión de verificación expiró. Solicita un nuevo código SMS.');
      setPaso('ingreso_numero');
      return;
    }

    if (intentosFallidosOtp >= MAX_INTENTOS_OTP) {
      setVerificationId(null);
      setCodigoOtp('');
      setPaso('ingreso_numero');
      setError(
        'Alcanzaste el máximo de intentos fallidos. Solicita un nuevo código SMS.',
      );
      return;
    }

    setCargando(true);
    try {
      const perfilActualizado =
        await authRepository.confirmarCodigoTelefonoFirebase(
          verificationId,
          limpio,
          telefonoPendiente,
        );
      completarVerificacionLocal(
        perfilActualizado,
        '¡Tu número telefónico ha sido verificado con éxito!',
      );
      toast.exito(
        'Teléfono verificado',
        'Tu número telefónico fue verificado y guardado correctamente.',
      );
    } catch (e: unknown) {
      const mensajeTraducido = traducirErrorFirebaseAuth(e, 'telefono');

      if (esErrorTelefonoEnUso(e) || esErrorSesionOtpInvalida(e)) {
        setVerificationId(null);
        setTelefonoPendiente(null);
        setCodigoOtp('');
        setIntentosFallidosOtp(0);
        setPaso('ingreso_numero');
        setError(mensajeTraducido);
        return;
      }

      const nuevosIntentos = intentosFallidosOtp + 1;
      setIntentosFallidosOtp(nuevosIntentos);
      if (nuevosIntentos >= MAX_INTENTOS_OTP) {
        setVerificationId(null);
        setTelefonoPendiente(null);
        setCodigoOtp('');
        setPaso('ingreso_numero');
        setError(
          'Superaste el límite de 5 intentos con el código SMS. Solicita un código nuevo.',
        );
      } else {
        const restantes = MAX_INTENTOS_OTP - nuevosIntentos;
        setError(
          `${mensajeTraducido} (${restantes} ${restantes === 1 ? 'intento restante' : 'intentos restantes'}).`,
        );
      }
    } finally {
      setCargando(false);
    }
  }

  return (
    <View style={[styles.card, sombras.suave]}>
      <View style={styles.cabecera}>
        <View style={styles.tituloFila}>
          <Icono nombre="escudo" size={18} color={colores.secundario} />
          <Text style={styles.tituloCard}>Teléfono y Seguridad</Text>
        </View>
        {perfil?.telefono_verificado && !modoEdicion && (
          <View style={styles.badgeVerificado}>
            <Icono nombre="check" size={11} color={colores.exitoOscuro} strokeWidth={2.8} />
            <Text style={styles.textoBadge}>VERIFICADO</Text>
          </View>
        )}
      </View>

      {/* Estado 1: Teléfono ya verificado y no está en modo edición */}
      {perfil?.telefono_verificado && !modoEdicion ? (
        <View style={styles.seccionVerificada}>
          <Text style={styles.labelCampo}>Número registrado:</Text>
          <Text style={styles.valorTelefono}>{perfil.telefono}</Text>
          <Text style={styles.subtextoVerificado}>
            Tu cuenta ya dispone de autenticación y número verificado contra números falsos.
          </Text>

          <Button
            label="Cambiar número de teléfono"
            variante="secundario"
            onPress={() => {
              setModoEdicion(true);
              setPaso('ingreso_numero');
              setError(null);
              setExito(null);
            }}
            estilo={styles.botonCambiar}
          />
        </View>
      ) : (
        /* Estado 2: Modo edición o teléfono no verificado */
        <View style={styles.seccionFormulario}>
          {!perfil?.telefono_verificado && (
            <View style={styles.alertaAdvertencia}>
              <Icono nombre="alerta" size={16} color={colores.advertenciaOscuro} />
              <Text style={styles.textoAdvertencia}>
                Debes verificar tu celular con código SMS para poder solicitar o aceptar viajes con seguridad.
              </Text>
            </View>
          )}

          {exito ? (
            <View style={styles.bannerExito}>
              <Text style={styles.mensajeExito}>{exito}</Text>
            </View>
          ) : null}
          {error ? (
            <View style={styles.bannerError}>
              <Text style={styles.mensajeError}>{error}</Text>
            </View>
          ) : null}

          {Platform.OS === 'web' ? <View nativeID={RECAPTCHA_WEB_CONTAINER_ID} /> : null}

          {paso === 'ingreso_numero' ? (
            <View>
              <Text style={styles.labelInput}>Número de celular (Perú)</Text>
              <View style={styles.inputContainer}>
                <View style={styles.prefijoPeru}>
                  <Icono nombre="telefono" size={14} color={colores.secundario} />
                  <Text style={styles.textoPrefijo}>PE +51</Text>
                </View>
                <TextInput
                  style={styles.inputTelefono}
                  placeholder="984 123 456"
                  placeholderTextColor="#9CA3AF"
                  keyboardType="phone-pad"
                  maxLength={9}
                  value={numeroTelefono}
                  onChangeText={(txt) => {
                    setNumeroTelefono(txt.replace(/\D/g, '').slice(0, 9));
                    if (error) setError(null);
                  }}
                />
              </View>
              <Text style={styles.ayudaInput}>
                Verificaremos primero que el número esté disponible antes de enviar el SMS.
              </Text>

              <Button
                label="Enviar código de verificación"
                onPress={handleSolicitarCodigo}
                cargando={cargando}
                estilo={styles.botonAccion}
              />

              {perfil?.telefono_verificado && (
                <Button
                  label="Cancelar"
                  variante="secundario"
                  onPress={() => {
                    setModoEdicion(false);
                    setError(null);
                  }}
                  estilo={styles.botonCancelar}
                />
              )}
            </View>
          ) : (
            /* Paso 2: Ingreso de Código OTP con 6 casillas estilo Stitch */
            <View>
              <Text style={styles.labelInput}>Ingresa el código SMS de 6 dígitos</Text>
              <Pressable
                onPress={() => otpInputRef.current?.focus()}
                style={styles.filaCajasOtp}
                accessibilityLabel="Ingresar código SMS de 6 dígitos"
              >
                {Array.from({ length: 6 }).map((_, idx) => {
                  const digito = codigoOtp[idx] ?? '';
                  const activa =
                    idx === codigoOtp.length ||
                    (codigoOtp.length === 6 && idx === 5);
                  return (
                    <View
                      key={idx}
                      style={[
                        styles.cajaDigitoOtp,
                        Boolean(digito) && styles.cajaDigitoOtpLlena,
                        activa && styles.cajaDigitoOtpActiva,
                      ]}
                    >
                      {digito ? (
                        <Text style={styles.textoDigitoOtp}>{digito}</Text>
                      ) : activa ? (
                        <View style={styles.cursorOtp} />
                      ) : null}
                    </View>
                  );
                })}
                <TextInput
                  ref={otpInputRef}
                  style={styles.inputOtpOculto}
                  keyboardType="number-pad"
                  textContentType="oneTimeCode"
                  autoComplete="sms-otp"
                  maxLength={6}
                  value={codigoOtp}
                  onChangeText={(txt) => setCodigoOtp(txt.replace(/\D/g, '').slice(0, 6))}
                  autoFocus
                />
              </Pressable>

              <Button
                label="Validar y Confirmar Teléfono"
                onPress={handleConfirmarCodigo}
                cargando={cargando}
                estilo={styles.botonAccion}
              />

              <View style={styles.filaAccionesSecundarias}>
                <Button
                  label={
                    segundosRestantes > 0
                      ? `Reenviar en ${segundosRestantes}s`
                      : 'Reenviar código'
                  }
                  variante="secundario"
                  deshabilitado={segundosRestantes > 0 || cargando}
                  onPress={handleSolicitarCodigo}
                  estilo={styles.botonReenviar}
                />

                <Button
                  label="Cambiar número"
                  variante="secundario"
                  onPress={() => {
                    setPaso('ingreso_numero');
                    setVerificationId(null);
                    setCodigoOtp('');
                    setError(null);
                  }}
                  estilo={styles.botonReenviar}
                />
              </View>
            </View>
          )}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colores.fondo,
    borderRadius: radios.lg,
    padding: 18,
    marginVertical: 12,
    borderWidth: 1,
    borderColor: colores.borde,
  },
  cabecera: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: colores.bordeSuave,
    paddingBottom: 10,
  },
  tituloFila: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  tituloCard: {
    fontSize: 16,
    fontWeight: '800',
    color: colores.texto,
  },
  badgeVerificado: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colores.exitoSuave,
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: radios.sm,
    borderWidth: 1,
    borderColor: colores.exitoBorde,
  },
  textoBadge: {
    color: colores.exitoOscuro,
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.4,
  },
  seccionVerificada: {
    paddingVertical: 4,
  },
  filaCajasOtp: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 8,
    marginBottom: 14,
    position: 'relative',
  },
  cajaDigitoOtp: {
    flex: 1,
    height: 54,
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: colores.borde,
    backgroundColor: colores.superficie,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cajaDigitoOtpLlena: {
    backgroundColor: colores.primarioSuave,
    borderColor: colores.primario,
  },
  cajaDigitoOtpActiva: {
    borderWidth: 2,
    borderColor: colores.primario,
    backgroundColor: colores.primarioSuave,
  },
  textoDigitoOtp: {
    fontSize: 22,
    fontWeight: '900',
    color: colores.texto,
  },
  cursorOtp: {
    width: 2.5,
    height: 22,
    borderRadius: 2,
    backgroundColor: colores.primario,
  },
  inputOtpOculto: {
    position: 'absolute',
    opacity: 0.01,
    width: '100%',
    height: '100%',
  },
  labelCampo: {
    fontSize: 12,
    color: colores.textoSuave,
    fontWeight: '500',
  },
  valorTelefono: {
    fontSize: 18,
    fontWeight: '800',
    color: colores.texto,
    marginTop: 2,
  },
  subtextoVerificado: {
    fontSize: 12,
    color: colores.exitoOscuro,
    marginTop: 6,
    lineHeight: 16,
  },
  botonCambiar: {
    marginTop: 14,
    paddingVertical: 10,
    minHeight: 40,
  },
  seccionFormulario: {
    paddingVertical: 2,
  },
  alertaAdvertencia: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    backgroundColor: colores.advertenciaSuave,
    borderWidth: 1,
    borderColor: colores.advertenciaBorde,
    borderRadius: radios.md - 2,
    padding: 10,
    marginBottom: 12,
  },
  textoAdvertencia: {
    flex: 1,
    color: colores.advertenciaOscuro,
    fontSize: 12,
    lineHeight: 17,
    fontWeight: '500',
  },
  bannerExito: {
    backgroundColor: colores.exitoSuave,
    borderWidth: 1,
    borderColor: colores.exitoBorde,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
    marginBottom: 10,
  },
  mensajeExito: {
    color: colores.exitoOscuro,
    fontSize: 12,
    fontWeight: '600',
    lineHeight: 17,
  },
  bannerError: {
    backgroundColor: colores.peligroSuave,
    borderWidth: 1,
    borderColor: colores.peligroBorde,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
    marginBottom: 10,
  },
  mensajeError: {
    color: colores.peligroOscuro,
    fontSize: 12,
    fontWeight: '600',
    lineHeight: 17,
  },
  ayudaInput: {
    fontSize: 11,
    color: colores.textoSuave,
    marginTop: 6,
    lineHeight: 15,
  },
  labelInput: {
    fontSize: 13,
    fontWeight: '700',
    color: colores.textoSecundario,
    marginBottom: 6,
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: colores.borde,
    borderRadius: radios.md,
    backgroundColor: colores.superficie,
    overflow: 'hidden',
  },
  prefijoPeru: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colores.secundarioSuave,
    paddingHorizontal: 12,
    paddingVertical: 13,
    borderRightWidth: 1,
    borderRightColor: colores.borde,
  },
  textoPrefijo: {
    fontSize: 13,
    fontWeight: '800',
    color: colores.secundario,
  },
  inputTelefono: {
    flex: 1,
    paddingHorizontal: 12,
    paddingVertical: 12,
    fontSize: 16,
    color: colores.texto,
    fontWeight: '700',
  },
  inputCodigoOtp: {
    borderWidth: 2,
    borderColor: colores.primario,
    borderRadius: radios.md,
    backgroundColor: colores.primarioSuave,
    paddingVertical: 12,
    fontSize: 24,
    fontWeight: '800',
    color: colores.primario,
    textAlign: 'center',
    letterSpacing: 8,
  },
  botonAccion: {
    marginTop: 14,
  },
  botonCancelar: {
    marginTop: 8,
    paddingVertical: 10,
    minHeight: 40,
  },
  filaAccionesSecundarias: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 10,
  },
  botonReenviar: {
    flex: 1,
    paddingVertical: 8,
    minHeight: 38,
  },
});
