import { collection, onSnapshot, query, where } from 'firebase/firestore';

import type { MovimientoBilletera } from '../domain/types';
import { db } from './firebaseClient';

const COLECCION_MOVIMIENTOS = 'movimientos_billetera';

/**
 * Suscripción en tiempo real a los movimientos de la billetera de comisiones del conductor.
 * Ordena del más reciente al más antiguo en cliente para evitar índices compuestos manuales.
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
};
