'use client';

import React, { Suspense, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { doc, onSnapshot } from 'firebase/firestore';
import {
  Car,
  ExternalLink,
  MapPin,
  Radio,
  ShieldCheck,
} from 'lucide-react';

import { db } from '@/lib/firebase';
import type { SeguimientoPublicoViaje } from '@/lib/types';
import { LogoHakuWeb } from '@/components/LogoHakuWeb';
import { StatusBadge } from '@/components/StatusBadge';

function ContenidoSeguimiento() {
  const params = useSearchParams();
  const token = params.get('token')?.trim() || '';
  const [datos, setDatos] = useState<SeguimientoPublicoViaje | null>(null);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!token) {
      setError('El enlace de seguimiento no contiene un token válido.');
      setCargando(false);
      return;
    }

    const ref = doc(db, 'seguimientos_viaje', token);
    return onSnapshot(
      ref,
      (snap) => {
        if (!snap.exists()) {
          setError('Este enlace de seguimiento no existe o ya expiró.');
          setDatos(null);
        } else {
          setDatos({ id: snap.id, ...snap.data() } as SeguimientoPublicoViaje);
          setError(null);
        }
        setCargando(false);
      },
      () => {
        setError('No fue posible conectar con el seguimiento en vivo.');
        setCargando(false);
      },
    );
  }, [token]);

  const mapsConductorUrl =
    datos?.conductor_lat != null && datos?.conductor_lng != null
      ? `https://www.google.com/maps?q=${datos.conductor_lat},${datos.conductor_lng}`
      : null;

  const mapsRutaUrl = datos
    ? `https://www.google.com/maps/dir/?api=1&origin=${datos.origen_lat},${datos.origen_lng}&destination=${datos.destino_lat},${datos.destino_lng}`
    : null;

  return (
    <main className="min-h-screen bg-[#0D061A] text-white flex items-center justify-center p-4">
      <div className="w-full max-w-lg rounded-3xl bg-[#160B2B] border border-violet-500/25 p-6 shadow-2xl space-y-5">
        <div className="flex items-center justify-between border-b border-violet-500/20 pb-4">
          <div className="flex items-center gap-3">
            <LogoHakuWeb size={40} />
            <div>
              <h1 className="text-lg font-extrabold tracking-tight">
                Haku <span className="text-[#FACC15]">Ride</span>
              </h1>
              <p className="text-xs text-violet-200/70">
                Seguimiento de viaje en vivo · Huancavelica
              </p>
            </div>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#6D28D9]/30 border border-[#FACC15]/35 px-2.5 py-1 text-[11px] font-bold text-[#FACC15]">
            <Radio className="h-3 w-3 animate-pulse" />
            EN VIVO
          </span>
        </div>

        {cargando ? (
          <div className="py-12 text-center text-sm text-violet-200/70 animate-pulse">
            Cargando ubicación y estado del viaje...
          </div>
        ) : error || !datos ? (
          <div className="rounded-2xl bg-rose-500/10 border border-rose-500/30 p-5 text-center text-sm text-rose-200">
            {error || 'Seguimiento no disponible.'}
          </div>
        ) : (
          <>
            <div className="flex items-center justify-between rounded-2xl bg-black/30 border border-violet-500/20 p-4">
              <div>
                <p className="text-[11px] uppercase tracking-wider text-violet-300/70 font-semibold">
                  Pasajero
                </p>
                <p className="text-base font-bold text-white mt-0.5">
                  {datos.pasajero_nombre}
                </p>
              </div>
              <StatusBadge status={datos.estado} />
            </div>

            <div className="rounded-2xl bg-black/30 border border-violet-500/20 p-4 space-y-3">
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 rounded-full bg-[#6D28D9] flex items-center justify-center text-[#FACC15] font-black">
                  <Car className="h-5 w-5" />
                </div>
                <div className="flex-1">
                  <p className="text-sm font-bold text-white">
                    {datos.conductor_nombre}
                  </p>
                  <p className="text-xs text-violet-200/75">
                    {datos.conductor_vehiculo || 'Vehículo verificado Haku Ride'}
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-sm font-extrabold text-[#FACC15]">
                    S/ {Number(datos.precio).toFixed(2)}
                  </p>
                  <p className="text-[10px] uppercase text-violet-200/70">
                    {datos.metodo_pago || 'efectivo'}
                  </p>
                </div>
              </div>

              <div className="border-t border-violet-500/15 pt-3 space-y-2 text-xs text-gray-200">
                <p className="flex items-start gap-2">
                  <span className="mt-1 h-2.5 w-2.5 rounded-full bg-[#FACC15] shrink-0" />
                  <span>
                    <strong>Origen:</strong>{' '}
                    {datos.origen_direccion ||
                      `${datos.origen_lat.toFixed(4)}, ${datos.origen_lng.toFixed(4)}`}
                  </span>
                </p>
                <p className="flex items-start gap-2">
                  <span className="mt-1 h-2.5 w-2.5 rounded-full bg-[#A78BFA] shrink-0" />
                  <span>
                    <strong>Destino:</strong>{' '}
                    {datos.destino_direccion ||
                      `${datos.destino_lat.toFixed(4)}, ${datos.destino_lng.toFixed(4)}`}
                  </span>
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {mapsConductorUrl ? (
                <a
                  href={mapsConductorUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#6D28D9] hover:bg-[#5B21B6] px-4 py-3 text-xs font-bold text-white transition-colors"
                >
                  <MapPin className="h-4 w-4 text-[#FACC15]" />
                  Ubicación del taxi
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              ) : null}

              {mapsRutaUrl ? (
                <a
                  href={mapsRutaUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 px-4 py-3 text-xs font-bold text-white transition-colors"
                >
                  <MapPin className="h-4 w-4 text-[#FACC15]" />
                  Ver ruta completa
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              ) : null}
            </div>

            <div className="flex items-center justify-between text-[11px] text-violet-200/60 pt-2 border-t border-violet-500/15">
              <span className="inline-flex items-center gap-1">
                <ShieldCheck className="h-3.5 w-3.5 text-[#FACC15]" />
                Enlace protegido Haku Ride
              </span>
              <span>
                Actualizado:{' '}
                {new Date(datos.updated_at).toLocaleTimeString('es-PE', {
                  hour: '2-digit',
                  minute: '2-digit',
                  second: '2-digit',
                })}
              </span>
            </div>
          </>
        )}
      </div>
    </main>
  );
}

export default function SeguimientoPublicoPage() {
  return (
    <Suspense
      fallback={
        <main className="min-h-screen bg-[#0D061A] text-white flex items-center justify-center p-4">
          <p className="text-sm text-violet-200 animate-pulse">
            Cargando seguimiento Haku Ride...
          </p>
        </main>
      }
    >
      <ContenidoSeguimiento />
    </Suspense>
  );
}
