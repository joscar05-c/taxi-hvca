import { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useAlturaTeclado } from '../hooks/useAlturaTeclado';

import {
  MENSAJES_RAPIDOS_CONDUCTOR,
  MENSAJES_RAPIDOS_PASAJERO,
  type MensajeChatViaje,
  type UserRole,
} from '../domain/types';
import { Icono } from './Icono';
import { colores, radios, sombras } from './theme';

export interface ChatViajeModalProps {
  visible: boolean;
  onCerrar: () => void;
  mensajes: MensajeChatViaje[];
  usuarioId: string;
  rolUsuario: UserRole;
  nombreContraparte: string;
  subtituloContraparte?: string | null;
  enviando: boolean;
  onEnviar: (texto: string) => Promise<void>;
}

function formatearHora(iso: string): string {
  const fecha = new Date(iso);
  if (Number.isNaN(fecha.getTime())) return '';
  return fecha.toLocaleTimeString('es-PE', {
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function ChatViajeModal({
  visible,
  onCerrar,
  mensajes,
  usuarioId,
  rolUsuario,
  nombreContraparte,
  subtituloContraparte,
  enviando,
  onEnviar,
}: ChatViajeModalProps) {
  const insets = useSafeAreaInsets();
  const alturaTeclado = useAlturaTeclado();
  const [borrador, setBorrador] = useState('');
  const [errorEnvio, setErrorEnvio] = useState<string | null>(null);
  const listaRef = useRef<FlatList<MensajeChatViaje>>(null);

  const rapidos =
    rolUsuario === 'conductor'
      ? MENSAJES_RAPIDOS_CONDUCTOR
      : MENSAJES_RAPIDOS_PASAJERO;

  useEffect(() => {
    if (visible && mensajes.length > 0) {
      const timer = setTimeout(() => {
        listaRef.current?.scrollToEnd({ animated: true });
      }, 120);
      return () => clearTimeout(timer);
    }
  }, [visible, mensajes.length]);

  async function manejarEnviar(textoExplicito?: string) {
    const contenido = (textoExplicito ?? borrador).trim();
    if (!contenido || enviando) return;
    setErrorEnvio(null);
    if (!textoExplicito) setBorrador('');
    try {
      await onEnviar(contenido);
    } catch (e) {
      if (!textoExplicito) setBorrador(contenido);
      setErrorEnvio(
        e instanceof Error ? e.message : 'No se pudo enviar el mensaje.',
      );
    }
  }

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={onCerrar}
    >
      <View
        style={[
          styles.contenedor,
          { paddingBottom: alturaTeclado > 0 ? alturaTeclado : 0 },
        ]}
      >
        {/* Cabecera Haku Ride */}
        <View
          style={[
            styles.cabecera,
            { paddingTop: Math.max(insets.top, 14) + 6 },
          ]}
        >
          <View style={styles.avatar}>
            <Text style={styles.textoAvatar}>
              {(nombreContraparte || 'H').slice(0, 2).toUpperCase()}
            </Text>
          </View>
          <View style={styles.flexUno}>
            <Text style={styles.titulo} numberOfLines={1}>
              {nombreContraparte}
            </Text>
            <Text style={styles.subtitulo} numberOfLines={1}>
              {subtituloContraparte ||
                (rolUsuario === 'conductor'
                  ? 'Chat directo con tu pasajero'
                  : 'Chat directo con tu conductor')}
            </Text>
          </View>
          <Pressable
            onPress={onCerrar}
            style={styles.botonCerrar}
            accessibilityLabel="Cerrar chat"
          >
            <Icono nombre="cerrar" size={20} color={colores.fondo} />
          </Pressable>
        </View>

        {/* Lista de mensajes */}
        <FlatList
          ref={listaRef}
          data={mensajes}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listaContenido}
          ListEmptyComponent={
            <View style={styles.vacio}>
              <View style={styles.circuloVacio}>
                <Icono nombre="mensaje" size={28} color={colores.primario} />
              </View>
              <Text style={styles.tituloVacio}>Chat del viaje activo</Text>
              <Text style={styles.textoVacio}>
                Coordina tu punto exacto de encuentro con un mensaje rápido o escribe abajo.
              </Text>
            </View>
          }
          renderItem={({ item }) => {
            const esMio = item.remitente_id === usuarioId;
            return (
              <View
                style={[
                  styles.filaBurbuja,
                  esMio ? styles.filaDerecha : styles.filaIzquierda,
                ]}
              >
                <View
                  style={[
                    styles.burbuja,
                    esMio ? styles.burbujaMia : styles.burbujaOtra,
                  ]}
                >
                  <Text
                    style={[
                      styles.textoBurbuja,
                      esMio ? styles.textoMio : styles.textoOtro,
                    ]}
                  >
                    {item.texto}
                  </Text>
                  <Text
                    style={[
                      styles.horaBurbuja,
                      esMio ? styles.horaMia : styles.horaOtra,
                    ]}
                  >
                    {formatearHora(item.created_at)}
                  </Text>
                </View>
              </View>
            );
          }}
        />

        {errorEnvio ? (
          <View style={styles.bannerError}>
            <Text style={styles.textoError}>{errorEnvio}</Text>
          </View>
        ) : null}

        {/* Mensajes rápidos de 1 toque */}
        <View style={styles.barraRapidos}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.listaRapidos}
          >
            {rapidos.map((frase) => (
              <Pressable
                key={frase}
                disabled={enviando}
                onPress={() => void manejarEnviar(frase)}
                style={({ pressed }) => [
                  styles.chipRapido,
                  pressed && styles.presionado,
                ]}
              >
                <Text style={styles.textoChipRapido}>{frase}</Text>
              </Pressable>
            ))}
          </ScrollView>
        </View>

        {/* Caja de escritura */}
        <View
          style={[
            styles.barraInput,
            sombras.suave,
            {
              paddingBottom:
                alturaTeclado > 0 ? 10 : Math.max(insets.bottom, 16) + 8,
            },
          ]}
        >
          <TextInput
            value={borrador}
            onChangeText={setBorrador}
            placeholder="Escribe un mensaje..."
            placeholderTextColor={colores.textoSuave}
            maxLength={500}
            returnKeyType="send"
            onSubmitEditing={() => void manejarEnviar()}
            style={styles.input}
          />
          <Pressable
            onPress={() => void manejarEnviar()}
            disabled={!borrador.trim() || enviando}
            style={({ pressed }) => [
              styles.botonEnviar,
              (!borrador.trim() || enviando) && styles.botonEnviarDeshabilitado,
              pressed && styles.presionado,
            ]}
            accessibilityLabel="Enviar mensaje"
          >
            {enviando ? (
              <ActivityIndicator size="small" color={colores.fondo} />
            ) : (
              <Icono nombre="enviar" size={18} color={colores.fondo} />
            )}
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  contenedor: {
    flex: 1,
    backgroundColor: colores.superficie,
  },
  cabecera: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingBottom: 14,
    backgroundColor: colores.primario,
  },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colores.acento,
    alignItems: 'center',
    justifyContent: 'center',
  },
  textoAvatar: {
    fontSize: 15,
    fontWeight: '800',
    color: colores.secundario,
  },
  flexUno: {
    flex: 1,
  },
  titulo: {
    fontSize: 16,
    fontWeight: '800',
    color: colores.fondo,
  },
  subtitulo: {
    fontSize: 12,
    color: 'rgba(255,255,255,0.82)',
    marginTop: 1,
  },
  botonCerrar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(255,255,255,0.18)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  listaContenido: {
    flexGrow: 1,
    paddingHorizontal: 14,
    paddingVertical: 14,
    gap: 8,
  },
  vacio: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 28,
    paddingVertical: 48,
    gap: 8,
  },
  circuloVacio: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: colores.primarioSuave,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  tituloVacio: {
    fontSize: 15,
    fontWeight: '800',
    color: colores.texto,
  },
  textoVacio: {
    fontSize: 13,
    color: colores.textoSecundario,
    textAlign: 'center',
    lineHeight: 19,
  },
  filaBurbuja: {
    flexDirection: 'row',
    marginBottom: 4,
  },
  filaDerecha: {
    justifyContent: 'flex-end',
  },
  filaIzquierda: {
    justifyContent: 'flex-start',
  },
  burbuja: {
    maxWidth: '80%',
    paddingHorizontal: 13,
    paddingVertical: 9,
    borderRadius: 16,
  },
  burbujaMia: {
    backgroundColor: colores.primario,
    borderBottomRightRadius: 4,
  },
  burbujaOtra: {
    backgroundColor: colores.fondo,
    borderWidth: 1,
    borderColor: colores.borde,
    borderBottomLeftRadius: 4,
  },
  textoBurbuja: {
    fontSize: 14,
    lineHeight: 20,
  },
  textoMio: {
    color: colores.fondo,
  },
  textoOtro: {
    color: colores.texto,
  },
  horaBurbuja: {
    fontSize: 10,
    marginTop: 4,
    alignSelf: 'flex-end',
  },
  horaMia: {
    color: 'rgba(255,255,255,0.75)',
  },
  horaOtra: {
    color: colores.textoSuave,
  },
  bannerError: {
    marginHorizontal: 14,
    marginBottom: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: radios.md,
    backgroundColor: colores.peligroSuave,
  },
  textoError: {
    fontSize: 12,
    fontWeight: '600',
    color: colores.peligroOscuro,
  },
  barraRapidos: {
    borderTopWidth: 1,
    borderTopColor: colores.borde,
    backgroundColor: colores.fondo,
    paddingVertical: 8,
  },
  listaRapidos: {
    paddingHorizontal: 12,
    gap: 8,
  },
  chipRapido: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: radios.pill,
    backgroundColor: colores.primarioSuave,
    borderWidth: 1,
    borderColor: '#DDD6FE',
  },
  textoChipRapido: {
    fontSize: 12,
    fontWeight: '700',
    color: colores.primario,
  },
  barraInput: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingTop: 10,
    backgroundColor: colores.fondo,
    borderTopWidth: 1,
    borderTopColor: colores.borde,
  },
  input: {
    flex: 1,
    minHeight: 42,
    maxHeight: 96,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 21,
    backgroundColor: colores.superficie,
    borderWidth: 1,
    borderColor: colores.borde,
    fontSize: 14,
    color: colores.texto,
  },
  botonEnviar: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: colores.primario,
    alignItems: 'center',
    justifyContent: 'center',
  },
  botonEnviarDeshabilitado: {
    opacity: 0.45,
  },
  presionado: {
    opacity: 0.78,
  },
});
