import { useEffect, useState } from 'react';

import type { Coordenadas } from '../domain/types';
import {
  obtenerRutaVial,
  type OpcionesRutaVial,
  type RutaVialResultado,
} from '../utils/routes';

export interface UseRutaVialParams extends Omit<OpcionesRutaVial, 'signal'> {
  origen: Coordenadas | null;
  destino: Coordenadas | null;
  habilitado?: boolean;
}

/**
 * Calcula y mantiene actualizada la ruta vial real (polilínea por calles, distancia km y ETA)
 * entre dos puntos, evitando consultas redundantes ante micro-variaciones del GPS.
 */
export function useRutaVial({
  origen,
  destino,
  habilitado = true,
  apiKey,
  androidPackage,
  androidCert,
}: UseRutaVialParams): {
  ruta: RutaVialResultado | null;
  cargando: boolean;
} {
  const [ruta, setRuta] = useState<RutaVialResultado | null>(null);
  const [cargando, setCargando] = useState(false);

  // Redondeo a 4 decimales (~11 m) para no disparar consultas en cada micro-oscilación GPS
  const oLat = origen ? Number(origen.latitude.toFixed(4)) : null;
  const oLng = origen ? Number(origen.longitude.toFixed(4)) : null;
  const dLat = destino ? Number(destino.latitude.toFixed(4)) : null;
  const dLng = destino ? Number(destino.longitude.toFixed(4)) : null;

  useEffect(() => {
    if (
      !habilitado ||
      oLat === null ||
      oLng === null ||
      dLat === null ||
      dLng === null
    ) {
      setRuta(null);
      setCargando(false);
      return;
    }

    const controller = new AbortController();
    let activo = true;
    setCargando(true);

    void obtenerRutaVial(
      { latitude: oLat, longitude: oLng },
      { latitude: dLat, longitude: dLng },
      {
        apiKey,
        androidPackage,
        androidCert,
        signal: controller.signal,
      },
    )
      .then((res) => {
        if (activo) setRuta(res);
      })
      .catch(() => {
        // Ignorar abortos
      })
      .finally(() => {
        if (activo) setCargando(false);
      });

    return () => {
      activo = false;
      controller.abort();
    };
  }, [habilitado, oLat, oLng, dLat, dLng, apiKey, androidPackage, androidCert]);

  return { ruta, cargando };
}
