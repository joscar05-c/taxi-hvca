import { useState } from 'react';
import {
  ActivityIndicator,
  Linking,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { seguridadRepository } from '../data/seguridad.repository';
import type { Coordenadas, UserRole } from '../domain/types';
import { dispararHaptic } from '../utils/notificaciones';
import { Icono } from './Icono';
import { colores, radios, sombras } from './theme';

export interface BotonSosModalProps {
  solicitudId: string;
  usuarioId: string;
  usuarioRol: UserRole;
  usuarioNombre: string;
  usuarioTelefono?: string | null;
  contraparteNombre?: string | null;
  vehiculo?: string | null;
  coords?: Coordenadas | null;
  direccion?: string | null;
  urlSeguimiento?: string | null;
}

/**
 * Botón SOS de emergencia en viaje con modal de acción inmediata:
 * 1) Alerta crítica en vivo al Panel Admin (`alertas_sos`)
 * 2) Llamada directa al 105 (Policía Nacional del Perú)
 * 3) Envío rápido de ubicación de emergencia por WhatsApp
 */
export function BotonSosModal(props: BotonSosModalProps) {
  const insets = useSafeAreaInsets();
  const [visible, setVisible] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [alertaEnviada, setAlertaEnviada] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function manejarEnviarAlertaCentral() {
    setEnviando(true);
    setError(null);
    void dispararHaptic('error');
    try {
      await seguridadRepository.enviarAlertaSos({
        solicitudId: props.solicitudId,
        usuarioId: props.usuarioId,
        usuarioRol: props.usuarioRol,
        usuarioNombre: props.usuarioNombre,
        usuarioTelefono: props.usuarioTelefono,
        contraparteNombre: props.contraparteNombre,
        vehiculo: props.vehiculo,
        coords: props.coords,
        direccion: props.direccion,
      });
      setAlertaEnviada(true);
      void dispararHaptic('exito');
    } catch (e) {
      setError(
        e instanceof Error ? e.message : 'No se pudo enviar la alerta SOS.',
      );
    } finally {
      setEnviando(false);
    }
  }

  async function llamarPolicia105() {
    void dispararHaptic('medio');
    try {
      await Linking.openURL('tel:105');
    } catch {
      setError('No se pudo abrir el marcador telefónico. Llama al 105.');
    }
  }

  async function compartirEmergenciaWhatsApp() {
    void dispararHaptic('medio');
    const mapsLink = props.coords
      ? `https://www.google.com/maps?q=${props.coords.latitude},${props.coords.longitude}`
      : null;
    const lineas = [
      '🚨 *ALERTA DE EMERGENCIA — HAKU RIDE*',
      `Necesito ayuda urgente durante mi viaje.`,
      `Rol: ${props.usuarioRol === 'conductor' ? 'Conductor' : 'Pasajero'} (${props.usuarioNombre})`,
      props.contraparteNombre
        ? `${props.usuarioRol === 'conductor' ? 'Pasajero' : 'Conductor'}: ${props.contraparteNombre}`
        : null,
      props.vehiculo ? `Vehículo: ${props.vehiculo}` : null,
      props.direccion ? `Referencia: ${props.direccion}` : null,
      mapsLink ? `Ubicación GPS: ${mapsLink}` : null,
      props.urlSeguimiento ? `Seguimiento en vivo: ${props.urlSeguimiento}` : null,
    ].filter(Boolean);

    const texto = encodeURIComponent(lineas.join('\n'));
    await Linking.openURL(`https://wa.me/?text=${texto}`);
  }

  return (
    <>
      <Pressable
        onPress={() => {
          void dispararHaptic('advertencia');
          setError(null);
          setVisible(true);
        }}
        style={({ pressed }) => [
          styles.botonSosCompacto,
          pressed && styles.presionado,
        ]}
        accessibilityRole="button"
        accessibilityLabel="Emergencia SOS"
      >
        <Icono nombre="sos" size={14} color="#FFFFFF" />
        <Text style={styles.textoSosCompacto}>SOS</Text>
      </Pressable>

      <Modal
        visible={visible}
        transparent
        statusBarTranslucent
        animationType="fade"
        onRequestClose={() => setVisible(false)}
      >
        <View
          style={[
            styles.overlay,
            { paddingBottom: Math.max(insets.bottom, 20) + 12 },
          ]}
        >
          <View style={[styles.card, sombras.fuerte]}>
            <View style={styles.cabecera}>
              <View style={styles.circuloSos}>
                <Icono nombre="sos" size={24} color="#FFFFFF" />
              </View>
              <View style={styles.flexUno}>
                <Text style={styles.titulo}>Centro de Emergencia SOS</Text>
                <Text style={styles.subtitulo}>
                  Acciones inmediatas de seguridad Haku Ride
                </Text>
              </View>
              <Pressable
                onPress={() => setVisible(false)}
                style={styles.botonCerrar}
                accessibilityLabel="Cerrar"
              >
                <Icono nombre="cerrar" size={18} color={colores.textoSecundario} />
              </Pressable>
            </View>

            {alertaEnviada ? (
              <View style={styles.bannerExito}>
                <Icono nombre="checkCirculo" size={18} color={colores.exitoOscuro} />
                <Text style={styles.textoExito}>
                  Alerta SOS enviada a Central Haku Ride con tu ubicación en tiempo real.
                </Text>
              </View>
            ) : null}

            {error ? (
              <View style={styles.bannerError}>
                <Text style={styles.textoError}>{error}</Text>
              </View>
            ) : null}

            <Pressable
              disabled={enviando}
              onPress={() => void manejarEnviarAlertaCentral()}
              style={({ pressed }) => [
                styles.accionPrincipal,
                pressed && styles.presionado,
              ]}
            >
              {enviando ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <Icono nombre="sos" size={18} color="#FFFFFF" />
              )}
              <View style={styles.flexUno}>
                <Text style={styles.tituloAccionPrincipal}>
                  {alertaEnviada
                    ? 'Reenviar alerta a Central Haku Ride'
                    : 'Enviar Alerta SOS a Central'}
                </Text>
                <Text style={styles.descAccionPrincipal}>
                  Registra tu GPS, vehículo y datos en el Panel de Emergencias
                </Text>
              </View>
            </Pressable>

            <Pressable
              onPress={() => void llamarPolicia105()}
              style={({ pressed }) => [
                styles.accionSecundaria,
                pressed && styles.presionado,
              ]}
            >
              <Icono nombre="telefono" size={18} color={colores.peligroOscuro} />
              <View style={styles.flexUno}>
                <Text style={styles.tituloAccionSec}>Llamar a Policía Nacional (105)</Text>
                <Text style={styles.descAccionSec}>
                  Llamada de emergencia directa desde tu teléfono
                </Text>
              </View>
            </Pressable>

            <Pressable
              onPress={() => void compartirEmergenciaWhatsApp()}
              style={({ pressed }) => [
                styles.accionSecundaria,
                styles.accionWhatsapp,
                pressed && styles.presionado,
              ]}
            >
              <Icono nombre="mensaje" size={18} color={colores.exitoOscuro} />
              <View style={styles.flexUno}>
                <Text style={[styles.tituloAccionSec, { color: colores.exitoOscuro }]}>
                  Avisar a contacto por WhatsApp
                </Text>
                <Text style={styles.descAccionSec}>
                  Envía tu GPS actual, placa y enlace de seguimiento
                </Text>
              </View>
            </Pressable>

            <Pressable
              onPress={() => setVisible(false)}
              style={styles.botonCancelar}
            >
              <Text style={styles.textoCancelar}>Cerrar</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  botonSosCompacto: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    backgroundColor: '#DC2626',
    borderRadius: radios.pill,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  textoSosCompacto: {
    fontSize: 11,
    fontWeight: '900',
    color: '#FFFFFF',
    letterSpacing: 0.5,
  },
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.72)',
    justifyContent: 'center',
    padding: 20,
  },
  card: {
    backgroundColor: colores.fondo,
    borderRadius: radios.xl,
    padding: 20,
    gap: 12,
  },
  cabecera: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 2,
  },
  circuloSos: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#DC2626',
    alignItems: 'center',
    justifyContent: 'center',
  },
  flexUno: {
    flex: 1,
  },
  titulo: {
    fontSize: 16,
    fontWeight: '900',
    color: colores.texto,
  },
  subtitulo: {
    fontSize: 12,
    color: colores.textoSecundario,
    marginTop: 1,
  },
  botonCerrar: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: colores.superficieSecundaria,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bannerExito: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: colores.exitoSuave,
    borderWidth: 1,
    borderColor: colores.exitoBorde,
    borderRadius: radios.md,
    padding: 10,
  },
  textoExito: {
    flex: 1,
    fontSize: 12,
    fontWeight: '700',
    color: colores.exitoOscuro,
  },
  bannerError: {
    backgroundColor: colores.peligroSuave,
    borderRadius: radios.md,
    padding: 10,
  },
  textoError: {
    fontSize: 12,
    fontWeight: '700',
    color: colores.peligroOscuro,
  },
  accionPrincipal: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: '#DC2626',
    borderRadius: radios.lg,
    padding: 14,
  },
  tituloAccionPrincipal: {
    fontSize: 14,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  descAccionPrincipal: {
    fontSize: 11,
    color: 'rgba(255,255,255,0.88)',
    marginTop: 2,
  },
  accionSecundaria: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: colores.peligroSuave,
    borderWidth: 1,
    borderColor: '#FECACA',
    borderRadius: radios.lg,
    padding: 13,
  },
  accionWhatsapp: {
    backgroundColor: colores.exitoSuave,
    borderColor: colores.exitoBorde,
  },
  tituloAccionSec: {
    fontSize: 13,
    fontWeight: '800',
    color: colores.peligroOscuro,
  },
  descAccionSec: {
    fontSize: 11,
    color: colores.textoSecundario,
    marginTop: 2,
  },
  botonCancelar: {
    alignItems: 'center',
    paddingVertical: 8,
  },
  textoCancelar: {
    fontSize: 13,
    fontWeight: '700',
    color: colores.textoSecundario,
  },
  presionado: {
    opacity: 0.82,
  },
});
