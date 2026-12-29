import type { ReactNode } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';

import { useAlturaTeclado } from '../hooks/useAlturaTeclado';
import { LogoHaku } from './LogoHaku';
import { colores, radios, sombras } from './theme';

export interface PantallaAuthStitchProps {
  rol: 'pasajero' | 'conductor';
  titulo: string;
  subtitulo: string;
  children: ReactNode;
  pieLegal?: string;
}

/**
 * Contenedor de autenticación fiel al diseño Stitch de Haku Ride:
 * - Hero superior amarillo (#FACC15) en Pasajero o morado (#6D28D9) en Conductor con silueta andina.
 * - Sheet blanco inferior con esquinas superiores de 32px y tipografía Black Italic.
 */
export function PantallaAuthStitch({
  rol,
  titulo,
  subtitulo,
  children,
  pieLegal = 'Al continuar aceptas nuestros Términos de uso y Política de privacidad.',
}: PantallaAuthStitchProps) {
  const insets = useSafeAreaInsets();
  const alturaTeclado = useAlturaTeclado();
  const esConductor = rol === 'conductor';
  const colorHero = esConductor ? colores.primario : colores.acento;
  const colorMontanas = esConductor ? '#5B21B6' : '#F4BE0B';

  return (
    <View style={[styles.raiz, { backgroundColor: colorHero }]}>
      <StatusBar
        barStyle={esConductor ? 'light-content' : 'dark-content'}
        backgroundColor={colorHero}
      />
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <ScrollView
          contentContainerStyle={styles.scroll}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          bounces={false}
        >
          {/* Hero superior de marca */}
          <View
            style={[
              styles.hero,
              { paddingTop: Math.max(insets.top, 20) + 14 },
            ]}
          >
            <View style={[styles.marcoLogo, sombras.media]}>
              <LogoHaku
                size={76}
                variante={esConductor ? 'conductor' : 'oficial'}
              />
            </View>
            <View style={styles.filaWordmark}>
              <Text
                style={[
                  styles.wordmark,
                  { color: esConductor ? colores.acento : colores.texto },
                ]}
              >
                HAKU{' '}
              </Text>
              <Text
                style={[
                  styles.wordmark,
                  { color: esConductor ? '#FFFFFF' : colores.texto },
                ]}
              >
                RIDE
              </Text>
            </View>
            {esConductor ? (
              <View style={styles.badgeConductor}>
                <Text style={styles.textoBadgeConductor}>CONDUCTOR</Text>
              </View>
            ) : null}

            {/* Silueta sutil de montañas andinas */}
            <View style={styles.montanasWrap} pointerEvents="none">
              <Svg
                width="100%"
                height={42}
                viewBox="0 0 390 42"
                preserveAspectRatio="none"
              >
                <Path
                  d="M0 42 L0 26 L75 10 L145 28 L230 6 L315 24 L390 12 L390 42 Z"
                  fill={colorMontanas}
                  opacity={0.55}
                />
              </Svg>
            </View>
          </View>

          {/* Tarjeta blanca principal */}
          <View
            style={[
              styles.sheet,
              {
                paddingBottom:
                  alturaTeclado > 0
                    ? alturaTeclado + 20
                    : Math.max(insets.bottom, 24) + 16,
              },
            ]}
          >
            <View style={styles.contenidoCentral}>
              <Text style={styles.titulo}>{titulo}</Text>
              <Text style={styles.subtitulo}>{subtitulo}</Text>

              <View style={styles.cuerpo}>{children}</View>

              {pieLegal ? (
                <Text style={styles.pieLegal}>{pieLegal}</Text>
              ) : null}
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  raiz: {
    flex: 1,
  },
  flex: {
    flex: 1,
  },
  scroll: {
    flexGrow: 1,
  },
  hero: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingBottom: 28,
    position: 'relative',
    overflow: 'hidden',
  },
  marcoLogo: {
    borderRadius: 22,
    borderWidth: 2.5,
    borderColor: '#FFFFFF',
    overflow: 'hidden',
  },
  filaWordmark: {
    flexDirection: 'row',
    alignItems: 'baseline',
    marginTop: 12,
  },
  wordmark: {
    fontSize: 26,
    fontWeight: '900',
    fontStyle: 'italic',
    letterSpacing: 0.4,
  },
  badgeConductor: {
    marginTop: 6,
    backgroundColor: colores.acento,
    paddingHorizontal: 12,
    paddingVertical: 3,
    borderRadius: radios.pill,
  },
  textoBadgeConductor: {
    fontSize: 10,
    fontWeight: '900',
    color: colores.primario,
    letterSpacing: 1,
  },
  montanasWrap: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: -2,
    height: 42,
  },
  sheet: {
    flex: 1,
    backgroundColor: colores.fondo,
    borderTopLeftRadius: 32,
    borderTopRightRadius: 32,
    paddingHorizontal: 24,
    paddingTop: 28,
    alignItems: 'center',
  },
  contenidoCentral: {
    width: '100%',
    maxWidth: 420,
    flex: 1,
  },
  titulo: {
    fontSize: 27,
    fontWeight: '900',
    fontStyle: 'italic',
    color: colores.texto,
    letterSpacing: -0.5,
    lineHeight: 33,
  },
  subtitulo: {
    fontSize: 14,
    color: colores.textoSecundario,
    marginTop: 6,
    lineHeight: 20,
  },
  cuerpo: {
    marginTop: 20,
  },
  pieLegal: {
    marginTop: 24,
    textAlign: 'center',
    fontSize: 12,
    color: colores.textoSuave,
    lineHeight: 17,
  },
});
