export type UserRole = 'pasajero' | 'conductor' | 'admin';

export type RiderStatus = 'disponible' | 'en_viaje' | 'offline';

export type MetodoPago = 'efectivo' | 'yape' | 'plin';

export type SolicitudEstado =
  | 'buscando'
  | 'aceptado'
  | 'en_camino_origen'
  | 'en_punto_recojo'
  | 'en_curso'
  | 'completado'
  | 'cancelada';

export type EstadoDocumentosConductor =
  | 'pendiente'
  | 'en_revision'
  | 'aprobado'
  | 'rechazado';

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

export interface AlertaSos {
  id: string;
  solicitud_id: string;
  usuario_id: string;
  usuario_rol: 'pasajero' | 'conductor';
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

export interface Profile {
  id: string;
  rol: UserRole;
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
  ubicacion_actual?: string | null;
  ubicacion_lat?: number | null;
  ubicacion_lng?: number | null;
  vehiculo?: string | null;
  dni_conductor?: string | null;
  licencia_conductor?: string | null;
  soat_conductor?: string | null;
  estado_documentos?: EstadoDocumentosConductor;
  saldo_comisiones?: number;
  created_at: string;
  updated_at: string;
}

export interface SolicitudViaje {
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
}

export interface OfertaConductor {
  id: string;
  solicitud_id: string;
  conductor_id: string;
  precio: number;
  conductor_nombre?: string;
  conductor_vehiculo?: string | null;
  conductor_calificacion?: number;
  conductor_telefono?: string;
  created_at: string;
}

export interface ConfiguracionTarifas {
  tarifa_base: number;
  precio_por_km: number;
  tarifa_minima: number;
  comision_porcentaje: number;
  recargas_habilitadas?: boolean;
  updated_at: string;
  updated_by?: string | null;
}

/**
 * Determina si un perfil tiene habilitado un rol específico (soporta `rol` legado y `roles[]` multi-rol).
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
