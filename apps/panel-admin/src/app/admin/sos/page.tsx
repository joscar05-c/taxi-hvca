'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
  collection,
  doc,
  getDocs,
  onSnapshot,
  orderBy,
  query,
  updateDoc,
} from 'firebase/firestore';
import {
  CheckCircle2,
  Clock,
  ExternalLink,
  MapPin,
  Phone,
  ShieldAlert,
} from 'lucide-react';

import { db } from '@/lib/firebase';
import type { AlertaSos } from '@/lib/types';
import { useRealtimeSync } from '@/lib/useRealtimeSync';
import { AuthGuard } from '@/components/AuthGuard';
import { Header } from '@/components/Header';

export default function SosAdminPage() {
  const [alertas, setAlertas] = useState<AlertaSos[]>([]);
  const [cargando, setCargando] = useState(true);
  const [actualizandoId, setActualizandoId] = useState<string | null>(null);

  const refrescar = useCallback(async () => {
    const q = query(
      collection(db, 'alertas_sos'),
      orderBy('created_at', 'desc'),
    );
    const snap = await getDocs(q);
    const docs: AlertaSos[] = [];
    snap.forEach((d) => docs.push({ id: d.id, ...d.data() } as AlertaSos));
    setAlertas(docs);
    setCargando(false);
  }, []);

  useRealtimeSync(refrescar);

  useEffect(() => {
    const q = query(
      collection(db, 'alertas_sos'),
      orderBy('created_at', 'desc'),
    );
    return onSnapshot(q, (snap) => {
      const docs: AlertaSos[] = [];
      snap.forEach((d) => docs.push({ id: d.id, ...d.data() } as AlertaSos));
      setAlertas(docs);
      setCargando(false);
    });
  }, []);

  async function cambiarEstado(
    alertaId: string,
    estado: AlertaSos['estado'],
  ) {
    setActualizandoId(alertaId);
    try {
      await updateDoc(doc(db, 'alertas_sos', alertaId), {
        estado,
        updated_at: new Date().toISOString(),
      });
    } catch (e: any) {
      alert('No se pudo actualizar la alerta SOS: ' + e.message);
    } finally {
      setActualizandoId(null);
    }
  }

  const activas = alertas.filter((a) => a.estado === 'activa').length;

  return (
    <AuthGuard>
      <Header
        title="Centro de Emergencias SOS"
        subtitle="Monitoreo en tiempo real de alertas de seguridad emitidas durante viajes activos"
      />

      {activas > 0 ? (
        <div className="mb-6 flex items-center justify-between rounded-2xl bg-rose-600/20 border border-rose-500/50 p-4 text-rose-200">
          <div className="flex items-center gap-3">
            <ShieldAlert className="h-6 w-6 text-rose-400 animate-pulse" />
            <div>
              <p className="text-sm font-extrabold text-white">
                {activas} alerta{activas > 1 ? 's' : ''} SOS activa
                {activas > 1 ? 's' : ''} requiriendo atención inmediata
              </p>
              <p className="text-xs text-rose-200/80">
                Contacta de inmediato al usuario y verifica su ubicación GPS en Google Maps.
              </p>
            </div>
          </div>
        </div>
      ) : null}

      <div className="space-y-4">
        {cargando ? (
          <div className="glass-panel rounded-2xl py-16 text-center text-xs text-gray-400 animate-pulse">
            Sincronizando alertas SOS...
          </div>
        ) : alertas.length === 0 ? (
          <div className="glass-panel rounded-2xl py-16 text-center">
            <ShieldAlert className="mx-auto h-10 w-10 text-emerald-500/70 mb-2" />
            <p className="text-sm font-semibold text-gray-200">
              Sin emergencias registradas
            </p>
            <p className="text-xs text-gray-400 mt-1">
              Cualquier alerta SOS enviada por un pasajero o conductor aparecerá aquí al instante.
            </p>
          </div>
        ) : (
          alertas.map((a) => {
            const mapsUrl =
              a.lat !== null && a.lng !== null
                ? `https://www.google.com/maps?q=${a.lat},${a.lng}`
                : null;
            const estadoBadge =
              a.estado === 'activa'
                ? 'bg-rose-500/20 text-rose-300 border-rose-500/40 animate-pulse'
                : a.estado === 'en_atencion'
                  ? 'bg-amber-500/20 text-amber-300 border-amber-500/40'
                  : 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40';

            return (
              <div
                key={a.id}
                className={`glass-panel rounded-2xl p-5 border ${
                  a.estado === 'activa'
                    ? 'border-rose-500/60 bg-rose-950/20'
                    : 'border-gray-800'
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase border ${estadoBadge}`}
                      >
                        {a.estado.replace('_', ' ')}
                      </span>
                      <span className="text-xs font-mono text-gray-400">
                        Viaje #{a.solicitud_id.slice(0, 8)}
                      </span>
                      <span className="text-xs text-gray-400">
                        · {new Date(a.created_at).toLocaleString('es-PE')}
                      </span>
                    </div>

                    <h3 className="text-base font-bold text-white">
                      {a.usuario_nombre}{' '}
                      <span className="text-xs font-semibold uppercase text-violet-300">
                        ({a.usuario_rol})
                      </span>
                    </h3>

                    <div className="flex flex-wrap gap-4 text-xs text-gray-300">
                      {a.usuario_telefono ? (
                        <a
                          href={`tel:${a.usuario_telefono}`}
                          className="inline-flex items-center gap-1.5 text-emerald-400 hover:underline"
                        >
                          <Phone className="h-3.5 w-3.5" />
                          {a.usuario_telefono}
                        </a>
                      ) : null}
                      {a.contraparte_nombre ? (
                        <span>
                          Contraparte:{' '}
                          <strong className="text-white">
                            {a.contraparte_nombre}
                          </strong>
                        </span>
                      ) : null}
                      {a.vehiculo ? (
                        <span>
                          Vehículo:{' '}
                          <strong className="text-white">{a.vehiculo}</strong>
                        </span>
                      ) : null}
                    </div>

                    {a.direccion ? (
                      <p className="text-xs text-gray-400">
                        Referencia: {a.direccion}
                      </p>
                    ) : null}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {mapsUrl ? (
                      <a
                        href={mapsUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1.5 rounded-xl bg-blue-500/20 hover:bg-blue-500/30 border border-blue-500/40 px-3.5 py-2 text-xs font-bold text-blue-300"
                      >
                        <MapPin className="h-3.5 w-3.5" />
                        Ver GPS
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    ) : null}

                    {a.estado === 'activa' ? (
                      <button
                        disabled={actualizandoId === a.id}
                        onClick={() => void cambiarEstado(a.id, 'en_atencion')}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/40 px-3.5 py-2 text-xs font-bold text-amber-300 disabled:opacity-50"
                      >
                        <Clock className="h-3.5 w-3.5" />
                        En atención
                      </button>
                    ) : null}

                    {a.estado !== 'resuelta' ? (
                      <button
                        disabled={actualizandoId === a.id}
                        onClick={() => void cambiarEstado(a.id, 'resuelta')}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-500/40 px-3.5 py-2 text-xs font-bold text-emerald-300 disabled:opacity-50"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Marcar resuelta
                      </button>
                    ) : null}
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>
    </AuthGuard>
  );
}
