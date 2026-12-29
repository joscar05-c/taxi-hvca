import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import MapView, { Marker, Polyline } from 'react-native-maps';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  BadgeMetodoPago,
  BotonSosModal,
  Button,
  ChatViajeModal,
  DESTINOS_FRECUENTES_HVCA,
  HUANCAVELICA_CENTRO,
  Icono,
  LogoHaku,
  ModalViajeFinalizadoStitch,
  RutaVisual,
  SelectorMetodoPago,
  TARIFAS_POR_DEFECTO,
  TemporizadorEspera,
  authRepository,
  calcularDistanciaHaversine,
  calcularRumboGrados,
  calcularTarifa,
  colores,
  dispararHaptic,
  estaFueraDeHuancavelica,
  extraerCoordenadasPerfil,
  formatearReferenciaHuancavelica,
  notificarEventoViaje,
  obtenerDireccionLegible,
  radios,
  seguridadRepository,
  sombras,
  useAlturaTeclado,
  useAuth,
  useAuthStore,
  useChatViaje,
  useDialog,
  useForegroundLocation,
  useMetodoPagoPreferido,
  useNotificacionesHaku,
  useRutaVial,
  useToast,
  viajesRepository,
  type ConfiguracionTarifas,
  type Coordenadas,
  type DestinoFrecuenteHvca,
  type LugarFavorito,
  type MetodoPago,
  type OfertaConductor,
  type Profile,
  type SolicitudEstado,
  type SolicitudViaje,
} from '@hvca/shared';

import { BuscadorDireccionesModal } from '../../components/BuscadorDireccionesModal';

const ZOOM_INICIAL = 0.01;
const GOOGLE_MAPS_API_KEY =
  process.env.EXPO_PUBLIC_GOOGLE_PLACES_API_KEY ||
  process.env.EXPO_PUBLIC_GOOGLE_MAPS_API_KEY ||
  '';
const ANDROID_PACKAGE = 'com.koddecs.hakuride';
const ANDROID_CERT = process.env.EXPO_PUBLIC_GOOGLE_ANDROID_SHA1 || undefined;

const PASOS_VIAJE = [
  { id: 'aceptado', label: 'En camino' },
  { id: 'en_punto_recojo', label: 'En recojo' },
  { id: 'en_curso', label: 'En viaje' },
] as const;

function indicePasoViaje(estado: SolicitudEstado): number {
  switch (estado) {
    case 'aceptado':
      return 0;
    case 'en_camino_origen':
    case 'en_punto_recojo':
      return 1;
    case 'en_curso':
      return 2;
    case 'completado':
      return 3;
    default:
      return -1;
  }
}

function textoEstadoViaje(estado: SolicitudEstado): string {
  switch (estado) {
    case 'aceptado':
      return 'El conductor va en camino a tu ubicación.';
    case 'en_camino_origen':
    case 'en_punto_recojo':
      return '¡Tu conductor llegó al punto de recojo! Sal a abordar.';
    case 'en_curso':
      return 'Viaje en curso hacia tu destino.';
    case 'completado':
      return 'Viaje completado. ¡Gracias por viajar con Haku Ride!';
    case 'cancelada':
      return 'El viaje fue cancelado.';
    case 'buscando':
      return 'Esperando confirmación de conductores cercanos...';
  }
}

function etiquetaCortaEstado(estado: SolicitudEstado): string {
  switch (estado) {
    case 'aceptado':
      return 'Conductor en camino';
    case 'en_camino_origen':
    case 'en_punto_recojo':
      return 'Conductor en recojo';
    case 'en_curso':
      return 'Viaje en curso';
    case 'completado':
      return 'Viaje completado';
    case 'cancelada':
      return 'Viaje cancelado';
    case 'buscando':
      return 'Buscando taxi';
  }
}

function normalizarTelefonoWhatsApp(telefono: string): string | null {
  const digitos = telefono.replace(/\D/g, '');
  if (!digitos) return null;
  if (digitos.length === 9 && digitos.startsWith('9')) {
    return `51${digitos}`;
  }
  return digitos;
}

function obtenerIniciales(nombre: string): string {
  const partes = nombre.trim().split(/\s+/).filter(Boolean);
  if (partes.length >= 2) {
    return `${partes[0][0]}${partes[1][0]}`.toUpperCase();
  }
  return (partes[0] ?? 'C').slice(0, 2).toUpperCase();
}

export default function PantallaMapa() {
  const insets = useSafeAreaInsets();
  const alturaTeclado = useAlturaTeclado();
  const router = useRouter();
  const { perfil, sesion } = useAuth();
  const { setPerfil } = useAuthStore();
  const dialog = useDialog();
  const toast = useToast();
  const {
    coords,
    status: gpsStatus,
    loading: gpsLoading,
    error: errorUbicacion,
    requestPermissionAndLocate,
  } = useForegroundLocation({
    watch: true,
    distanceInterval: 15,
    timeInterval: 5000,
  });

  const mapRef = useRef<MapView | null>(null);
  const origenInicializadoRef = useRef(false);
  const ultimoEncuadreRef = useRef<string | null>(null);
  const arrastrandoRef = useRef(false);
  const animPin = useRef(new Animated.Value(0)).current;

  const [viajeVerificado, setViajeVerificado] = useState(false);
  const [modoSeleccion, setModoSeleccion] = useState<'destino' | 'origen'>('destino');
  const [buscadorTipo, setBuscadorTipo] = useState<'destino' | 'origen' | null>(null);
  const [direccionBajoPin, setDireccionBajoPin] = useState<string | null>(null);
  const [cargandoDireccionPin, setCargandoDireccionPin] = useState(false);
  const [tarifaEnfocada, setTarifaEnfocada] = useState(false);

  const [centroMapa, setCentroMapa] = useState<Coordenadas | null>(null);
  const [originCoords, setOriginCoords] = useState<Coordenadas | null>(null);
  const [destinoCoords, setDestinoCoords] = useState<Coordenadas | null>(null);
  const [origenDireccion, setOrigenDireccion] = useState<string | null>(null);
  const [destinoDireccion, setDestinoDireccion] = useState<string | null>(null);
  const [tarifa, setTarifa] = useState('');
  const { metodoPreferido } = useMetodoPagoPreferido();
  const [metodoPago, setMetodoPago] = useState<MetodoPago>(metodoPreferido);
  const [modalCalifOmitido, setModalCalifOmitido] = useState(false);
  const [chatAbierto, setChatAbierto] = useState(false);
  const [configPlataforma, setConfigPlataforma] =
    useState<ConfiguracionTarifas>(TARIFAS_POR_DEFECTO);

  const [solicitud, setSolicitud] = useState<SolicitudViaje | null>(null);
  const [ofertas, setOfertas] = useState<OfertaConductor[]>([]);
  const [perfilesOfertas, setPerfilesOfertas] = useState<Record<string, Profile>>({});
  const fetchedConductoresRef = useRef<Set<string>>(new Set());
  const ofertasNotificadasRef = useRef<Set<string>>(new Set());
  const ultimoEstadoViajeRef = useRef<SolicitudEstado | null>(null);
  const tokenSeguimientoRef = useRef<string | null>(null);
  const [urlSeguimientoVivo, setUrlSeguimientoVivo] = useState<string | null>(null);
  const [segundosParaExpirar, setSegundosParaExpirar] = useState<number | null>(null);

  const [viajeAceptado, setViajeAceptado] = useState<SolicitudViaje | null>(null);
  const [perfilConductor, setPerfilConductor] = useState<Profile | null>(null);

  useEffect(() => {
    if (!solicitud && !viajeAceptado) {
      setMetodoPago(metodoPreferido);
    }
  }, [metodoPreferido, solicitud, viajeAceptado]);

  useEffect(() => {
    if (viajeAceptado?.estado !== 'completado') {
      setModalCalifOmitido(false);
    }
  }, [viajeAceptado?.id, viajeAceptado?.estado]);
  const [estrellasSeleccionadas, setEstrellasSeleccionadas] = useState<number>(5);
  const [calificacionEnviada, setCalificacionEnviada] = useState(false);

  const [operando, setOperando] = useState(false);
  const [mensaje, setMensaje] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const enViaje = viajeAceptado !== null;
  const userId = sesion?.user?.id;
  const primerNombre = (perfil?.nombre?.trim().split(/\s+/)[0] || '').trim();

  // Inicializar notificaciones de alta prioridad (sonido + vibración) y token push
  useNotificacionesHaku(userId);

  const chatActivoId =
    viajeAceptado &&
    viajeAceptado.estado !== 'completado' &&
    viajeAceptado.estado !== 'cancelada'
      ? viajeAceptado.id
      : null;

  const {
    mensajes: mensajesChat,
    noLeidos: chatNoLeidos,
    enviando: enviandoChat,
    enviar: enviarMensajeChat,
    marcarLeidos: marcarChatLeido,
  } = useChatViaje({
    solicitudId: chatActivoId,
    usuarioId: userId,
    rol: 'pasajero',
    nombreUsuario: perfil?.nombre,
    abierto: chatAbierto,
  });

  useEffect(() => {
    if (!chatActivoId && chatAbierto) {
      setChatAbierto(false);
    }
  }, [chatActivoId, chatAbierto]);

  useEffect(() => {
    void requestPermissionAndLocate();
  }, [requestPermissionAndLocate]);

  // Suscripción a parámetros globales de tarifas configurados desde el panel admin
  useEffect(() => {
    return viajesRepository.suscribirConfiguracionTarifas(setConfigPlataforma);
  }, []);

  // Recuperación automática del viaje activo al abrir la app
  useEffect(() => {
    if (!userId) {
      setViajeVerificado(true);
      return;
    }
    let activo = true;

    async function recuperarViaje() {
      try {
        const activa = await viajesRepository.obtenerViajeActivoPasajero(userId!);
        if (!activo || !activa) return;

        const orig: Coordenadas = {
          latitude: activa.origen_lat,
          longitude: activa.origen_lng,
        };
        const dest: Coordenadas = {
          latitude: activa.destino_lat,
          longitude: activa.destino_lng,
        };
        origenInicializadoRef.current = true;
        setOriginCoords(orig);
        setDestinoCoords(dest);
        setOrigenDireccion(
          activa.origen_direccion ?? formatearReferenciaHuancavelica(orig),
        );
        setDestinoDireccion(
          activa.destino_direccion ?? formatearReferenciaHuancavelica(dest),
        );
        setCentroMapa(orig);

        if (activa.estado === 'buscando') {
          setSolicitud(activa);
        } else {
          setViajeAceptado(activa);
        }
      } catch (e) {
        console.warn('[mapa] Error al recuperar viaje activo:', e);
      } finally {
        if (activo) {
          setViajeVerificado(true);
        }
      }
    }

    void recuperarViaje();
    return () => {
      activo = false;
    };
  }, [userId]);

  // Autodetección del origen al abrir el mapa
  useEffect(() => {
    if (!viajeVerificado || solicitud || viajeAceptado || origenInicializadoRef.current) {
      return;
    }

    if (coords) {
      const fuera = estaFueraDeHuancavelica(coords);
      const origenInicial: Coordenadas = fuera
        ? HUANCAVELICA_CENTRO
        : { latitude: coords.latitude, longitude: coords.longitude };

      origenInicializadoRef.current = true;
      setOriginCoords(origenInicial);
      setCentroMapa(origenInicial);
      setModoSeleccion('destino');
      setOrigenDireccion(null);
      void obtenerDireccionLegible(origenInicial).then(setOrigenDireccion);
      mapRef.current?.animateToRegion(
        {
          ...origenInicial,
          latitudeDelta: 0.012,
          longitudeDelta: 0.012,
        },
        450,
      );
      return;
    }

    if (!gpsLoading && gpsStatus !== null) {
      origenInicializadoRef.current = true;
      setOriginCoords(HUANCAVELICA_CENTRO);
      setCentroMapa(HUANCAVELICA_CENTRO);
      setModoSeleccion('destino');
      void obtenerDireccionLegible(HUANCAVELICA_CENTRO).then(setOrigenDireccion);
    }
  }, [viajeVerificado, solicitud, viajeAceptado, coords, gpsLoading, gpsStatus]);

  const mostrandoPin =
    Boolean(centroMapa) &&
    !solicitud &&
    !enViaje &&
    (modoSeleccion === 'origen' || !originCoords || !destinoCoords);

  // Previsualización en vivo de la calle/referencia bajo el pin central
  useEffect(() => {
    if (!mostrandoPin || !centroMapa) {
      setDireccionBajoPin(null);
      setCargandoDireccionPin(false);
      return;
    }

    let cancelado = false;
    setCargandoDireccionPin(true);
    const timer = setTimeout(() => {
      void obtenerDireccionLegible(centroMapa)
        .then((dir) => {
          if (!cancelado) {
            setDireccionBajoPin(dir);
          }
        })
        .finally(() => {
          if (!cancelado) {
            setCargandoDireccionPin(false);
          }
        });
    }, 450);

    return () => {
      cancelado = true;
      clearTimeout(timer);
    };
  }, [mostrandoPin, centroMapa]);

  const { distanciaKm, duracionEstMin, tarifaSugerida } = useMemo(() => {
    if (!originCoords || !destinoCoords) {
      return { distanciaKm: null, duracionEstMin: null, tarifaSugerida: null };
    }
    const km = calcularDistanciaHaversine(
      originCoords.latitude,
      originCoords.longitude,
      destinoCoords.latitude,
      destinoCoords.longitude,
    );
    const durMin = Math.max(3, Math.round(km * 3));
    const desglose = calcularTarifa({
      distanciaKm: km,
      duracionMin: durMin,
      tarifaBase: configPlataforma.tarifa_base,
      tarifaPorKm: configPlataforma.precio_por_km,
      tarifaPorMin: 0,
      tarifaMinima: configPlataforma.tarifa_minima,
    });
    return {
      distanciaKm: km,
      duracionEstMin: durMin,
      tarifaSugerida: desglose.total,
    };
  }, [originCoords, destinoCoords, configPlataforma]);

  function calcularTarifaParaRuta(origen: Coordenadas, destino: Coordenadas): number {
    const km = calcularDistanciaHaversine(
      origen.latitude,
      origen.longitude,
      destino.latitude,
      destino.longitude,
    );
    const desglose = calcularTarifa({
      distanciaKm: km,
      duracionMin: Math.max(3, Math.round(km * 3)),
      tarifaBase: configPlataforma.tarifa_base,
      tarifaPorKm: configPlataforma.precio_por_km,
      tarifaPorMin: 0,
      tarifaMinima: configPlataforma.tarifa_minima,
    });
    return desglose.total;
  }

  function moverCamaraA(punto: Coordenadas, delta = ZOOM_INICIAL) {
    setCentroMapa(punto);
    mapRef.current?.animateToRegion(
      {
        latitude: punto.latitude,
        longitude: punto.longitude,
        latitudeDelta: delta,
        longitudeDelta: delta,
      },
      450,
    );
  }

  function ajustarRutaEnMapa(origen: Coordenadas, destino: Coordenadas) {
    mapRef.current?.fitToCoordinates([origen, destino], {
      edgePadding: { top: 100, right: 60, bottom: 320, left: 60 },
      animated: true,
    });
  }

  function centrarEnHuancavelica(punto: Coordenadas = HUANCAVELICA_CENTRO) {
    moverCamaraA(punto);
    setMensaje('Mapa centrado en Plaza de Armas.');
  }

  async function irAMiUbicacion() {
    setError(null);
    const actual = coords ?? (await requestPermissionAndLocate());
    if (!actual) {
      centrarEnHuancavelica();
      return;
    }

    const fuera = estaFueraDeHuancavelica(actual);
    const punto: Coordenadas = fuera
      ? HUANCAVELICA_CENTRO
      : { latitude: actual.latitude, longitude: actual.longitude };
    moverCamaraA(punto);
    setMensaje(
      fuera
        ? 'Ubicación fuera de Huancavelica: mapa centrado en Plaza de Armas.'
        : 'Mapa centrado en tu ubicación actual.',
    );
  }

  async function usarMiGpsComoOrigen() {
    setError(null);
    const actual = coords ?? (await requestPermissionAndLocate());
    if (!actual) {
      moverCamaraA(HUANCAVELICA_CENTRO);
      return;
    }

    const fuera = estaFueraDeHuancavelica(actual);
    const punto: Coordenadas = fuera
      ? HUANCAVELICA_CENTRO
      : { latitude: actual.latitude, longitude: actual.longitude };
    setOriginCoords(punto);
    setOrigenDireccion(formatearReferenciaHuancavelica(punto));
    setModoSeleccion('destino');
    moverCamaraA(punto);
    void obtenerDireccionLegible(punto).then(setOrigenDireccion);
    if (destinoCoords) {
      ajustarRutaEnMapa(punto, destinoCoords);
    }
    setMensaje(
      fuera
        ? 'Origen fijado en Plaza de Armas. Ajusta el punto o elige tu destino.'
        : 'Origen actualizado con tu GPS actual.',
    );
  }

  function manejarInicioArrastre() {
    if (!mostrandoPin || arrastrandoRef.current) return;
    arrastrandoRef.current = true;
    Animated.timing(animPin, {
      toValue: 1,
      duration: 120,
      useNativeDriver: true,
    }).start();
  }

  function manejarFinArrastre() {
    if (!arrastrandoRef.current) return;
    arrastrandoRef.current = false;
    Animated.spring(animPin, {
      toValue: 0,
      friction: 6,
      tension: 140,
      useNativeDriver: true,
    }).start();
  }

  // Suscripción en tiempo real a las ofertas de la solicitud activa.
  useEffect(() => {
    if (!solicitud || enViaje) return;
    setOfertas([]);
    ofertasNotificadasRef.current = new Set();
    return viajesRepository.suscribirOfertas(
      solicitud.id,
      (oferta) => {
        const claveOferta = `${oferta.id}:${oferta.precio}`;
        if (!ofertasNotificadasRef.current.has(claveOferta)) {
          ofertasNotificadasRef.current.add(claveOferta);
          void notificarEventoViaje({
            titulo: `Nueva oferta · S/ ${Number(oferta.precio).toFixed(2)}`,
            cuerpo: `${oferta.conductor_nombre || 'Un conductor'} quiere llevarte ahora.`,
            haptic: 'exito',
            data: { tipo: 'nueva_oferta', solicitudId: solicitud.id },
          });
        }
        setOfertas((prev) => {
          const sinEsta = prev.filter(
            (o) => o.id !== oferta.id && o.conductor_id !== oferta.conductor_id,
          );
          return [...sinEsta, oferta];
        });
      },
      (ofertaIdEliminada) => {
        setOfertas((prev) => prev.filter((o) => o.id !== ofertaIdEliminada));
      },
      (err) => {
        console.warn('[mapa] Error en suscripción de ofertas:', err);
      },
    );
  }, [solicitud, enViaje]);

  // Cargar perfiles reales de los conductores que envían ofertas
  useEffect(() => {
    ofertas.forEach((oferta) => {
      const id = oferta.conductor_id;
      if (!fetchedConductoresRef.current.has(id)) {
        fetchedConductoresRef.current.add(id);
        void authRepository
          .obtenerPerfil(id)
          .then((p) => {
            if (p) {
              setPerfilesOfertas((prev) => ({ ...prev, [id]: p }));
            }
          })
          .catch(() => {
            fetchedConductoresRef.current.delete(id);
          });
      }
    });
  }, [ofertas]);

  // Suscripción en tiempo real a los cambios de estado del viaje aceptado.
  const idViajeAceptado = viajeAceptado?.id;
  useEffect(() => {
    if (!idViajeAceptado) {
      ultimoEstadoViajeRef.current = null;
      return;
    }
    return viajesRepository.suscribirCambiosSolicitud(
      idViajeAceptado,
      (solicitudActualizada) => {
        const previo = ultimoEstadoViajeRef.current;
        ultimoEstadoViajeRef.current = solicitudActualizada.estado;
        if (previo && previo !== solicitudActualizada.estado) {
          if (solicitudActualizada.estado === 'en_camino_origen') {
            void notificarEventoViaje({
              titulo: 'Tu conductor está en camino',
              cuerpo: 'Sigue su recorrido en tiempo real desde el mapa.',
              haptic: 'medio',
            });
          } else if (solicitudActualizada.estado === 'en_punto_recojo') {
            void notificarEventoViaje({
              titulo: '¡Tu conductor llegó al punto de recojo!',
              cuerpo: 'Sal a abordar tu taxi Haku Ride.',
              haptic: 'exito',
            });
          } else if (solicitudActualizada.estado === 'en_curso') {
            void notificarEventoViaje({
              titulo: 'Viaje iniciado',
              cuerpo: 'Buen viaje hacia tu destino.',
              haptic: 'medio',
            });
          } else if (solicitudActualizada.estado === 'completado') {
            void notificarEventoViaje({
              titulo: '¡Llegaste a tu destino!',
              cuerpo: 'Gracias por viajar con Haku Ride. Califica a tu conductor.',
              haptic: 'exito',
            });
          } else if (
            solicitudActualizada.estado === 'cancelada' &&
            solicitudActualizada.cancelado_por === 'conductor'
          ) {
            void notificarEventoViaje({
              titulo: 'Viaje cancelado',
              cuerpo: 'El conductor canceló el viaje. Puedes solicitar otro taxi.',
              haptic: 'advertencia',
            });
          }
        }
        setViajeAceptado(solicitudActualizada);
      },
    );
  }, [idViajeAceptado]);

  // Suscripción en tiempo real al perfil y ubicación GPS del conductor asignado.
  const idConductorAsignado = viajeAceptado?.conductor_id;
  useEffect(() => {
    if (!idConductorAsignado) {
      setPerfilConductor(null);
      return;
    }
    return authRepository.suscribirPerfil(idConductorAsignado, (p) => {
      setPerfilConductor(p);
    });
  }, [idConductorAsignado]);

  const coordsConductor = useMemo(
    () => extraerCoordenadasPerfil(perfilConductor),
    [perfilConductor],
  );

  // Rumbo direccional suave del taxi en movimiento + sincronización del enlace público en vivo
  const prevCoordsConductorRef = useRef<Coordenadas | null>(null);
  const ultimoSyncSeguimientoRef = useRef<number>(0);
  const [rumboConductor, setRumboConductor] = useState<number>(0);

  useEffect(() => {
    if (!coordsConductor) {
      prevCoordsConductorRef.current = null;
      return;
    }
    const prev = prevCoordsConductorRef.current;
    if (prev) {
      const movKm = calcularDistanciaHaversine(
        prev.latitude,
        prev.longitude,
        coordsConductor.latitude,
        coordsConductor.longitude,
      );
      if (movKm >= 0.003) {
        setRumboConductor(calcularRumboGrados(prev, coordsConductor));
        prevCoordsConductorRef.current = coordsConductor;
      }
    } else {
      prevCoordsConductorRef.current = coordsConductor;
    }

    const tokenActivo = tokenSeguimientoRef.current;
    const ahoraMs = Date.now();
    if (
      tokenActivo &&
      viajeAceptado &&
      ahoraMs - ultimoSyncSeguimientoRef.current >= 6000
    ) {
      ultimoSyncSeguimientoRef.current = ahoraMs;
      void seguridadRepository
        .crearOActualizarSeguimiento({
          tokenExistente: tokenActivo,
          viaje: viajeAceptado,
          pasajeroNombre: perfil?.nombre ?? 'Pasajero Haku Ride',
          conductorNombre: perfilConductor?.nombre ?? 'Conductor asignado',
          conductorVehiculo: perfilConductor?.vehiculo,
          conductorCoords: coordsConductor,
        })
        .catch(() => undefined);
    }
  }, [coordsConductor, viajeAceptado, perfil?.nombre, perfilConductor?.nombre, perfilConductor?.vehiculo]);

  function fijarOrigen() {
    if (!centroMapa) return;
    const punto = centroMapa;
    setOriginCoords(punto);
    setOrigenDireccion(formatearReferenciaHuancavelica(punto));
    setModoSeleccion('destino');
    setError(null);
    void obtenerDireccionLegible(punto).then((dir) => {
      setOrigenDireccion(dir);
    });
    if (destinoCoords) {
      ajustarRutaEnMapa(punto, destinoCoords);
      setMensaje('Origen actualizado. Revisa la ruta y tu oferta.');
    } else {
      setMensaje(null);
    }
  }

  function fijarDestino() {
    if (!centroMapa) return;
    const punto = centroMapa;
    setDestinoCoords(punto);
    setDestinoDireccion(
      direccionBajoPin ?? formatearReferenciaHuancavelica(punto),
    );
    setModoSeleccion('destino');
    setMensaje(null);
    setError(null);
    void obtenerDireccionLegible(punto).then((dir) => {
      setDestinoDireccion(dir);
    });

    if (originCoords) {
      ajustarRutaEnMapa(originCoords, punto);
      const totalSugerido = calcularTarifaParaRuta(originCoords, punto);
      setTarifa(totalSugerido.toFixed(2));
    }
  }

  function seleccionarDestinoRapido(lugar: DestinoFrecuenteHvca) {
    const punto: Coordenadas = {
      latitude: lugar.latitude,
      longitude: lugar.longitude,
    };
    setDestinoCoords(punto);
    setDestinoDireccion(lugar.direccion);
    setCentroMapa(punto);
    setModoSeleccion('destino');
    setError(null);
    setMensaje(null);

    if (originCoords) {
      ajustarRutaEnMapa(originCoords, punto);
      const totalSugerido = calcularTarifaParaRuta(originCoords, punto);
      setTarifa(totalSugerido.toFixed(2));
    } else {
      moverCamaraA(punto);
    }
  }

  function manejarSeleccionBuscador(lugar: { coords: Coordenadas; direccion: string }) {
    const tipoActivo = buscadorTipo;
    setBuscadorTipo(null);
    setError(null);
    setMensaje(null);

    if (tipoActivo === 'origen') {
      setOriginCoords(lugar.coords);
      setOrigenDireccion(lugar.direccion);
      setModoSeleccion('destino');
      if (destinoCoords) {
        ajustarRutaEnMapa(lugar.coords, destinoCoords);
        const totalSugerido = calcularTarifaParaRuta(lugar.coords, destinoCoords);
        setTarifa(totalSugerido.toFixed(2));
      } else {
        moverCamaraA(lugar.coords);
      }
      return;
    }

    // Selección de destino desde el buscador
    setDestinoCoords(lugar.coords);
    setDestinoDireccion(lugar.direccion);
    setCentroMapa(lugar.coords);
    setModoSeleccion('destino');

    if (originCoords) {
      ajustarRutaEnMapa(originCoords, lugar.coords);
      const totalSugerido = calcularTarifaParaRuta(originCoords, lugar.coords);
      setTarifa(totalSugerido.toFixed(2));
    } else {
      moverCamaraA(lugar.coords);
    }
  }

  function manejarElegirEnMapaDesdeBuscador() {
    const tipoActivo = buscadorTipo;
    setBuscadorTipo(null);
    setError(null);
    setMensaje(null);

    if (tipoActivo === 'origen') {
      setModoSeleccion('origen');
      if (originCoords) {
        moverCamaraA(originCoords);
      }
      return;
    }

    setDestinoCoords(null);
    setDestinoDireccion(null);
    setModoSeleccion('destino');
  }

  function ajustarTarifa(delta: number) {
    setError(null);
    const actual = parseFloat(tarifa.trim().replace(',', '.'));
    const base = Number.isNaN(actual)
      ? (tarifaSugerida ?? configPlataforma.tarifa_minima)
      : actual;
    const nuevo = Math.max(
      configPlataforma.tarifa_minima,
      Math.round((base + delta) * 2) / 2,
    );
    setTarifa(nuevo.toFixed(2));
  }

  async function pedirTaxi() {
    if (!originCoords || !sesion?.user) return;

    if (!perfil?.telefono_verificado) {
      dialog.mostrar({
        tipo: 'advertencia',
        icono: 'escudo',
        titulo: 'Verificación obligatoria',
        mensaje:
          'Por seguridad de todos en Haku Ride, debes verificar tu número de celular por SMS antes de solicitar un taxi.',
        botones: [
          { texto: 'Cancelar', variante: 'secundario' },
          {
            texto: 'Verificar en Perfil',
            variante: 'primario',
            onPress: () => router.push('/(tabs)/perfil'),
          },
        ],
      });
      return;
    }

    const precio = parseFloat(tarifa.trim().replace(',', '.'));
    if (Number.isNaN(precio) || precio <= 0) {
      setError(
        `Ingresa una tarifa válida, por ejemplo ${configPlataforma.tarifa_minima.toFixed(2)}.`,
      );
      return;
    }
    if (precio < configPlataforma.tarifa_minima) {
      setError(
        `La tarifa mínima configurada es S/ ${configPlataforma.tarifa_minima.toFixed(2)}.`,
      );
      return;
    }

    const destinoFinal = destinoCoords ?? centroMapa ?? originCoords;
    const distKm =
      rutaVialPrincipal?.distanciaKm ??
      calcularDistanciaHaversine(
        originCoords.latitude,
        originCoords.longitude,
        destinoFinal.latitude,
        destinoFinal.longitude,
      );

    setOperando(true);
    setError(null);
    setMensaje(null);
    try {
      const creada = await viajesRepository.crearSolicitud(
        sesion.user.id,
        originCoords,
        destinoFinal,
        precio,
        {
          origen_direccion:
            origenDireccion ?? formatearReferenciaHuancavelica(originCoords),
          destino_direccion:
            destinoDireccion ?? formatearReferenciaHuancavelica(destinoFinal),
          distancia_km: Math.round(distKm * 100) / 100,
          metodo_pago: metodoPago,
        },
      );
      void dispararHaptic('medio');
      setDestinoCoords(destinoFinal);
      setSolicitud(creada);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo crear la solicitud.');
    } finally {
      setOperando(false);
    }
  }

  async function aceptarOferta(oferta: OfertaConductor) {
    if (!solicitud) return;
    setOperando(true);
    setError(null);
    setMensaje(null);
    try {
      const viaje = await viajesRepository.aceptarOferta(
        solicitud.id,
        oferta.conductor_id,
        oferta.precio,
        oferta.id,
      );
      setViajeAceptado(viaje);
      setOfertas([]);
      setEstrellasSeleccionadas(5);
      setCalificacionEnviada(false);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo aceptar la oferta.');
    } finally {
      setOperando(false);
    }
  }

  async function cancelarSolicitud() {
    const solicitudActiva = solicitud ?? viajeAceptado;
    if (
      solicitudActiva &&
      solicitudActiva.estado !== 'completado' &&
      solicitudActiva.estado !== 'cancelada'
    ) {
      setOperando(true);
      try {
        await viajesRepository.cancelarSolicitud(solicitudActiva.id, {
          canceladoPor: 'pasajero',
        });
      } catch (e) {
        setError(
          e instanceof Error ? e.message : 'No se pudo cancelar la solicitud.',
        );
      } finally {
        setOperando(false);
      }
    }
    setSolicitud(null);
    setOfertas([]);
    setViajeAceptado(null);
    setPerfilConductor(null);
    origenInicializadoRef.current = false;
    setOriginCoords(null);
    setDestinoCoords(null);
    setOrigenDireccion(null);
    setDestinoDireccion(null);
    setModoSeleccion('destino');
    setDireccionBajoPin(null);
    setTarifa('');
    setEstrellasSeleccionadas(5);
    setCalificacionEnviada(false);
    setMensaje(null);
    setError(null);
  }

  async function llamarConductor() {
    const tel = perfilConductor?.telefono?.trim();
    if (!tel) {
      toast.advertencia(
        'Sin teléfono',
        'El conductor no tiene un teléfono registrado.',
      );
      return;
    }
    const url = `tel:${tel.replace(/\s+/g, '')}`;
    const puede = await Linking.canOpenURL(url);
    if (puede) {
      await Linking.openURL(url);
    } else {
      dialog.mostrar({
        tipo: 'info',
        icono: 'telefono',
        titulo: 'Teléfono del conductor',
        mensaje: tel,
        botones: [{ texto: 'Entendido', variante: 'primario' }],
      });
    }
  }

  async function abrirWhatsAppConductor() {
    const numero = normalizarTelefonoWhatsApp(perfilConductor?.telefono ?? '');
    if (!numero) {
      toast.advertencia(
        'Sin WhatsApp',
        'El conductor no tiene un celular válido.',
      );
      return;
    }
    const msg = encodeURIComponent(
      `Hola ${perfilConductor?.nombre ?? ''}, soy tu pasajero de Haku Ride.`,
    );
    await Linking.openURL(`https://wa.me/${numero}?text=${msg}`);
  }

  // Cuenta regresiva y expiración automática de solicitud en `buscando` (15 min)
  useEffect(() => {
    if (!solicitud || enViaje) {
      setSegundosParaExpirar(null);
      return;
    }

    const limiteMs = solicitud.expira_en
      ? new Date(solicitud.expira_en).getTime()
      : new Date(solicitud.created_at).getTime() + 15 * 60 * 1000;
    if (Number.isNaN(limiteMs)) return;

    let expirando = false;
    const actualizar = () => {
      const rest = Math.max(0, Math.floor((limiteMs - Date.now()) / 1000));
      setSegundosParaExpirar(rest);
      if (rest === 0 && !expirando) {
        expirando = true;
        void viajesRepository
          .cancelarSolicitud(solicitud.id, {
            canceladoPor: 'pasajero',
            motivo: 'Expirada automáticamente tras 15 minutos sin ofertas aceptadas.',
          })
          .catch(() => undefined)
          .finally(() => {
            setSolicitud(null);
            setOfertas([]);
            toast.advertencia(
              'Solicitud expirada',
              'Pasaron 15 minutos sin aceptar una oferta. Puedes intentar nuevamente con otra tarifa.',
            );
          });
      }
    };

    actualizar();
    const timer = setInterval(actualizar, 1000);
    return () => clearInterval(timer);
  }, [solicitud, enViaje]);

  // Sincronización en tiempo real del enlace público de seguimiento si el pasajero ya lo compartió
  useEffect(() => {
    if (!viajeAceptado) {
      tokenSeguimientoRef.current = null;
      setUrlSeguimientoVivo(null);
      return;
    }
    if (!tokenSeguimientoRef.current) return;

    void seguridadRepository
      .crearOActualizarSeguimiento({
        tokenExistente: tokenSeguimientoRef.current,
        viaje: viajeAceptado,
        pasajeroNombre: perfil?.nombre ?? 'Pasajero Haku Ride',
        conductorNombre: perfilConductor?.nombre ?? 'Conductor asignado',
        conductorVehiculo: perfilConductor?.vehiculo,
        conductorCoords: coordsConductor,
      })
      .catch(() => undefined);
  }, [
    viajeAceptado?.id,
    viajeAceptado?.estado,
    coordsConductor?.latitude,
    coordsConductor?.longitude,
    perfil?.nombre,
    perfilConductor?.nombre,
    perfilConductor?.vehiculo,
  ]);

  const lugaresFavoritos = useMemo<LugarFavorito[]>(
    () => (Array.isArray(perfil?.lugares_favoritos) ? perfil.lugares_favoritos : []),
    [perfil?.lugares_favoritos],
  );

  async function guardarDestinoComoFavorito(etiqueta: string, tipo: LugarFavorito['tipo']) {
    if (!destinoCoords || !perfil) return;
    const nuevo: LugarFavorito = {
      id: `fav_${Date.now()}`,
      etiqueta,
      direccion: textoDestinoActual || formatearReferenciaHuancavelica(destinoCoords),
      latitude: destinoCoords.latitude,
      longitude: destinoCoords.longitude,
      tipo,
    };
    const filtrados = lugaresFavoritos.filter(
      (l) => l.etiqueta.toLowerCase() !== etiqueta.toLowerCase(),
    );
    try {
      const actualizados = await authRepository.guardarLugaresFavoritos([
        nuevo,
        ...filtrados,
      ]);
      setPerfil({ ...perfil, lugares_favoritos: actualizados });
      toast.exito('Lugar guardado', `"${etiqueta}" agregado a tus destinos favoritos.`);
    } catch (e) {
      toast.error(
        'No se pudo guardar',
        e instanceof Error ? e.message : 'Intenta nuevamente.',
      );
    }
  }

  function abrirMenuGuardarFavorito() {
    if (!destinoCoords) return;
    const nombreSugerido = (textoDestinoActual.split(',')[0] || 'Favorito').slice(0, 22);
    dialog.mostrar({
      tipo: 'info',
      icono: 'estrella',
      titulo: 'Guardar en Favoritos',
      mensaje: `¿Con qué etiqueta deseas guardar "${textoDestinoActual}" para pedir taxi en 2 toques?`,
      botones: [
        {
          texto: 'Casa',
          variante: 'primario',
          onPress: () => void guardarDestinoComoFavorito('Casa', 'casa'),
        },
        {
          texto: 'Trabajo',
          variante: 'secundario',
          onPress: () => void guardarDestinoComoFavorito('Trabajo', 'trabajo'),
        },
        {
          texto: nombreSugerido,
          variante: 'secundario',
          onPress: () => void guardarDestinoComoFavorito(nombreSugerido, 'otro'),
        },
      ],
    });
  }

  function seleccionarFavorito(fav: LugarFavorito) {
    const punto: Coordenadas = { latitude: fav.latitude, longitude: fav.longitude };
    setDestinoCoords(punto);
    setDestinoDireccion(fav.direccion);
    setCentroMapa(punto);
    setModoSeleccion('destino');
    setError(null);
    setMensaje(null);
    if (originCoords) {
      ajustarRutaEnMapa(originCoords, punto);
      const totalSugerido = calcularTarifaParaRuta(originCoords, punto);
      setTarifa(totalSugerido.toFixed(2));
    } else {
      moverCamaraA(punto);
    }
  }

  async function compartirRutaViaje() {
    if (!viajeAceptado) return;
    const orig =
      viajeAceptado.origen_direccion ??
      `${viajeAceptado.origen_lat.toFixed(4)}, ${viajeAceptado.origen_lng.toFixed(4)}`;
    const dest =
      viajeAceptado.destino_direccion ??
      `${viajeAceptado.destino_lat.toFixed(4)}, ${viajeAceptado.destino_lng.toFixed(4)}`;

    let linkSeguimiento = urlSeguimientoVivo;
    try {
      const res = await seguridadRepository.crearOActualizarSeguimiento({
        tokenExistente: tokenSeguimientoRef.current,
        viaje: viajeAceptado,
        pasajeroNombre: perfil?.nombre ?? 'Pasajero Haku Ride',
        conductorNombre: perfilConductor?.nombre ?? 'Conductor asignado',
        conductorVehiculo: perfilConductor?.vehiculo,
        conductorCoords: coordsConductor,
      });
      tokenSeguimientoRef.current = res.token;
      linkSeguimiento = res.urlPublica;
      setUrlSeguimientoVivo(res.urlPublica);
    } catch {
      // Fallback directo a Google Maps si falla escritura temporal
    }

    const linkMaps = `https://www.google.com/maps/dir/?api=1&origin=${viajeAceptado.origen_lat},${viajeAceptado.origen_lng}&destination=${viajeAceptado.destino_lat},${viajeAceptado.destino_lng}`;
    await Share.share({
      message: `Estoy viajando con Haku Ride.\nConductor: ${perfilConductor?.nombre ?? 'Asignado'} (${perfilConductor?.vehiculo ?? 'Vehículo'})\nOrigen: ${orig}\nDestino: ${dest}\n${linkSeguimiento ? `Seguimiento en vivo: ${linkSeguimiento}\n` : ''}Ver ruta en Maps: ${linkMaps}`,
    });
  }

  async function enviarCalificacionConductor() {
    if (!viajeAceptado || !userId || !viajeAceptado.conductor_id) return;
    setOperando(true);
    setError(null);
    try {
      await viajesRepository.calificarViaje({
        solicitudId: viajeAceptado.id,
        evaluadorId: userId,
        evaluadoId: viajeAceptado.conductor_id,
        rolEvaluador: 'pasajero',
        estrellas: estrellasSeleccionadas,
      });
      setCalificacionEnviada(true);
      toast.exito(
        '¡Gracias por calificar!',
        `Enviaste ${estrellasSeleccionadas} de 5 estrellas a tu conductor.`,
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo enviar la calificación.');
    } finally {
      setOperando(false);
    }
  }

  const puntoOrigenMapa = viajeAceptado
    ? { latitude: viajeAceptado.origen_lat, longitude: viajeAceptado.origen_lng }
    : solicitud
      ? { latitude: solicitud.origen_lat, longitude: solicitud.origen_lng }
      : originCoords;

  const puntoDestinoMapa = viajeAceptado
    ? { latitude: viajeAceptado.destino_lat, longitude: viajeAceptado.destino_lng }
    : solicitud
      ? { latitude: solicitud.destino_lat, longitude: solicitud.destino_lng }
      : destinoCoords;

  // Ruta vial real por calles (origen -> destino)
  const { ruta: rutaVialPrincipal } = useRutaVial({
    origen: puntoOrigenMapa,
    destino: puntoDestinoMapa,
    habilitado: Boolean(puntoOrigenMapa && puntoDestinoMapa),
    apiKey: GOOGLE_MAPS_API_KEY || undefined,
    androidPackage: ANDROID_PACKAGE,
    androidCert: ANDROID_CERT,
  });

  // Ruta vial real del conductor hacia el origen (o hacia el destino si ya está en curso)
  const objetivoConductorRuta = useMemo(() => {
    if (!viajeAceptado) return null;
    if (viajeAceptado.estado === 'en_curso') return puntoDestinoMapa;
    if (viajeAceptado.estado === 'aceptado') return puntoOrigenMapa;
    return null;
  }, [viajeAceptado, puntoOrigenMapa, puntoDestinoMapa]);

  const { ruta: rutaVialConductor } = useRutaVial({
    origen: coordsConductor,
    destino: objetivoConductorRuta,
    habilitado: Boolean(enViaje && coordsConductor && objetivoConductorRuta),
    apiKey: GOOGLE_MAPS_API_KEY || undefined,
    androidPackage: ANDROID_PACKAGE,
    androidCert: ANDROID_CERT,
  });

  const distanciaMostradaKm = rutaVialPrincipal?.distanciaKm ?? distanciaKm;
  const duracionMostradaMin = rutaVialPrincipal?.duracionMin ?? duracionEstMin;

  function encuadrarViajeActivo() {
    if (!mapRef.current) return;
    const puntos = [puntoOrigenMapa, puntoDestinoMapa, coordsConductor].filter(
      (p): p is Coordenadas => Boolean(p),
    );
    if (puntos.length >= 2) {
      mapRef.current.fitToCoordinates(puntos, {
        edgePadding: { top: 96, right: 60, bottom: 320, left: 60 },
        animated: true,
      });
    } else if (puntos[0]) {
      moverCamaraA(puntos[0], 0.015);
    }
  }

  // Encuadra automáticamente al pasajero, destino y conductor al iniciar o cambiar el estado del viaje
  useEffect(() => {
    if (!viajeAceptado) {
      ultimoEncuadreRef.current = null;
      return;
    }
    const clave = `${viajeAceptado.id}:${viajeAceptado.estado}:${Boolean(coordsConductor)}`;
    if (ultimoEncuadreRef.current === clave) return;
    ultimoEncuadreRef.current = clave;

    const timer = setTimeout(() => {
      encuadrarViajeActivo();
    }, 250);
    return () => clearTimeout(timer);
  }, [viajeAceptado?.id, viajeAceptado?.estado, coordsConductor]);

  const infoConductorViaje = useMemo(() => {
    if (!viajeAceptado || !coordsConductor) return null;
    const haciaDestino = viajeAceptado.estado === 'en_curso';
    const objetivo = haciaDestino ? puntoDestinoMapa : puntoOrigenMapa;
    if (!objetivo) return null;
    if (rutaVialConductor) {
      return {
        km: rutaVialConductor.distanciaKm,
        minutos: rutaVialConductor.duracionMin,
        haciaDestino,
      };
    }
    const km = calcularDistanciaHaversine(
      coordsConductor.latitude,
      coordsConductor.longitude,
      objetivo.latitude,
      objetivo.longitude,
    );
    const minutos = Math.max(1, Math.round((km / 22) * 60));
    return { km, minutos, haciaDestino };
  }, [viajeAceptado, coordsConductor, puntoOrigenMapa, puntoDestinoMapa, rutaVialConductor]);

  const gpsFueraDeHvca = Boolean(coords && estaFueraDeHuancavelica(coords));
  const tarifaNumerica = parseFloat(tarifa.trim().replace(',', '.'));
  const puedeRestarTarifa =
    !Number.isNaN(tarifaNumerica) && tarifaNumerica > configPlataforma.tarifa_minima;

  const etiquetaSuperior = enViaje
    ? etiquetaCortaEstado(viajeAceptado.estado)
    : solicitud
      ? 'Buscando conductores'
      : modoSeleccion === 'origen'
        ? 'Ajusta tu recogida'
        : primerNombre
          ? `Hola, ${primerNombre}`
          : 'Haku Ride';

  const colorPuntoSuperior = enViaje
    ? viajeAceptado.estado === 'cancelada'
      ? colores.peligro
      : colores.exito
    : solicitud
      ? colores.accent
      : modoSeleccion === 'origen'
        ? colores.exito
        : colores.primario;

  const pinTranslateY = animPin.interpolate({
    inputRange: [0, 1],
    outputRange: [0, -10],
  });
  const sombraScale = animPin.interpolate({
    inputRange: [0, 1],
    outputRange: [1, 0.72],
  });
  const sombraOpacity = animPin.interpolate({
    inputRange: [0, 1],
    outputRange: [0.35, 0.16],
  });

  const textoOrigenActual =
    origenDireccion ??
    (originCoords
      ? `${originCoords.latitude.toFixed(4)}, ${originCoords.longitude.toFixed(4)}`
      : 'Detectando ubicación...');

  const textoDestinoActual =
    destinoDireccion ??
    (destinoCoords
      ? `${destinoCoords.latitude.toFixed(4)}, ${destinoCoords.longitude.toFixed(4)}`
      : '');

  const pasoActualViaje = viajeAceptado ? indicePasoViaje(viajeAceptado.estado) : -1;

  return (
    <View style={styles.contenedor}>
      {/* Zona de mapa visible encima del bottom sheet para que el pin central nunca quede tapado */}
      <View
        style={[
          styles.zonaMapa,
          alturaTeclado > 0 && styles.zonaMapaTeclado,
        ]}
      >
        {centroMapa ? (
          <MapView
          ref={mapRef}
          style={styles.mapa}
          initialRegion={{
            latitude: centroMapa.latitude,
            longitude: centroMapa.longitude,
            latitudeDelta: ZOOM_INICIAL,
            longitudeDelta: ZOOM_INICIAL,
          }}
          showsUserLocation={Boolean(coords && !gpsFueraDeHvca)}
          showsMyLocationButton={false}
          onPanDrag={manejarInicioArrastre}
          onRegionChangeComplete={(region) => {
            manejarFinArrastre();
            if (!solicitud && !enViaje) {
              setCentroMapa({
                latitude: region.latitude,
                longitude: region.longitude,
              });
            }
          }}
        >
          {puntoOrigenMapa ? (
            <Marker
              coordinate={puntoOrigenMapa}
              title="Origen"
              description={origenDireccion ?? 'Punto de recogida'}
              pinColor="#16A34A"
            />
          ) : null}

          {puntoDestinoMapa ? (
            <Marker
              coordinate={puntoDestinoMapa}
              title="Destino"
              description={destinoDireccion ?? 'Punto de llegada'}
              pinColor="#DC2626"
            />
          ) : null}

          {puntoOrigenMapa && puntoDestinoMapa ? (
            <Polyline
              coordinates={
                rutaVialPrincipal?.puntos ?? [puntoOrigenMapa, puntoDestinoMapa]
              }
              strokeColor={colores.primario}
              strokeWidth={4}
            />
          ) : null}

          {enViaje && coordsConductor ? (
            <Marker
              coordinate={coordsConductor}
              title={perfilConductor?.nombre ?? 'Tu conductor'}
              description={perfilConductor?.vehiculo ?? 'Ubicación en tiempo real'}
              rotation={rumboConductor}
              flat
              anchor={{ x: 0.5, y: 0.5 }}
            >
              <View style={styles.marcadorTaxiWrap}>
                <View style={styles.marcadorTaxiFlecha} />
                <View style={styles.marcadorTaxiCirculo}>
                  <Icono nombre="taxi" size={16} color={colores.acento} />
                </View>
              </View>
            </Marker>
          ) : null}

          {enViaje &&
          coordsConductor &&
          objetivoConductorRuta ? (
            <Polyline
              coordinates={
                rutaVialConductor?.puntos ?? [
                  coordsConductor,
                  objetivoConductorRuta,
                ]
              }
              strokeColor={colores.acento}
              strokeWidth={3.5}
              lineDashPattern={[6, 4]}
            />
          ) : null}
        </MapView>
      ) : (
        <View style={styles.estadoOverlay}>
          {gpsLoading || !viajeVerificado ? (
            <>
              <ActivityIndicator size="large" color={colores.secundario} />
              <Text style={styles.estadoTexto}>Ubicándote en Huancavelica...</Text>
            </>
          ) : (
            <>
              <Text style={styles.estadoTexto}>
                {errorUbicacion ?? 'No fue posible obtener tu ubicación.'}
              </Text>
              <Button
                label="Permitir ubicación"
                onPress={() => void requestPermissionAndLocate()}
                estilo={styles.botonReintentar}
              />
            </>
          )}
        </View>
      )}

      {/* Pin central animado para elegir destino o ajustar origen */}
      {mostrandoPin ? (
        <View pointerEvents="none" style={styles.pinContenedor}>
          <Animated.View
            style={[
              styles.pinCuerpo,
              { transform: [{ translateY: pinTranslateY }] },
            ]}
          >
            <View
              style={[
                styles.pinEtiqueta,
                modoSeleccion === 'origen'
                  ? styles.pinEtiquetaOrigen
                  : styles.pinEtiquetaDestino,
              ]}
            >
              <Text style={styles.pinEtiquetaTexto}>
                {modoSeleccion === 'origen' ? 'Recoger aquí' : 'Destino'}
              </Text>
            </View>
            <View
              style={[
                styles.pinCirculo,
                modoSeleccion === 'origen'
                  ? styles.pinCirculoOrigen
                  : styles.pinCirculoDestino,
              ]}
            >
              <View style={styles.pinPunto} />
            </View>
            <View
              style={[
                styles.pinTriangulo,
                modoSeleccion === 'origen'
                  ? styles.pinTrianguloOrigen
                  : styles.pinTrianguloDestino,
              ]}
            />
          </Animated.View>
          <Animated.View
            style={[
              styles.pinSombra,
              {
                opacity: sombraOpacity,
                transform: [{ scale: sombraScale }],
              },
            ]}
          />
        </View>
      ) : null}

      {/* Controles flotantes superiores estilo Stitch */}
      <View
        pointerEvents="box-none"
        style={[
          styles.barraSuperiorFlotante,
          {
            top: Math.max(insets.top, 12) + 4,
            left: Math.max(insets.left, 14),
            right: Math.max(insets.right, 14),
          },
        ]}
      >
        <View style={[styles.pillEstadoSuperior, sombras.media]}>
          <LogoHaku size={24} />
          <Text style={styles.textoEstadoSuperior} numberOfLines={1}>
            {enViaje
              ? infoConductorViaje
                ? `Llega en ${infoConductorViaje.minutos} min`
                : etiquetaSuperior
              : 'HAKU RIDE'}
          </Text>
        </View>

        <Pressable
          onPress={() => {
            if (enViaje) {
              encuadrarViajeActivo();
            } else {
              void irAMiUbicacion();
            }
          }}
          style={({ pressed }) => [
            styles.botonUbicacionFlotante,
            sombras.media,
            pressed && styles.botonFlotantePresionado,
          ]}
          accessibilityLabel={enViaje ? 'Centrar mapa en el viaje' : 'Ir a mi ubicación'}
        >
          <Icono nombre="objetivo" size={18} color={colores.primario} />
        </Pressable>
      </View>
      </View>

      {/* Panel inferior moderno (Bottom Sheet) en flujo vertical bajo el mapa */}
      <View
        style={[
          styles.keyboardBottom,
          {
            paddingBottom:
              alturaTeclado > 0
                ? Math.max(0, alturaTeclado - (62 + Math.max(insets.bottom, 16)))
                : 0,
          },
        ]}
      >
        {!enViaje ? (
          <View style={[styles.sheet, sombras.media]}>
            <View style={styles.handle} />
            <ScrollView
              bounces={false}
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={styles.sheetScrollContenido}
            >

            {mensaje ? (
              <View style={styles.bannerInfo}>
                <Text style={styles.textoBannerInfo}>{mensaje}</Text>
              </View>
            ) : null}
            {error ? (
              <View style={styles.bannerError}>
                <Text style={styles.textoBannerError}>{error}</Text>
              </View>
            ) : null}

            {!solicitud ? (
              modoSeleccion === 'origen' || !originCoords ? (
                <>
                  <Text style={styles.tituloSheet}>Ajusta tu punto de recogida</Text>
                  <View style={styles.cajaPreviaPin}>
                    <View style={styles.puntoOrigenSencillo} />
                    <View style={styles.flexUno}>
                      <Text style={styles.etiquetaPreviaPin}>Recoger aquí</Text>
                      <Text style={styles.textoPreviaPin} numberOfLines={1}>
                        {cargandoDireccionPin
                          ? 'Buscando dirección...'
                          : direccionBajoPin ?? 'Mueve el mapa a tu punto de recogida'}
                      </Text>
                    </View>
                  </View>

                  <View style={styles.filaAccionesMapa}>
                    <Button
                      label="Confirmar origen"
                      onPress={fijarOrigen}
                      deshabilitado={!centroMapa}
                      estilo={styles.botonMitad}
                    />
                    <Button
                      label="Usar GPS"
                      variante="secundario"
                      icono={<Icono nombre="objetivo" size={16} color={colores.secundario} />}
                      onPress={() => void usarMiGpsComoOrigen()}
                      estilo={styles.botonMitad}
                    />
                  </View>
                </>
              ) : !destinoCoords ? (
                <>
                  <Text style={styles.tituloSheet}>¿A dónde vamos hoy?</Text>

                  {/* Barra de búsqueda protagonista (abre autocompletado de direcciones) */}
                  <Pressable
                    onPress={() => setBuscadorTipo('destino')}
                    style={({ pressed }) => [
                      styles.barraBuscador,
                      pressed && styles.botonFlotantePresionado,
                    ]}
                    accessibilityRole="button"
                    accessibilityLabel="Buscar dirección de destino"
                  >
                    <Icono nombre="lupa" size={18} color={colores.secundario} />
                    <Text style={styles.placeholderBuscador} numberOfLines={1}>
                      Buscar calle, lugar o dirección...
                    </Text>
                  </Pressable>

                  {/* Origen autodetectado */}
                  <View style={styles.filaOrigenCompacto}>
                    <View style={styles.puntoOrigenSencillo} />
                    <View style={styles.flexUno}>
                      <Text style={styles.etiquetaMini}>Origen detectado</Text>
                      <Text style={styles.valorMini} numberOfLines={1}>
                        {textoOrigenActual}
                      </Text>
                    </View>
                    <Pressable
                      onPress={() => setBuscadorTipo('origen')}
                      hitSlop={8}
                    >
                      <Text style={styles.enlaceCambiar}>Cambiar</Text>
                    </Pressable>
                  </View>

                  {/* Destino en vivo bajo el pin (opcional si mueve el mapa) */}
                  <View style={styles.cajaPreviaPin}>
                    <View style={styles.puntoDestinoSencillo} />
                    <View style={styles.flexUno}>
                      <Text style={styles.etiquetaPreviaPin}>
                        O mueve el mapa para fijar punto exacto
                      </Text>
                      <Text style={styles.textoPreviaPin} numberOfLines={1}>
                        {cargandoDireccionPin
                          ? 'Buscando calle o referencia...'
                          : direccionBajoPin ?? 'Arrastra el mapa hasta tu destino'}
                      </Text>
                    </View>
                  </View>

                  {/* Favoritos guardados + Destinos frecuentes de Huancavelica */}
                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={styles.listaChipsDestinos}
                    style={styles.scrollDestinos}
                  >
                    {lugaresFavoritos.map((fav) => (
                      <Pressable
                        key={fav.id}
                        onPress={() => seleccionarFavorito(fav)}
                        style={({ pressed }) => [
                          styles.chipDestino,
                          styles.chipFavorito,
                          pressed && styles.chipDestinoPresionado,
                        ]}
                      >
                        <Icono
                          nombre={
                            fav.tipo === 'casa'
                              ? 'casa'
                              : fav.tipo === 'trabajo'
                                ? 'maletin'
                                : 'estrella'
                          }
                          size={12}
                          color={colores.primario}
                        />
                        <Text style={styles.textoChipFavorito}>{fav.etiqueta}</Text>
                      </Pressable>
                    ))}
                    {DESTINOS_FRECUENTES_HVCA.map((lugar) => (
                      <Pressable
                        key={lugar.id}
                        onPress={() => seleccionarDestinoRapido(lugar)}
                        style={({ pressed }) => [
                          styles.chipDestino,
                          pressed && styles.chipDestinoPresionado,
                        ]}
                      >
                        <Text style={styles.textoChipDestino}>{lugar.nombre}</Text>
                      </Pressable>
                    ))}
                  </ScrollView>

                  <Button
                    label="Confirmar destino en el mapa"
                    onPress={fijarDestino}
                    deshabilitado={!centroMapa}
                  />
                </>
              ) : (
                <>
                  {/* Tarjeta de ruta editable con conector visual */}
                  <View style={styles.tarjetaRutaEditable}>
                    <View style={styles.columnaPuntosRuta}>
                      <View style={styles.puntoOrigenExterior}>
                        <View style={styles.puntoOrigenInterior} />
                      </View>
                      <View style={styles.lineaRutaEditable} />
                      <View style={styles.puntoDestinoSencillo} />
                    </View>

                    <View style={styles.columnaFilasRuta}>
                      <View style={styles.filaEditableRuta}>
                        <View style={styles.flexUno}>
                          <Text style={styles.etiquetaMini}>Origen</Text>
                          <Text style={styles.valorMini} numberOfLines={1}>
                            {textoOrigenActual}
                          </Text>
                        </View>
                        <Pressable
                          onPress={() => setBuscadorTipo('origen')}
                          hitSlop={8}
                        >
                          <Text style={styles.enlaceCambiar}>Editar</Text>
                        </Pressable>
                      </View>

                      <View style={styles.divisorSuave} />

                      <View style={styles.filaEditableRuta}>
                        <View style={styles.flexUno}>
                          <Text style={styles.etiquetaMini}>Destino</Text>
                          <Text style={styles.valorMini} numberOfLines={1}>
                            {textoDestinoActual}
                          </Text>
                        </View>
                        <Pressable
                          onPress={() => setBuscadorTipo('destino')}
                          hitSlop={8}
                        >
                          <Text style={styles.enlaceCambiar}>Editar</Text>
                        </Pressable>
                      </View>
                    </View>
                  </View>

                  {/* Resumen de distancia vial, guardar favorito y tarifa sugerida */}
                  {tarifaSugerida !== null && distanciaMostradaKm !== null ? (
                    <View style={styles.filaResumenTarifa}>
                      <Text style={styles.metaRuta}>
                        {distanciaMostradaKm.toFixed(1)} km · ~{duracionMostradaMin} min
                      </Text>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                        <Pressable
                          style={styles.chipGuardarFav}
                          onPress={abrirMenuGuardarFavorito}
                        >
                          <Icono nombre="estrella" size={12} color={colores.primario} />
                          <Text style={styles.textoGuardarFav}>Favorito</Text>
                        </Pressable>
                        <Pressable
                          style={styles.chipSugerida}
                          onPress={() => setTarifa(tarifaSugerida.toFixed(2))}
                        >
                          <Text style={styles.textoChipSugerida}>
                            Sugerida: S/ {tarifaSugerida.toFixed(2)}
                          </Text>
                        </Pressable>
                      </View>
                    </View>
                  ) : null}

                  {/* Selector de método de pago (Efectivo / Yape / Plin) */}
                  <View style={styles.bloqueMetodoPago}>
                    <SelectorMetodoPago
                      valor={metodoPago}
                      onCambiar={(m) => {
                        setMetodoPago(m);
                        void dispararHaptic('ligero');
                      }}
                    />
                  </View>

                  {/* Control rápido de tarifa estilo inDrive (- S/ 1 | S/ Input | + S/ 1) */}
                  <View style={styles.filaControlTarifa}>
                    <Pressable
                      onPress={() => ajustarTarifa(-1)}
                      disabled={!puedeRestarTarifa}
                      style={({ pressed }) => [
                        styles.botonAjusteTarifa,
                        !puedeRestarTarifa && styles.botonAjusteDeshabilitado,
                        pressed && puedeRestarTarifa && styles.botonFlotantePresionado,
                      ]}
                    >
                      <Text style={styles.textoAjusteTarifa}>- S/ 1</Text>
                    </Pressable>

                    <View
                      style={[
                        styles.cajaTarifaCentral,
                        tarifaEnfocada && styles.cajaTarifaEnfocada,
                      ]}
                    >
                      <Text style={styles.prefijoMoneda}>S/</Text>
                      <TextInput
                        value={tarifa}
                        onChangeText={setTarifa}
                        keyboardType="decimal-pad"
                        placeholder={configPlataforma.tarifa_minima.toFixed(2)}
                        placeholderTextColor={colores.textoSuave}
                        onFocus={() => setTarifaEnfocada(true)}
                        onBlur={() => setTarifaEnfocada(false)}
                        testID="input-tarifa"
                        style={styles.inputTarifaCentro}
                      />
                    </View>

                    <Pressable
                      onPress={() => ajustarTarifa(1)}
                      style={({ pressed }) => [
                        styles.botonAjusteTarifa,
                        pressed && styles.botonFlotantePresionado,
                      ]}
                    >
                      <Text style={styles.textoAjusteTarifa}>+ S/ 1</Text>
                    </Pressable>
                  </View>

                  {!perfil?.telefono_verificado ? (
                    <Pressable
                      style={styles.alertaVerificacion}
                      onPress={() => router.push('/(tabs)/perfil')}
                    >
                      <Text style={styles.textoAlertaVerificacion}>
                        Verifica tu número de celular en Mi Perfil para pedir un taxi.
                      </Text>
                    </Pressable>
                  ) : null}

                  <Button
                    label={
                      !Number.isNaN(tarifaNumerica) && tarifaNumerica > 0
                        ? `Pedir Taxi · S/ ${tarifaNumerica.toFixed(2)}`
                        : 'Pedir Taxi'
                    }
                    onPress={() => void pedirTaxi()}
                    cargando={operando}
                    deshabilitado={!tarifa.trim()}
                    tamano="lg"
                  />
                </>
              )
            ) : (
              /* Estado: buscando conductores y mostrando ofertas */
              <>
                <View style={styles.cabeceraBuscando}>
                  <View style={styles.filaTituloBuscando}>
                    <ActivityIndicator size="small" color={colores.primario} />
                    <View>
                      <Text style={styles.buscando}>Buscando conductores...</Text>
                      {segundosParaExpirar !== null ? (
                        <Text style={styles.subtextoExpiracion}>
                          Expira en {String(Math.floor(segundosParaExpirar / 60)).padStart(2, '0')}:
                          {String(segundosParaExpirar % 60).padStart(2, '0')}
                        </Text>
                      ) : null}
                    </View>
                  </View>
                  <View style={styles.filaPrecioPagoBuscando}>
                    <BadgeMetodoPago metodo={solicitud.metodo_pago} compacto />
                    <View style={styles.pillPrecioOfrecido}>
                      <Text style={styles.textoPrecioOfrecido}>
                        S/ {Number(solicitud.precio_inicial).toFixed(2)}
                      </Text>
                    </View>
                  </View>
                </View>

                <View style={styles.resumenRutaBuscando}>
                  <RutaVisual
                    origen={
                      solicitud.origen_direccion ??
                      formatearReferenciaHuancavelica({
                        latitude: solicitud.origen_lat,
                        longitude: solicitud.origen_lng,
                      })
                    }
                    destino={
                      solicitud.destino_direccion ??
                      formatearReferenciaHuancavelica({
                        latitude: solicitud.destino_lat,
                        longitude: solicitud.destino_lng,
                      })
                    }
                    compacto
                  />
                </View>

                {ofertas.length === 0 ? (
                  <View style={styles.cajaEsperandoOfertas}>
                    <Text style={styles.textoEsperandoOfertas}>
                      Los conductores cercanos están viendo tu oferta. Sus propuestas aparecerán aquí al instante.
                    </Text>
                  </View>
                ) : (
                  <ScrollView
                    style={styles.listaOfertas}
                    contentContainerStyle={styles.listaContenido}
                    showsVerticalScrollIndicator={false}
                  >
                    {ofertas.map((oferta) => {
                      const perfilCond = perfilesOfertas[oferta.conductor_id];
                      const nombreCond =
                        perfilCond?.nombre ??
                        oferta.conductor_nombre ??
                        `Conductor · ${oferta.conductor_id.slice(0, 6)}`;
                      const ratingCond =
                        perfilCond?.calificacion_promedio ??
                        oferta.conductor_calificacion ??
                        5.0;
                      const vehiculoCond =
                        perfilCond?.vehiculo ??
                        oferta.conductor_vehiculo ??
                        'Vehículo registrado';

                      return (
                        <View
                          key={oferta.id}
                          style={[styles.tarjetaOferta, sombras.suave]}
                        >
                          <View style={styles.avatarOferta}>
                            <Text style={styles.textoAvatarOferta}>
                              {obtenerIniciales(nombreCond)}
                            </Text>
                          </View>
                          <View style={styles.tarjetaTexto}>
                            <View style={styles.filaNombreOferta}>
                              <Text style={styles.ofertaTitulo} numberOfLines={1}>
                                {nombreCond}
                              </Text>
                              <View style={styles.filaRating}>
                                <Icono
                                  nombre="estrella"
                                  size={12}
                                  color={colores.acento}
                                  relleno
                                />
                                <Text style={styles.ofertaRating}>
                                  {ratingCond.toFixed(1)}
                                </Text>
                              </View>
                            </View>
                            <Text style={styles.ofertaVehiculo} numberOfLines={1}>
                              {vehiculoCond}
                            </Text>
                            <Text style={styles.ofertaPrecio}>
                              S/ {Number(oferta.precio).toFixed(2)}
                            </Text>
                          </View>
                          <Button
                            label="Aceptar"
                            tamano="sm"
                            onPress={() => void aceptarOferta(oferta)}
                            cargando={operando}
                            estilo={styles.botonAceptar}
                          />
                        </View>
                      );
                    })}
                  </ScrollView>
                )}

                <Button
                  label="Cancelar solicitud"
                  variante="secundario"
                  onPress={() => void cancelarSolicitud()}
                  cargando={operando}
                  estilo={styles.botonCancelar}
                />
              </>
            )}
            </ScrollView>
          </View>
        ) : (
          /* Panel de viaje activo con stepper de 3 pasos */
          <View style={[styles.sheet, sombras.media]}>
            <View style={styles.handle} />
            <ScrollView
              bounces={false}
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={styles.sheetScrollContenido}
            >

            {mensaje ? (
              <View style={styles.bannerInfo}>
                <Text style={styles.textoBannerInfo}>{mensaje}</Text>
              </View>
            ) : null}
            {error ? (
              <View style={styles.bannerError}>
                <Text style={styles.textoBannerError}>{error}</Text>
              </View>
            ) : null}

            {/* Stepper visual de progreso del viaje */}
            {viajeAceptado.estado !== 'cancelada' ? (
              <View style={styles.stepper}>
                {PASOS_VIAJE.map((paso, idx) => {
                  const completado = pasoActualViaje > idx;
                  const activo = pasoActualViaje === idx;
                  return (
                    <View key={paso.id} style={styles.itemPaso}>
                      <View style={styles.filaNodoPaso}>
                        {idx > 0 ? (
                          <View
                            style={[
                              styles.lineaPaso,
                              pasoActualViaje >= idx && styles.lineaPasoActiva,
                            ]}
                          />
                        ) : (
                          <View style={styles.lineaPasoEspaciador} />
                        )}

                        <View
                          style={[
                            styles.nodoPaso,
                            activo && styles.nodoPasoActivo,
                            completado && styles.nodoPasoCompletado,
                          ]}
                        >
                          {completado ? (
                            <Icono nombre="check" size={12} color={colores.fondo} />
                          ) : (
                            <Text
                              style={[
                                styles.numeroPaso,
                                (activo || completado) && styles.numeroPasoActivo,
                              ]}
                            >
                              {idx + 1}
                            </Text>
                          )}
                        </View>

                        {idx < PASOS_VIAJE.length - 1 ? (
                          <View
                            style={[
                              styles.lineaPaso,
                              pasoActualViaje > idx && styles.lineaPasoActiva,
                            ]}
                          />
                        ) : (
                          <View style={styles.lineaPasoEspaciador} />
                        )}
                      </View>
                      <Text
                        style={[
                          styles.labelPaso,
                          (activo || completado) && styles.labelPasoActivo,
                        ]}
                      >
                        {paso.label}
                      </Text>
                    </View>
                  );
                })}
              </View>
            ) : null}

            <View style={styles.filaTituloViajeSos}>
              <Text
                style={[
                  styles.viajeTitulo,
                  viajeAceptado.estado === 'cancelada' && styles.viajeTituloCancelado,
                ]}
              >
                {viajeAceptado.estado === 'completado'
                  ? '¡Llegaste a tu destino!'
                  : viajeAceptado.estado === 'cancelada'
                    ? 'Viaje cancelado'
                    : etiquetaCortaEstado(viajeAceptado.estado)}
              </Text>
              {userId &&
              viajeAceptado.estado !== 'completado' &&
              viajeAceptado.estado !== 'cancelada' ? (
                <BotonSosModal
                  solicitudId={viajeAceptado.id}
                  usuarioId={userId}
                  usuarioRol="pasajero"
                  usuarioNombre={perfil?.nombre ?? 'Pasajero Haku Ride'}
                  usuarioTelefono={perfil?.telefono}
                  contraparteNombre={perfilConductor?.nombre}
                  vehiculo={perfilConductor?.vehiculo}
                  coords={coords ?? puntoOrigenMapa}
                  direccion={origenDireccion}
                  urlSeguimiento={urlSeguimientoVivo}
                />
              ) : null}
            </View>
            <Text style={styles.viajeEstado}>
              {viajeAceptado.estado === 'cancelada' &&
              viajeAceptado.cancelado_por === 'conductor'
                ? 'El conductor canceló el viaje. Puedes solicitar otro taxi.'
                : textoEstadoViaje(viajeAceptado.estado)}
            </Text>

            {viajeAceptado.estado === 'en_punto_recojo' ||
            (viajeAceptado.estado === 'en_camino_origen' &&
              Boolean(viajeAceptado.llegada_origen_at)) ? (
              <View style={styles.bloqueTemporizador}>
                <TemporizadorEspera
                  llegadaOrigenAt={viajeAceptado.llegada_origen_at}
                  etiqueta="Tu conductor te espera en el punto de recojo"
                />
              </View>
            ) : infoConductorViaje &&
              viajeAceptado.estado !== 'completado' &&
              viajeAceptado.estado !== 'cancelada' ? (
              <View style={styles.badgeEtaConductor}>
                <Icono nombre="taxi" size={16} color={colores.primario} />
                <Text style={styles.textoEtaConductor}>
                  A ~{infoConductorViaje.minutos} min ({infoConductorViaje.km.toFixed(1)} km){' '}
                  {infoConductorViaje.haciaDestino
                    ? 'de tu destino'
                    : 'de tu punto de recogida'}
                </Text>
              </View>
            ) : null}

            {/* Tarjeta del conductor y precio acordado */}
            <View style={styles.cardConductorViaje}>
              <View style={styles.avatarConductor}>
                <Text style={styles.textoAvatarConductor}>
                  {obtenerIniciales(perfilConductor?.nombre ?? 'C')}
                </Text>
              </View>
              <View style={styles.flexUno}>
                <View style={styles.filaNombreConductor}>
                  <Text style={styles.nombreConductor} numberOfLines={1}>
                    {perfilConductor?.nombre ?? 'Conductor asignado'}
                  </Text>
                  {perfilConductor ? (
                    <View style={styles.filaRating}>
                      <Icono
                        nombre="estrella"
                        size={12}
                        color={colores.acento}
                        relleno
                      />
                      <Text style={styles.ratingConductor}>
                        {perfilConductor.calificacion_promedio.toFixed(1)}
                      </Text>
                    </View>
                  ) : null}
                </View>
                <Text style={styles.vehiculoConductor} numberOfLines={1}>
                  {perfilConductor?.vehiculo?.trim()
                    ? perfilConductor.vehiculo
                    : 'Vehículo en servicio'}
                </Text>
              </View>
              <View style={styles.columnaPrecioPago}>
                <View style={styles.pillPrecioFinal}>
                  <Text style={styles.textoPrecioFinal}>
                    S/{' '}
                    {Number(
                      viajeAceptado.precio_final ?? viajeAceptado.precio_inicial,
                    ).toFixed(2)}
                  </Text>
                </View>
                <BadgeMetodoPago metodo={viajeAceptado.metodo_pago} compacto />
              </View>
            </View>

            {viajeAceptado.estado !== 'completado' &&
            viajeAceptado.estado !== 'cancelada' ? (
              <View style={styles.filaContactoViaje}>
                <Pressable
                  style={[styles.botonContacto, styles.botonChat]}
                  onPress={() => {
                    marcarChatLeido();
                    setChatAbierto(true);
                  }}
                >
                  <Icono nombre="mensaje" size={14} color={colores.primario} />
                  <Text style={[styles.textoContacto, styles.textoChat]}>
                    Chat
                  </Text>
                  {chatNoLeidos > 0 ? (
                    <View style={styles.badgeNoLeidos}>
                      <Text style={styles.textoNoLeidos}>
                        {chatNoLeidos > 9 ? '9+' : chatNoLeidos}
                      </Text>
                    </View>
                  ) : null}
                </Pressable>
                <Pressable
                  style={[styles.botonContacto, styles.botonLlamar]}
                  onPress={() => void llamarConductor()}
                >
                  <Icono nombre="telefono" size={14} color={colores.secundario} />
                  <Text style={[styles.textoContacto, styles.textoLlamar]}>
                    Llamar
                  </Text>
                </Pressable>
                <Pressable
                  style={[styles.botonContacto, styles.botonWhatsApp]}
                  onPress={() => void abrirWhatsAppConductor()}
                >
                  <Text style={[styles.textoContacto, styles.textoWhatsApp]}>
                    WhatsApp
                  </Text>
                </Pressable>
                <Pressable
                  style={styles.botonContacto}
                  onPress={() => void compartirRutaViaje()}
                >
                  <Text style={styles.textoContacto}>Compartir</Text>
                </Pressable>
              </View>
            ) : null}

            {viajeAceptado.estado === 'completado' &&
            !calificacionEnviada &&
            !viajeAceptado.calificacion_conductor ? (
              <View style={styles.cajaCalificacion}>
                <Text style={styles.tituloCalificacion}>
                  Califica a tu conductor
                </Text>
                <View style={styles.filaEstrellas}>
                  {[1, 2, 3, 4, 5].map((estrella) => (
                    <Pressable
                      key={estrella}
                      onPress={() => setEstrellasSeleccionadas(estrella)}
                      style={styles.botonEstrella}
                      accessibilityLabel={`${estrella} estrellas`}
                    >
                      <Icono
                        nombre="estrella"
                        size={28}
                        color={
                          estrella <= estrellasSeleccionadas
                            ? colores.acento
                            : colores.borde
                        }
                        relleno={estrella <= estrellasSeleccionadas}
                      />
                    </Pressable>
                  ))}
                </View>
                <Button
                  label="Enviar calificación"
                  onPress={() => void enviarCalificacionConductor()}
                  cargando={operando}
                />
              </View>
            ) : null}

            {viajeAceptado.estado === 'completado' ||
            viajeAceptado.estado === 'cancelada' ? (
              <Button
                label="Nueva solicitud"
                variante={
                  viajeAceptado.estado === 'completado' &&
                  !calificacionEnviada &&
                  !viajeAceptado.calificacion_conductor
                    ? 'secundario'
                    : 'primario'
                }
                onPress={() => void cancelarSolicitud()}
                estilo={styles.botonNuevaSolicitud}
              />
            ) : null}
            </ScrollView>
          </View>
        )}
      </View>

      <BuscadorDireccionesModal
        visible={buscadorTipo !== null}
        tipo={buscadorTipo ?? 'destino'}
        origenReferencia={originCoords ?? centroMapa}
        onCerrar={() => setBuscadorTipo(null)}
        onSeleccionarLugar={manejarSeleccionBuscador}
        onElegirEnMapa={manejarElegirEnMapaDesdeBuscador}
      />

      {chatActivoId && userId ? (
        <ChatViajeModal
          visible={chatAbierto}
          onCerrar={() => setChatAbierto(false)}
          mensajes={mensajesChat}
          usuarioId={userId}
          rolUsuario="pasajero"
          nombreContraparte={perfilConductor?.nombre ?? 'Tu conductor'}
          subtituloContraparte={perfilConductor?.vehiculo ?? 'Vehículo Haku Ride'}
          enviando={enviandoChat}
          onEnviar={enviarMensajeChat}
        />
      ) : null}

      {viajeAceptado &&
      viajeAceptado.estado === 'completado' &&
      !calificacionEnviada &&
      !viajeAceptado.calificacion_conductor &&
      !modalCalifOmitido &&
      userId &&
      viajeAceptado.conductor_id ? (
        <ModalViajeFinalizadoStitch
          visible
          rol="pasajero"
          precio={Number(viajeAceptado.precio_final ?? viajeAceptado.precio_inicial)}
          metodoPago={viajeAceptado.metodo_pago}
          origen={
            viajeAceptado.origen_direccion ??
            origenDireccion ??
            formatearReferenciaHuancavelica({
              latitude: viajeAceptado.origen_lat,
              longitude: viajeAceptado.origen_lng,
            })
          }
          destino={
            viajeAceptado.destino_direccion ??
            destinoDireccion ??
            formatearReferenciaHuancavelica({
              latitude: viajeAceptado.destino_lat,
              longitude: viajeAceptado.destino_lng,
            })
          }
          distanciaKm={viajeAceptado.distancia_km ?? distanciaMostradaKm}
          duracionMin={duracionMostradaMin}
          contraparteNombre={perfilConductor?.nombre ?? 'tu conductor'}
          contraparteSubtitulo={perfilConductor?.vehiculo ?? 'Vehículo Haku Ride'}
          enviando={operando}
          onOmitir={() => setModalCalifOmitido(true)}
          onEnviarCalificacion={async (estrellas, comentario) => {
            if (!viajeAceptado.conductor_id) return;
            setOperando(true);
            try {
              await viajesRepository.calificarViaje({
                solicitudId: viajeAceptado.id,
                evaluadorId: userId,
                evaluadoId: viajeAceptado.conductor_id,
                rolEvaluador: 'pasajero',
                estrellas,
                comentario,
              });
              setEstrellasSeleccionadas(estrellas);
              setCalificacionEnviada(true);
              toast.exito(
                '¡Gracias por calificar!',
                `Enviaste ${estrellas} de 5 estrellas a tu conductor.`,
              );
            } catch (e) {
              toast.error(
                'No se pudo calificar',
                e instanceof Error ? e.message : 'Intenta nuevamente.',
              );
            } finally {
              setOperando(false);
            }
          }}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  contenedor: {
    flex: 1,
    backgroundColor: colores.superficie,
  },
  zonaMapa: {
    flex: 1,
    position: 'relative',
    minHeight: 220,
  },
  zonaMapaTeclado: {
    minHeight: 60,
  },
  mapa: {
    flex: 1,
  },
  flexUno: {
    flex: 1,
  },
  estadoOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 14,
    padding: 24,
    backgroundColor: colores.superficie,
  },
  estadoTexto: {
    color: colores.textoSuave,
    textAlign: 'center',
    fontSize: 14,
  },
  botonReintentar: {
    minWidth: 200,
  },
  /* Pin central animado */
  pinContenedor: {
    position: 'absolute',
    top: '50%',
    left: '50%',
    width: 140,
    height: 98,
    justifyContent: 'flex-end',
    alignItems: 'center',
    transform: [{ translateX: -70 }, { translateY: -94 }],
  },
  pinCuerpo: {
    alignItems: 'center',
  },
  pinSombra: {
    width: 18,
    height: 6,
    borderRadius: 9,
    backgroundColor: '#0F172A',
    marginTop: 2,
  },
  pinEtiqueta: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: radios.pill,
    marginBottom: 4,
    elevation: 4,
    shadowColor: '#0F172A',
    shadowOpacity: 0.2,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 1 },
  },
  pinEtiquetaOrigen: {
    backgroundColor: colores.exito,
  },
  pinEtiquetaDestino: {
    backgroundColor: colores.peligro,
  },
  pinEtiquetaTexto: {
    color: colores.fondo,
    fontSize: 11,
    fontWeight: '800',
  },
  pinCirculo: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: colores.primario,
    borderWidth: 3,
    borderColor: colores.fondo,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#0F172A',
    shadowOpacity: 0.25,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
    elevation: 6,
  },
  pinCirculoOrigen: {
    backgroundColor: colores.primario,
  },
  pinCirculoDestino: {
    backgroundColor: colores.acento,
  },
  pinPunto: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: '#FFFFFF',
  },
  pinTriangulo: {
    width: 0,
    height: 0,
    borderLeftWidth: 9,
    borderRightWidth: 9,
    borderTopWidth: 13,
    borderStyle: 'solid',
    borderLeftColor: 'transparent',
    borderRightColor: 'transparent',
    borderTopColor: colores.primario,
    marginTop: -2,
  },
  pinTrianguloOrigen: {
    borderTopColor: colores.primario,
  },
  pinTrianguloDestino: {
    borderTopColor: colores.acento,
  },
  /* Controles superiores */
  barraSuperiorFlotante: {
    position: 'absolute',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  pillEstadoSuperior: {
    flexShrink: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: 'rgba(255,255,255,0.96)',
    borderRadius: radios.pill,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderWidth: 1,
    borderColor: colores.borde,
  },
  puntoSuperior: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  textoEstadoSuperior: {
    fontSize: 13,
    fontWeight: '900',
    fontStyle: 'italic',
    color: colores.primario,
    letterSpacing: 0.3,
  },
  botonUbicacionFlotante: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.96)',
    borderRadius: 22,
    borderWidth: 1,
    borderColor: colores.borde,
  },
  botonFlotantePresionado: {
    opacity: 0.85,
    transform: [{ scale: 0.97 }],
  },
  botonUbicacionTexto: {
    color: colores.secundario,
    fontSize: 12,
    fontWeight: '800',
  },
  /* Bottom Sheet */
  keyboardBottom: {
    marginTop: -22,
    zIndex: 10,
    maxHeight: '64%',
  },
  sheet: {
    backgroundColor: colores.fondo,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingHorizontal: 18,
    paddingTop: 10,
    borderTopWidth: 1,
    borderColor: colores.borde,
  },
  sheetScrollContenido: {
    paddingBottom: 14,
  },
  handle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: colores.primarioBorde,
    alignSelf: 'center',
    marginBottom: 12,
  },
  tituloSheet: {
    fontSize: 21,
    fontWeight: '900',
    fontStyle: 'italic',
    color: colores.primario,
    marginBottom: 12,
    letterSpacing: -0.3,
  },
  barraBuscador: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: colores.primarioSuave,
    borderWidth: 1.4,
    borderColor: colores.borde,
    borderRadius: radios.pill,
    paddingHorizontal: 16,
    minHeight: 50,
    marginBottom: 12,
  },
  placeholderBuscador: {
    flex: 1,
    fontSize: 15,
    fontWeight: '600',
    color: colores.textoSecundario,
  },
  bannerInfo: {
    backgroundColor: colores.primarioSuave,
    borderRadius: radios.sm + 2,
    paddingHorizontal: 12,
    paddingVertical: 8,
    marginBottom: 10,
  },
  textoBannerInfo: {
    color: colores.primario,
    fontSize: 12,
    fontWeight: '700',
  },
  bannerError: {
    backgroundColor: colores.peligroSuave,
    borderRadius: radios.sm + 2,
    paddingHorizontal: 12,
    paddingVertical: 8,
    marginBottom: 10,
  },
  textoBannerError: {
    color: colores.peligroOscuro,
    fontSize: 12,
    fontWeight: '600',
  },
  filaOrigenCompacto: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: radios.md,
    backgroundColor: colores.superficie,
    borderWidth: 1,
    borderColor: colores.borde,
    marginBottom: 8,
  },
  cajaPreviaPin: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: colores.superficie,
    borderRadius: radios.md,
    borderWidth: 1.5,
    borderColor: colores.primarioBorde,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 10,
  },
  puntoOrigenSencillo: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: colores.exito,
  },
  puntoDestinoSencillo: {
    width: 10,
    height: 10,
    borderRadius: 3,
    backgroundColor: colores.peligro,
  },
  etiquetaMini: {
    fontSize: 10,
    fontWeight: '700',
    color: colores.textoSuave,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  valorMini: {
    fontSize: 13,
    fontWeight: '600',
    color: colores.texto,
    marginTop: 1,
  },
  etiquetaPreviaPin: {
    fontSize: 11,
    fontWeight: '700',
    color: colores.primario,
    marginBottom: 1,
  },
  textoPreviaPin: {
    fontSize: 14,
    fontWeight: '700',
    color: colores.texto,
  },
  enlaceCambiar: {
    color: colores.secundario,
    fontSize: 12,
    fontWeight: '800',
  },
  scrollDestinos: {
    marginBottom: 12,
  },
  listaChipsDestinos: {
    gap: 8,
    paddingRight: 8,
  },
  chipDestino: {
    backgroundColor: colores.superficieSecundaria,
    borderWidth: 1,
    borderColor: colores.borde,
    borderRadius: radios.pill,
    paddingHorizontal: 13,
    paddingVertical: 7,
  },
  chipDestinoPresionado: {
    backgroundColor: colores.primarioSuave,
    borderColor: colores.primarioBorde,
  },
  textoChipDestino: {
    fontSize: 12,
    fontWeight: '600',
    color: colores.textoSecundario,
  },
  filaAccionesMapa: {
    flexDirection: 'row',
    gap: 10,
  },
  botonMitad: {
    flex: 1,
  },
  /* Tarjeta de ruta editable */
  tarjetaRutaEditable: {
    flexDirection: 'row',
    alignItems: 'stretch',
    gap: 10,
    backgroundColor: colores.superficie,
    borderRadius: radios.lg - 2,
    borderWidth: 1,
    borderColor: colores.borde,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 10,
  },
  columnaPuntosRuta: {
    width: 14,
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
  },
  puntoOrigenExterior: {
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: colores.exitoSuave,
    borderWidth: 1.5,
    borderColor: colores.exito,
    alignItems: 'center',
    justifyContent: 'center',
  },
  puntoOrigenInterior: {
    width: 5,
    height: 5,
    borderRadius: 2.5,
    backgroundColor: colores.exito,
  },
  lineaRutaEditable: {
    flex: 1,
    width: 2,
    backgroundColor: colores.borde,
    marginVertical: 4,
  },
  columnaFilasRuta: {
    flex: 1,
  },
  filaEditableRuta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 2,
  },
  divisorSuave: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: colores.borde,
    marginVertical: 7,
  },
  /* Tarifa estilo inDrive */
  filaResumenTarifa: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  metaRuta: {
    fontSize: 13,
    fontWeight: '700',
    color: colores.textoSecundario,
  },
  chipSugerida: {
    backgroundColor: colores.primarioSuave,
    borderWidth: 1,
    borderColor: colores.primarioBorde,
    borderRadius: radios.pill,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  textoChipSugerida: {
    color: colores.secundario,
    fontSize: 12,
    fontWeight: '800',
  },
  filaControlTarifa: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 12,
  },
  botonAjusteTarifa: {
    backgroundColor: colores.superficieSecundaria,
    borderWidth: 1,
    borderColor: colores.borde,
    borderRadius: radios.md,
    paddingHorizontal: 14,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  botonAjusteDeshabilitado: {
    opacity: 0.4,
  },
  textoAjusteTarifa: {
    fontSize: 14,
    fontWeight: '800',
    color: colores.texto,
  },
  cajaTarifaCentral: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: colores.borde,
    borderRadius: radios.md,
    backgroundColor: colores.superficie,
    height: 48,
    paddingHorizontal: 12,
  },
  cajaTarifaEnfocada: {
    borderColor: colores.primario,
    backgroundColor: colores.fondo,
  },
  prefijoMoneda: {
    fontSize: 16,
    fontWeight: '800',
    color: colores.textoSuave,
    marginRight: 4,
  },
  inputTarifaCentro: {
    minWidth: 68,
    fontSize: 20,
    fontWeight: '800',
    color: colores.texto,
    textAlign: 'center',
    paddingVertical: 0,
  },
  alertaVerificacion: {
    backgroundColor: colores.accentSuave,
    borderWidth: 1,
    borderColor: '#F59E0B',
    borderRadius: radios.md,
    paddingHorizontal: 12,
    paddingVertical: 9,
    marginBottom: 12,
  },
  textoAlertaVerificacion: {
    fontSize: 12,
    fontWeight: '600',
    color: colores.accentOscuro,
    lineHeight: 16,
    textAlign: 'center',
  },
  /* Buscando y ofertas */
  cabeceraBuscando: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    marginBottom: 10,
  },
  filaTituloBuscando: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
  },
  buscando: {
    fontSize: 17,
    fontWeight: '800',
    color: colores.texto,
  },
  pillPrecioOfrecido: {
    backgroundColor: colores.primarioSuave,
    borderWidth: 1,
    borderColor: colores.primarioBorde,
    borderRadius: radios.pill,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  textoPrecioOfrecido: {
    fontSize: 13,
    fontWeight: '800',
    color: colores.secundario,
  },
  resumenRutaBuscando: {
    backgroundColor: colores.superficie,
    borderRadius: radios.md,
    borderWidth: 1,
    borderColor: colores.borde,
    padding: 12,
    marginBottom: 10,
  },
  cajaEsperandoOfertas: {
    backgroundColor: colores.superficie,
    borderRadius: radios.md,
    padding: 12,
    marginBottom: 12,
  },
  textoEsperandoOfertas: {
    fontSize: 13,
    color: colores.textoSuave,
    lineHeight: 18,
    textAlign: 'center',
  },
  listaOfertas: {
    maxHeight: 210,
    marginBottom: 10,
  },
  listaContenido: {
    gap: 8,
  },
  tarjetaOferta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderWidth: 1,
    borderColor: colores.borde,
    borderRadius: radios.lg - 2,
    padding: 12,
    backgroundColor: colores.fondo,
  },
  avatarOferta: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: colores.primario,
    borderWidth: 1.5,
    borderColor: colores.acento,
    alignItems: 'center',
    justifyContent: 'center',
  },
  textoAvatarOferta: {
    fontSize: 14,
    fontWeight: '800',
    color: colores.acento,
  },
  tarjetaTexto: {
    flex: 1,
  },
  filaNombreOferta: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
  },
  filaRating: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  ofertaTitulo: {
    flex: 1,
    fontSize: 14,
    fontWeight: '700',
    color: colores.texto,
  },
  ofertaRating: {
    fontSize: 12,
    fontWeight: '700',
    color: colores.advertenciaOscuro,
  },
  ofertaVehiculo: {
    fontSize: 12,
    color: colores.textoSuave,
    marginTop: 2,
  },
  ofertaPrecio: {
    fontSize: 16,
    fontWeight: '800',
    color: colores.secundario,
    marginTop: 3,
  },
  botonAceptar: {
    paddingHorizontal: 14,
  },
  botonCancelar: {
    marginTop: 2,
  },
  /* Stepper y viaje activo */
  stepper: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: 12,
  },
  itemPaso: {
    flex: 1,
    alignItems: 'center',
  },
  filaNodoPaso: {
    flexDirection: 'row',
    alignItems: 'center',
    width: '100%',
  },
  lineaPaso: {
    flex: 1,
    height: 2,
    backgroundColor: colores.borde,
  },
  lineaPasoActiva: {
    backgroundColor: colores.primario,
  },
  lineaPasoEspaciador: {
    flex: 1,
  },
  nodoPaso: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: colores.superficieSecundaria,
    borderWidth: 1.5,
    borderColor: colores.borde,
    alignItems: 'center',
    justifyContent: 'center',
  },
  nodoPasoActivo: {
    backgroundColor: colores.primario,
    borderColor: colores.primario,
  },
  nodoPasoCompletado: {
    backgroundColor: colores.exito,
    borderColor: colores.exito,
  },
  numeroPaso: {
    fontSize: 11,
    fontWeight: '800',
    color: colores.textoSuave,
  },
  numeroPasoActivo: {
    color: '#FFFFFF',
  },
  labelPaso: {
    fontSize: 11,
    fontWeight: '600',
    color: colores.textoSuave,
    marginTop: 4,
  },
  labelPasoActivo: {
    color: colores.texto,
    fontWeight: '700',
  },
  viajeTitulo: {
    fontSize: 18,
    fontWeight: '800',
    color: colores.texto,
    letterSpacing: -0.3,
  },
  viajeTituloCancelado: {
    color: colores.peligro,
  },
  viajeEstado: {
    fontSize: 13,
    color: colores.textoSuave,
    marginTop: 2,
    marginBottom: 10,
  },
  badgeEtaConductor: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: colores.primarioSuave,
    borderWidth: 1,
    borderColor: colores.primarioBorde,
    borderRadius: radios.md,
    paddingHorizontal: 12,
    paddingVertical: 8,
    marginBottom: 10,
  },
  textoEtaConductor: {
    fontSize: 13,
    fontWeight: '700',
    color: colores.primario,
  },
  cardConductorViaje: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: colores.superficie,
    borderRadius: radios.lg - 2,
    borderWidth: 1,
    borderColor: colores.borde,
    padding: 12,
    marginBottom: 10,
  },
  avatarConductor: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colores.primario,
    borderWidth: 1.5,
    borderColor: colores.acento,
    alignItems: 'center',
    justifyContent: 'center',
  },
  textoAvatarConductor: {
    color: colores.acento,
    fontSize: 15,
    fontWeight: '800',
  },
  filaNombreConductor: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  nombreConductor: {
    fontSize: 14,
    fontWeight: '700',
    color: colores.texto,
    flexShrink: 1,
  },
  ratingConductor: {
    fontSize: 12,
    fontWeight: '700',
    color: colores.advertenciaOscuro,
  },
  vehiculoConductor: {
    fontSize: 12,
    color: colores.textoSuave,
    marginTop: 2,
  },
  pillPrecioFinal: {
    backgroundColor: colores.primarioSuave,
    borderRadius: radios.sm + 2,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderWidth: 1,
    borderColor: colores.primarioBorde,
  },
  textoPrecioFinal: {
    fontSize: 14,
    fontWeight: '800',
    color: colores.secundario,
  },
  filaContactoViaje: {
    flexDirection: 'row',
    gap: 6,
  },
  botonContacto: {
    flex: 1,
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 4,
    backgroundColor: colores.superficieSecundaria,
    borderWidth: 1,
    borderColor: colores.borde,
    borderRadius: radios.md,
    paddingVertical: 10,
    paddingHorizontal: 4,
    alignItems: 'center',
  },
  botonChat: {
    backgroundColor: colores.primarioSuave,
    borderColor: '#DDD6FE',
  },
  textoChat: {
    color: colores.primario,
  },
  badgeNoLeidos: {
    minWidth: 17,
    height: 17,
    borderRadius: 9,
    backgroundColor: colores.peligro,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  textoNoLeidos: {
    fontSize: 10,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  bloqueMetodoPago: {
    marginBottom: 10,
  },
  filaPrecioPagoBuscando: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  columnaPrecioPago: {
    alignItems: 'flex-end',
    gap: 4,
  },
  bloqueTemporizador: {
    marginBottom: 10,
  },
  chipFavorito: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: colores.primarioSuave,
    borderColor: '#DDD6FE',
  },
  textoChipFavorito: {
    fontSize: 12,
    fontWeight: '800',
    color: colores.primario,
  },
  chipGuardarFav: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: radios.pill,
    backgroundColor: colores.primarioSuave,
    borderWidth: 1,
    borderColor: '#DDD6FE',
  },
  textoGuardarFav: {
    fontSize: 11,
    fontWeight: '800',
    color: colores.primario,
  },
  subtextoExpiracion: {
    fontSize: 11,
    fontWeight: '600',
    color: colores.textoSuave,
  },
  filaTituloViajeSos: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  botonLlamar: {
    backgroundColor: colores.secundarioSuave,
    borderColor: colores.secundarioBorde,
  },
  botonWhatsApp: {
    backgroundColor: colores.acentoSuave,
    borderColor: colores.acentoBorde,
  },
  textoContacto: {
    fontSize: 13,
    fontWeight: '700',
    color: colores.textoSecundario,
  },
  textoLlamar: {
    color: colores.secundario,
  },
  textoWhatsApp: {
    color: colores.acentoOscuro,
  },
  cajaCalificacion: {
    marginTop: 4,
    padding: 12,
    borderRadius: radios.md,
    backgroundColor: colores.superficie,
    borderWidth: 1,
    borderColor: colores.borde,
    marginBottom: 8,
  },
  tituloCalificacion: {
    fontSize: 13,
    fontWeight: '700',
    color: colores.texto,
    textAlign: 'center',
    marginBottom: 6,
  },
  filaEstrellas: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 10,
    marginBottom: 10,
  },
  botonEstrella: {
    padding: 4,
  },
  iconoEstrella: {
    fontSize: 28,
  },
  estrellaActiva: {
    color: '#F59E0B',
  },
  estrellaInactiva: {
    color: '#D1D5DB',
  },
  botonNuevaSolicitud: {
    marginTop: 6,
  },
  marcadorTaxiWrap: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  marcadorTaxiFlecha: {
    width: 0,
    height: 0,
    borderLeftWidth: 6,
    borderRightWidth: 6,
    borderBottomWidth: 9,
    borderLeftColor: 'transparent',
    borderRightColor: 'transparent',
    borderBottomColor: colores.acento,
    marginBottom: -2,
  },
  marcadorTaxiCirculo: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: colores.primario,
    borderWidth: 2,
    borderColor: colores.acento,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
