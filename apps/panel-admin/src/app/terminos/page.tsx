import React from 'react';
import Link from 'next/link';
import { ArrowLeft, FileText } from 'lucide-react';
import { LogoHakuWeb } from '@/components/LogoHakuWeb';

export const metadata = {
  title: 'Términos y Condiciones · Haku Ride',
  description:
    'Términos y condiciones de uso de las aplicaciones Haku Ride Pasajero y Haku Ride Conductor en Huancavelica.',
};

export default function TerminosPage() {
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

        <article className="rounded-3xl bg-[#140E26] border border-[#6D28D9]/30 p-6 sm:p-8 space-y-6 shadow-2xl">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#6D28D9]/25 border border-[#6D28D9]/40 text-[#FACC15]">
              <FileText className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-2xl sm:text-3xl font-extrabold text-white">
                Términos y Condiciones de Uso
              </h1>
              <p className="text-xs text-zinc-400 mt-0.5">
                Última actualización: diciembre 2026 · Haku Ride Huancavelica
              </p>
            </div>
          </div>

          <section className="space-y-2 text-sm text-zinc-300 leading-relaxed">
            <h2 className="text-base font-bold text-white">1. Naturaleza del servicio</h2>
            <p>
              <strong>Haku Ride</strong> es una plataforma tecnológica que conecta de forma directa
              a pasajeros que necesitan trasladarse en Huancavelica con conductores independientes
              previamente verificados. Haku Ride no es una empresa de transporte ni empleador de los
              conductores.
            </p>
          </section>

          <section className="space-y-2 text-sm text-zinc-300 leading-relaxed">
            <h2 className="text-base font-bold text-white">2. Negociación de tarifas y pagos</h2>
            <p>
              El pasajero propone una tarifa inicial referencial y los conductores pueden aceptarla
              o enviar una contraoferta. El precio final queda acordado libremente al aceptar la
              oferta. El pago se realiza directamente al conductor en efectivo, Yape o Plin al
              culminar el servicio.
            </p>
          </section>

          <section className="space-y-2 text-sm text-zinc-300 leading-relaxed">
            <h2 className="text-base font-bold text-white">3. Requisitos de registro y seguridad</h2>
            <ul className="list-disc list-inside space-y-1.5 text-zinc-300">
              <li>
                Todo usuario debe mantener un número telefónico peruano verificado mediante SMS OTP.
              </li>
              <li>
                Los conductores deben presentar DNI, licencia de conducir vigente, SOAT activo y
                fotografías legibles de su vehículo para aprobación KYC.
              </li>
              <li>
                Queda prohibido el uso de identidades falsas, la auto-asignación de viajes o el uso
                indebido del botón SOS. El incumplimiento conlleva suspensión inmediata de la cuenta.
              </li>
            </ul>
          </section>

          <section className="space-y-2 text-sm text-zinc-300 leading-relaxed">
            <h2 className="text-base font-bold text-white">4. Comisiones de plataforma</h2>
            <p>
              Las tasas de comisión vigentes se informan de forma transparente dentro de la
              aplicación y en la billetera del conductor. Durante la etapa promocional de
              lanzamiento en Huancavelica la comisión es del 0%.
            </p>
          </section>

          <section className="space-y-2 text-sm text-zinc-300 leading-relaxed">
            <h2 className="text-base font-bold text-white">5. Privacidad y baja de cuenta</h2>
            <p>
              El uso de Haku Ride implica la aceptación de nuestra{' '}
              <Link href="/privacidad" className="text-[#FACC15] underline font-semibold">
                Política de Privacidad
              </Link>
              . Puedes solicitar la eliminación definitiva de tu cuenta en cualquier momento desde{' '}
              <Link href="/eliminar-cuenta" className="text-[#FACC15] underline font-semibold">
                /eliminar-cuenta
              </Link>
              .
            </p>
          </section>
        </article>
      </div>
    </main>
  );
}
