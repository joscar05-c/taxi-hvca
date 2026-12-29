import { addDoc, collection, doc, setDoc } from 'firebase/firestore';

import type {
  AlertaSos,
  Coordenadas,
  SeguimientoPublicoViaje,
  SolicitudViaje,
  UserRole,
} from '../domain/types';
import { db } from './firebaseClient';

const COLECCION_SOS = 'alertas_sos';
const COLECCION_SEGUIMIENTOS = 'seguimientos_viaje';

const PANEL_URL_BASE =
  process.env.EXPO_PUBLIC_PANEL_ADMIN_URL?.replace(/\/+$/, '') ||
  'https://taxi-hvca.vercel.app';

function generarTokenSeguimiento(solicitudId: string): string {
  const aleatorio = Array.from({ length: 12 }, () =>
    Math.floor(Math.random() * 36).toString(36),
  ).join('');
  return `hv_${solicitudId.slice(0, 6)}_${aleatorio}`;
}

/**
 * Repositorio de seguridad en viaje:
 * - Registro inmediato de alertas críticas SOS (`alertas_sos`)
 * - Creación y sincronización en vivo de enlaces públicos de seguimiento (`seguimientos_viaje`)
 */
export const seguridadRepository = {
  async enviarAlertaSos(params: {
    solicitudId: string;
    usuarioId: string;
    usuarioRol: UserRole;
    usuarioNombre: string;
    usuarioTelefono?: string | null;
    contraparteNombre?: string | null;
    vehiculo?: string | null;
    coords?: Coordenadas | null;
    direccion?: string | null;
  }): Promise<AlertaSos> {
    const ahora = new Date().toISOString();
    const data: Omit<AlertaSos, 'id'> = {
      solicitud_id: params.solicitudId,
      usuario_id: params.usuarioId,
      usuario_rol: params.usuarioRol,
      usuario_nombre: params.usuarioNombre.trim() || 'Usuario Haku Ride',
      usuario_telefono: params.usuarioTelefono ?? null,
      contraparte_nombre: params.contraparteNombre ?? null,
      vehiculo: params.vehiculo ?? null,
      lat: params.coords?.latitude ?? null,
      lng: params.coords?.longitude ?? null,
      direccion: params.direccion ?? null,
      estado: 'activa',
      notas_admin: null,
      created_at: ahora,
      updated_at: ahora,
    };

    const ref = await addDoc(collection(db, COLECCION_SOS), data);
    return { id: ref.id, ...data };
  },

  async crearOActualizarSeguimiento(params: {
    tokenExistente?: string | null;
    viaje: SolicitudViaje;
    pasajeroNombre: string;
    conductorNombre: string;
    conductorVehiculo?: string | null;
    conductorCoords?: Coordenadas | null;
  }): Promise<{ token: string; urlPublica: string; doc: SeguimientoPublicoViaje }> {
    const token =
      params.tokenExistente?.trim() || generarTokenSeguimiento(params.viaje.id);
    const ahora = new Date().toISOString();
    const activo =
      params.viaje.estado !== 'completado' &&
      params.viaje.estado !== 'cancelada';

    const payload: Omit<SeguimientoPublicoViaje, 'id'> = {
      solicitud_id: params.viaje.id,
      pasajero_nombre: params.pasajeroNombre.trim() || 'Pasajero Haku Ride',
      conductor_nombre: params.conductorNombre.trim() || 'Conductor asignado',
      conductor_vehiculo: params.conductorVehiculo ?? null,
      origen_lat: params.viaje.origen_lat,
      origen_lng: params.viaje.origen_lng,
      destino_lat: params.viaje.destino_lat,
      destino_lng: params.viaje.destino_lng,
      origen_direccion: params.viaje.origen_direccion ?? null,
      destino_direccion: params.viaje.destino_direccion ?? null,
      conductor_lat: params.conductorCoords?.latitude ?? null,
      conductor_lng: params.conductorCoords?.longitude ?? null,
      estado: params.viaje.estado,
      metodo_pago: params.viaje.metodo_pago ?? 'efectivo',
      precio: Number(params.viaje.precio_final ?? params.viaje.precio_inicial),
      activo,
      created_at: ahora,
      updated_at: ahora,
    };

    await setDoc(doc(db, COLECCION_SEGUIMIENTOS, token), payload, {
      merge: true,
    });

    return {
      token,
      urlPublica: `${PANEL_URL_BASE}/seguimiento?token=${encodeURIComponent(token)}`,
      doc: { id: token, ...payload },
    };
  },
};
