'use client';

import React, { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Loader2, ShieldAlert, LogOut } from 'lucide-react';

import { useAuth } from '../lib/authContext';
import { LogoHakuWeb } from './LogoHakuWeb';
import { Sidebar } from './Sidebar';

export function AuthGuard({ children }: { children: React.ReactNode }) {
  const { user, profile, isAdmin, loading, logout } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!loading && !user) {
      router.replace('/admin/login');
    }
  }, [user, loading, router]);

  if (loading) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#091A15] text-white">
        <div className="relative mb-4 flex items-center justify-center">
          <LogoHakuWeb size={64} variant="inti" className="shadow-xl shadow-[#FFB800]/20 rounded-2xl" />
          <Loader2 className="absolute -bottom-2 -right-2 h-6 w-6 animate-spin text-[#00C2A8]" />
        </div>
        <p className="text-sm font-medium text-gray-300 animate-pulse">
          Verificando credenciales de Haku Ride...
        </p>
      </div>
    );
  }

  if (!user) {
    return null;
  }

  // Si está autenticado en Firebase pero no tiene rol de administrador
  if (!isAdmin) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#091A15] px-4 text-center">
        <div className="glass-panel w-full max-w-md rounded-3xl p-8 border border-rose-500/30 shadow-2xl">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-rose-500/15 text-rose-400 border border-rose-500/30">
            <ShieldAlert className="h-7 w-7" />
          </div>
          <h2 className="text-xl font-bold text-white">Acceso Restringido (403)</h2>
          <p className="mt-2 text-xs text-gray-300">
            La cuenta <span className="font-semibold text-white">{user.email}</span> no cuenta con privilegios de Administrador para gestionar Haku Ride.
          </p>

          <button
            onClick={() => void logout()}
            className="mt-6 flex w-full items-center justify-center gap-2 rounded-xl bg-gray-900 hover:bg-rose-500/20 py-2.5 text-xs font-bold text-gray-300 hover:text-rose-400 border border-gray-800 hover:border-rose-500/30 transition-colors"
          >
            <LogOut className="h-4 w-4" />
            Cerrar Sesión y Volver
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#091A15] text-[#F7F8FA] flex">
      <Sidebar />
      <main className="ml-72 flex-1 p-8 overflow-y-auto min-h-screen">
        <div className="mx-auto max-w-7xl">{children}</div>
      </main>
    </div>
  );
}
