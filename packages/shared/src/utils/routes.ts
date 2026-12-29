import { Linking, Platform } from 'react-native';

import type { Coordenadas } from '../domain/types';
import { calcularDistanciaHaversine } from './geo';

export type FuenteRutaVial =
  | 'google_routes'
  | 'google_directions'
  | 'osrm'
  | 'linea_recta';

export interface RutaVialResultado {
  puntos: Coordenadas[];
  distanciaKm: number;
  duracionMin: number;
  fuente: FuenteRutaVial;
}

export interface OpcionesRutaVial {
  apiKey?: string;
  androidPackage?: string;
  androidCert?: string;
  signal?: AbortSignal;
}

const CACHE_MAX = 40;
const cacheRutas = new Map<string, RutaVialResultado>();

function claveCache(origen: Coordenadas, destino: Coordenadas): string {
  return `${origen.latitude.toFixed(4)},${origen.longitude.toFixed(4)}->${destino.latitude.toFixed(4)},${destino.longitude.toFixed(4)}`;
}

function guardarEnCache(clave: string, valor: RutaVialResultado) {
  if (cacheRutas.size >= CACHE_MAX) {
    const primera = cacheRutas.keys().next().value;
    if (primera) cacheRutas.delete(primera);
  }
  cacheRutas.set(clave, valor);
}

/**
 * Decodifica una polilínea codificada en formato estándar de Google / OSRM (precisión 1e-5).
 */
export function decodificarPolyline(encoded: string): Coordenadas[] {
  const puntos: Coordenadas[] = [];
  let index = 0;
  let lat = 0;
  let lng = 0;

  while (index < encoded.length) {
    let shift = 0;
    let result = 0;
    let byte: number;
    do {
      byte = encoded.charCodeAt(index++) - 63;
      result |= (byte & 0x1f) << shift;
      shift += 5;
    } while (byte >= 0x20 && index < encoded.length);
    const deltaLat = (result & 1) !== 0 ? ~(result >> 1) : result >> 1;
    lat += deltaLat;

    shift = 0;
    result = 0;
    do {
      byte = encoded.charCodeAt(index++) - 63;
      result |= (byte & 0x1f) << shift;
      shift += 5;
    } while (byte >= 0x20 && index < encoded.length);
    const deltaLng = (result & 1) !== 0 ? ~(result >> 1) : result >> 1;
    lng += deltaLng;

    puntos.push({ latitude: lat / 1e5, longitude: lng / 1e5 });
  }

  return puntos;
}

function parsearDuracionSegundosGoogle(duration?: string): number {
  if (!duration) return 0;
  const match = duration.match(/^(\d+(?:\.\d+)?)s$/);
  return match ? Number(match[1]) : 0;
}

function crearFallbackLineaRecta(
  origen: Coordenadas,
  destino: Coordenadas,
): RutaVialResultado {
  const distanciaKm = calcularDistanciaHaversine(
    origen.latitude,
    origen.longitude,
    destino.latitude,
    destino.longitude,
  );
  const duracionMin = Math.max(2, Math.round((distanciaKm / 24) * 60));
  return {
    puntos: [origen, destino],
    distanciaKm: Math.round(distanciaKm * 100) / 100,
    duracionMin,
    fuente: 'linea_recta',
  };
}

async function intentarGoogleRoutesApi(
  origen: Coordenadas,
  destino: Coordenadas,
  opciones: OpcionesRutaVial,
): Promise<RutaVialResultado | null> {
  if (!opciones.apiKey) return null;

  try {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      'X-Goog-Api-Key': opciones.apiKey,
      'X-Goog-FieldMask':
        'routes.duration,routes.distanceMeters,routes.polyline.encodedPolyline',
    };
    if (opciones.androidPackage) {
      headers['X-Android-Package'] = opciones.androidPackage;
    }
    if (opciones.androidCert) {
      headers['X-Android-Cert'] = opciones.androidCert
        .replace(/:/g, '')
        .toUpperCase();
    }

    const resp = await fetch(
      'https://routes.googleapis.com/directions/v2:computeRoutes',
      {
        method: 'POST',
        headers,
        body: JSON.stringify({
          origin: {
            location: {
              latLng: { latitude: origen.latitude, longitude: origen.longitude },
            },
          },
          destination: {
            location: {
              latLng: {
                latitude: destino.latitude,
                longitude: destino.longitude,
              },
            },
          },
          travelMode: 'DRIVE',
          routingPreference: 'TRAFFIC_UNAWARE',
          languageCode: 'es',
          units: 'METRIC',
        }),
        signal: opciones.signal,
      },
    );

    if (!resp.ok) return null;

    const data = (await resp.json()) as {
      routes?: Array<{
        distanceMeters?: number;
        duration?: string;
        polyline?: { encodedPolyline?: string };
      }>;
    };

    const ruta = data.routes?.[0];
    const encoded = ruta?.polyline?.encodedPolyline;
    if (!ruta || !encoded) return null;

    const puntos = decodificarPolyline(encoded);
    if (puntos.length < 2) return null;

    const distanciaKm =
      typeof ruta.distanceMeters === 'number'
        ? Math.round((ruta.distanceMeters / 1000) * 100) / 100
        : crearFallbackLineaRecta(origen, destino).distanciaKm;
    const durSeg = parsearDuracionSegundosGoogle(ruta.duration);
    const duracionMin =
      durSeg > 0
        ? Math.max(1, Math.round(durSeg / 60))
        : Math.max(2, Math.round((distanciaKm / 24) * 60));

    return {
      puntos,
      distanciaKm,
      duracionMin,
      fuente: 'google_routes',
    };
  } catch (e) {
    if (opciones.signal?.aborted) throw e;
    return null;
  }
}

async function intentarGoogleDirectionsLegacy(
  origen: Coordenadas,
  destino: Coordenadas,
  opciones: OpcionesRutaVial,
): Promise<RutaVialResultado | null> {
  if (!opciones.apiKey) return null;

  try {
    const params = new URLSearchParams({
      origin: `${origen.latitude},${origen.longitude}`,
      destination: `${destino.latitude},${destino.longitude}`,
      mode: 'driving',
      language: 'es',
      key: opciones.apiKey,
    });
    const headers: Record<string, string> = {};
    if (opciones.androidPackage) {
      headers['X-Android-Package'] = opciones.androidPackage;
    }
    if (opciones.androidCert) {
      headers['X-Android-Cert'] = opciones.androidCert
        .replace(/:/g, '')
        .toUpperCase();
    }

    const resp = await fetch(
      `https://maps.googleapis.com/maps/api/directions/json?${params.toString()}`,
      { headers, signal: opciones.signal },
    );
    if (!resp.ok) return null;

    const data = (await resp.json()) as {
      status?: string;
      routes?: Array<{
        overview_polyline?: { points?: string };
        legs?: Array<{
          distance?: { value?: number };
          duration?: { value?: number };
        }>;
      }>;
    };

    if (data.status !== 'OK') return null;
    const ruta = data.routes?.[0];
    const encoded = ruta?.overview_polyline?.points;
    if (!ruta || !encoded) return null;

    const puntos = decodificarPolyline(encoded);
    if (puntos.length < 2) return null;

    const leg = ruta.legs?.[0];
    const distanciaKm =
      typeof leg?.distance?.value === 'number'
        ? Math.round((leg.distance.value / 1000) * 100) / 100
        : crearFallbackLineaRecta(origen, destino).distanciaKm;
    const duracionMin =
      typeof leg?.duration?.value === 'number'
        ? Math.max(1, Math.round(leg.duration.value / 60))
        : Math.max(2, Math.round((distanciaKm / 24) * 60));

    return {
      puntos,
      distanciaKm,
      duracionMin,
      fuente: 'google_directions',
    };
  } catch (e) {
    if (opciones.signal?.aborted) throw e;
    return null;
  }
}

async function intentarOsrm(
  origen: Coordenadas,
  destino: Coordenadas,
  signal?: AbortSignal,
): Promise<RutaVialResultado | null> {
  try {
    const url = `https://router.project-osrm.org/route/v1/driving/${origen.longitude},${origen.latitude};${destino.longitude},${destino.latitude}?overview=full&geometries=polyline`;
    const resp = await fetch(url, {
      headers: { Accept: 'application/json' },
      signal,
    });
    if (!resp.ok) return null;

    const data = (await resp.json()) as {
      code?: string;
      routes?: Array<{
        distance?: number;
        duration?: number;
        geometry?: string;
      }>;
    };

    if (data.code !== 'Ok') return null;
    const ruta = data.routes?.[0];
    if (!ruta?.geometry) return null;

    const puntos = decodificarPolyline(ruta.geometry);
    if (puntos.length < 2) return null;

    const distanciaKm =
      typeof ruta.distance === 'number'
        ? Math.round((ruta.distance / 1000) * 100) / 100
        : crearFallbackLineaRecta(origen, destino).distanciaKm;
    const duracionMin =
      typeof ruta.duration === 'number'
        ? Math.max(1, Math.round(ruta.duration / 60))
        : Math.max(2, Math.round((distanciaKm / 24) * 60));

    return {
      puntos,
      distanciaKm,
      duracionMin,
      fuente: 'osrm',
    };
  } catch (e) {
    if (signal?.aborted) throw e;
    return null;
  }
}

/**
 * Calcula la ruta vial real por calles entre dos coordenadas con caché en memoria:
 * 1) Google Routes API v2 (si `apiKey` habilitada)
 * 2) Google Directions API clásica
 * 3) OSRM (OpenStreetMap) como respaldo vial gratuito
 * 4) Línea recta Haversine si no hay red disponible
 */
export async function obtenerRutaVial(
  origen: Coordenadas,
  destino: Coordenadas,
  opciones: OpcionesRutaVial = {},
): Promise<RutaVialResultado> {
  const distDirecta = calcularDistanciaHaversine(
    origen.latitude,
    origen.longitude,
    destino.latitude,
    destino.longitude,
  );
  if (distDirecta < 0.03) {
    return {
      puntos: [origen, destino],
      distanciaKm: Math.round(distDirecta * 100) / 100,
      duracionMin: 1,
      fuente: 'linea_recta',
    };
  }

  const clave = claveCache(origen, destino);
  const enCache = cacheRutas.get(clave);
  if (enCache) return enCache;

  const googleRoutes = await intentarGoogleRoutesApi(origen, destino, opciones);
  if (googleRoutes) {
    guardarEnCache(clave, googleRoutes);
    return googleRoutes;
  }

  const googleLegacy = await intentarGoogleDirectionsLegacy(
    origen,
    destino,
    opciones,
  );
  if (googleLegacy) {
    guardarEnCache(clave, googleLegacy);
    return googleLegacy;
  }

  const osrm = await intentarOsrm(origen, destino, opciones.signal);
  if (osrm) {
    guardarEnCache(clave, osrm);
    return osrm;
  }

  return crearFallbackLineaRecta(origen, destino);
}

/**
 * Abre navegación paso a paso externa en Google Maps o Waze hacia las coordenadas destino.
 */
export async function abrirNavegacionExterna(
  destino: Coordenadas,
  app: 'google_maps' | 'waze',
): Promise<void> {
  const { latitude: lat, longitude: lng } = destino;

  if (app === 'waze') {
    const wazeAppUrl = `waze://?ll=${lat},${lng}&navigate=yes`;
    const wazeWebUrl = `https://waze.com/ul?ll=${lat},${lng}&navigate=yes`;
    try {
      const puede = await Linking.canOpenURL(wazeAppUrl);
      await Linking.openURL(puede ? wazeAppUrl : wazeWebUrl);
    } catch {
      await Linking.openURL(wazeWebUrl);
    }
    return;
  }

  const navUrl =
    Platform.OS === 'android'
      ? `google.navigation:q=${lat},${lng}&mode=d`
      : `comgooglemaps://?daddr=${lat},${lng}&directionsmode=driving`;
  const webUrl = `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}&travelmode=driving`;

  try {
    const puede = await Linking.canOpenURL(navUrl);
    await Linking.openURL(puede ? navUrl : webUrl);
  } catch {
    await Linking.openURL(webUrl);
  }
}
