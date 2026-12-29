import { useState } from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Redirect } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  Button,
  Icono,
  SeccionLegalYCuenta,
  SeccionVerificacionTelefono,
  TarjetaCambioApp,
  authRepository,
  colores,
  radios,
  sombras,
  useAuthStore,
  useDialog,
  useToast,
} from '@hvca/shared';

export default function PantallaPerfilPasajero() {
  const insets = useSafeAreaInsets();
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
    .slice(0, 2)
    .toUpperCase();

  return (
    <View style={styles.pantalla}>
      <View
        style={[
          styles.cabeceraSuperior,
          { paddingTop: Math.max(insets.top, 16) + 4 },
        ]}
      >
        <Text style={styles.tituloPantalla}>Mi Perfil</Text>
        <Text style={styles.subtituloPantalla}>
          Tu cuenta y seguridad en Haku Ride
        </Text>
      </View>

      <ScrollView
        contentContainerStyle={[
          styles.contenido,
          { paddingBottom: Math.max(insets.bottom, 20) + 16 },
        ]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.columnaCentral}>
          {/* Cabecera del Perfil */}
          <View style={[styles.headerPerfil, sombras.suave]}>
            <View style={styles.avatar}>
              <Text style={styles.textoAvatar}>{iniciales}</Text>
            </View>

            <View style={styles.infoUsuario}>
              <Text style={styles.nombre} numberOfLines={1}>
                {perfil?.nombre || 'Pasajero Haku Ride'}
              </Text>
              <Text style={styles.email} numberOfLines={1}>
                {session.user.email || 'Sin correo asociado'}
              </Text>
              <View style={styles.badgeRol}>
                <Text style={styles.textoBadgeRol}>PASAJERO</Text>
              </View>
            </View>
          </View>

          {/* Métrica / Reputación */}
          <View style={styles.filaMetricas}>
            <View style={[styles.cardMetrica, sombras.suave]}>
              <View style={styles.filaEstadoMetrica}>
                <Icono
                  nombre="estrella"
                  size={16}
                  color={colores.acento}
                  relleno
                />
                <Text style={styles.valorMetrica}>
                  {(perfil?.calificacion_promedio ?? 5.0).toFixed(1)}
                </Text>
              </View>
              <Text style={styles.etiquetaMetrica}>Calificación</Text>
            </View>
            <View style={[styles.cardMetrica, sombras.suave]}>
              <View style={styles.filaEstadoMetrica}>
                <Icono
                  nombre={perfil?.telefono_verificado ? 'escudo' : 'alerta'}
                  size={16}
                  color={
                    perfil?.telefono_verificado
                      ? colores.exito
                      : colores.advertencia
                  }
                />
                <Text style={styles.valorMetrica}>
                  {perfil?.telefono_verificado ? 'Verificado' : 'Pendiente'}
                </Text>
              </View>
              <Text style={styles.etiquetaMetrica}>Teléfono</Text>
            </View>
          </View>

          {/* Sección de Validación Telefónica */}
          <SeccionVerificacionTelefono perfil={perfil} />

          {/* Acceso directo a Haku Ride Conductor */}
          <TarjetaCambioApp
            destino="conductor"
            urlTienda={process.env.EXPO_PUBLIC_CONDUCTOR_STORE_URL}
          />

          {/* Cumplimiento legal y eliminación de cuenta (Google Play) */}
          <SeccionLegalYCuenta rol="pasajero" />

          {/* Botón de Cierre de Sesión */}
          <Button
            label="Cerrar Sesión"
            variante="peligro"
            icono={<Icono nombre="salir" size={17} color="#FFFFFF" />}
            onPress={handleCerrarSesion}
            cargando={cerrandoSesion}
            estilo={styles.botonSalir}
          />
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
  cabeceraSuperior: {
    paddingHorizontal: 20,
    paddingBottom: 14,
    backgroundColor: colores.secundario,
    borderBottomWidth: 1,
    borderBottomColor: colores.secundarioMedio,
  },
  tituloPantalla: {
    fontSize: 22,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: -0.3,
  },
  subtituloPantalla: {
    fontSize: 13,
    color: 'rgba(247, 248, 250, 0.78)',
    marginTop: 2,
  },
  contenido: {
    padding: 16,
    alignItems: 'center',
  },
  columnaCentral: {
    width: '100%',
    maxWidth: 480,
  },
  headerPerfil: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    backgroundColor: colores.fondo,
    padding: 16,
    borderRadius: radios.lg,
    borderWidth: 1,
    borderColor: colores.borde,
    marginBottom: 12,
  },
  avatar: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: colores.primario,
    borderWidth: 2,
    borderColor: colores.acento,
    alignItems: 'center',
    justifyContent: 'center',
  },
  textoAvatar: {
    color: colores.acento,
    fontSize: 22,
    fontWeight: '900',
  },
  infoUsuario: {
    flex: 1,
  },
  nombre: {
    fontSize: 18,
    fontWeight: '800',
    color: colores.texto,
  },
  email: {
    fontSize: 13,
    color: colores.textoSuave,
    marginTop: 2,
  },
  badgeRol: {
    backgroundColor: colores.primarioSuave,
    alignSelf: 'flex-start',
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: radios.sm - 2,
    marginTop: 6,
    borderWidth: 1,
    borderColor: colores.primarioBorde,
  },
  textoBadgeRol: {
    color: colores.secundario,
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  filaMetricas: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 4,
  },
  cardMetrica: {
    flex: 1,
    backgroundColor: colores.fondo,
    borderRadius: radios.lg - 2,
    padding: 14,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colores.borde,
  },
  filaEstadoMetrica: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  valorMetrica: {
    fontSize: 17,
    fontWeight: '800',
    color: colores.texto,
  },
  etiquetaMetrica: {
    fontSize: 11,
    color: colores.textoSuave,
    marginTop: 3,
    fontWeight: '600',
  },
  botonSalir: {
    marginTop: 12,
  },
});
