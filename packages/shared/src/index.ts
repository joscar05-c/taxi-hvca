// Capa de dominio (tipos + lógica pura)
export * from './domain/types';
export * from './domain/fare';

// Capa de datos (repositorios y cliente Firebase)
export { app, auth, db, firebaseConfig, storage } from './data/firebaseClient';
export { getFirebaseEnvVars } from './data/firebase';
export type { FirebaseEnvVars } from './data/firebase';
export { authRepository, normalizarTelefonoPeruE164 } from './data/auth.repository';
export { billeteraRepository } from './data/billetera.repository';
export { chatRepository } from './data/chat.repository';
export { kycRepository } from './data/kyc.repository';
export { seguridadRepository } from './data/seguridad.repository';
export { viajesRepository } from './data/viajes.repository';

// Utilidades
export {
  crearErrorConCodigo,
  esErrorSesionOtpInvalida,
  esErrorTelefonoEnUso,
  extraerCodigoErrorFirebase,
  traducirErrorFirebaseAuth,
  validarCodigoOtp,
  validarContrasenaLogin,
  validarContrasenaRegistro,
  validarDniPeruano,
  validarDocumentosConductor,
  validarEmail,
  validarNombreCompleto,
} from './utils/validation';
export type {
  ContextoErrorAuth,
  DocumentosConductorInput,
  ErrorAuthConCodigo,
} from './utils/validation';
export {
  avanzarHaciaDestino,
  calcularDistanciaHaversine,
  calcularRegionEncuadre,
  calcularRumboGrados,
  estaFueraDeHuancavelica,
  extraerCoordenadasPerfil,
  formatearReferenciaHuancavelica,
  obtenerDireccionLegible,
} from './utils/geo';
export type { RegionMapa } from './utils/geo';
export {
  buscarDirecciones,
  generarSessionToken,
  obtenerDetalleLugar,
} from './utils/places';
export type {
  FuenteSugerencia,
  OpcionesBusquedaLugares,
  ResultadoBusquedaLugares,
  SugerenciaLugar,
} from './utils/places';
export {
  abrirNavegacionExterna,
  decodificarPolyline,
  obtenerRutaVial,
} from './utils/routes';
export type {
  FuenteRutaVial,
  OpcionesRutaVial,
  RutaVialResultado,
} from './utils/routes';
export {
  dispararHaptic,
  inicializarNotificacionesHaku,
  notificarEventoViaje,
} from './utils/notificaciones';
export type {
  CanalNotificacionHaku,
  TipoHaptic,
} from './utils/notificaciones';

// Capa de presentación reutilizable
export { BadgeMetodoPago, SelectorMetodoPago } from './ui/BadgeMetodoPago';
export type {
  BadgeMetodoPagoProps,
  SelectorMetodoPagoProps,
} from './ui/BadgeMetodoPago';
export { BannerOffline } from './ui/BannerOffline';
export { BotonSosModal } from './ui/BotonSosModal';
export type { BotonSosModalProps } from './ui/BotonSosModal';
export { Button } from './ui/Button';
export type { ButtonProps } from './ui/Button';
export { BotonGoogle } from './ui/BotonGoogle';
export type { BotonGoogleProps } from './ui/BotonGoogle';
export { CabeceraAuth } from './ui/CabeceraAuth';
export type { CabeceraAuthProps } from './ui/CabeceraAuth';
export { CabeceraPantallaStitch } from './ui/CabeceraPantallaStitch';
export type { CabeceraPantallaStitchProps } from './ui/CabeceraPantallaStitch';
export { ChatViajeModal } from './ui/ChatViajeModal';
export type { ChatViajeModalProps } from './ui/ChatViajeModal';
export {
  HakuFeedbackProvider,
  useDialog,
  useToast,
} from './ui/HakuFeedbackProvider';
export type {
  ConfirmarOpciones,
  DialogApi,
  DialogBoton,
  DialogOpciones,
  TipoFeedback,
  ToastApi,
  ToastOpciones,
} from './ui/HakuFeedbackProvider';
export { Icono } from './ui/Icono';
export type { IconoProps, NombreIcono } from './ui/Icono';
export { Input } from './ui/Input';
export type { InputProps } from './ui/Input';
export { LogoHaku } from './ui/LogoHaku';
export type { LogoHakuProps } from './ui/LogoHaku';
export { ModalViajeFinalizadoStitch } from './ui/ModalViajeFinalizadoStitch';
export type { ModalViajeFinalizadoStitchProps } from './ui/ModalViajeFinalizadoStitch';
export { ONBOARDING_IMAGENES, OnboardingCarousel } from './ui/OnboardingCarousel';
export type {
  EstiloSlideOnboarding,
  OnboardingCarouselProps,
  OnboardingSlide,
} from './ui/OnboardingCarousel';
export { PantallaAuthStitch } from './ui/PantallaAuthStitch';
export type { PantallaAuthStitchProps } from './ui/PantallaAuthStitch';
export { RutaVisual } from './ui/RutaVisual';
export type { RutaVisualProps } from './ui/RutaVisual';
export { SeccionLegalYCuenta } from './ui/SeccionLegalYCuenta';
export type { SeccionLegalYCuentaProps } from './ui/SeccionLegalYCuenta';
export { SeccionVerificacionTelefono } from './ui/SeccionVerificacionTelefono';
export type { SeccionVerificacionTelefonoProps } from './ui/SeccionVerificacionTelefono';
export { TarjetaCambioApp } from './ui/TarjetaCambioApp';
export type { TarjetaCambioAppProps } from './ui/TarjetaCambioApp';
export { TemporizadorEspera } from './ui/TemporizadorEspera';
export type { TemporizadorEsperaProps } from './ui/TemporizadorEspera';
export { MARCA, PantallaCentrada, Etiqueta, colores, radios, sombras } from './ui/theme';

// Hooks compartidos
export { useAlturaTeclado } from './hooks/useAlturaTeclado';
export { useAuth } from './hooks/useAuth';
export type { UseAuthResult } from './hooks/useAuth';
export { useAuthInit } from './hooks/useAuthInit';
export { useChatViaje } from './hooks/useChatViaje';
export type { UseChatViajeParams, UseChatViajeResult } from './hooks/useChatViaje';
export { useGoogleLogin } from './hooks/useGoogleLogin';
export type { UseGoogleLoginResult } from './hooks/useGoogleLogin';
export { useMetodoPagoPreferido } from './hooks/useMetodoPagoPreferido';
export { useNotificacionesHaku } from './hooks/useNotificacionesHaku';
export { useOnboarding } from './hooks/useOnboarding';
export type { UseOnboardingResult } from './hooks/useOnboarding';
export { useRutaVial } from './hooks/useRutaVial';
export type { UseRutaVialParams } from './hooks/useRutaVial';
export { useLocation } from './hooks/useLocation';
export type { UseLocationResult } from './hooks/useLocation';
export { useForegroundLocation } from './hooks/useForegroundLocation';
export type {
  ForegroundLocationOptions,
  ForegroundLocationResult,
} from './hooks/useForegroundLocation';
export { useBackgroundLocation } from './hooks/useBackgroundLocation';
export type { UseBackgroundLocationResult } from './hooks/useBackgroundLocation';

// Estado global
export { useAuthStore } from './store/useAuthStore';
export type { AuthState, SessionCompat } from './store/useAuthStore';