'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
  collection,
  doc,
  getDocs,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  updateDoc,
} from 'firebase/firestore';
import {
  CheckCircle2,
  Clock,
  ExternalLink,
  RefreshCw,
  Wallet,
  X,
  XCircle,
} from 'lucide-react';

import { Header } from '@/components/Header';
import { useAuth } from '@/lib/authContext';
import { db } from '@/lib/firebase';
import type { EstadoSolicitudRecarga, SolicitudRecarga } from '@/lib/types';
import { useRealtimeSync } from '@/lib/useRealtimeSync';

type FiltroRecarga = 'todas' | EstadoSolicitudRecarga;

export default function AdminRecargasPage() {
  const { user } = useAuth();
  const [recargas, setRecargas] = useState<SolicitudRecarga[]>([]);
  const [cargando, setCargando] = useState(true);
  const [filtro, setFiltro] = useState<FiltroRecarga>('pendiente');
  const [procesandoId, setProcesandoId] = useState<string | null>(null);
  const [previewImg, setPreviewImg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const cargarManual = useCallback(async () => {
    try {
      const q = query(
        collection(db, 'solicitudes_recarga'),
        orderBy('created_at', 'desc'),
      );
      const snap = await getDocs(q);
      const lista: SolicitudRecarga[] = [];
      snap.forEach((d) => {
        lista.push({ id: d.id, ...d.data() } as SolicitudRecarga);
      });
      setRecargas(lista);
    } catch {
      // Mantiene datos actuales
    } finally {
      setCargando(false);
    }
  }, []);

  useRealtimeSync(cargarManual, 20000);

  useEffect(() => {
    const q = query(
      collection(db, 'solicitudes_recarga'),
      orderBy('created_at', 'desc'),
    );
    return onSnapshot(
      q,
      (snap) => {
        const lista: SolicitudRecarga[] = [];
        snap.forEach((d) => {
          lista.push({ id: d.id, ...d.data() } as SolicitudRecarga);
        });
        setRecargas(lista);
        setCargando(false);
      },
      () => {
        setCargando(false);
      },
    );
  }, []);

  async function aprobarRecarga(recarga: SolicitudRecarga) {
    if (recarga.estado !== 'pendiente') return;
    setErrorMsg(null);
    setProcesandoId(recarga.id);
    try {
      const ahora = new Date().toISOString();
      const adminLabel = user?.email || user?.uid || 'admin';
      const recargaRef = doc(db, 'solicitudes_recarga', recarga.id);
      const perfilRef = doc(db, 'perfiles', recarga.conductor_id);
      const movRef = doc(db, 'movimientos_billetera', `rec_${recarga.id}`);

      await runTransaction(db, async (tx) => {
        const recSnap = await tx.get(recargaRef);
        if (!recSnap.exists() || recSnap.data().estado !== 'pendiente') {
          throw new Error('Esta solicitud ya fue atendida anteriormente.');
        }

        const perfSnap = await tx.get(perfilRef);
        const saldoActual =
          perfSnap.exists() && typeof perfSnap.data().saldo_comisiones === 'number'
            ? Number(perfSnap.data().saldo_comisiones)
            : 0;
        const nuevoSaldo = Math.round((saldoActual + Number(recarga.monto)) * 100) / 100;

        tx.update(recargaRef, {
          estado: 'aprobada',
          notas_admin: 'Recarga validada y acreditada en billetera.',
          revisado_por: adminLabel,
          updated_at: ahora,
        });

        tx.update(perfilRef, {
          saldo_comisiones: nuevoSaldo,
          updated_at: ahora,
        });

        tx.set(movRef, {
          conductor_id: recarga.conductor_id,
          tipo: 'recarga',
          monto: Number(recarga.monto),
          saldo_resultante: nuevoSaldo,
          solicitud_id: null,
          descripcion: `Recarga ${recarga.metodo.toUpperCase()}${recarga.numero_operacion ? ` · Op. ${recarga.numero_operacion}` : ''}`,
          metodo_recarga: recarga.metodo,
          registrado_por: adminLabel,
          created_at: ahora,
        });
      });
    } catch (e) {
      setErrorMsg(e instanceof Error ? e.message : 'No se pudo aprobar la recarga.');
    } finally {
      setProcesandoId(null);
    }
  }

  async function rechazarRecarga(recarga: SolicitudRecarga) {
    if (recarga.estado !== 'pendiente') return;
    const motivo = window.prompt(
      'Motivo del rechazo (opcional, visible para el conductor):',
      'Comprobante ilegible o monto no verificado.',
    );
    if (motivo === null) return;

    setErrorMsg(null);
    setProcesandoId(recarga.id);
    try {
      await updateDoc(doc(db, 'solicitudes_recarga', recarga.id), {
        estado: 'rechazada',
        notas_admin: motivo.trim() || 'Recarga observada por el equipo administrador.',
        revisado_por: user?.email || user?.uid || 'admin',
        updated_at: new Date().toISOString(),
      });
    } catch (e) {
      setErrorMsg(e instanceof Error ? e.message : 'No se pudo rechazar la recarga.');
    } finally {
      setProcesandoId(null);
    }
  }

  const pendientes = recargas.filter((r) => r.estado === 'pendiente').length;
  const filtradas =
    filtro === 'todas' ? recargas : recargas.filter((r) => r.estado === filtro);

  return (
    <div className="min-h-screen pb-12">
      <Header
        title="Recargas Yape / Plin"
        subtitle="Valida comprobantes de conductores y acredita saldo a su billetera en 1 clic"
      />

      <div className="p-6 max-w-6xl mx-auto space-y-6">
        {errorMsg ? (
          <div className="rounded-2xl bg-rose-500/15 border border-rose-500/40 px-4 py-3 text-xs text-rose-200">
            {errorMsg}
          </div>
        ) : null}

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-2">
            {(
              [
                { id: 'pendiente', label: `Pendientes (${pendientes})` },
                { id: 'aprobada', label: 'Aprobadas' },
                { id: 'rechazada', label: 'Rechazadas' },
                { id: 'todas', label: `Todas (${recargas.length})` },
              ] as const
            ).map((op) => (
              <button
                key={op.id}
                onClick={() => setFiltro(op.id)}
                className={`rounded-xl px-4 py-2 text-xs font-bold border transition-all ${
                  filtro === op.id
                    ? 'bg-[#6D28D9] text-[#FACC15] border-[#FACC15]/40 shadow-lg shadow-[#6D28D9]/25'
                    : 'bg-gray-900/70 text-gray-300 border-gray-800 hover:border-violet-500/40'
                }`}
              >
                {op.label}
              </button>
            ))}
          </div>

          <button
            onClick={() => void cargarManual()}
            className="inline-flex items-center gap-2 rounded-xl bg-gray-900 hover:bg-gray-800 border border-gray-700 px-3.5 py-2 text-xs font-semibold text-gray-200"
          >
            <RefreshCw className="h-3.5 w-3.5 text-[#FACC15]" />
            Actualizar
          </button>
        </div>

        {cargando ? (
          <div className="py-20 text-center text-sm text-gray-400 animate-pulse">
            Cargando solicitudes de recarga...
          </div>
        ) : filtradas.length === 0 ? (
          <div className="rounded-3xl bg-[#140E26]/80 border border-violet-500/20 p-12 text-center space-y-2">
            <Wallet className="h-10 w-10 text-[#FACC15] mx-auto opacity-80" />
            <p className="text-base font-bold text-white">No hay recargas en esta categoría</p>
            <p className="text-xs text-gray-400">
              Cuando un conductor suba un comprobante Yape o Plin desde su app aparecerá aquí al instante.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {filtradas.map((rec) => {
              const ocupada = procesandoId === rec.id;
              return (
                <div
                  key={rec.id}
                  className="rounded-3xl bg-[#140E26]/90 border border-violet-500/25 p-5 shadow-xl flex flex-col gap-4"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[10px] font-black uppercase ${
                            rec.metodo === 'yape'
                              ? 'bg-purple-500/25 text-purple-200 border border-purple-400/40'
                              : 'bg-cyan-500/20 text-cyan-200 border border-cyan-400/40'
                          }`}
                        >
                          {rec.metodo}
                        </span>
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                            rec.estado === 'aprobada'
                              ? 'bg-emerald-500/20 text-emerald-300'
                              : rec.estado === 'rechazada'
                                ? 'bg-rose-500/20 text-rose-300'
                                : 'bg-[#FACC15]/20 text-[#FACC15]'
                          }`}
                        >
                          {rec.estado === 'pendiente' && <Clock className="h-3 w-3" />}
                          {rec.estado === 'aprobada' && <CheckCircle2 className="h-3 w-3" />}
                          {rec.estado === 'rechazada' && <XCircle className="h-3 w-3" />}
                          {rec.estado}
                        </span>
                      </div>

                      <h3 className="text-base font-extrabold text-white mt-2">
                        {rec.conductor_nombre}
                      </h3>
                      <p className="text-[11px] text-gray-400">
                        {new Date(rec.created_at).toLocaleString('es-PE')}
                        {rec.numero_operacion ? ` · Op. ${rec.numero_operacion}` : ''}
                      </p>
                    </div>

                    <div className="text-right">
                      <span className="text-[10px] uppercase text-gray-400 font-semibold">
                        Monto
                      </span>
                      <div className="text-2xl font-black text-[#FACC15]">
                        S/ {Number(rec.monto).toFixed(2)}
                      </div>
                    </div>
                  </div>

                  {/* Vista previa del comprobante */}
                  <button
                    type="button"
                    onClick={() => setPreviewImg(rec.comprobante_url)}
                    className="group relative overflow-hidden rounded-2xl border border-violet-500/25 bg-black/40 h-44 w-full"
                  >
                    <img
                      src={rec.comprobante_url}
                      alt={`Comprobante ${rec.metodo} de ${rec.conductor_nombre}`}
                      className="h-full w-full object-contain group-hover:scale-105 transition-transform duration-200"
                    />
                    <span className="absolute bottom-2 right-2 inline-flex items-center gap-1 rounded-lg bg-black/75 px-2.5 py-1 text-[10px] font-bold text-white">
                      <ExternalLink className="h-3 w-3 text-[#FACC15]" />
                      Ampliar comprobante
                    </span>
                  </button>

                  {rec.notas_admin ? (
                    <p className="text-xs text-gray-300 bg-black/30 rounded-xl px-3 py-2 border border-gray-800">
                      <strong>Nota:</strong> {rec.notas_admin}
                    </p>
                  ) : null}

                  {rec.estado === 'pendiente' ? (
                    <div className="grid grid-cols-2 gap-3 pt-1">
                      <button
                        disabled={ocupada}
                        onClick={() => void aprobarRecarga(rec)}
                        className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#6D28D9] hover:bg-[#5B21B6] disabled:opacity-50 px-4 py-2.5 text-xs font-bold text-white shadow-lg shadow-[#6D28D9]/25 transition-colors"
                      >
                        <CheckCircle2 className="h-4 w-4 text-[#FACC15]" />
                        {ocupada ? 'Acreditando...' : 'Aprobar y Acreditar'}
                      </button>

                      <button
                        disabled={ocupada}
                        onClick={() => void rechazarRecarga(rec)}
                        className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-rose-600/20 hover:bg-rose-600/35 border border-rose-500/40 disabled:opacity-50 px-4 py-2.5 text-xs font-bold text-rose-200 transition-colors"
                      >
                        <XCircle className="h-4 w-4" />
                        Rechazar
                      </button>
                    </div>
                  ) : null}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Modal de ampliación de comprobante */}
      {previewImg ? (
        <div
          className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setPreviewImg(null)}
        >
          <div
            className="relative max-w-2xl w-full rounded-3xl bg-[#140E26] border border-violet-500/40 p-3 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              onClick={() => setPreviewImg(null)}
              className="absolute top-4 right-4 z-10 rounded-full bg-black/70 p-2 text-white hover:bg-black"
            >
              <X className="h-5 w-5" />
            </button>
            <img
              src={previewImg}
              alt="Comprobante ampliado"
              className="max-h-[80vh] w-full object-contain rounded-2xl"
            />
          </div>
        </div>
      ) : null}
    </div>
  );
}
