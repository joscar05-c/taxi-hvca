import {
  addDoc,
  collection,
  onSnapshot,
  orderBy,
  query,
} from 'firebase/firestore';

import type { MensajeChatViaje, UserRole } from '../domain/types';
import { db } from './firebaseClient';

const COLECCION_SOLICITUDES = 'solicitudes_viaje';
const SUBCOLECCION_MENSAJES = 'mensajes';
const MAX_LONGITUD_MENSAJE = 500;

/**
 * Repositorio del chat en tiempo real entre pasajero y conductor durante un viaje activo.
 * Persiste los mensajes en `solicitudes_viaje/{solicitudId}/mensajes`.
 */
export const chatRepository = {
  async enviarMensaje(params: {
    solicitudId: string;
    remitenteId: string;
    remitenteRol: UserRole;
    remitenteNombre?: string | null;
    texto: string;
  }): Promise<MensajeChatViaje> {
    const textoLimpio = params.texto.trim().slice(0, MAX_LONGITUD_MENSAJE);
    if (!textoLimpio) {
      throw new Error('Escribe un mensaje antes de enviar.');
    }

    const ahora = new Date().toISOString();
    const data: Omit<MensajeChatViaje, 'id'> = {
      solicitud_id: params.solicitudId,
      remitente_id: params.remitenteId,
      remitente_rol: params.remitenteRol,
      remitente_nombre: params.remitenteNombre?.trim() || null,
      texto: textoLimpio,
      created_at: ahora,
    };

    const ref = collection(
      db,
      COLECCION_SOLICITUDES,
      params.solicitudId,
      SUBCOLECCION_MENSAJES,
    );
    const docRef = await addDoc(ref, data);
    return { id: docRef.id, ...data };
  },

  suscribirMensajes(
    solicitudId: string,
    callback: (mensajes: MensajeChatViaje[]) => void,
    onError?: (error: Error) => void,
  ): () => void {
    const ref = collection(
      db,
      COLECCION_SOLICITUDES,
      solicitudId,
      SUBCOLECCION_MENSAJES,
    );
    const q = query(ref, orderBy('created_at', 'asc'));

    return onSnapshot(
      q,
      (snap) => {
        const lista: MensajeChatViaje[] = [];
        snap.forEach((d) => {
          lista.push({ id: d.id, ...d.data() } as MensajeChatViaje);
        });
        callback(lista);
      },
      (error) => {
        console.warn('[chatRepository] Error en suscribirMensajes:', error);
        onError?.(error);
      },
    );
  },
};
