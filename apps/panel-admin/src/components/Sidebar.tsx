'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { collection, onSnapshot, query, where } from 'firebase/firestore';
import {
  LayoutDashboard,
  Users,
  Car,
  BadgeDollarSign,
  Settings,
  LogOut,
  Radio,
  ShieldAlert,
  ShieldCheck,
  Wallet,
} from 'lucide-react';

import { db } from '../lib/firebase';
import { useAuth } from '../lib/authContext';
import { LogoHakuWeb } from './LogoHakuWeb';

export function Sidebar() {
  const pathname = usePathname();
  const { user, profile, logout } = useAuth();
  const [sosActivas, setSosActivas] = useState(0);
  const [recargasPendientes, setRecargasPendientes] = useState(0);

  useEffect(() => {
    const qSos = query(
      collection(db, 'alertas_sos'),
      where('estado', '==', 'activa'),
    );
    const unsubSos = onSnapshot(
      qSos,
      (snap) => setSosActivas(snap.size),
      () => undefined,
    );

    const qRec = query(
      collection(db, 'solicitudes_recarga'),
      where('estado', '==', 'pendiente'),
    );
    const unsubRec = onSnapshot(
      qRec,
      (snap) => setRecargasPendientes(snap.size),
      () => undefined,
    );

    return () => {
      unsubSos();
      unsubRec();
    };
  }, []);

  const navItems = [
    { href: '/admin', label: 'Panel General', icon: LayoutDashboard, badge: 0, badgeTipo: 'alerta' as const },
    { href: '/admin/usuarios', label: 'Usuarios y Perfiles', icon: Users, badge: 0, badgeTipo: 'alerta' as const },
    { href: '/admin/viajes', label: 'Viajes en Vivo', icon: Car, badge: 0, badgeTipo: 'alerta' as const },
    { href: '/admin/ofertas', label: 'Ofertas Conductores', icon: BadgeDollarSign, badge: 0, badgeTipo: 'alerta' as const },
    { href: '/admin/recargas', label: 'Recargas Yape/Plin', icon: Wallet, badge: recargasPendientes, badgeTipo: 'acento' as const },
    { href: '/admin/sos', label: 'Emergencias SOS', icon: ShieldAlert, badge: sosActivas, badgeTipo: 'alerta' as const },
    { href: '/admin/configuracion', label: 'Configuración', icon: Settings, badge: 0, badgeTipo: 'alerta' as const },
  ];

  return (
    <aside className="fixed left-0 top-0 bottom-0 z-40 flex w-72 flex-col justify-between border-r border-violet-500/20 bg-[#120726]/95 backdrop-blur-xl">
      {/* Brand header */}
      <div className="p-6">
        <div className="flex items-center gap-3">
          <LogoHakuWeb size={44} className="shadow-lg shadow-[#6D28D9]/30" />
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-lg font-extrabold tracking-tight text-white">
                Haku <span className="text-[#FACC15]">Ride</span>
              </h1>
              <span className="rounded bg-[#6D28D9]/25 px-1.5 py-0.5 text-[10px] font-bold text-[#FACC15] border border-[#FACC15]/30">
                ADMIN
              </span>
            </div>
            <p className="text-xs text-violet-200/70">Consola de Control</p>
          </div>
        </div>

        {/* Realtime Status Indicator */}
        <div className="mt-5 flex items-center justify-between rounded-xl bg-violet-950/50 px-3.5 py-2.5 border border-violet-500/20">
          <div className="flex items-center gap-2">
            <Radio className="h-4 w-4 text-[#FACC15] animate-pulse" />
            <span className="text-xs font-medium text-violet-100">Firebase Firestore</span>
          </div>
          <span className="h-2 w-2 rounded-full bg-[#FACC15]" />
        </div>
      </div>

      {/* Navigation Links */}
      <nav className="flex-1 space-y-1.5 px-4 py-2">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = pathname === item.href;

          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex items-center gap-3.5 rounded-xl px-4 py-3 text-sm font-medium transition-all duration-200 ${
                isActive
                  ? 'bg-[#6D28D9]/30 text-[#FACC15] border border-[#FACC15]/30 shadow-sm'
                  : 'text-gray-300/80 hover:bg-violet-950/60 hover:text-white'
              }`}
            >
              <Icon
                className={`h-5 w-5 transition-transform duration-200 ${
                  isActive
                    ? 'text-[#FACC15] scale-110'
                    : item.badge > 0
                      ? 'text-rose-400 animate-pulse'
                      : 'text-violet-300/60'
                }`}
              />
              <span className="flex-1">{item.label}</span>
              {item.badge > 0 ? (
                <span
                  className={`rounded-full px-2 py-0.5 text-[10px] font-black ${
                    item.badgeTipo === 'acento'
                      ? 'bg-[#FACC15] text-[#18181B]'
                      : 'bg-rose-600 text-white animate-pulse'
                  }`}
                >
                  {item.badge}
                </span>
              ) : null}
            </Link>
          );
        })}
      </nav>

      {/* User profile & Logout */}
      <div className="border-t border-gray-800/80 p-4">
        <div className="mb-3 flex items-center gap-3 rounded-xl bg-gray-900/60 p-3 border border-gray-800">
          {user?.photoURL ? (
            <img
              src={user.photoURL}
              alt="Avatar"
              className="h-10 w-10 rounded-full object-cover border border-[#FACC15]/50"
            />
          ) : (
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#6D28D9]/30 text-[#FACC15] border border-[#FACC15]/40 font-bold text-sm">
              {(profile?.nombre || user?.email || 'A').slice(0, 2).toUpperCase()}
            </div>
          )}

          <div className="flex-1 min-w-0">
            <p className="truncate text-sm font-semibold text-white">
              {profile?.nombre || user?.displayName || 'Administrador'}
            </p>
            <p className="truncate text-xs text-gray-400">
              {user?.email || 'admin@hakuride.pe'}
            </p>
          </div>

          <ShieldCheck className="h-4 w-4 text-[#FACC15] flex-shrink-0" />
        </div>

        <button
          onClick={() => void logout()}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-gray-900/60 hover:bg-rose-500/15 py-2.5 text-xs font-semibold text-gray-400 hover:text-rose-400 border border-gray-800 hover:border-rose-500/30 transition-all duration-200"
        >
          <LogOut className="h-4 w-4" />
          Cerrar Sesión
        </button>
      </div>
    </aside>
  );
}
