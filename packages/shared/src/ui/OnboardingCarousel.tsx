import { useRef, useState } from 'react';
import {
  FlatList,
  Image,
  Platform,
  Pressable,
  StatusBar,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
  type ImageSourcePropType,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';

import { Icono, type NombreIcono } from './Icono';
import { LogoHaku } from './LogoHaku';
import { colores, radios, sombras } from './theme';

export const ONBOARDING_IMAGENES = {
  slide1: require('../../assets/onboarding-1.jpg') as ImageSourcePropType,
  slide2: require('../../assets/onboarding-2.jpg') as ImageSourcePropType,
  slide3: require('../../assets/onboarding-3.jpg') as ImageSourcePropType,
  conductor1: require('../../assets/onboarding-conductor-1.jpg') as ImageSourcePropType,
  conductor2: require('../../assets/onboarding-conductor-2.jpg') as ImageSourcePropType,
  conductor3: require('../../assets/onboarding-conductor-3.jpg') as ImageSourcePropType,
};

export type EstiloSlideOnboarding =
  | 'amarillo-hero'
  | 'amarillo-sheet'
  | 'morado-hero'
  | 'morado-conductor-hero'
  | 'morado-conductor-mapa'
  | 'amarillo-conductor-final';

export interface OnboardingSlide {
  id: string;
  estiloSlide?: EstiloSlideOnboarding;
  imagen?: ImageSourcePropType;
  etiqueta?: string;
  titulo: string;
  descripcion: string;
  etiquetaBoton?: string;
  icono?: NombreIcono;
  colorFondoIcono?: string;
  colorAcento?: string;
}

export interface OnboardingCarouselProps {
  rol: 'pasajero' | 'conductor';
  slides: OnboardingSlide[];
  onCompletar: (destino: 'login' | 'registro') => void | Promise<void>;
}

const BG_SLIDE_1 = '#FBCA0E';
const BG_SLIDE_2 = '#FBCA16';
const BG_SLIDE_3 = '#6B26D9';
const BG_COND_1 = '#6B26D9';
const BG_COND_2 = '#6D28DB';
const BG_COND_3 = '#FACC17';

function esFondoOscuroSlide(estilo: EstiloSlideOnboarding): boolean {
  return (
    estilo === 'morado-hero' ||
    estilo === 'morado-conductor-hero' ||
    estilo === 'morado-conductor-mapa'
  );
}

/**
 * Carrusel de bienvenida Haku Ride con ilustraciones a pantalla completa y controles nativos
 * fieles al diseño oficial (#FACC15 + #6D28D9 + #FFFFFF), adaptado por rol (Pasajero y Conductor).
 */
export function OnboardingCarousel({
  rol,
  slides,
  onCompletar,
}: OnboardingCarouselProps) {
  const { width, height } = useWindowDimensions();
  const flatListRef = useRef<FlatList<OnboardingSlide>>(null);
  const [indiceActual, setIndiceActual] = useState(0);
  const [procesando, setProcesando] = useState(false);

  const esConductor = rol === 'conductor';
  const varianteLogo = esConductor ? 'conductor' : 'oficial';
  const topInset =
    Platform.OS === 'android' ? (StatusBar.currentHeight ?? 24) + 12 : 54;

  const slideActual = slides[indiceActual];
  const estiloActual: EstiloSlideOnboarding =
    slideActual?.estiloSlide ??
    (indiceActual === 0
      ? 'amarillo-hero'
      : indiceActual === 1
        ? 'amarillo-sheet'
        : 'morado-hero');

  async function manejarCompletar(destino: 'login' | 'registro') {
    if (procesando) return;
    setProcesando(true);
    try {
      await onCompletar(destino);
    } finally {
      setProcesando(false);
    }
  }

  function avanzarSlide(desdeIndex: number) {
    if (slides.length === 0 || procesando) return;
    const siguiente = Math.min(slides.length - 1, desdeIndex + 1);
    flatListRef.current?.scrollToIndex({ index: siguiente, animated: true });
    setIndiceActual(siguiente);
  }

  function alTerminarScroll(event: NativeSyntheticEvent<NativeScrollEvent>) {
    if (width <= 0 || slides.length === 0) return;
    const offsetX = event.nativeEvent.contentOffset.x;
    const nuevoIndice = Math.round(offsetX / width);
    setIndiceActual(Math.max(0, Math.min(slides.length - 1, nuevoIndice)));
  }

  function renderPuntos(modo: 'amarillo' | 'blanco' | 'morado') {
    return (
      <View style={styles.puntosRow}>
        {slides.map((s, idx) => {
          const activo = idx === indiceActual;
          const colorActivo =
            modo === 'morado' ? colores.acento : colores.primario;
          const colorInactivo =
            modo === 'blanco'
              ? '#D4D4D8'
              : 'rgba(255, 255, 255, 0.45)';
          return (
            <View
              key={s.id}
              style={[
                styles.punto,
                activo
                  ? [styles.puntoActivo, { backgroundColor: colorActivo }]
                  : { backgroundColor: colorInactivo },
              ]}
            />
          );
        })}
      </View>
    );
  }

  return (
    <View style={styles.raiz}>
      <StatusBar
        barStyle={esFondoOscuroSlide(estiloActual) ? 'light-content' : 'dark-content'}
        translucent
        backgroundColor="transparent"
      />
      <FlatList
        ref={flatListRef}
        data={slides}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        bounces={false}
        keyExtractor={(item) => item.id}
        getItemLayout={(_, index) => ({
          length: width,
          offset: width * index,
          index,
        })}
        onMomentumScrollEnd={alTerminarScroll}
        renderItem={({ item, index }) => {
          const estilo: EstiloSlideOnboarding =
            item.estiloSlide ??
            (index === 0
              ? 'amarillo-hero'
              : index === 1
                ? 'amarillo-sheet'
                : 'morado-hero');
          const esUltimo = index >= slides.length - 1;
          const imagenSlide =
            item.imagen ??
            (index === 0
              ? ONBOARDING_IMAGENES.slide1
              : index === 1
                ? ONBOARDING_IMAGENES.slide2
                : ONBOARDING_IMAGENES.slide3);

          /* ============== CONDUCTOR 1: MORADO HERO (#6B26D9 + LOGO DRIVER + CARRETERA AMARILLA) ============== */
          if (estilo === 'morado-conductor-hero') {
            return (
              <View style={[styles.slideFull, { width, backgroundColor: BG_COND_1 }]}>
                <View style={[styles.topBarSoloOmitir, { paddingTop: topInset }]}>
                  <Pressable
                    onPress={() => void manejarCompletar('login')}
                    disabled={procesando}
                    hitSlop={10}
                    accessibilityRole="button"
                  >
                    <Text style={styles.textoOmitirBlanco}>Omitir</Text>
                  </Pressable>
                </View>

                <View style={styles.cabeceraLogoCentrado}>
                  <View style={[styles.marcoLogoElevado, sombras.fuerte]}>
                    <LogoHaku size={88} variante="conductor" />
                  </View>
                  <View style={styles.filaWordmarkHero}>
                    <Text style={styles.wordmarkHakuAmarillo}>HAKU</Text>
                    <Text style={styles.wordmarkRide}>RIDE</Text>
                  </View>
                  <View style={styles.badgeConductorAmarillo}>
                    <Text style={styles.textoBadgeConductorMorado}>CONDUCTOR</Text>
                  </View>
                </View>

                <View style={styles.zonaIlustracionSlide1}>
                  <Image
                    source={imagenSlide}
                    style={[
                      styles.imagenSlide1,
                      { height: Math.min(height * 0.32, 260) },
                    ]}
                    resizeMode="cover"
                  />
                </View>

                <View style={styles.zonaPieHero}>
                  <Text style={styles.tituloAmarilloCompacto}>{item.titulo}</Text>
                  <Text style={styles.descBlanca}>{item.descripcion}</Text>

                  {renderPuntos('morado')}

                  <Pressable
                    onPress={() =>
                      esUltimo
                        ? void manejarCompletar('login')
                        : avanzarSlide(index)
                    }
                    disabled={procesando}
                    style={({ pressed }) => [
                      styles.botonPillAmarillo,
                      sombras.media,
                      pressed && styles.botonPresionado,
                    ]}
                    accessibilityRole="button"
                  >
                    <Text style={styles.textoPillMorado}>
                      {item.etiquetaBoton ?? 'Siguiente'}
                    </Text>
                    <Icono
                      nombre="flechaDerecha"
                      size={18}
                      color={colores.primario}
                    />
                  </Pressable>
                </View>
              </View>
            );
          }

          /* ============== CONDUCTOR 2: MORADO MAPA (#6D28DB + MAPA ISOMÉTRICO + CTA AMARILLO) ============== */
          if (estilo === 'morado-conductor-mapa') {
            return (
              <View style={[styles.slideFull, { width, backgroundColor: BG_COND_2 }]}>
                <View style={[styles.topBar, { paddingTop: topInset }]}>
                  <View style={styles.marcaCompacta}>
                    <View style={styles.bordeLogoBlanco}>
                      <LogoHaku size={36} variante="conductor" />
                    </View>
                    <View>
                      <Text style={styles.marcaTextoBlanco}>Haku Ride</Text>
                      <Text style={styles.submarcaTextoBlanco}>Conductor</Text>
                    </View>
                  </View>
                  <Pressable
                    onPress={() => void manejarCompletar('login')}
                    disabled={procesando}
                    hitSlop={10}
                    accessibilityRole="button"
                  >
                    <Text style={styles.textoOmitirBlanco}>Omitir</Text>
                  </Pressable>
                </View>

                <View style={styles.zonaIlustracionMapaConductor}>
                  <Image
                    source={imagenSlide}
                    style={[
                      styles.imagenSlide1,
                      { height: Math.min(height * 0.44, 360) },
                    ]}
                    resizeMode="cover"
                  />
                </View>

                <View style={styles.zonaPieHero}>
                  <Text style={styles.tituloAmarilloCompacto}>{item.titulo}</Text>
                  <Text style={styles.descBlanca}>{item.descripcion}</Text>

                  {renderPuntos('morado')}

                  <Pressable
                    onPress={() =>
                      esUltimo
                        ? void manejarCompletar('login')
                        : avanzarSlide(index)
                    }
                    disabled={procesando}
                    style={({ pressed }) => [
                      styles.botonPillAmarillo,
                      sombras.media,
                      pressed && styles.botonPresionado,
                    ]}
                    accessibilityRole="button"
                  >
                    <Text style={styles.textoPillMorado}>
                      {item.etiquetaBoton ?? 'Siguiente'}
                    </Text>
                    <Icono
                      nombre="chevronDerecha"
                      size={18}
                      color={colores.primario}
                    />
                  </Pressable>
                </View>
              </View>
            );
          }

          /* ============== CONDUCTOR 3: TARJETA AMARILLA HERO + PIE BLANCO + CTA MORADO ============== */
          if (estilo === 'amarillo-conductor-final') {
            return (
              <View style={[styles.slideFull, { width, backgroundColor: '#FFFFFF' }]}>
                <View style={[styles.bloqueAmarilloSuperior, { paddingTop: topInset }]}>
                  <View style={styles.logoEsquinaConductor}>
                    <View style={sombras.suave}>
                      <LogoHaku size={56} variante="conductor" />
                    </View>
                  </View>

                  <View style={styles.zonaIlustracionConductor3}>
                    <Image
                      source={imagenSlide}
                      style={[
                        styles.imagenSlide1,
                        { height: Math.min(height * 0.35, 290) },
                      ]}
                      resizeMode="contain"
                    />
                  </View>

                  <View style={styles.bloqueTextoConductor3}>
                    <Text style={styles.tituloMoradoGrande}>{item.titulo}</Text>
                    <Text style={styles.descOscuraConductor3}>
                      {item.descripcion}
                    </Text>
                  </View>
                </View>

                <View style={styles.pieBlancoConductor3}>
                  {renderPuntos('blanco')}

                  <Pressable
                    onPress={() => void manejarCompletar('login')}
                    disabled={procesando}
                    style={({ pressed }) => [
                      styles.botonPillMorado,
                      sombras.media,
                      pressed && styles.botonPresionado,
                    ]}
                    accessibilityRole="button"
                  >
                    <Text style={styles.textoPillBlanco}>
                      {item.etiquetaBoton ?? 'Empezar a conducir'}
                    </Text>
                  </Pressable>

                  <Pressable
                    onPress={() => void manejarCompletar('registro')}
                    disabled={procesando}
                    hitSlop={10}
                    style={styles.enlaceRegistroWrap}
                    accessibilityRole="button"
                  >
                    <Text style={styles.enlaceRegistroOscuro}>
                      ¿Nuevo en Haku Ride?{' '}
                      <Text style={styles.enlaceRegistroMorado}>Crear cuenta</Text>
                    </Text>
                  </Pressable>
                </View>
              </View>
            );
          }

          /* ============== PASAJERO 2: AMARILLO + TARJETA MAPA + SHEET BLANCO ============== */
          if (estilo === 'amarillo-sheet') {
            return (
              <View style={[styles.slideFull, { width, backgroundColor: BG_SLIDE_2 }]}>
                <View style={[styles.topBar, { paddingTop: topInset }]}>
                  <View style={styles.marcaCompacta}>
                    <LogoHaku size={34} variante={varianteLogo} />
                    <Text style={styles.marcaTextoMorado}>
                      {esConductor ? 'Haku Ride Conductor' : 'Haku Ride'}
                    </Text>
                  </View>
                  <Pressable
                    onPress={() => void manejarCompletar('login')}
                    disabled={procesando}
                    hitSlop={10}
                    accessibilityRole="button"
                  >
                    <Text style={styles.textoOmitirMorado}>Omitir</Text>
                  </Pressable>
                </View>

                <View style={styles.zonaMapaCard}>
                  <View style={[styles.cardMapaContenedor, sombras.media]}>
                    <Image
                      source={imagenSlide}
                      style={styles.imagenMapaCard}
                      resizeMode="cover"
                    />
                  </View>
                </View>

                <View style={[styles.sheetBlanco, sombras.fuerte]}>
                  <Text style={styles.tituloMorado}>{item.titulo}</Text>
                  <Text style={styles.descOscura}>{item.descripcion}</Text>

                  {renderPuntos('blanco')}

                  <Pressable
                    onPress={() =>
                      esUltimo
                        ? void manejarCompletar('login')
                        : avanzarSlide(index)
                    }
                    disabled={procesando}
                    style={({ pressed }) => [
                      styles.botonPillMorado,
                      sombras.media,
                      pressed && styles.botonPresionado,
                    ]}
                    accessibilityRole="button"
                  >
                    <Text style={styles.textoPillBlanco}>
                      {item.etiquetaBoton ?? 'Siguiente'}
                    </Text>
                    <Icono nombre="chevronDerecha" size={18} color="#FFFFFF" />
                  </Pressable>
                </View>
              </View>
            );
          }

          /* ============== PASAJERO 3: MORADO HERO (#6D28D9 + ESCUDO + CTA AMARILLO) ============== */
          if (estilo === 'morado-hero') {
            return (
              <View style={[styles.slideFull, { width, backgroundColor: BG_SLIDE_3 }]}>
                <View style={[styles.topBar, { paddingTop: topInset }]}>
                  <View style={styles.marcaCompacta}>
                    <LogoHaku size={34} variante={varianteLogo} />
                    <Text style={styles.marcaTextoBlanco}>
                      {esConductor ? 'Haku Ride Conductor' : 'Haku Ride'}
                    </Text>
                  </View>
                </View>

                <View style={styles.zonaIlustracionHero}>
                  <Image
                    source={imagenSlide}
                    style={[
                      styles.imagenHero,
                      { height: Math.min(height * 0.43, 350) },
                    ]}
                    resizeMode="contain"
                  />
                </View>

                <View style={styles.zonaPieHero}>
                  <Text style={styles.tituloAmarillo}>{item.titulo}</Text>
                  <Text style={styles.descBlanca}>{item.descripcion}</Text>

                  {renderPuntos('morado')}

                  <Pressable
                    onPress={() => void manejarCompletar('login')}
                    disabled={procesando}
                    style={({ pressed }) => [
                      styles.botonPillAmarillo,
                      sombras.media,
                      pressed && styles.botonPresionado,
                    ]}
                    accessibilityRole="button"
                  >
                    <Text style={styles.textoPillMorado}>
                      {item.etiquetaBoton ?? 'Empezar'}
                    </Text>
                    <Icono
                      nombre="flechaDerecha"
                      size={18}
                      color={colores.primario}
                    />
                  </Pressable>

                  <Pressable
                    onPress={() => void manejarCompletar('registro')}
                    disabled={procesando}
                    hitSlop={10}
                    style={styles.enlaceRegistroWrap}
                    accessibilityRole="button"
                  >
                    <Text style={styles.enlaceRegistroTexto}>
                      ¿Nuevo en Haku Ride?{' '}
                      <Text style={styles.enlaceRegistroDestaque}>Crear cuenta</Text>
                    </Text>
                  </Pressable>
                </View>
              </View>
            );
          }

          /* ============== PASAJERO 1: AMARILLO HERO (#FACC15 + LOGO + MONTAÑAS) ============== */
          return (
            <View style={[styles.slideFull, { width, backgroundColor: BG_SLIDE_1 }]}>
              <View style={[styles.topBarSoloOmitir, { paddingTop: topInset }]}>
                <Pressable
                  onPress={() => void manejarCompletar('login')}
                  disabled={procesando}
                  hitSlop={10}
                  accessibilityRole="button"
                >
                  <Text style={styles.textoOmitirMorado}>Omitir</Text>
                </Pressable>
              </View>

              <View style={styles.cabeceraLogoCentrado}>
                <View style={sombras.media}>
                  <LogoHaku size={86} variante={varianteLogo} />
                </View>
                <View style={styles.filaWordmarkHero}>
                  <Text style={styles.wordmarkHaku}>HAKU</Text>
                  <Text style={styles.wordmarkRide}>RIDE</Text>
                </View>
                {esConductor ? (
                  <View style={styles.badgeConductorHero}>
                    <Text style={styles.textoBadgeConductorHero}>CONDUCTOR</Text>
                  </View>
                ) : null}
              </View>

              <View style={styles.zonaIlustracionSlide1}>
                <Image
                  source={imagenSlide}
                  style={[
                    styles.imagenSlide1,
                    { height: Math.min(height * 0.34, 275) },
                  ]}
                  resizeMode="cover"
                />
              </View>

              <View style={styles.zonaPieHero}>
                <Text style={styles.tituloMoradoOscuro}>{item.titulo}</Text>
                <Text style={styles.descOscuraHero}>{item.descripcion}</Text>

                {renderPuntos('amarillo')}

                <Pressable
                  onPress={() =>
                    esUltimo
                      ? void manejarCompletar('login')
                      : avanzarSlide(index)
                  }
                  disabled={procesando}
                  style={({ pressed }) => [
                    styles.botonPillMorado,
                    sombras.media,
                    pressed && styles.botonPresionado,
                  ]}
                  accessibilityRole="button"
                >
                  <Text style={styles.textoPillBlanco}>
                    {item.etiquetaBoton ?? 'Siguiente'}
                  </Text>
                  <Icono nombre="chevronDerecha" size={18} color="#FFFFFF" />
                </Pressable>
              </View>
            </View>
          );
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  raiz: {
    flex: 1,
    backgroundColor: colores.primario,
  },
  slideFull: {
    flex: 1,
    justifyContent: 'space-between',
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 22,
    paddingBottom: 6,
  },
  topBarSoloOmitir: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    paddingHorizontal: 22,
    paddingBottom: 2,
  },
  marcaCompacta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  bordeLogoBlanco: {
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.75)',
    borderRadius: 10,
    padding: 1,
  },
  marcaTextoMorado: {
    fontSize: 18,
    fontWeight: '900',
    color: colores.primario,
    letterSpacing: -0.3,
  },
  marcaTextoBlanco: {
    fontSize: 17,
    fontWeight: '900',
    color: '#FFFFFF',
    letterSpacing: -0.3,
  },
  submarcaTextoBlanco: {
    fontSize: 12,
    fontWeight: '600',
    color: 'rgba(255, 255, 255, 0.85)',
    marginTop: -1,
  },
  textoOmitirMorado: {
    fontSize: 14,
    fontWeight: '800',
    color: colores.primario,
  },
  textoOmitirBlanco: {
    fontSize: 14,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  cabeceraLogoCentrado: {
    alignItems: 'center',
    paddingTop: 2,
    paddingHorizontal: 24,
  },
  marcoLogoElevado: {
    borderRadius: 22,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.16)',
  },
  filaWordmarkHero: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 7,
    marginTop: 12,
  },
  wordmarkHaku: {
    fontSize: 30,
    fontWeight: '900',
    fontStyle: 'italic',
    color: colores.primario,
    letterSpacing: 0.4,
  },
  wordmarkHakuAmarillo: {
    fontSize: 30,
    fontWeight: '900',
    fontStyle: 'italic',
    color: colores.acento,
    letterSpacing: 0.4,
  },
  wordmarkRide: {
    fontSize: 30,
    fontWeight: '900',
    fontStyle: 'italic',
    color: '#FFFFFF',
    letterSpacing: 0.4,
  },
  badgeConductorHero: {
    marginTop: 6,
    backgroundColor: colores.primario,
    borderRadius: radios.pill,
    paddingHorizontal: 12,
    paddingVertical: 3,
  },
  textoBadgeConductorHero: {
    color: colores.acento,
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1,
  },
  badgeConductorAmarillo: {
    marginTop: 6,
    backgroundColor: colores.acento,
    borderRadius: radios.pill,
    paddingHorizontal: 14,
    paddingVertical: 4,
  },
  textoBadgeConductorMorado: {
    color: colores.primario,
    fontSize: 11,
    fontWeight: '900',
    letterSpacing: 1,
  },
  zonaIlustracionSlide1: {
    width: '100%',
    justifyContent: 'center',
    marginVertical: 4,
  },
  zonaIlustracionMapaConductor: {
    width: '100%',
    justifyContent: 'center',
    flex: 1,
  },
  imagenSlide1: {
    width: '100%',
  },
  zonaMapaCard: {
    flex: 1,
    paddingHorizontal: 20,
    paddingVertical: 14,
    justifyContent: 'center',
    alignItems: 'center',
  },
  cardMapaContenedor: {
    width: '100%',
    maxWidth: 420,
    aspectRatio: 1.04,
    borderRadius: 24,
    overflow: 'hidden',
    backgroundColor: '#FFFBEB',
  },
  imagenMapaCard: {
    width: '100%',
    height: '100%',
  },
  sheetBlanco: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 32,
    borderTopRightRadius: 32,
    paddingHorizontal: 26,
    paddingTop: 26,
    paddingBottom: 32,
    alignItems: 'center',
  },
  bloqueAmarilloSuperior: {
    flex: 1,
    backgroundColor: BG_COND_3,
    borderBottomLeftRadius: 34,
    borderBottomRightRadius: 34,
    justifyContent: 'space-between',
    paddingBottom: 24,
    overflow: 'hidden',
  },
  logoEsquinaConductor: {
    paddingHorizontal: 22,
    alignItems: 'flex-start',
  },
  zonaIlustracionConductor3: {
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  bloqueTextoConductor3: {
    paddingHorizontal: 26,
    alignItems: 'center',
  },
  pieBlancoConductor3: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 26,
    paddingTop: 18,
    paddingBottom: 28,
    alignItems: 'center',
  },
  zonaIlustracionHero: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 6,
  },
  imagenHero: {
    width: '100%',
  },
  zonaPieHero: {
    paddingHorizontal: 26,
    paddingBottom: 32,
    paddingTop: 8,
    alignItems: 'center',
  },
  tituloMoradoOscuro: {
    fontSize: 24,
    fontWeight: '900',
    color: '#3B0764',
    textAlign: 'center',
    letterSpacing: -0.4,
    marginBottom: 8,
  },
  tituloMorado: {
    fontSize: 25,
    fontWeight: '900',
    color: colores.primario,
    textAlign: 'center',
    letterSpacing: -0.4,
    marginBottom: 8,
  },
  tituloMoradoGrande: {
    fontSize: 28,
    fontWeight: '900',
    color: colores.primario,
    textAlign: 'center',
    lineHeight: 34,
    letterSpacing: -0.5,
    marginBottom: 10,
  },
  tituloAmarillo: {
    fontSize: 27,
    fontWeight: '900',
    color: colores.acento,
    textAlign: 'center',
    lineHeight: 33,
    letterSpacing: -0.4,
    marginBottom: 10,
  },
  tituloAmarilloCompacto: {
    fontSize: 24,
    fontWeight: '900',
    color: colores.acento,
    textAlign: 'center',
    lineHeight: 30,
    letterSpacing: -0.3,
    marginBottom: 8,
  },
  descOscuraHero: {
    fontSize: 15,
    fontWeight: '600',
    color: '#27272A',
    textAlign: 'center',
    lineHeight: 22,
    maxWidth: 320,
    marginBottom: 18,
  },
  descOscuraConductor3: {
    fontSize: 15,
    fontWeight: '600',
    color: '#18181B',
    textAlign: 'center',
    lineHeight: 22,
    maxWidth: 320,
  },
  descOscura: {
    fontSize: 15,
    fontWeight: '500',
    color: colores.textoSecundario,
    textAlign: 'center',
    lineHeight: 22,
    maxWidth: 320,
    marginBottom: 18,
  },
  descBlanca: {
    fontSize: 15,
    fontWeight: '500',
    color: 'rgba(255, 255, 255, 0.92)',
    textAlign: 'center',
    lineHeight: 22,
    maxWidth: 320,
    marginBottom: 18,
  },
  puntosRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginBottom: 20,
  },
  punto: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  puntoActivo: {
    width: 24,
    height: 8,
    borderRadius: 4,
  },
  botonPillMorado: {
    width: '100%',
    maxWidth: 360,
    backgroundColor: colores.primario,
    borderRadius: radios.pill,
    paddingVertical: 15,
    paddingHorizontal: 24,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  botonPillAmarillo: {
    width: '100%',
    maxWidth: 360,
    backgroundColor: colores.acento,
    borderRadius: radios.pill,
    paddingVertical: 15,
    paddingHorizontal: 24,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  botonPresionado: {
    opacity: 0.9,
    transform: [{ scale: 0.985 }],
  },
  textoPillBlanco: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '800',
  },
  textoPillMorado: {
    color: colores.primario,
    fontSize: 16,
    fontWeight: '900',
  },
  enlaceRegistroWrap: {
    marginTop: 14,
    paddingVertical: 4,
  },
  enlaceRegistroTexto: {
    color: 'rgba(255, 255, 255, 0.85)',
    fontSize: 13,
    fontWeight: '500',
  },
  enlaceRegistroDestaque: {
    color: colores.acento,
    fontWeight: '800',
  },
  enlaceRegistroOscuro: {
    color: colores.textoSecundario,
    fontSize: 13,
    fontWeight: '500',
  },
  enlaceRegistroMorado: {
    color: colores.primario,
    fontWeight: '800',
  },
});
