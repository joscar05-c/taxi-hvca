import React from 'react';
import Link from 'next/link';
import { ArrowLeft, ShieldCheck } from 'lucide-react';
import { LogoHakuWeb } from '@/components/LogoHakuWeb';

export const metadata = {
  title: 'Política de Privacidad · Haku Ride',
  description:
    'Política de privacidad y tratamiento de datos personales de Haku Ride (com.koddecs.hakuride y com.koddecs.hakuride.driver).',
};

export default function PrivacidadPage() {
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
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-2xl sm:text-3xl font-extrabold text-white">
                Política de Privacidad
              </h1>
              <p className="text-xs text-zinc-400 mt-0.5">
                Última actualización: diciembre 2026 · Apps:{' '}
                <code className="text-[#FACC15]">com.koddecs.hakuride</code> y{' '}
                <code className="text-[#FACC15]">com.koddecs.hakuride.driver</code>
              </p>
            </div>
          </div>

          <section className="space-y-2 text-sm text-zinc-300 leading-relaxed">
            <h2 className="text-base font-bold text-white">1. Responsable del tratamiento</h2>
            <p>
              <strong>Haku Ride</strong> (operado por Koddecs en Huancavelica, Perú) protege tus
              datos personales conforme a la <strong>Ley N.° 29733</strong> (Ley de Protección de
              Datos Personales del Perú) y las políticas de privacidad de Google Play.
            </p>
          </section>

          <section className="space-y-2 text-sm text-zinc-300 leading-relaxed">
            <h2 className="text-base font-bold text-white">2. Datos que recopilamos</h2>
            <ul className="list-disc list-inside space-y-1.5 text-zinc-300">
              <li>
                <strong>Datos de cuenta e identidad:</strong> nombre, correo electrónico y número de
                celular verificado mediante SMS OTP (Firebase Authentication).
              </li>
              <li>
                <strong>Ubicación geográfica (GPS):</strong> ubicación precisa en primer plano para
                fijar origen/destino y rastrear viajes activos. En <strong>Haku Ride Conductor</strong>,
                se solicita ubicación en segundo plano únicamente mientras el conductor se encuentra
                en estado <em>En Línea</em> o con un viaje activo, para mostrar su posición en vivo
                al pasajero y calcular distancias de recojo.
              </li>
              <li>
                <strong>Verificación KYC de conductores:</strong> número de DNI, licencia de conducir,
                póliza SOAT, datos del vehículo y fotografías de dichos documentos capturadas con la
                cámara o galería.
              </li>
              <li>
                <strong>Datos de viaje y seguridad:</strong> rutas, tarifas acordadas, método de
                pago elegido, mensajes del chat durante el viaje activo, calificaciones mutuas,
                comprobantes de recarga Yape/Plin y alertas de emergencia SOS.
              </li>
              <li>
                <strong>Notificaciones push:</strong> token de dispositivo (FCM) para avisos de
                ofertas, llegada del taxi y mensajes del viaje.
              </li>
            </ul>
          </section>

          <section className="space-y-2 text-sm text-zinc-300 leading-relaxed">
            <h2 className="text-base font-bold text-white">3. Uso y compartición de datos</h2>
            <p>
              Utilizamos tus datos exclusivamente para intermediar viajes en Huancavelica, verificar
              la seguridad de conductores y pasajeros, habilitar enlaces de seguimiento compartidos
              voluntariamente por el usuario (sin exponer teléfono ni DNI) y atender alertas SOS.
              No vendemos ni cedemos datos personales a terceros con fines publicitarios.
            </p>
          </section>

          <section className="space-y-2 text-sm text-zinc-300 leading-relaxed">
            <h2 className="text-base font-bold text-white">4. Seguridad y retención</h2>
            <p>
              Los datos se transmiten cifrados mediante HTTPS/TLS y se almacenan en infraestructura
              segura de Google Cloud / Firebase con reglas de acceso estrictas por rol y propiedad.
              Las fotos KYC solo son visibles para el conductor titular y el equipo administrador.
            </p>
          </section>

          <section className="space-y-2 text-sm text-zinc-300 leading-relaxed">
            <h2 className="text-base font-bold text-white">5. Derechos ARCO y eliminación de cuenta</h2>
            <p>
              Puedes acceder, rectificar o solicitar la eliminación de tu cuenta y datos personales
              en cualquier momento desde la sección <strong>Mi Perfil → Eliminar mi cuenta</strong>{' '}
              dentro de la app, o a través de nuestro{' '}
              <Link href="/eliminar-cuenta" className="text-[#FACC15] underline font-semibold">
                portal público de eliminación de cuenta
              </Link>
              .
            </p>
          </section>

          <section className="space-y-1 text-xs text-zinc-400 border-t border-[#6D28D9]/25 pt-4">
            <p>
              Contacto de privacidad y soporte:{' '}
              <strong className="text-zinc-200">locomancocapac@gmail.com</strong> · Huancavelica,
              Perú.
            </p>
          </section>
        </article>
      </div>
    </main>
  );
}
