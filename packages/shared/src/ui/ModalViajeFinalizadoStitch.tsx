import { useEffect, useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';

import type { MetodoPago } from '../domain/types';
import { obtenerInfoMetodoPago } from '../domain/types';
import { Button } from './Button';
import { Icono } from './Icono';
import { LogoHaku } from './LogoHaku';
import { colores, radios, sombras } from './theme';

const CHIPS_PASAJERO = ['Amable', 'Auto limpio', 'Ruta rápida', 'Conducción segura'];
const CHIPS_CONDUCTOR = ['Puntual', 'Respetuoso/a', 'Pago exacto', 'Buen trato'];

export interface ModalViajeFinalizadoStitchProps {
  visible: boolean;
  rol: 'pasajero' | 'conductor';
  precio: number;
  metodoPago?: MetodoPago | null;
  origen: string;
  destino: string;
  distanciaKm?: number | null;
  duracionMin?: number | null;
  contraparteNombre: string;
  contraparteSubtitulo?: string | null;
  enviando?: boolean;
  onEnviarCalificacion: (estrellas: number, comentario?: string) => void | Promise<void>;
  onOmitir?: () => void;
}

/**
 * Pantalla de viaje finalizado y calificación fiel al diseño Stitch de Haku Ride:
 * - Pasajero: Hero amarillo (#FACC15) + check morado + "¡Llegaste a tu destino!"
 * - Conductor: Hero morado (#6D28D9) + check amarillo + "¡Viaje completado!" + monto destacado
 * - Estrellas interactivas y chips de elogio rápido.
 */
export function ModalViajeFinalizadoStitch({
  visible,
  rol,
  precio,
  metodoPago,
  origen,
  destino,
  distanciaKm,
  duracionMin,
  contraparteNombre,
  contraparteSubtitulo,
  enviando = false,
  onEnviarCalificacion,
  onOmitir,
}: ModalViajeFinalizadoStitchProps) {
  const insets = useSafeAreaInsets();
  const [estrellas, setEstrellas] = useState(5);
  const [chipsElegidos, setChipsElegidos] = useState<string[]>([]);

  const esConductor = rol === 'conductor';
  const chipsDisponibles = esConductor ? CHIPS_CONDUCTOR : CHIPS_PASAJERO;
  const infoPago = obtenerInfoMetodoPago(metodoPago);

  useEffect(() => {
    if (visible) {
      setEstrellas(5);
      setChipsElegidos([chipsDisponibles[0]!]);
    }
  }, [visible, esConductor]);

  function toggleChip(chip: string) {
    setChipsElegidos((prev) =>
      prev.includes(chip) ? prev.filter((c) => c !== chip) : [...prev, chip],
    );
  }

  const iniciales = (contraparteNombre || (esConductor ? 'P' : 'C'))
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0] ?? '')
    .join('')
    .toUpperCase() || 'HR';

  const heroBg = esConductor ? colores.primario : colores.acento;
  const montanaBg = esConductor ? '#5B21B6' : '#F4BE0B';

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="fullScreen"
      onRequestClose={onOmitir}
    >
      <View style={[styles.raiz, { backgroundColor: heroBg }]}>
        {/* Hero Superior */}
        <View style={[styles.hero, { paddingTop: Math.max(insets.top, 20) + 10 }]}>
          <View style={styles.filaMarca}>
            <LogoHaku
              size={28}
              variante={esConductor ? 'conductor' : 'oficial'}
            />
            <Text
              style={[
                styles.wordmark,
                { color: esConductor ? '#FFFFFF' : colores.texto },
              ]}
            >
              HAKU RIDE
            </Text>
          </View>

          <View
            style={[
              styles.circuloCheck,
              { backgroundColor: esConductor ? colores.acento : colores.primario },
              sombras.media,
            ]}
          >
            <Icono
              nombre="check"
              size={30}
              color={esConductor ? colores.primario : '#FFFFFF'}
            />
          </View>

          <Text
            style={[
              styles.tituloHero,
              { color: esConductor ? '#FFFFFF' : colores.texto },
            ]}
          >
            {esConductor ? '¡Viaje completado!' : '¡Llegaste a tu destino!'}
          </Text>

          <View style={styles.montanasWrap} pointerEvents="none">
            <Svg width="100%" height={36} viewBox="0 0 390 36" preserveAspectRatio="none">
              <Path
                d="M0 36 L0 22 L80 8 L160 24 L240 6 L325 22 L390 10 L390 36 Z"
                fill={montanaBg}
                opacity={0.55}
              />
            </Svg>
          </View>
        </View>

        {/* Sheet Blanco */}
        <View
          style={[
            styles.sheet,
            { paddingBottom: Math.max(insets.bottom, 20) + 8 },
          ]}
        >
          <ScrollView
            contentContainerStyle={styles.scrollSheet}
            showsVerticalScrollIndicator={false}
          >
            {/* Resumen Tarifa y Ruta */}
            {esConductor ? (
              <View style={styles.cardTarifaConductor}>
                <View style={styles.badgeMetodoConductor}>
                  <Text style={styles.textoBadgeMetodoConductor}>
                    Cobrado con {infoPago.etiqueta}
                  </Text>
                </View>
                <Text style={styles.montoGrandeConductor}>
                  + S/ {Number(precio).toFixed(2)}
                </Text>
                <Text style={styles.rutaConductor} numberOfLines={2}>
                  {origen} → {destino}
                </Text>
              </View>
            ) : (
              <View style={styles.cardTarifaPasajero}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.rutaPasajero} numberOfLines={1}>
                    {origen} → {destino}
                  </Text>
                  <Text style={styles.metaPasajero}>
                    {duracionMin ? `${Math.round(duracionMin)} min · ` : ''}
                    {distanciaKm ? `${distanciaKm.toFixed(1)} km · ` : ''}
                    {infoPago.etiqueta}
                  </Text>
                </View>
                <Text style={styles.montoPasajero}>
                  S/ {Number(precio).toFixed(2)}
                </Text>
              </View>
            )}

            {/* Contraparte */}
            <View style={styles.filaContraparte}>
              <View
                style={[
                  styles.avatar,
                  {
                    backgroundColor: esConductor
                      ? colores.acento
                      : colores.primario,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.textoAvatar,
                    { color: esConductor ? colores.texto : '#FFFFFF' },
                  ]}
                >
                  {iniciales}
                </Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.preguntaCalificar}>
                  {esConductor
                    ? `Califica a ${contraparteNombre}`
                    : `¿Cómo estuvo tu viaje con ${contraparteNombre}?`}
                </Text>
                {contraparteSubtitulo ? (
                  <Text style={styles.subContraparte} numberOfLines={1}>
                    {contraparteSubtitulo}
                  </Text>
                ) : null}
              </View>
            </View>

            {/* Estrellas */}
            <View style={styles.filaEstrellas}>
              {[1, 2, 3, 4, 5].map((n) => {
                const activa = n <= estrellas;
                return (
                  <Pressable
                    key={n}
                    onPress={() => setEstrellas(n)}
                    style={styles.botonEstrella}
                    accessibilityLabel={`${n} estrellas`}
                  >
                    <Icono
                      nombre="estrella"
                      size={38}
                      color={activa ? colores.acento : '#D4C8F2'}
                      relleno={activa}
                    />
                  </Pressable>
                );
              })}
            </View>

            {/* Chips de elogio rápido */}
            <View style={styles.filaChips}>
              {chipsDisponibles.map((chip) => {
                const seleccionado = chipsElegidos.includes(chip);
                return (
                  <Pressable
                    key={chip}
                    onPress={() => toggleChip(chip)}
                    style={[
                      styles.chip,
                      seleccionado && styles.chipActivo,
                    ]}
                  >
                    <Text
                      style={[
                        styles.textoChip,
                        seleccionado && styles.textoChipActivo,
                      ]}
                    >
                      {chip}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </ScrollView>

          <View style={styles.pieBotones}>
            <Button
              label={
                esConductor ? 'Finalizar y buscar viajes' : 'Enviar calificación'
              }
              tamano="lg"
              cargando={enviando}
              onPress={() =>
                void onEnviarCalificacion(
                  estrellas,
                  chipsElegidos.length > 0 ? chipsElegidos.join(' · ') : undefined,
                )
              }
            />
            {onOmitir ? (
              <Pressable
                onPress={onOmitir}
                disabled={enviando}
                style={styles.botonOmitir}
              >
                <Text style={styles.textoOmitir}>Omitir por ahora</Text>
              </Pressable>
            ) : null}
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  raiz: {
    flex: 1,
  },
  hero: {
    alignItems: 'center',
    paddingHorizontal: 24,
    paddingBottom: 26,
    position: 'relative',
    overflow: 'hidden',
  },
  filaMarca: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 18,
  },
  wordmark: {
    fontSize: 16,
    fontWeight: '900',
    fontStyle: 'italic',
    letterSpacing: 0.4,
  },
  circuloCheck: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  tituloHero: {
    fontSize: 27,
    fontWeight: '900',
    fontStyle: 'italic',
    letterSpacing: -0.4,
    textAlign: 'center',
  },
  montanasWrap: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: -2,
    height: 36,
  },
  sheet: {
    flex: 1,
    backgroundColor: colores.fondo,
    borderTopLeftRadius: 32,
    borderTopRightRadius: 32,
    paddingHorizontal: 22,
    paddingTop: 22,
    justifyContent: 'space-between',
  },
  scrollSheet: {
    paddingBottom: 16,
  },
  cardTarifaPasajero: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    backgroundColor: colores.primarioSuave,
    borderRadius: radios.lg,
    borderWidth: 1,
    borderColor: colores.borde,
    padding: 16,
    marginBottom: 22,
  },
  rutaPasajero: {
    fontSize: 14,
    fontWeight: '800',
    color: colores.texto,
  },
  metaPasajero: {
    fontSize: 12,
    color: colores.textoSecundario,
    marginTop: 3,
  },
  montoPasajero: {
    fontSize: 22,
    fontWeight: '900',
    fontStyle: 'italic',
    color: colores.primario,
  },
  cardTarifaConductor: {
    alignItems: 'center',
    backgroundColor: colores.fondo,
    borderRadius: radios.xl,
    borderWidth: 1.8,
    borderColor: colores.primario,
    paddingVertical: 18,
    paddingHorizontal: 16,
    marginBottom: 22,
  },
  badgeMetodoConductor: {
    backgroundColor: colores.primarioSuave,
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: radios.pill,
    marginBottom: 8,
  },
  textoBadgeMetodoConductor: {
    fontSize: 12,
    fontWeight: '800',
    color: colores.texto,
  },
  montoGrandeConductor: {
    fontSize: 32,
    fontWeight: '900',
    fontStyle: 'italic',
    color: colores.primario,
    letterSpacing: -0.5,
  },
  rutaConductor: {
    fontSize: 12,
    color: colores.textoSecundario,
    marginTop: 6,
    textAlign: 'center',
  },
  filaContraparte: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    justifyContent: 'center',
    marginBottom: 20,
    paddingHorizontal: 6,
  },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  textoAvatar: {
    fontSize: 16,
    fontWeight: '900',
    fontStyle: 'italic',
  },
  preguntaCalificar: {
    fontSize: 15,
    fontWeight: '800',
    color: colores.texto,
  },
  subContraparte: {
    fontSize: 12,
    color: colores.textoSuave,
    marginTop: 2,
  },
  filaEstrellas: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 10,
    marginBottom: 20,
  },
  botonEstrella: {
    padding: 4,
  },
  filaChips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 8,
  },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: radios.pill,
    backgroundColor: colores.fondo,
    borderWidth: 1.2,
    borderColor: colores.borde,
  },
  chipActivo: {
    backgroundColor: colores.primarioSuave,
    borderColor: colores.primario,
  },
  textoChip: {
    fontSize: 12,
    fontWeight: '700',
    color: colores.textoSecundario,
  },
  textoChipActivo: {
    color: colores.primario,
  },
  pieBotones: {
    paddingTop: 10,
  },
  botonOmitir: {
    alignItems: 'center',
    paddingVertical: 12,
  },
  textoOmitir: {
    fontSize: 13,
    fontWeight: '700',
    color: colores.textoSuave,
  },
});
