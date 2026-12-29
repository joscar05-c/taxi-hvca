'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { addDoc, collection } from 'firebase/firestore';
import { AlertTriangle, ArrowLeft, CheckCircle2, Smartphone, Trash2 } from 'lucide-react';

import { LogoHakuWeb } from '@/components/LogoHakuWeb';
import { db } from '@/lib/firebase';

export default function EliminarCuentaPage() {
  const [correo, setCorreo] = useState('');
  const [telefono, setTelefono] = useState('');
  const [motivo, setMotivo] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [enviado, setEnviado] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function manejarSolicitud(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    const correoLimpio = correo.trim().toLowerCase();
    const telLimpio = telefono.replace(/\D/g, '');
    if (!correoLimpio && telLimpio.length < 9) {
      setError('Ingresa tu correo registrado o tu número de celular (9 dígitos).');
      return;
    }

    setEnviando(true);
    try {
      await addDoc(collection(db, 'solicitudes_eliminacion'), {
        correo: correoLimpio || null,
        telefono: telLimpio ? `+51${telLimpio.slice(-9)}` : null,
        motivo: motivo.trim().slice(0, 400) || null,
        origen: 'web_publica',
        estado: 'pendiente',
        created_at: new Date().toISOString(),
      });
      setEnviado(true);
    } catch {
      setError(
        'No se pudo registrar la solicitud en este momento. También puedes escribirnos a locomancocapac@gmail.com.',
      );
    } finally {
      setEnviando(false);
    }
  }

  return (
    <main className="min-h-screen bg-[#0E0A1A] text-zinc-100 py-10 px-4">
      <div className="mx-auto max-w-3xl space-y-8">
        <div className="flex items-center justify-between border-b border-[#6D28D9]/30 pb-5">
          <Link href="/" className="flex items-center gap-3">
            <LogoHakuWeb size={40} className="rounded-xl" />
            <div>
              <span className="text-lg font-black text-white">
                Haku <span className="text-[#FACC15]">Ride</span>
              </span>
              <p className="text-[11px] text-zinc-400">Huancavelica, Perú</p>
            </div>
          </Link>
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#16102B] hover:bg-[#1E163A] border border-[#6D28D9]/40 px-3.5 py-2 text-xs font-semibold text-zinc-200 transition-colors"
          >
            <ArrowLeft className="h-3.5 w-3.5 text-[#FACC15]" />
            Volver al inicio
          </Link>
        </div>

        <section className="rounded-3xl bg-[#140E26] border border-[#6D28D9]/30 p-6 sm:p-8 space-y-6 shadow-2xl">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-rose-500/20 border border-rose-500/40 text-rose-300">
              <Trash2 className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-2xl sm:text-3xl font-extrabold text-white">
                Eliminación de Cuenta y Datos
              </h1>
              <p className="text-xs text-zinc-400 mt-0.5">
                Haku Ride Pasajero (<code className="text-[#FACC15]">com.koddecs.hakuride</code>) y
                Conductor (<code className="text-[#FACC15]">com.koddecs.hakuride.driver</code>)
              </p>
            </div>
          </div>

          <div className="rounded-2xl bg-[#1B1333] border border-[#6D28D9]/40 p-5 space-y-2.5 text-sm text-zinc-200">
            <div className="flex items-center gap-2 font-bold text-[#FACC15]">
              <Smartphone className="h-4 w-4" />
              <span>Opción 1: Eliminación inmediata desde la app (recomendada)</span>
            </div>
            <ol className="list-decimal list-inside space-y-1 text-xs sm:text-sm text-zinc-300">
              <li>Abre Haku Ride o Haku Ride Conductor e inicia sesión con tu cuenta.</li>
              <li>
                Ingresa a la pestaña <strong>Mi Perfil</strong>.
              </li>
              <li>
                Desplázate hasta <strong>Privacidad y Cuenta</strong> y pulsa{' '}
                <strong>Eliminar mi cuenta</strong>.
              </li>
              <li>Confirma la acción para borrar tus datos personales y credenciales al instante.</li>
            </ol>
          </div>

          <div className="rounded-2xl bg-black/30 border border-zinc-800 p-4 text-xs text-zinc-300 space-y-1.5">
            <p className="font-bold text-white flex items-center gap-1.5">
              <AlertTriangle className="h-3.5 w-3.5 text-[#FACC15]" />
              Qué datos se eliminan y qué se conserva
            </p>
            <p>
              • <strong>Eliminados de inmediato:</strong> credenciales de acceso, nombre, correo,
              teléfono verificado, DNI, licencia, SOAT, fotografías KYC, ubicaciones favoritas y
              token de notificaciones.
            </p>
            <p>
              • <strong>Conservados de forma anonimizada (hasta 90 días / obligación legal):</strong>{' '}
              registros contables de viajes completados, liquidaciones de comisiones o reportes SOS
              sin vincular a tus datos personales identificables.
            </p>
          </div>

          <div className="border-t border-[#6D28D9]/25 pt-5 space-y-4">
            <h2 className="text-base font-bold text-white">
              Opción 2: Solicitud web (si ya desinstalaste la app)
            </h2>

            {enviado ? (
              <div className="rounded-2xl bg-emerald-500/10 border border-emerald-500/35 p-5 flex items-start gap-3">
                <CheckCircle2 className="h-5 w-5 text-emerald-400 shrink-0 mt-0.5" />
                <div className="text-sm text-zinc-200 space-y-1">
                  <p className="font-bold text-white">Solicitud registrada correctamente</p>
                  <p className="text-xs text-zinc-300">
                    Nuestro equipo procesará la eliminación definitiva de tu cuenta en un plazo
                    máximo de 48 horas hábiles y te enviará confirmación al correo indicado.
                  </p>
                </div>
              </div>
            ) : (
              <form onSubmit={manejarSolicitud} className="space-y-4">
                {error ? (
                  <div className="rounded-xl bg-rose-500/15 border border-rose-500/40 px-4 py-3 text-xs text-rose-200">
                    {error}
                  </div>
                ) : null}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-zinc-300 mb-1.5">
                      Correo electrónico registrado
                    </label>
                    <input
                      type="email"
                      value={correo}
                      onChange={(e) => setCorreo(e.target.value)}
                      placeholder="usuario@ejemplo.com"
                      className="w-full rounded-xl bg-[#0E0A1A] border border-zinc-700 focus:border-[#FACC15] px-3.5 py-2.5 text-sm text-white outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-zinc-300 mb-1.5">
                      Celular registrado (Perú)
                    </label>
                    <input
                      type="tel"
                      value={telefono}
                      onChange={(e) => setTelefono(e.target.value)}
                      placeholder="987654321"
                      className="w-full rounded-xl bg-[#0E0A1A] border border-zinc-700 focus:border-[#FACC15] px-3.5 py-2.5 text-sm text-white outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-zinc-300 mb-1.5">
                    Motivo (opcional)
                  </label>
                  <textarea
                    rows={3}
                    value={motivo}
                    onChange={(e) => setMotivo(e.target.value)}
                    placeholder="Indícanos brevemente si deseas agregar algún comentario..."
                    className="w-full rounded-xl bg-[#0E0A1A] border border-zinc-700 focus:border-[#FACC15] px-3.5 py-2.5 text-sm text-white outline-none resize-none"
                  />
                </div>

                <button
                  type="submit"
                  disabled={enviando}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-60 px-5 py-3 text-sm font-bold text-white transition-colors"
                >
                  <Trash2 className="h-4 w-4" />
                  <span>{enviando ? 'Enviando solicitud...' : 'Solicitar eliminación de cuenta'}</span>
                </button>
              </form>
            )}
          </div>
        </section>
      </div>
    </main>
  );
}
