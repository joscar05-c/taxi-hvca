export type UserRole = 'pasajero' | 'conductor';
export type ProfileRole = UserRole | 'admin';

export type RiderStatus = 'disponible' | 'en_viaje' | 'offline';

/** Coordenadas geográficas (WGS84). */
export type Coordenadas = {
  latitude: number;
  longitude: number;
};

/** Coordenadas céntricas de Huancavelica para referencia y simulación en desarrollo/emulador. */
export const HUANCAVELICA_CENTRO: Coordenadas = {
  latitude: -12.7865,
  longitude: -74.9757,
};

/** Puntos representativos de Huancavelica para simulador y pruebas de campo. */
export const PUNTOS_SIMULACION_HVCA = [
  { id: 'plaza', nombre: 'Plaza de Armas', latitude: -12.7865, longitude: -74.9757 },
  { id: 'san_cristobal', nombre: 'San Cristóbal', latitude: -12.7892, longitude: -74.971 },
  { id: 'terminal', nombre: 'Terminal (Yananaco)', latitude: -12.781, longitude: -74.979 },
  { id: 'ascension', nombre: 'Ascensión', latitude: -12.7915, longitude: -74.982 },
] as const;

export type PuntoSimulacionHvca = (typeof PUNTOS_SIMULACION_HVCA)[number];

/** Destinos frecuentes en Huancavelica para selección rápida de 1 toque en el mapa. */
export const DESTINOS_FRECUENTES_HVCA = [
  {
    id: 'plaza_armas',
    nombre: 'Plaza de Armas',
    direccion: 'Plaza de Armas, Huancavelica',
    latitude: -12.7865,
    longitude: -74.9757,
  },
  {
    id: 'terminal',
    nombre: 'Terminal Terrestre',
    direccion: 'Terminal Terrestre (Yananaco), Huancavelica',
    latitude: -12.781,
    longitude: -74.979,
  },
  {
    id: 'hospital',
    nombre: 'Hospital Regional',
    direccion: 'Hospital Departamental, Huancavelica',
    latitude: -12.7834,
    longitude: -74.9682,
  },
  {
    id: 'unh',
    nombre: 'UNH Paturpampa',
    direccion: 'Universidad Nacional de Huancavelica (Paturpampa)',
    latitude: -12.7788,
    longitude: -74.9652,
  },
  {
    id: 'san_cristobal',
    nombre: 'San Cristóbal',
    direccion: 'Barrio San Cristóbal, Huancavelica',
    latitude: -12.7892,
    longitude: -74.971,
  },
  {
    id: 'ascension',
    nombre: 'Ascensión',
    direccion: 'Distrito de Ascensión, Huancavelica',
    latitude: -12.7915,
    longitude: -74.982,
  },
] as const;

export type DestinoFrecuenteHvca = (typeof DESTINOS_FRECUENTES_HVCA)[number];

export type EstadoDocumentosConductor =
  | 'pendiente'
  | 'en_revision'
  | 'aprobado'
  | 'rechazado';

/** Método de pago seleccionado por el pasajero para el viaje. */
export type MetodoPago = 'efectivo' | 'yape' | 'plin';

export interface InfoMetodoPago {
  id: MetodoPago;
  etiqueta: string;
  descripcion: string;
  color: string;
  fondo: string;
}

export const METODOS_PAGO: readonly InfoMetodoPago[] = [
  {
    id: 'efectivo',
    etiqueta: 'Efectivo',
    descripcion: 'Paga en mano al llegar',
    color: '#15803D',
    fondo: '#DCFCE7',
  },
  {
    id: 'yape',
    etiqueta: 'Yape',
    descripcion: 'Transferencia rápida Yape',
    color: '#742284',
    fondo: '#F3E8FF',
  },
  {
    id: 'plin',
    etiqueta: 'Plin',
    descripcion: 'Transferencia rápida Plin',
    color: '#0F766E',
    fondo: '#CCFBF1',
  },
] as const;

export function obtenerInfoMetodoPago(metodo?: MetodoPago | null): InfoMetodoPago {
  return METODOS_PAGO.find((m) => m.id === metodo) ?? METODOS_PAGO[0]!;
}

export type TipoDocumentoKyc =
  | 'dni'
  | 'licencia'
  | 'soat'
  | 'vehiculo'
  | 'selfie';

export interface DocumentoKycFoto {
  tipo: TipoDocumentoKyc;
  url: string;
  storage_path?: string | null;
  origen?: 'storage' | 'firestore';
  updated_at: string;
}

export const DOCUMENTOS_KYC_ITEMS: readonly {
  tipo: TipoDocumentoKyc;
  titulo: string;
  subtitulo: string;
}[] = [
  { tipo: 'dni', titulo: 'Foto de DNI', subtitulo: 'Anverso legible' },
  { tipo: 'licencia', titulo: 'Licencia (Brevete)', subtitulo: 'Vigente y clara' },
  { tipo: 'soat', titulo: 'Póliza SOAT', subtitulo: 'Certificado vigente' },
  { tipo: 'vehiculo', titulo: 'Vehículo y Placa', subtitulo: 'Frontal con placa visible' },
  { tipo: 'selfie', titulo: 'Selfie del Conductor', subtitulo: 'Rostro descubierto' },
] as const;

export interface LugarFavorito {
  id: string;
  etiqueta: string;
  direccion: string;
  latitude: number;
  longitude: number;
  tipo?: 'casa' | 'trabajo' | 'otro';
}

/** Alerta de emergencia SOS enviada durante un viaje activo (`alertas_sos`). */
export interface AlertaSos {
  id: string;
  solicitud_id: string;
  usuario_id: string;
  usuario_rol: UserRole;
  usuario_nombre: string;
  usuario_telefono?: string | null;
  contraparte_nombre?: string | null;
  vehiculo?: string | null;
  lat: number | null;
  lng: number | null;
  direccion?: string | null;
  estado: 'activa' | 'en_atencion' | 'resuelta';
  notas_admin?: string | null;
  created_at: string;
  updated_at: string;
}

/** Seguimiento público compartido por enlace (`seguimientos_viaje/{token}`). */
export interface SeguimientoPublicoViaje {
  id: string;
  solicitud_id: string;
  pasajero_nombre: string;
  conductor_nombre: string;
  conductor_vehiculo?: string | null;
  origen_lat: number;
  origen_lng: number;
  destino_lat: number;
  destino_lng: number;
  origen_direccion?: string | null;
  destino_direccion?: string | null;
  conductor_lat?: number | null;
  conductor_lng?: number | null;
  estado: SolicitudEstado;
  metodo_pago?: MetodoPago;
  precio: number;
  activo: boolean;
  created_at: string;
  updated_at: string;
}

/** Movimiento en la billetera de comisiones del conductor (`movimientos_billetera`). */
export interface MovimientoBilletera {
  id: string;
  conductor_id: string;
  tipo: 'comision_viaje' | 'recarga' | 'ajuste';
  monto: number;
  saldo_resultante: number;
  solicitud_id?: string | null;
  descripcion: string;
  metodo_recarga?: MetodoPago | null;
  registrado_por?: string | null;
  created_at: string;
}

export type EstadoSolicitudRecarga = 'pendiente' | 'aprobada' | 'rechazada';

/** Solicitud de recarga de billetera con comprobante Yape/Plin (`solicitudes_recarga`). */
export interface SolicitudRecarga {
  id: string;
  conductor_id: string;
  conductor_nombre: string;
  monto: number;
  metodo: 'yape' | 'plin';
  numero_operacion?: string | null;
  comprobante_url: string;
  origen_comprobante?: 'storage' | 'firestore';
  estado: EstadoSolicitudRecarga;
  notas_admin?: string | null;
  revisado_por?: string | null;
  created_at: string;
  updated_at: string;
}

/**
 * Perfil de usuario en Cloud Firestore (`perfiles/{uid}`).
 * El campo `id` se vincula 1:1 con el UID de Firebase Authentication.
 */
export type Profile = {
  id: string;
  rol: ProfileRole;
  /** Roles habilitados en la cuenta única (ej. `['pasajero', 'conductor']`). */
  roles?: UserRole[];
  nombre: string;
  telefono: string;
  telefono_verificado?: boolean;
  email?: string | null;
  foto_url?: string | null;
  calificacion_promedio: number;
  total_calificaciones?: number;
  estado: RiderStatus;
  esta_conectado: boolean;
  ubicacion_actual: string | null;
  ubicacion_lat?: number | null;
  ubicacion_lng?: number | null;
  vehiculo: string | null;
  dni_conductor?: string | null;
  licencia_conductor?: string | null;
  soat_conductor?: string | null;
  estado_documentos?: EstadoDocumentosConductor;
  saldo_comisiones?: number;
  lugares_favoritos?: LugarFavorito[];
  push_token?: string | null;
  push_token_updated_at?: string | null;
  created_at: string;
  updated_at: string;
};

/** Estado y registro del código SMS para verificación de número telefónico (`verificaciones_telefono/{uid}`). */
export type VerificacionTelefono = {
  usuario_id: string;
  telefono: string;
  codigo_hash: string;
  /** @deprecated Solo compatibilidad de lectura; nunca persistir código en texto plano. */
  codigo?: string;
  expira_en: string;
  intentos: number;
  verificado: boolean;
  created_at: string;
};

/** Estados del flujo en tiempo real (colección `solicitudes_viaje`). */
export type SolicitudEstado =
  | 'buscando'
  | 'aceptado'
  | 'en_camino_origen'
  | 'en_punto_recojo'
  | 'en_curso'
  | 'completado'
  | 'cancelada';

/**
 * Estados de avance permitidos por `actualizarEstadoViaje`: el viaje ya tiene
 * conductor (match), el conductor va por el pasajero, llegó al punto de recojo,
 * el pasajero subió o el viaje terminó.
 */
export type SolicitudEnProgreso =
  | 'aceptado'
  | 'en_camino_origen'
  | 'en_punto_recojo'
  | 'en_curso'
  | 'completado';

/**
 * Solicitud de viaje publicada por un pasajero. El conductor hace ofertas
 * y el pasajero elige una (`precio_final` + `conductor_id` al aceptar).
 */
export type SolicitudViaje = {
  id: string;
  pasajero_id: string;
  origen_lat: number;
  origen_lng: number;
  destino_lat: number;
  destino_lng: number;
  origen_direccion?: string | null;
  destino_direccion?: string | null;
  distancia_km?: number | null;
  precio_inicial: number;
  metodo_pago?: MetodoPago;
  estado: SolicitudEstado;
  conductor_id: string | null;
  precio_final: number | null;
  llegada_origen_at?: string | null;
  expira_en?: string | null;
  comision_porcentaje?: number | null;
  comision_monto?: number | null;
  calificacion_conductor?: number | null;
  calificacion_pasajero?: number | null;
  comentario_calificacion?: string | null;
  cancelado_por?: 'pasajero' | 'conductor' | 'admin' | null;
  motivo_cancelacion?: string | null;
  created_at: string;
};

/** Mensaje del chat en tiempo real durante un viaje activo (`solicitudes_viaje/{id}/mensajes`). */
export type MensajeChatViaje = {
  id: string;
  solicitud_id: string;
  remitente_id: string;
  remitente_rol: UserRole;
  remitente_nombre?: string | null;
  texto: string;
  created_at: string;
};

export const MENSAJES_RAPIDOS_PASAJERO: readonly string[] = [
  'Ya salgo en un momento',
  'Estoy en la esquina',
  'Llevo casaca oscura',
  '¿Ya estás cerca?',
] as const;

export const MENSAJES_RAPIDOS_CONDUCTOR: readonly string[] = [
  'Ya llegué al punto de recojo',
  'Estoy a 2 minutos',
  'Te espero en la esquina',
  'Prendí las luces intermitentes',
] as const;

/** Oferta de precio hecha por un conductor para una solicitud. */
export type OfertaConductor = {
  id: string;
  solicitud_id: string;
  conductor_id: string;
  precio: number;
  conductor_nombre?: string;
  conductor_vehiculo?: string | null;
  conductor_calificacion?: number;
  conductor_telefono?: string;
  created_at: string;
};

/** Registro de calificación mutua al finalizar un viaje. */
export type CalificacionViaje = {
  id: string;
  solicitud_id: string;
  evaluador_id: string;
  evaluado_id: string;
  rol_evaluador: UserRole;
  estrellas: number;
  comentario?: string | null;
  created_at: string;
};

/** Parámetros globales de tarifas y comisiones gestionados desde el Panel Admin. */
export type ConfiguracionTarifas = {
  tarifa_base: number;
  precio_por_km: number;
  tarifa_minima: number;
  comision_porcentaje: number;
  /** Controla dinámicamente si se muestra la Billetera y botón Recargar en App Conductor. */
  recargas_habilitadas?: boolean;
  updated_at: string;
  updated_by?: string | null;
};

export const TARIFAS_POR_DEFECTO: ConfiguracionTarifas = {
  tarifa_base: 3.5,
  precio_por_km: 1.8,
  tarifa_minima: 5.0,
  comision_porcentaje: 0,
  recargas_habilitadas: false,
  updated_at: '',
  updated_by: null,
};

/**
 * Determina si un perfil tiene habilitado el rol indicado (`pasajero` o `conductor`),
 * soportando tanto perfiles legados (solo `rol`) como cuentas únicas multi-rol (`roles[]`).
 */
export function tieneRol(
  perfil: Pick<Profile, 'rol' | 'roles'> | null | undefined,
  rol: UserRole,
): boolean {
  if (!perfil) return false;
  if (perfil.rol === rol) return true;
  if (Array.isArray(perfil.roles) && perfil.roles.includes(rol)) return true;
  return false;
}
