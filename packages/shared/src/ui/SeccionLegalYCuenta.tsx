import { useState } from 'react';
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';

import { authRepository } from '../data/auth.repository';
import { useDialog, useToast } from './HakuFeedbackProvider';
import { Icono } from './Icono';
import { colores, radios, sombras } from './theme';

const PANEL_URL_BASE =
  process.env.EXPO_PUBLIC_PANEL_ADMIN_URL?.replace(/\/+$/, '') ||
  'https://taxi-hvca.vercel.app';

export interface SeccionLegalYCuentaProps {
  /** Rol actual para personalizar textos del diálogo. */
  rol: 'pasajero' | 'conductor';
}

/**
 * Bloque de cumplimiento legal y privacidad (Google Play Store):
 * - Enlaces directos a Política de Privacidad y Términos de Uso.
 * - Eliminación voluntaria de cuenta y datos personales con doble confirmación.
 */
export function SeccionLegalYCuenta({ rol }: SeccionLegalYCuentaProps) {
  const dialog = useDialog();
  const toast = useToast();
  const [eliminando, setEliminando] = useState(false);

  function abrirEnlace(ruta: string) {
    const url = `${PANEL_URL_BASE}${ruta}`;
    void Linking.openURL(url).catch(() => {
      toast.error('No se pudo abrir', 'Intenta nuevamente más tarde.');
    });
  }

  function confirmarEliminacion() {
    dialog.confirmar({
      tipo: 'advertencia',
      icono: 'alerta',
      titulo: '¿Eliminar tu cuenta?',
      mensaje:
        rol === 'conductor'
          ? 'Se borrarán tus datos personales, fotos KYC y acceso a Haku Ride. Esta acción es irreversible.'
          : 'Se borrarán tus datos personales, favoritos y acceso a Haku Ride. Esta acción es irreversible.',
      textoCancelar: 'Cancelar',
      textoConfirmar: 'Continuar',
      varianteConfirmar: 'peligro',
      onConfirmar: () => {
        dialog.confirmar({
          tipo: 'error',
          icono: 'alerta',
          titulo: 'Confirmación definitiva',
          mensaje:
            '¿Confirmas que deseas eliminar permanentemente tu cuenta y desvincular tu celular?',
          textoCancelar: 'No, conservar',
          textoConfirmar: 'Sí, eliminar cuenta',
          varianteConfirmar: 'peligro',
          onConfirmar: async () => {
            setEliminando(true);
            try {
              const res = await authRepository.eliminarMiCuenta();
              toast.exito(
                'Cuenta eliminada',
                res.authEliminada
                  ? 'Tu cuenta y datos personales fueron eliminados definitivamente.'
                  : 'Tus datos personales fueron borrados y tu sesión se cerró correctamente.',
              );
            } catch (e: unknown) {
              toast.error(
                'No se pudo eliminar',
                e instanceof Error
                  ? e.message
                  : 'Ocurrió un error al eliminar tu cuenta.',
              );
            } finally {
              setEliminando(false);
            }
          },
        });
      },
    });
  }

  return (
    <View style={[styles.card, sombras.suave]}>
      <View style={styles.cabecera}>
        <Icono nombre="escudo" size={16} color={colores.primario} />
        <Text style={styles.titulo}>Privacidad y Cuenta</Text>
      </View>

      <Pressable
        onPress={() => abrirEnlace('/privacidad')}
        style={({ pressed }) => [styles.filaEnlace, pressed && styles.presionado]}
        accessibilityRole="link"
      >
        <View style={styles.filaIzq}>
          <Icono nombre="documento" size={16} color={colores.textoSecundario} />
          <Text style={styles.textoEnlace}>Política de Privacidad</Text>
        </View>
        <Icono nombre="chevronDerecha" size={16} color={colores.textoSuave} />
      </Pressable>

      <Pressable
        onPress={() => abrirEnlace('/terminos')}
        style={({ pressed }) => [styles.filaEnlace, pressed && styles.presionado]}
        accessibilityRole="link"
      >
        <View style={styles.filaIzq}>
          <Icono nombre="documento" size={16} color={colores.textoSecundario} />
          <Text style={styles.textoEnlace}>Términos y Condiciones</Text>
        </View>
        <Icono nombre="chevronDerecha" size={16} color={colores.textoSuave} />
      </Pressable>

      <Pressable
        onPress={confirmarEliminacion}
        disabled={eliminando}
        style={({ pressed }) => [
          styles.filaEliminar,
          pressed && styles.presionado,
          eliminando && { opacity: 0.6 },
        ]}
        accessibilityRole="button"
      >
        <View style={styles.filaIzq}>
          <Icono nombre="alerta" size={16} color={colores.peligroOscuro} />
          <Text style={styles.textoEliminar}>
            {eliminando ? 'Eliminando cuenta...' : 'Eliminar mi cuenta y datos'}
          </Text>
        </View>
        <Icono nombre="chevronDerecha" size={16} color={colores.peligroOscuro} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colores.fondo,
    borderRadius: radios.lg,
    padding: 16,
    borderWidth: 1,
    borderColor: colores.borde,
    marginTop: 12,
  },
  cabecera: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingBottom: 10,
    marginBottom: 4,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colores.borde,
  },
  titulo: {
    fontSize: 14,
    fontWeight: '800',
    color: colores.texto,
  },
  filaEnlace: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 11,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colores.bordeSuave,
  },
  filaEliminar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 12,
    paddingBottom: 4,
  },
  filaIzq: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  textoEnlace: {
    fontSize: 13,
    fontWeight: '600',
    color: colores.texto,
  },
  textoEliminar: {
    fontSize: 13,
    fontWeight: '700',
    color: colores.peligroOscuro,
  },
  presionado: {
    opacity: 0.72,
  },
});
