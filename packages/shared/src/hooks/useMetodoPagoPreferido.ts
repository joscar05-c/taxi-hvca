import { useCallback, useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

import type { MetodoPago } from '../domain/types';

const STORAGE_KEY = 'haku_metodo_pago_preferido';
const listeners = new Set<(m: MetodoPago) => void>();

export function useMetodoPagoPreferido(): {
  metodoPreferido: MetodoPago;
  cambiarMetodoPreferido: (metodo: MetodoPago) => Promise<void>;
} {
  const [metodoPreferido, setMetodoPreferido] = useState<MetodoPago>('yape');

  useEffect(() => {
    let montado = true;
    void AsyncStorage.getItem(STORAGE_KEY)
      .then((guardado) => {
        if (
          montado &&
          (guardado === 'efectivo' || guardado === 'yape' || guardado === 'plin')
        ) {
          setMetodoPreferido(guardado);
        }
      })
      .catch(() => undefined);

    const onCambio = (nuevo: MetodoPago) => {
      setMetodoPreferido(nuevo);
    };
    listeners.add(onCambio);
    return () => {
      montado = false;
      listeners.delete(onCambio);
    };
  }, []);

  const cambiarMetodoPreferido = useCallback(async (metodo: MetodoPago) => {
    setMetodoPreferido(metodo);
    listeners.forEach((fn) => fn(metodo));
    try {
      await AsyncStorage.setItem(STORAGE_KEY, metodo);
    } catch {
      // Sin bloqueo si falla persistencia local
    }
  }, []);

  return { metodoPreferido, cambiarMetodoPreferido };
}
