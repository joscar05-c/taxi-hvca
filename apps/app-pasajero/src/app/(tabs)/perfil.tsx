import { useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Redirect } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  CabeceraPantallaStitch,
  Icono,
  SeccionLegalYCuenta,
  SeccionVerificacionTelefono,
  TarjetaCambioApp,
  authRepository,
  colores,
  radios,
  sombras,
  useAlturaTeclado,
  useAuthStore,
  useDialog,
  useToast,
} from '@hvca/shared';

export default function PantallaPerfilPasajero() {
  const insets = useSafeAreaInsets();
  const alturaTeclado = useAlturaTeclado();
  const { session, perfil } = useAuthStore();
  const dialog = useDialog();
  const toast = useToast();
  const [cerrandoSesion, setCerrandoSesion] = useState(false);

  if (!session) {
    return <Redirect href="/login" />;
  }

  function handleCerrarSesion() {
    dialog.confirmar({
      tipo: 'advertencia',
      icono: 'salir',
      titulo: 'Cerrar sesión',
      mensaje: '¿Estás seguro de que deseas salir de tu cuenta de Haku Ride?',
      textoCancelar: 'Cancelar',
      textoConfirmar: 'Sí, salir',
      varianteConfirmar: 'peligro',
      onConfirmar: async () => {
        setCerrandoSesion(true);
        try {
          await authRepository.cerrarSesion();
        } catch (e: unknown) {
          toast.error(
            'Error al salir',
            e instanceof Error ? e.message : 'No se pudo cerrar sesión.',
          );
        } finally {
          setCerrandoSesion(false);
        }
      },
    });
  }

  const iniciales = (perfil?.nombre || session.user.email || 'P')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0] ?? '')
    .join('')
    .toUpperCase() || 'HR';

  return (
    <View style={styles.pantalla}>
      <CabeceraPantallaStitch titulo="Perfil" rol="pasajero" />

      <ScrollView
        contentContainerStyle={[
          styles.contenido,
          {
            paddingBottom:
              alturaTeclado > 0
                ? alturaTeclado + 24
                : Math.max(insets.bottom, 20) + 18,
          },
        ]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.columnaCentral}>
          {/* Tarjeta principal de perfil fiel a Stitch */}
          <View style={[styles.headerPerfil, sombras.suave]}>
            <View style={styles.avatar}>
              <Text style={styles.textoAvatar}>{iniciales}</Text>
            </View>

            <View style={styles.infoUsuario}>
              <Text style={styles.nombre} numberOfLines={2}>
                {perfil?.nombre || 'Pasajero Haku Ride'}
              </Text>
              <Text style={styles.subInfo} numberOfLines={1}>
                {perfil?.telefono || session.user.email || 'Cuenta Haku Ride'}
              </Text>
            </View>

            <View style={styles.pillRating}>
              <Icono nombre="estrella" size={13} color={colores.acentoOscuro} relleno />
              <Text style={styles.textoRating}>
                {(perfil?.calificacion_promedio ?? 5.0).toFixed(2)}
              </Text>
            </View>
          </View>

          {/* Sección de Validación Telefónica (con 6 cajas OTP Stitch) */}
          <SeccionVerificacionTelefono perfil={perfil} />

          {/* Acceso directo a Haku Ride Conductor */}
          <TarjetaCambioApp
            destino="conductor"
            urlTienda={process.env.EXPO_PUBLIC_CONDUCTOR_STORE_URL}
          />

          {/* Cumplimiento legal y eliminación de cuenta (Google Play) */}
          <SeccionLegalYCuenta rol="pasajero" />

          {/* Botón pill blanco de cierre de sesión fiel a Stitch */}
          <Pressable
            onPress={handleCerrarSesion}
            disabled={cerrandoSesion}
            style={({ pressed }) => [
              styles.botonSalirStitch,
              sombras.suave,
              pressed && { opacity: 0.85 },
            ]}
            accessibilityRole="button"
          >
            <Icono nombre="salir" size={18} color={colores.peligro} />
            <Text style={styles.textoSalirStitch}>
              {cerrandoSesion ? 'Cerrando sesión...' : 'Cerrar sesión'}
            </Text>
          </Pressable>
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
    alignItems: 'center',
  },
  columnaCentral: {
    width: '100%',
    maxWidth: 480,
  },
  headerPerfil: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    backgroundColor: colores.fondo,
    padding: 18,
    borderRadius: radios.xl,
    borderWidth: 1,
    borderColor: colores.borde,
    marginBottom: 4,
  },
  avatar: {
    width: 62,
    height: 62,
    borderRadius: 31,
    backgroundColor: colores.primario,
    alignItems: 'center',
    justifyContent: 'center',
  },
  textoAvatar: {
    color: '#FFFFFF',
    fontSize: 22,
    fontWeight: '900',
    fontStyle: 'italic',
  },
  infoUsuario: {
    flex: 1,
  },
  nombre: {
    fontSize: 19,
    fontWeight: '900',
    fontStyle: 'italic',
    color: colores.texto,
    lineHeight: 23,
  },
  subInfo: {
    fontSize: 13,
    color: colores.textoSuave,
    marginTop: 3,
  },
  pillRating: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colores.acentoSuave,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: radios.pill,
  },
  textoRating: {
    fontSize: 13,
    fontWeight: '800',
    color: colores.texto,
  },
  botonSalirStitch: {
    marginTop: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: colores.fondo,
    borderRadius: radios.pill,
    borderWidth: 1.2,
    borderColor: colores.borde,
    paddingVertical: 15,
  },
  textoSalirStitch: {
    fontSize: 15,
    fontWeight: '800',
    color: colores.peligro,
  },
});
