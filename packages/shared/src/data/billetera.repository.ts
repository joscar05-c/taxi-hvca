import { addDoc, collection, onSnapshot, query, where } from 'firebase/firestore';
import { getDownloadURL, ref, uploadBytes } from 'firebase/storage';

import type { MovimientoBilletera, SolicitudRecarga } from '../domain/types';
import { db, storage } from './firebaseClient';

const COLECCION_MOVIMIENTOS = 'movimientos_billetera';
const COLECCION_RECARGAS = 'solicitudes_recarga';

async function subirComprobanteStorage(
  conductorId: string,
  uri: string,
): Promise<string | null> {
  try {
    const resp = await fetch(uri);
    const blob = await resp.blob();
    const path = `comprobantes_recarga/${conductorId}/${Date.now()}.jpg`;
    const storageRef = ref(storage, path);
    await uploadBytes(storageRef, blob, { contentType: 'image/jpeg' });
    return await getDownloadURL(storageRef);
  } catch {
    return null;
  }
}

/**
 * Repositorio de billetera de comisiones y recargas Yape/Plin para conductores.
 */
export const billeteraRepository = {
  suscribirMovimientosConductor(
    conductorId: string,
    callback: (movimientos: MovimientoBilletera[]) => void,
    onError?: (error: Error) => void,
  ): () => void {
    const q = query(
      collection(db, COLECCION_MOVIMIENTOS),
      where('conductor_id', '==', conductorId),
    );

    return onSnapshot(
      q,
      (snap) => {
        const lista: MovimientoBilletera[] = [];
        snap.forEach((d) => {
          lista.push({ id: d.id, ...d.data() } as MovimientoBilletera);
        });
        lista.sort((a, b) => b.created_at.localeCompare(a.created_at));
        callback(lista);
      },
      (error) => {
        console.warn('[billeteraRepository] Error en suscripción:', error);
        onError?.(error);
      },
    );
  },

  suscribirRecargasConductor(
    conductorId: string,
    callback: (recargas: SolicitudRecarga[]) => void,
    onError?: (error: Error) => void,
  ): () => void {
    const q = query(
      collection(db, COLECCION_RECARGAS),
      where('conductor_id', '==', conductorId),
    );

    return onSnapshot(
      q,
      (snap) => {
        const lista: SolicitudRecarga[] = [];
        snap.forEach((d) => {
          lista.push({ id: d.id, ...d.data() } as SolicitudRecarga);
        });
        lista.sort((a, b) => b.created_at.localeCompare(a.created_at));
        callback(lista);
      },
      (error) => {
        console.warn('[billeteraRepository] Error en suscripción de recargas:', error);
        onError?.(error);
      },
    );
  },

  async crearSolicitudRecarga(params: {
    conductorId: string;
    conductorNombre: string;
    monto: number;
    metodo: 'yape' | 'plin';
    numeroOperacion?: string | null;
    uri: string;
    base64?: string | null;
  }): Promise<SolicitudRecarga> {
    const montoLimpio = Math.round(Number(params.monto) * 100) / 100;
    if (!Number.isFinite(montoLimpio) || montoLimpio < 5 || montoLimpio > 5000) {
      throw new Error('Ingresa un monto de recarga válido entre S/ 5.00 y S/ 5,000.00.');
    }

    const urlStorage = await subirComprobanteStorage(params.conductorId, params.uri);
    let comprobanteUrl = urlStorage ?? '';
    let origen: 'storage' | 'firestore' = 'storage';

    if (!comprobanteUrl) {
      const b64 = params.base64?.trim();
      if (!b64) {
        throw new Error(
          'No se pudo adjuntar la captura del comprobante. Intenta seleccionar la imagen nuevamente.',
        );
      }
      const dataUrl = `data:image/jpeg;base64,${b64}`;
      if (dataUrl.length > 900_000) {
        throw new Error(
          'La imagen del comprobante es demasiado pesada. Toma una captura más ligera.',
        );
      }
      comprobanteUrl = dataUrl;
      origen = 'firestore';
    }

    const ahora = new Date().toISOString();
    const payload: Omit<SolicitudRecarga, 'id'> = {
      conductor_id: params.conductorId,
      conductor_nombre: params.conductorNombre.trim() || 'Conductor Haku Ride',
      monto: montoLimpio,
      metodo: params.metodo,
      numero_operacion: params.numeroOperacion?.trim().slice(0, 40) || null,
      comprobante_url: comprobanteUrl,
      origen_comprobante: origen,
      estado: 'pendiente',
      notas_admin: null,
      revisado_por: null,
      created_at: ahora,
      updated_at: ahora,
    };

    const docRef = await addDoc(collection(db, COLECCION_RECARGAS), payload);
    return { id: docRef.id, ...payload };
  },
};
