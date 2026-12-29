'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { doc, getDoc, onSnapshot } from 'firebase/firestore';
import {
  Car,
  Smartphone,
  ShieldCheck,
  MapPin,
  BadgeDollarSign,
  Star,
  Download,
  ArrowRight,
  CheckCircle2,
  Navigation,
  Sparkles,
  ChevronDown,
  Lock,
  Share2,
  X,
  ExternalLink,
  Info,
} from 'lucide-react';

import { LogoHakuWeb } from '@/components/LogoHakuWeb';
import { db } from '@/lib/firebase';
import type { ConfiguracionTarifas } from '@/lib/types';
import { useRealtimeSync } from '@/lib/useRealtimeSync';

const TARIFAS_DEFAULT: ConfiguracionTarifas = {
  tarifa_base: 3.5,
  precio_por_km: 1.8,
  tarifa_minima: 5.0,
  comision_porcentaje: 0,
  updated_at: '',
};

const RUTAS_BASE_HVCA = [
  {
    origen: 'Plaza de Armas',
    destino: 'Barrio Ascensión',
    distanciaKm: 3.2,
  },
  {
    origen: 'Terminal Terrestre HVCA',
    destino: 'Hospital Regional Zacarías Correa',
    distanciaKm: 4.8,
  },
  {
    origen: 'Barrio Santa Ana',
    destino: 'San Cristóbal / Mirador',
    distanciaKm: 2.9,
  },
  {
    origen: 'Av. Andrés Avelino Cáceres',
    destino: 'Plaza de Yananaco',
    distanciaKm: 2.4,
  },
];

export default function HomePage() {
  const [activeTab, setActiveTab] = useState<'pasajero' | 'conductor'>('pasajero');
  const [faqOpen, setFaqOpen] = useState<number | null>(null);
  const [selectedRoute, setSelectedRoute] = useState<number>(0);
  const [tarifas, setTarifas] = useState<ConfiguracionTarifas>(TARIFAS_DEFAULT);
  const [modalDescarga, setModalDescarga] = useState<'pasajero' | 'conductor' | null>(
    null,
  );

  const aplicarTarifas = useCallback((raw: Partial<ConfiguracionTarifas>) => {
    setTarifas({
      tarifa_base:
        typeof raw.tarifa_base === 'number'
          ? raw.tarifa_base
          : TARIFAS_DEFAULT.tarifa_base,
      precio_por_km:
        typeof raw.precio_por_km === 'number'
          ? raw.precio_por_km
          : TARIFAS_DEFAULT.precio_por_km,
      tarifa_minima:
        typeof raw.tarifa_minima === 'number'
          ? raw.tarifa_minima
          : TARIFAS_DEFAULT.tarifa_minima,
      comision_porcentaje:
        typeof raw.comision_porcentaje === 'number'
          ? raw.comision_porcentaje
          : TARIFAS_DEFAULT.comision_porcentaje,
      updated_at: raw.updated_at ?? '',
      updated_by: raw.updated_by ?? null,
    });
  }, []);

  const refrescarTarifasSilencioso = useCallback(async () => {
    try {
      const snap = await getDoc(doc(db, 'configuracion_plataforma', 'tarifas'));
      if (snap.exists()) {
        aplicarTarifas(snap.data() as Partial<ConfiguracionTarifas>);
      }
    } catch {
      // Mantiene las tarifas en memoria si no hay conectividad
    }
  }, [aplicarTarifas]);

  useRealtimeSync(refrescarTarifasSilencioso, 30000);

  useEffect(() => {
    const ref = doc(db, 'configuracion_plataforma', 'tarifas');
    const unsub = onSnapshot(
      ref,
      (snap) => {
        if (snap.exists()) {
          aplicarTarifas(snap.data() as Partial<ConfiguracionTarifas>);
        }
      },
      () => {
        // Fallback silencioso a valores por defecto
      },
    );
    return () => unsub();
  }, [aplicarTarifas]);

  const rutasHVCA = useMemo(() => {
    return RUTAS_BASE_HVCA.map((r) => {
      const calculada = Math.max(
        tarifas.tarifa_minima,
        tarifas.tarifa_base + r.distanciaKm * tarifas.precio_por_km,
      );
      const minimaSugerida = Math.round(calculada * 2) / 2;
      const maximaSugerida = Math.round((minimaSugerida + 1.5) * 2) / 2;
      return {
        origen: r.origen,
        destino: r.destino,
        distancia: `${r.distanciaKm.toFixed(1)} km`,
        estimado: `S/ ${minimaSugerida.toFixed(2)} - ${maximaSugerida.toFixed(2)}`,
      };
    });
  }, [tarifas]);

  const apkUrlPasajero = process.env.NEXT_PUBLIC_APK_PASAJERO_URL || '';
  const apkUrlConductor = process.env.NEXT_PUBLIC_APK_CONDUCTOR_URL || '';

  const faqs = [
    {
      q: '¿Cómo funciona la negociación del precio del viaje?',
      a: 'Al pedir tu taxi indicas tu punto de partida, tu destino y propones el monto que deseas pagar. Los conductores cercanos reciben tu solicitud y pueden aceptarla o enviar una contraoferta. Tú eliges la opción que mejor te convenga según el precio, el vehículo y la reputación del conductor.',
    },
    {
      q: '¿Qué formas de pago puedo utilizar?',
      a: 'Aceptamos pagos directos al conductor en efectivo y mediante billeteras digitales instantáneas como Yape y Plin, sin comisiones bancarias adicionales.',
    },
    {
      q: '¿Cómo me registro como conductor en Huancavelica?',
      a: 'Descarga la app "Haku Ride Conductor", sube tu DNI, brevete A-I o superior vigente, SOAT actualizado y los datos de tu vehículo. Nuestro equipo revisa y aprueba tu cuenta en menos de 24 horas para que empieces a generar ingresos de inmediato.',
    },
    {
      q: '¿Por qué Haku Ride es más seguro que tomar taxi en la calle?',
      a: 'Todos los conductores pasan por verificación de antecedentes y documentación. Durante el viaje cuentas con rastreo GPS en tiempo real y puedes compartir tu ubicación con familiares en un solo toque.',
    },
    {
      q: '¿Tiene costo para los conductores?',
      a: 'Durante nuestra etapa de lanzamiento oficial en Huancavelica, la comisión es del 0%. Los conductores se quedan con el 100% de lo generado en cada viaje.',
    },
  ];

  const toggleFaq = (idx: number) => {
    setFaqOpen(faqOpen === idx ? null : idx);
  };

  return (
    <div className="min-h-screen bg-[#0E0A1A] text-zinc-100 selection:bg-[#6D28D9] selection:text-white">
      {/* Glow Effects Top */}
      <div className="pointer-events-none fixed -top-40 left-1/2 -translate-x-1/2 h-[520px] w-[820px] rounded-full bg-[#6D28D9]/25 blur-[150px]" />
      <div className="pointer-events-none fixed top-1/3 -right-60 h-[420px] w-[520px] rounded-full bg-[#FACC15]/10 blur-[140px]" />

      {/* ===================== NAVBAR ===================== */}
      <header className="sticky top-0 z-50 border-b border-[#6D28D9]/25 bg-[#120B24]/90 backdrop-blur-xl">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3.5 sm:px-6 lg:px-8">
          {/* Brand */}
          <Link href="/" className="flex items-center gap-3 group">
            <LogoHakuWeb
              size={44}
              className="shadow-lg shadow-[#6D28D9]/30 rounded-2xl group-hover:scale-105 transition-transform duration-200"
            />
            <div>
              <div className="flex items-center gap-2">
                <span className="text-xl font-black tracking-tight text-white">
                  Haku <span className="text-[#FACC15]">Ride</span>
                </span>
                <span className="rounded-full bg-[#FACC15]/15 border border-[#FACC15]/40 px-2 py-0.5 text-[10px] font-bold text-[#FACC15]">
                  OFICIAL
                </span>
              </div>
              <p className="text-[11px] font-medium text-zinc-400">Huancavelica, Perú</p>
            </div>
          </Link>

          {/* Navigation links */}
          <nav className="hidden md:flex items-center gap-7 text-xs font-semibold text-zinc-300">
            <a href="#como-funciona" className="hover:text-[#FACC15] transition-colors">
              Cómo Funciona
            </a>
            <a href="#apps" className="hover:text-[#FACC15] transition-colors">
              Pasajero &amp; Conductor
            </a>
            <a href="#rutas" className="hover:text-[#FACC15] transition-colors">
              Rutas y Tarifas
            </a>
            <a href="#seguridad" className="hover:text-[#FACC15] transition-colors">
              Seguridad
            </a>
            <a href="#faqs" className="hover:text-[#FACC15] transition-colors">
              Preguntas
            </a>
          </nav>

          {/* Action CTAs */}
          <div className="flex items-center gap-3">
            {/* Direct Admin Access Button */}
            <Link
              href="/admin/login"
              id="btn-admin-access"
              className="flex items-center gap-1.5 rounded-xl bg-zinc-900/80 hover:bg-zinc-800 border border-zinc-700/80 px-3.5 py-2 text-xs font-semibold text-zinc-200 hover:text-white transition-all shadow-sm"
              title="Acceso restringido para administradores"
            >
              <Lock className="h-3.5 w-3.5 text-[#FACC15]" />
              <span className="hidden sm:inline">Panel</span> Admin
            </Link>

            <a
              href="#apps"
              className="flex items-center gap-2 rounded-xl bg-[#FACC15] hover:bg-[#EAB308] px-4 py-2 text-xs font-extrabold text-[#18181B] shadow-lg shadow-[#FACC15]/20 transition-all hover:shadow-[#FACC15]/35"
            >
              <Download className="h-4 w-4" />
              <span>Descargar App</span>
            </a>
          </div>
        </div>
      </header>

      {/* ===================== HERO SECTION ===================== */}
      <section className="relative pt-12 pb-16 sm:pt-20 sm:pb-24 overflow-hidden">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-12">
            {/* Left text column */}
            <div className="lg:col-span-7 text-center lg:text-left">
              <div className="inline-flex items-center gap-2 rounded-full bg-[#6D28D9]/20 border border-[#6D28D9]/45 px-4 py-1.5 text-xs font-semibold text-[#FACC15] mb-6 shadow-inner">
                <Sparkles className="h-3.5 w-3.5 text-[#FACC15]" />
                <span>La Primera Plataforma de Movilidad Local en Huancavelica</span>
              </div>

              <h1 className="text-4xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight text-white leading-[1.12]">
                Tu viaje seguro, rápido y a{' '}
                <span className="bg-gradient-to-r from-[#FACC15] via-amber-300 to-[#C4B5FD] bg-clip-text text-transparent">
                  precio justo
                </span>
              </h1>

              <p className="mt-6 text-base sm:text-lg text-zinc-300 max-w-2xl font-normal leading-relaxed">
                Olvídate de pagar de más o esperar bajo el frío. Con <strong>Haku Ride</strong> propones
                tu tarifa, negocias directamente con conductores verificados y viajas monitoreado con GPS en tiempo real.
              </p>

              {/* CTAs */}
              <div className="mt-8 flex flex-col sm:flex-row items-center justify-center lg:justify-start gap-4">
                <a
                  href="#apps"
                  onClick={() => setActiveTab('pasajero')}
                  className="flex w-full sm:w-auto items-center justify-center gap-2.5 rounded-2xl bg-[#6D28D9] hover:bg-[#5B21B6] px-7 py-3.5 text-sm font-bold text-white shadow-xl shadow-[#6D28D9]/35 transition-all hover:scale-[1.02]"
                >
                  <Smartphone className="h-5 w-5" />
                  <span>Descargar para Pasajero</span>
                  <ArrowRight className="h-4 w-4" />
                </a>

                <a
                  href="#apps"
                  onClick={() => setActiveTab('conductor')}
                  className="flex w-full sm:w-auto items-center justify-center gap-2.5 rounded-2xl bg-[#FACC15] hover:bg-[#EAB308] px-6 py-3.5 text-sm font-extrabold text-[#18181B] shadow-lg shadow-[#FACC15]/20 transition-all hover:scale-[1.02]"
                >
                  <Car className="h-5 w-5 text-[#18181B]" />
                  <span>Quiero ser Conductor</span>
                </a>
              </div>

              {/* Trust Badges */}
              <div className="mt-10 grid grid-cols-3 gap-4 border-t border-zinc-800/80 pt-8 max-w-lg mx-auto lg:mx-0">
                <div className="text-left">
                  <div className="text-xl sm:text-2xl font-black text-white">100%</div>
                  <p className="text-xs text-zinc-400 mt-0.5">Choferes Verificados</p>
                </div>
                <div className="text-left">
                  <div className="text-xl sm:text-2xl font-black text-[#FACC15]">0%</div>
                  <p className="text-xs text-zinc-400 mt-0.5">Comisión Lanzamiento</p>
                </div>
                <div className="text-left">
                  <div className="text-xl sm:text-2xl font-black text-[#C4B5FD]">24/7</div>
                  <p className="text-xs text-zinc-400 mt-0.5">Soporte en HVCA</p>
                </div>
              </div>
            </div>

            {/* Right Interactive Showcase */}
            <div className="lg:col-span-5 relative flex justify-center">
              {/* Phone Mockup Frame */}
              <div className="relative w-full max-w-sm rounded-[2.5rem] bg-gradient-to-b from-[#2E1065] via-[#1B1136] to-[#0E0A1A] p-4 shadow-2xl border-4 border-[#6D28D9]/40 shadow-[#6D28D9]/25">
                {/* Screen content */}
                <div className="rounded-[2rem] bg-[#140E26] p-5 overflow-hidden border border-[#6D28D9]/30">
                  {/* Top Phone bar */}
                  <div className="flex items-center justify-between pb-4 border-b border-zinc-800/70 text-xs">
                    <div className="flex items-center gap-2">
                      <LogoHakuWeb size={24} className="rounded-lg" />
                      <span className="font-bold text-white">
                        Haku <span className="text-[#FACC15]">Ride</span>
                      </span>
                    </div>
                    <span className="flex items-center gap-1.5 text-[11px] text-zinc-300">
                      <span className="h-2 w-2 rounded-full bg-[#FACC15] animate-ping" />
                      GPS Activo
                    </span>
                  </div>

                  {/* Simulated Map Card */}
                  <div className="relative my-4 rounded-2xl bg-[#0D0919] p-4 border border-[#6D28D9]/30 overflow-hidden">
                    <div className="flex items-center gap-2 text-xs text-zinc-100 mb-2">
                      <MapPin className="h-4 w-4 text-[#FACC15]" />
                      <span className="font-semibold">Plaza de Armas Huancavelica</span>
                    </div>
                    <div className="flex items-center gap-2 text-xs text-zinc-400 pl-6 border-l-2 border-dashed border-[#6D28D9] ml-2 py-2">
                      <Navigation className="h-3.5 w-3.5 text-[#A78BFA]" />
                      <span>Hacia Barrio Ascensión</span>
                    </div>

                    <div className="mt-3 flex items-center justify-between rounded-xl bg-[#191230] p-2.5 border border-[#6D28D9]/25">
                      <span className="text-[11px] text-zinc-400">Tu oferta:</span>
                      <span className="text-sm font-extrabold text-[#FACC15]">S/ 6.00</span>
                    </div>
                  </div>

                  {/* Incoming Driver Offer Card */}
                  <div className="rounded-2xl bg-gradient-to-br from-[#1C1435] to-[#130D24] p-4 border border-[#FACC15]/35 shadow-lg">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2.5">
                        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#6D28D9]/30 text-[#FACC15] font-bold text-sm border border-[#6D28D9]/50">
                          MC
                        </div>
                        <div>
                          <p className="text-xs font-bold text-white">Manuel Crispín</p>
                          <p className="text-[11px] text-zinc-400">Toyota Yaris Blanco</p>
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="flex items-center gap-1 text-xs text-[#FACC15] font-bold">
                          <Star className="h-3 w-3 fill-current" />
                          <span>4.9</span>
                        </div>
                        <span className="text-[10px] text-zinc-400">a 2 min</span>
                      </div>
                    </div>

                    <div className="mt-3 flex items-center justify-between border-t border-zinc-800/80 pt-3">
                      <div>
                        <span className="text-[10px] text-zinc-400">Contraoferta Conductor:</span>
                        <div className="text-base font-black text-white">S/ 6.50</div>
                      </div>

                      <div className="flex gap-1.5">
                        <button
                          type="button"
                          className="rounded-xl bg-[#6D28D9] hover:bg-[#5B21B6] px-3.5 py-1.5 text-xs font-bold text-white transition-colors"
                        >
                          Aceptar
                        </button>
                      </div>
                    </div>
                  </div>

                  <p className="mt-4 flex items-center justify-center gap-1.5 text-center text-[11px] text-zinc-400">
                    <Sparkles className="h-3 w-3 text-[#FACC15]" />
                    <span>Elige al conductor que más te convenga</span>
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* ===================== BANNER DE LANZAMIENTO OFICIAL ===================== */}
          <div className="mt-16 sm:mt-20">
            <div className="relative overflow-hidden rounded-3xl border border-[#FACC15]/30 bg-[#150E2A] shadow-2xl shadow-[#6D28D9]/25">
              <img
                src="/banner-lanzamiento.jpg"
                alt="Banner de lanzamiento oficial de Haku Ride en Huancavelica"
                className="w-full h-auto object-cover block"
              />
              <div className="flex flex-col sm:flex-row items-center justify-between gap-3 border-t border-[#6D28D9]/30 bg-[#120B24]/95 px-6 py-4">
                <div className="flex items-center gap-3 text-center sm:text-left">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FACC15]/15 border border-[#FACC15]/40 px-3 py-1 text-[11px] font-bold text-[#FACC15]">
                    <Sparkles className="h-3 w-3" />
                    LANZAMIENTO HVCA
                  </span>
                  <p className="text-xs sm:text-sm font-medium text-zinc-200">
                    Haku Ride llega a Huancavelica con <strong>0% de comisión</strong> inicial para conductores locales.
                  </p>
                </div>
                <a
                  href="#apps"
                  className="shrink-0 inline-flex items-center gap-1.5 rounded-xl bg-[#6D28D9] hover:bg-[#5B21B6] px-4 py-2 text-xs font-bold text-white transition-colors"
                >
                  <span>Unirme ahora</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </a>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ===================== CÓMO FUNCIONA ===================== */}
      <section id="como-funciona" className="py-20 bg-[#120B24]/70 border-y border-[#6D28D9]/20 relative">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-3xl mx-auto mb-16">
            <span className="text-xs font-bold uppercase tracking-wider text-[#FACC15]">
              Facilidad y Transparencia
            </span>
            <h2 className="mt-2 text-3xl sm:text-4xl font-extrabold text-white">
              ¿Cómo funciona Haku Ride?
            </h2>
            <p className="mt-3 text-sm sm:text-base text-zinc-400">
              Un modelo de negociación transparente diseñado para la geografía y el trato cercano de Huancavelica.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            {/* Step 1 */}
            <div className="glass-panel rounded-3xl p-8 relative overflow-hidden group hover:border-[#6D28D9]/50 transition-colors">
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#6D28D9]/20 text-[#FACC15] font-black text-xl mb-6 border border-[#6D28D9]/40 group-hover:scale-110 transition-transform">
                01
              </div>
              <h3 className="text-lg font-bold text-white mb-2">Solicita y pon tu precio</h3>
              <p className="text-xs leading-relaxed text-zinc-400">
                Abre la app, selecciona tu punto de recogida, tu destino en cualquier barrio de Huancavelica y ofrece la tarifa que consideres adecuada.
              </p>
            </div>

            {/* Step 2 */}
            <div className="glass-panel rounded-3xl p-8 relative overflow-hidden group hover:border-[#FACC15]/45 transition-colors">
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#FACC15]/15 text-[#FACC15] font-black text-xl mb-6 border border-[#FACC15]/35 group-hover:scale-110 transition-transform">
                02
              </div>
              <h3 className="text-lg font-bold text-white mb-2">Recibe ofertas al instante</h3>
              <p className="text-xs leading-relaxed text-zinc-400">
                Los conductores locales ven tu pedido en tiempo real. Pueden aceptar tu precio o enviarte una contraoferta. Tú revisas fotos, modelo del auto y calificación.
              </p>
            </div>

            {/* Step 3 */}
            <div className="glass-panel rounded-3xl p-8 relative overflow-hidden group hover:border-[#A78BFA]/50 transition-colors">
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#6D28D9]/20 text-[#C4B5FD] font-black text-xl mb-6 border border-[#6D28D9]/40 group-hover:scale-110 transition-transform">
                03
              </div>
              <h3 className="text-lg font-bold text-white mb-2">Viaja seguro y paga directo</h3>
              <p className="text-xs leading-relaxed text-zinc-400">
                El chofer te recoge en tu ubicación. Al terminar, pagas el precio acordado en efectivo o Yape/Plin. ¡Sin sorpresas ni cobros ocultos!
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* ===================== APPS SELECTOR (PASAJERO / CONDUCTOR) ===================== */}
      <section id="apps" className="py-20 relative">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-10">
            <span className="text-xs font-bold uppercase tracking-wider text-[#FACC15]">
              Dos Aplicaciones, Una Comunidad
            </span>
            <h2 className="mt-2 text-3xl sm:text-4xl font-extrabold text-white">
              Descarga e Inscríbete Hoy Mismo
            </h2>
          </div>

          {/* Tab Selector */}
          <div className="flex justify-center mb-12">
            <div className="inline-flex rounded-2xl bg-[#16102B] p-1.5 border border-[#6D28D9]/30 shadow-xl">
              <button
                onClick={() => setActiveTab('pasajero')}
                className={`flex items-center gap-2 rounded-xl px-6 py-3 text-xs sm:text-sm font-bold transition-all ${
                  activeTab === 'pasajero'
                    ? 'bg-[#6D28D9] text-white shadow-lg shadow-[#6D28D9]/35'
                    : 'text-zinc-400 hover:text-white'
                }`}
              >
                <Smartphone className="h-4 w-4" />
                <span>Soy Pasajero</span>
              </button>
              <button
                onClick={() => setActiveTab('conductor')}
                className={`flex items-center gap-2 rounded-xl px-6 py-3 text-xs sm:text-sm font-bold transition-all ${
                  activeTab === 'conductor'
                    ? 'bg-[#FACC15] text-[#18181B] shadow-lg shadow-[#FACC15]/25'
                    : 'text-zinc-400 hover:text-white'
                }`}
              >
                <Car className="h-4 w-4" />
                <span>Soy Conductor</span>
              </button>
            </div>
          </div>

          {/* Content according to active tab */}
          {activeTab === 'pasajero' ? (
            <div className="glass-panel rounded-3xl p-8 sm:p-12 border border-[#6D28D9]/35 max-w-5xl mx-auto shadow-2xl">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-10 items-center">
                <div>
                  <div className="inline-block rounded-xl bg-[#6D28D9]/20 px-3 py-1 text-xs font-bold text-[#C4B5FD] border border-[#6D28D9]/40 mb-4">
                    App para Pasajeros
                  </div>
                  <h3 className="text-2xl sm:text-3xl font-extrabold text-white mb-4">
                    Viaja cómodo por Huancavelica pagando lo justo
                  </h3>
                  <p className="text-xs sm:text-sm text-zinc-300 leading-relaxed mb-6">
                    Pide tu vehículo en cualquier momento del día o de la noche. Mira cómo tu taxi se acerca en el mapa y viaja tranquilo.
                  </p>

                  <ul className="space-y-3 mb-8 text-xs sm:text-sm text-zinc-300">
                    <li className="flex items-center gap-2.5">
                      <CheckCircle2 className="h-4 w-4 text-[#FACC15] flex-shrink-0" />
                      <span>Elige al conductor por precio, modelo de auto o calificación</span>
                    </li>
                    <li className="flex items-center gap-2.5">
                      <CheckCircle2 className="h-4 w-4 text-[#FACC15] flex-shrink-0" />
                      <span>Paga con efectivo, Yape o Plin sin recargos</span>
                    </li>
                    <li className="flex items-center gap-2.5">
                      <CheckCircle2 className="h-4 w-4 text-[#FACC15] flex-shrink-0" />
                      <span>Comparte tu ruta en tiempo real con familiares</span>
                    </li>
                  </ul>

                  <div className="flex flex-wrap items-center gap-4">
                    <button
                      onClick={() => setModalDescarga('pasajero')}
                      className="flex items-center gap-2.5 rounded-xl bg-[#6D28D9] hover:bg-[#5B21B6] px-6 py-3 text-xs sm:text-sm font-bold text-white shadow-lg shadow-[#6D28D9]/35 transition-all"
                    >
                      <Download className="h-4 w-4" />
                      <span>Descargar APK Pasajero</span>
                    </button>
                    <span className="text-xs text-zinc-400">Android 7.0 o superior</span>
                  </div>
                </div>

                <div className="bg-[#120B24]/90 rounded-2xl p-6 border border-[#6D28D9]/25">
                  <h4 className="text-sm font-bold text-white mb-4 flex items-center gap-2">
                    <Smartphone className="h-4 w-4 text-[#FACC15]" />
                    ¿Cómo registrarse como Pasajero?
                  </h4>
                  <div className="space-y-4 text-xs text-zinc-300">
                    <div className="flex gap-3">
                      <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#6D28D9]/30 text-[#FACC15] font-bold text-xs flex-shrink-0">
                        1
                      </span>
                      <span>Instala la aplicación Haku Ride en tu celular Android.</span>
                    </div>
                    <div className="flex gap-3">
                      <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#6D28D9]/30 text-[#FACC15] font-bold text-xs flex-shrink-0">
                        2
                      </span>
                      <span>Ingresa con Google o correo y verifica tu celular mediante código SMS.</span>
                    </div>
                    <div className="flex gap-3">
                      <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#6D28D9]/30 text-[#FACC15] font-bold text-xs flex-shrink-0">
                        3
                      </span>
                      <span>Coloca tu nombre completo y ¡listo! Ya puedes solicitar viajes en Huancavelica.</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div className="glass-panel rounded-3xl p-8 sm:p-12 border border-[#FACC15]/30 max-w-5xl mx-auto shadow-2xl">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-10 items-center">
                <div>
                  <div className="inline-block rounded-xl bg-[#FACC15]/15 px-3 py-1 text-xs font-bold text-[#FACC15] border border-[#FACC15]/35 mb-4">
                    App para Conductores
                  </div>
                  <h3 className="text-2xl sm:text-3xl font-extrabold text-white mb-4">
                    Maneja a tu propio ritmo y maximiza tus ingresos
                  </h3>
                  <p className="text-xs sm:text-sm text-zinc-300 leading-relaxed mb-6">
                    Sin intermediarios abusivos. Tú decides qué carreras tomar, ves el destino antes de aceptar y puedes negociar el precio con el cliente.
                  </p>

                  <ul className="space-y-3 mb-8 text-xs sm:text-sm text-zinc-300">
                    <li className="flex items-center gap-2.5">
                      <CheckCircle2 className="h-4 w-4 text-[#FACC15] flex-shrink-0" />
                      <span><strong>0% de comisión</strong> durante los primeros meses de lanzamiento</span>
                    </li>
                    <li className="flex items-center gap-2.5">
                      <CheckCircle2 className="h-4 w-4 text-[#FACC15] flex-shrink-0" />
                      <span>Conoce el punto de partida y destino exacto antes de aceptar</span>
                    </li>
                    <li className="flex items-center gap-2.5">
                      <CheckCircle2 className="h-4 w-4 text-[#FACC15] flex-shrink-0" />
                      <span>Cobro directo: dinero al contado o Yape/Plin a tu cuenta</span>
                    </li>
                  </ul>

                  <div className="flex flex-wrap items-center gap-4">
                    <button
                      onClick={() => setModalDescarga('conductor')}
                      className="flex items-center gap-2.5 rounded-xl bg-[#FACC15] hover:bg-[#EAB308] px-6 py-3 text-xs sm:text-sm font-extrabold text-[#18181B] shadow-lg shadow-[#FACC15]/25 transition-all"
                    >
                      <Download className="h-4 w-4" />
                      <span>Descargar APK Conductor</span>
                    </button>
                    <span className="text-xs text-zinc-400">Revisión de documentos en 24h</span>
                  </div>
                </div>

                <div className="bg-[#120B24]/90 rounded-2xl p-6 border border-[#FACC15]/25">
                  <h4 className="text-sm font-bold text-white mb-4 flex items-center gap-2">
                    <ShieldCheck className="h-4 w-4 text-[#FACC15]" />
                    Requisitos para Afiliarte en Huancavelica
                  </h4>
                  <div className="space-y-3 text-xs text-zinc-300">
                    <div className="flex items-center gap-2.5 p-2.5 rounded-lg bg-[#0E0A1A]/80 border border-zinc-800/80">
                      <CheckCircle2 className="h-4 w-4 text-[#FACC15] flex-shrink-0" />
                      <span>DNI vigente (Mayor de 20 años)</span>
                    </div>
                    <div className="flex items-center gap-2.5 p-2.5 rounded-lg bg-[#0E0A1A]/80 border border-zinc-800/80">
                      <CheckCircle2 className="h-4 w-4 text-[#FACC15] flex-shrink-0" />
                      <span>Licencia de Conducir (Brevete A-I o profesional)</span>
                    </div>
                    <div className="flex items-center gap-2.5 p-2.5 rounded-lg bg-[#0E0A1A]/80 border border-zinc-800/80">
                      <CheckCircle2 className="h-4 w-4 text-[#FACC15] flex-shrink-0" />
                      <span>SOAT y Tarjeta de Identificación Vehicular al día</span>
                    </div>
                    <div className="flex items-center gap-2.5 p-2.5 rounded-lg bg-[#0E0A1A]/80 border border-zinc-800/80">
                      <CheckCircle2 className="h-4 w-4 text-[#FACC15] flex-shrink-0" />
                      <span>Auto en buenas condiciones estéticas y mecánicas</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* ===================== RUTAS Y ESTIMADOR INTERACTIVO ===================== */}
      <section id="rutas" className="py-20 bg-[#120B24]/70 border-y border-[#6D28D9]/20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-14">
            <span className="text-xs font-bold uppercase tracking-wider text-[#FACC15]">
              Precios Referenciales
            </span>
            <h2 className="mt-2 text-3xl sm:text-4xl font-extrabold text-white">
              Rutas Populares en Huancavelica
            </h2>
            <p className="mt-2 text-xs sm:text-sm text-zinc-400">
              En Haku Ride tú tienes la última palabra, pero aquí tienes los rangos sugeridos por la comunidad.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center max-w-5xl mx-auto">
            {/* Route selector list */}
            <div className="lg:col-span-7 space-y-3">
              {rutasHVCA.map((r, i) => (
                <button
                  key={i}
                  onClick={() => setSelectedRoute(i)}
                  className={`w-full text-left p-4 rounded-2xl border transition-all ${
                    selectedRoute === i
                      ? 'bg-[#6D28D9]/20 border-[#FACC15]/50 shadow-lg shadow-[#6D28D9]/20'
                      : 'bg-[#16102B]/70 border-zinc-800 hover:border-[#6D28D9]/40'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="flex items-center gap-2 text-xs font-bold text-white">
                        <span>{r.origen}</span>
                        <ArrowRight className="h-3 w-3 text-[#FACC15]" />
                        <span>{r.destino}</span>
                      </div>
                      <p className="text-[11px] text-zinc-400 mt-1">Distancia estimada: {r.distancia}</p>
                    </div>

                    <div className="text-right">
                      <div className="text-xs font-black text-[#FACC15]">{r.estimado}</div>
                      <span className="text-[10px] text-zinc-400">tarifa sugerida</span>
                    </div>
                  </div>
                </button>
              ))}
            </div>

            {/* Selected Route Preview Card */}
            <div className="lg:col-span-5 glass-panel rounded-3xl p-6 border border-[#FACC15]/30 text-center">
              <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-[#6D28D9]/25 text-[#FACC15] border border-[#6D28D9]/40">
                <BadgeDollarSign className="h-6 w-6" />
              </div>
              <h3 className="text-base font-bold text-white">Tarifa Sugerida</h3>
              <p className="text-2xl font-black text-[#FACC15] my-2">
                {rutasHVCA[selectedRoute].estimado}
              </p>
              <p className="text-xs text-zinc-400 mb-6">
                Ruta: {rutasHVCA[selectedRoute].origen} a {rutasHVCA[selectedRoute].destino} ({rutasHVCA[selectedRoute].distancia})
              </p>

              <div className="rounded-xl bg-[#0E0A1A]/90 p-3.5 text-[11px] text-zinc-300 border border-[#6D28D9]/25 text-left space-y-2">
                <p className="flex items-start gap-2">
                  <Info className="h-3.5 w-3.5 text-[#FACC15] shrink-0 mt-0.5" />
                  <span>
                    <strong>Recuerda:</strong> Tarifa base S/ {tarifas.tarifa_base.toFixed(2)} + S/ {tarifas.precio_por_km.toFixed(2)}/km (mínimo S/ {tarifas.tarifa_minima.toFixed(2)}). Los choferes aceptarán o harán una oferta libremente.
                  </span>
                </p>
                <p className="text-[10px] text-[#C4B5FD] font-semibold pl-5">
                  ● Tarifas sincronizadas en tiempo real con la plataforma
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ===================== SEGURIDAD ===================== */}
      <section id="seguridad" className="py-20 relative">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-16">
            <span className="text-xs font-bold uppercase tracking-wider text-[#FACC15]">
              Tranquilidad en Cada Kilómetro
            </span>
            <h2 className="mt-2 text-3xl sm:text-4xl font-extrabold text-white">
              Tu Seguridad es Nuestra Prioridad
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            <div className="glass-panel rounded-3xl p-8 border border-[#6D28D9]/25">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#6D28D9]/20 text-[#FACC15] mb-6 border border-[#6D28D9]/40">
                <ShieldCheck className="h-6 w-6" />
              </div>
              <h3 className="text-base font-bold text-white mb-2">Conductores Filtrados</h3>
              <p className="text-xs text-zinc-400 leading-relaxed">
                Verificación estricta de identidad, antecedentes policiales, vigencia de SOAT y estado técnico del automóvil antes de habilitar la cuenta.
              </p>
            </div>

            <div className="glass-panel rounded-3xl p-8 border border-[#6D28D9]/25">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#FACC15]/15 text-[#FACC15] mb-6 border border-[#FACC15]/30">
                <Share2 className="h-6 w-6" />
              </div>
              <h3 className="text-base font-bold text-white mb-2">Comparte tu Ruta</h3>
              <p className="text-xs text-zinc-400 leading-relaxed">
                Envía un enlace por WhatsApp a tus familiares para que sigan tu recorrido en vivo hasta que llegues sano y salvo a tu destino.
              </p>
            </div>

            <div className="glass-panel rounded-3xl p-8 border border-[#6D28D9]/25">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#6D28D9]/20 text-[#C4B5FD] mb-6 border border-[#6D28D9]/40">
                <Star className="h-6 w-6" />
              </div>
              <h3 className="text-base font-bold text-white mb-2">Sistema de Calificación Mutua</h3>
              <p className="text-xs text-zinc-400 leading-relaxed">
                Pasajeros y conductores se califican al finalizar cada viaje. Mantenemos en la plataforma solo a usuarios con excelente comportamiento.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* ===================== FAQS ===================== */}
      <section id="faqs" className="py-20 bg-[#120B24]/70 border-t border-[#6D28D9]/20">
        <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-14">
            <span className="text-xs font-bold uppercase tracking-wider text-[#FACC15]">
              Resolvemos tus Dudas
            </span>
            <h2 className="mt-2 text-3xl sm:text-4xl font-extrabold text-white">
              Preguntas Frecuentes
            </h2>
          </div>

          <div className="space-y-4">
            {faqs.map((faq, idx) => {
              const isOpen = faqOpen === idx;
              return (
                <div
                  key={idx}
                  className="rounded-2xl bg-[#16102B]/80 border border-[#6D28D9]/25 overflow-hidden transition-colors"
                >
                  <button
                    onClick={() => toggleFaq(idx)}
                    className="flex w-full items-center justify-between p-5 text-left text-sm font-bold text-white hover:text-[#FACC15] transition-colors"
                  >
                    <span>{faq.q}</span>
                    <ChevronDown
                      className={`h-4 w-4 text-zinc-400 transition-transform duration-200 ${
                        isOpen ? 'rotate-180 text-[#FACC15]' : ''
                      }`}
                    />
                  </button>
                  {isOpen && (
                    <div className="px-5 pb-5 pt-1 text-xs leading-relaxed text-zinc-300 border-t border-[#6D28D9]/20">
                      {faq.a}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* ===================== FOOTER ===================== */}
      <footer className="border-t border-[#6D28D9]/25 bg-[#090612] py-12 text-xs text-zinc-400">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-8 pb-10 border-b border-zinc-800/80">
            {/* Col 1 */}
            <div className="md:col-span-2">
              <div className="flex items-center gap-3 mb-3">
                <LogoHakuWeb size={38} className="rounded-xl shadow-md shadow-[#6D28D9]/25" />
                <span className="text-lg font-black text-white">
                  Haku <span className="text-[#FACC15]">Ride</span>
                </span>
              </div>
              <p className="max-w-md text-xs text-zinc-400 leading-relaxed mb-4">
                La plataforma de movilidad urbana hecha a la medida de Huancavelica.
                Conectamos de forma transparente a pasajeros y choferes para viajes más seguros, rápidos y económicos.
              </p>
              <p className="flex items-center gap-1.5 text-[11px] text-zinc-400">
                <MapPin className="h-3.5 w-3.5 text-[#FACC15]" />
                <span>Huancavelica, Región Huancavelica, Perú</span>
              </p>
            </div>

            {/* Col 2 */}
            <div>
              <h4 className="text-xs font-bold uppercase tracking-wider text-white mb-3">
                Navegación
              </h4>
              <ul className="space-y-2 text-xs">
                <li>
                  <a href="#como-funciona" className="hover:text-[#FACC15] transition-colors">
                    Cómo Funciona
                  </a>
                </li>
                <li>
                  <a href="#apps" className="hover:text-[#FACC15] transition-colors">
                    Descargar App Pasajero
                  </a>
                </li>
                <li>
                  <a href="#apps" className="hover:text-[#FACC15] transition-colors">
                    Registrarse como Conductor
                  </a>
                </li>
                <li>
                  <a href="#rutas" className="hover:text-[#FACC15] transition-colors">
                    Rutas y Tarifas Sugeridas
                  </a>
                </li>
                <li>
                  <a href="#faqs" className="hover:text-[#FACC15] transition-colors">
                    Preguntas Frecuentes
                  </a>
                </li>
              </ul>
            </div>

            {/* Col 3 */}
            <div>
              <h4 className="text-xs font-bold uppercase tracking-wider text-white mb-3">
                Administración
              </h4>
              <p className="text-[11px] text-zinc-400 mb-3">
                Acceso para el equipo de supervisión y soporte operativo.
              </p>
              <Link
                href="/admin/login"
                className="inline-flex items-center gap-2 rounded-xl bg-[#16102B] hover:bg-[#1E163A] border border-[#6D28D9]/40 px-3.5 py-2 text-xs font-semibold text-[#FACC15] hover:text-amber-300 transition-colors"
              >
                <Lock className="h-3.5 w-3.5" />
                <span>Iniciar Sesión en /admin</span>
              </Link>
            </div>
          </div>

          <div className="pt-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-center sm:text-left text-[11px] text-zinc-400">
            <p>© {new Date().getFullYear()} Haku Ride. Todos los derechos reservados.</p>
            <div className="flex flex-wrap items-center justify-center gap-4">
              <Link href="/privacidad" className="hover:text-[#FACC15] transition-colors">
                Política de Privacidad
              </Link>
              <Link href="/terminos" className="hover:text-[#FACC15] transition-colors">
                Términos y Condiciones
              </Link>
              <Link href="/eliminar-cuenta" className="hover:text-[#FACC15] transition-colors">
                Eliminar cuenta
              </Link>
            </div>
            <p>Movilidad moderna hecha para Huancavelica, Perú</p>
          </div>
        </div>
      </footer>

      {/* ===================== MODAL DESCARGA APK ===================== */}
      {modalDescarga && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
          <div className="w-full max-w-md rounded-3xl bg-[#140E26] border border-[#6D28D9]/40 p-6 shadow-2xl text-zinc-100">
            <div className="flex items-center justify-between pb-4 border-b border-zinc-800">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#6D28D9]/25 text-[#FACC15] border border-[#6D28D9]/45">
                  {modalDescarga === 'pasajero' ? (
                    <Smartphone className="h-5 w-5" />
                  ) : (
                    <Car className="h-5 w-5" />
                  )}
                </div>
                <div>
                  <h3 className="text-base font-bold text-white">
                    {modalDescarga === 'pasajero'
                      ? 'Haku Ride Pasajero'
                      : 'Haku Ride Conductor'}
                  </h3>
                  <p className="text-[11px] text-zinc-400">
                    Versión 1.0.0 · Android 7.0 o superior
                  </p>
                </div>
              </div>
              <button
                onClick={() => setModalDescarga(null)}
                className="rounded-lg p-1.5 text-zinc-400 hover:text-white hover:bg-zinc-800"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-4 space-y-4 text-xs text-zinc-300">
              <div className="rounded-2xl bg-[#0E0A1A]/90 border border-zinc-800 p-4 space-y-2">
                <p className="font-semibold text-white">
                  Pasos para instalar y comenzar:
                </p>
                <ol className="list-decimal list-inside space-y-1.5 text-zinc-400">
                  <li>Descarga el instalador oficial APK en tu teléfono Android.</li>
                  <li>
                    Si tu dispositivo lo solicita, habilita{' '}
                    <span className="text-zinc-200">Orígenes desconocidos</span> para tu navegador.
                  </li>
                  <li>
                    Inicia sesión con Google o correo y verifica tu celular mediante{' '}
                    <span className="text-[#FACC15] font-semibold">código SMS OTP</span>.
                  </li>
                  {modalDescarga === 'conductor' && (
                    <li>
                      Completa tu vehículo, DNI, Licencia y SOAT en la pestaña{' '}
                      <span className="text-[#FACC15] font-semibold">Mi Perfil</span>.
                    </li>
                  )}
                </ol>
              </div>

              {(modalDescarga === 'pasajero' ? apkUrlPasajero : apkUrlConductor) ? (
                <a
                  href={modalDescarga === 'pasajero' ? apkUrlPasajero : apkUrlConductor}
                  target="_blank"
                  rel="noreferrer"
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#6D28D9] hover:bg-[#5B21B6] px-5 py-3 text-sm font-bold text-white shadow-lg shadow-[#6D28D9]/35 transition-all"
                >
                  <Download className="h-4 w-4" />
                  <span>Descargar APK Oficial</span>
                  <ExternalLink className="h-4 w-4" />
                </a>
              ) : (
                <div className="rounded-2xl bg-[#6D28D9]/15 border border-[#6D28D9]/35 p-3.5 text-center space-y-1">
                  <p className="font-bold text-[#FACC15]">
                    Distribución Directa &amp; Google Play Store
                  </p>
                  <p className="text-[11px] text-zinc-300">
                    La compilación pública se habilitará en breve mediante enlace APK directo y Google Play.
                  </p>
                </div>
              )}

              <button
                onClick={() => setModalDescarga(null)}
                className="w-full rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 py-2.5 text-xs font-semibold text-zinc-300"
              >
                Cerrar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
