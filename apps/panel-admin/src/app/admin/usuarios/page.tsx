'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
  collection,
  doc,
  getDocs,
  onSnapshot,
  runTransaction,
  updateDoc,
} from 'firebase/firestore';
import {
  Camera,
  Car,
  Edit2,
  Filter,
  Phone,
  PlusCircle,
  Save,
  Search,
  ShieldCheck,
  Star,
  Users,
  Wallet,
  X,
} from 'lucide-react';

import { db } from '@/lib/firebase';
import {
  tieneRol,
  type DocumentoKycFoto,
  type EstadoDocumentosConductor,
  type MetodoPago,
  type Profile,
  type UserRole,
} from '@/lib/types';
import { useRealtimeSync } from '@/lib/useRealtimeSync';
import { AuthGuard } from '@/components/AuthGuard';
import { Header } from '@/components/Header';
import { StatusBadge } from '@/components/StatusBadge';

export default function UsuariosPage() {
  const [usuarios, setUsuarios] = useState<Profile[]>([]);
  const [busqueda, setBusqueda] = useState('');
  const [filtroRol, setFiltroRol] = useState<string>('todos');
  const [filtroConexion, setFiltroConexion] = useState<string>('todos');
  const [cargando, setCargando] = useState(true);

  // Modal para edición rápida de usuario
  const [usuarioEditar, setUsuarioEditar] = useState<Profile | null>(null);
  const [editNombre, setEditNombre] = useState('');
  const [editTelefono, setEditTelefono] = useState('');
  const [editTelefonoVerificado, setEditTelefonoVerificado] = useState(false);
  const [editVehiculo, setEditVehiculo] = useState('');
  const [editRol, setEditRol] = useState<UserRole>('pasajero');
  const [editEsConductor, setEditEsConductor] = useState(false);
  const [editDni, setEditDni] = useState('');
  const [editLicencia, setEditLicencia] = useState('');
  const [editSoat, setEditSoat] = useState('');
  const [editEstadoDocs, setEditEstadoDocs] =
    useState<EstadoDocumentosConductor>('pendiente');
  const [guardando, setGuardando] = useState(false);

  // Evidencia fotográfica KYC del conductor en edición + lightbox
  const [fotosKycEditar, setFotosKycEditar] = useState<DocumentoKycFoto[]>([]);
  const [fotoLightbox, setFotoLightbox] = useState<DocumentoKycFoto | null>(null);

  // Modal de recarga de billetera de comisiones
  const [conductorRecarga, setConductorRecarga] = useState<Profile | null>(null);
  const [montoRecarga, setMontoRecarga] = useState('20');
  const [metodoRecarga, setMetodoRecarga] = useState<MetodoPago>('yape');
  const [notaRecarga, setNotaRecarga] = useState('');
  const [procesandoRecarga, setProcesandoRecarga] = useState(false);

  const aplicarPerfiles = useCallback((docs: Profile[]) => {
    setUsuarios(docs);
    setUsuarioEditar((actual) => {
      if (!actual) return null;
      return docs.find((d) => d.id === actual.id) ?? actual;
    });
    setCargando(false);
  }, []);

  const refrescarSilencioso = useCallback(async () => {
    const snap = await getDocs(collection(db, 'perfiles'));
    const docs: Profile[] = [];
    snap.forEach((d) => docs.push({ id: d.id, ...d.data() } as Profile));
    aplicarPerfiles(docs);
  }, [aplicarPerfiles]);

  useRealtimeSync(refrescarSilencioso);

  useEffect(() => {
    const unsub = onSnapshot(collection(db, 'perfiles'), (snap) => {
      const docs: Profile[] = [];
      snap.forEach((d) => docs.push({ id: d.id, ...d.data() } as Profile));
      aplicarPerfiles(docs);
    });

    return () => unsub();
  }, [aplicarPerfiles]);

  useEffect(() => {
    if (!usuarioEditar?.id) {
      setFotosKycEditar([]);
      return;
    }
    const colRef = collection(db, 'perfiles', usuarioEditar.id, 'documentos_kyc');
    return onSnapshot(colRef, (snap) => {
      const lista: DocumentoKycFoto[] = [];
      snap.forEach((d) => lista.push(d.data() as DocumentoKycFoto));
      setFotosKycEditar(lista);
    });
  }, [usuarioEditar?.id]);

  async function confirmarRecargaBilletera(e: React.FormEvent) {
    e.preventDefault();
    if (!conductorRecarga) return;
    const montoNum = parseFloat(montoRecarga.replace(',', '.'));
    if (!Number.isFinite(montoNum) || montoNum <= 0) {
      alert('Ingresa un monto de recarga válido mayor a 0.');
      return;
    }

    setProcesandoRecarga(true);
    try {
      const perfilRef = doc(db, 'perfiles', conductorRecarga.id);
      const movRef = doc(collection(db, 'movimientos_billetera'));
      const ahora = new Date().toISOString();

      await runTransaction(db, async (tx) => {
        const snap = await tx.get(perfilRef);
        if (!snap.exists()) throw new Error('Perfil de conductor no encontrado.');
        const actual = snap.data() as Profile;
        const saldoPrevio =
          typeof actual.saldo_comisiones === 'number'
            ? actual.saldo_comisiones
            : 0;
        const saldoNuevo = Math.round((saldoPrevio + montoNum) * 100) / 100;

        tx.update(perfilRef, {
          saldo_comisiones: saldoNuevo,
          updated_at: ahora,
        });

        tx.set(movRef, {
          conductor_id: conductorRecarga.id,
          tipo: 'recarga',
          monto: Math.round(montoNum * 100) / 100,
          saldo_resultante: saldoNuevo,
          solicitud_id: null,
          descripcion:
            notaRecarga.trim() ||
            `Recarga de billetera vía ${metodoRecarga.toUpperCase()}`,
          metodo_recarga: metodoRecarga,
          registrado_por: 'admin',
          created_at: ahora,
        });
      });

      setConductorRecarga(null);
      setMontoRecarga('20');
      setNotaRecarga('');
    } catch (err: any) {
      alert('Error al registrar recarga: ' + err.message);
    } finally {
      setProcesandoRecarga(false);
    }
  }

  function abrirEdicion(u: Profile) {
    setUsuarioEditar(u);
    setEditNombre(u.nombre);
    setEditTelefono(u.telefono);
    setEditTelefonoVerificado(Boolean(u.telefono_verificado));
    setEditVehiculo(u.vehiculo || '');
    setEditRol(u.rol);
    setEditEsConductor(tieneRol(u, 'conductor'));
    setEditDni(u.dni_conductor || '');
    setEditLicencia(u.licencia_conductor || '');
    setEditSoat(u.soat_conductor || '');
    setEditEstadoDocs(u.estado_documentos || 'pendiente');
  }

  async function guardarEdicion(e: React.FormEvent) {
    e.preventDefault();
    if (!usuarioEditar) return;
    setGuardando(true);
    try {
      const habilitadoConductor = editRol === 'conductor' || editEsConductor;
      const rolesActualizados: UserRole[] =
        editRol === 'admin'
          ? habilitadoConductor
            ? ['pasajero', 'conductor']
            : ['pasajero']
          : habilitadoConductor
            ? ['pasajero', 'conductor']
            : ['pasajero'];

      const payload: Record<string, unknown> = {
        nombre: editNombre.trim(),
        telefono: editTelefono.trim(),
        telefono_verificado: editTelefonoVerificado,
        vehiculo: editVehiculo.trim() || null,
        rol: editRol,
        roles: rolesActualizados,
        updated_at: new Date().toISOString(),
      };

      if (habilitadoConductor) {
        payload.dni_conductor = editDni.trim() || null;
        payload.licencia_conductor = editLicencia.trim() || null;
        payload.soat_conductor = editSoat.trim() || null;
        payload.estado_documentos = editEstadoDocs;
      }

      await updateDoc(doc(db, 'perfiles', usuarioEditar.id), payload);
      setUsuarioEditar(null);
    } catch (err: any) {
      alert('Error al actualizar usuario: ' + err.message);
    } finally {
      setGuardando(false);
    }
  }

  async function toggleConexion(u: Profile) {
    try {
      await updateDoc(doc(db, 'perfiles', u.id), {
        esta_conectado: !u.esta_conectado,
        updated_at: new Date().toISOString(),
      });
    } catch (err: any) {
      alert('Error: ' + err.message);
    }
  }

  const usuariosFiltrados = usuarios.filter((u) => {
    const term = busqueda.trim().toLowerCase();
    const matchBusqueda =
      !term ||
      u.nombre.toLowerCase().includes(term) ||
      u.telefono.includes(term) ||
      (u.vehiculo && u.vehiculo.toLowerCase().includes(term)) ||
      (u.dni_conductor && u.dni_conductor.includes(term)) ||
      u.id.toLowerCase().includes(term);

    const matchRol =
      filtroRol === 'todos' || tieneRol(u, filtroRol as UserRole);
    const matchConexion =
      filtroConexion === 'todos' ||
      (filtroConexion === 'online' && u.esta_conectado) ||
      (filtroConexion === 'offline' && !u.esta_conectado);

    return matchBusqueda && matchRol && matchConexion;
  });

  return (
    <AuthGuard>
      <Header
        title="Usuarios y Perfiles"
        subtitle="Administra pasajeros, conductores registrados y personal administrativo"
      />

      {/* Barra de Filtros y Búsqueda */}
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between glass-panel p-4 rounded-2xl">
        <div className="relative flex-1 max-w-md">
          <Search className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-gray-500" />
          <input
            type="text"
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            placeholder="Buscar por nombre, teléfono, DNI, auto o ID..."
            className="w-full rounded-xl bg-gray-900/80 border border-gray-800 pl-10 pr-4 py-2 text-xs text-white placeholder-gray-500 focus:border-emerald-500 focus:outline-none focus:ring-1 focus:ring-emerald-500"
          />
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1.5 bg-gray-900/80 border border-gray-800 rounded-xl px-3 py-1.5">
            <Filter className="h-3.5 w-3.5 text-gray-400" />
            <select
              value={filtroRol}
              onChange={(e) => setFiltroRol(e.target.value)}
              className="bg-transparent text-xs text-gray-200 focus:outline-none cursor-pointer"
            >
              <option value="todos" className="bg-gray-900">Todos los roles</option>
              <option value="pasajero" className="bg-gray-900">Pasajeros</option>
              <option value="conductor" className="bg-gray-900">Conductores</option>
              <option value="admin" className="bg-gray-900">Administradores</option>
            </select>
          </div>

          <div className="flex items-center gap-1.5 bg-gray-900/80 border border-gray-800 rounded-xl px-3 py-1.5">
            <select
              value={filtroConexion}
              onChange={(e) => setFiltroConexion(e.target.value)}
              className="bg-transparent text-xs text-gray-200 focus:outline-none cursor-pointer"
            >
              <option value="todos" className="bg-gray-900">Todos los estados</option>
              <option value="online" className="bg-gray-900">En línea</option>
              <option value="offline" className="bg-gray-900">Desconectados</option>
            </select>
          </div>
        </div>
      </div>

      {/* Tabla de Usuarios */}
      <div className="glass-panel rounded-2xl overflow-hidden p-1">
        {cargando ? (
          <div className="py-16 text-center text-xs text-gray-400 animate-pulse">
            Cargando base de datos de usuarios...
          </div>
        ) : usuariosFiltrados.length === 0 ? (
          <div className="py-16 text-center">
            <Users className="mx-auto h-10 w-10 text-gray-600 mb-2" />
            <p className="text-sm font-semibold text-gray-300">
              No se encontraron usuarios
            </p>
            <p className="text-xs text-gray-500 mt-1">
              Prueba cambiando los filtros o el término de búsqueda
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-gray-800 bg-gray-900/40 text-gray-400 font-semibold uppercase tracking-wider text-[11px]">
                  <th className="py-3.5 pl-4">Usuario</th>
                  <th className="py-3.5">Rol</th>
                  <th className="py-3.5">Contacto</th>
                  <th className="py-3.5">Vehículo / KYC</th>
                  <th className="py-3.5">Calificación</th>
                  <th className="py-3.5">Conexión</th>
                  <th className="py-3.5 text-right pr-4">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-800/60">
                {usuariosFiltrados.map((u) => (
                  <tr
                    key={u.id}
                    className="hover:bg-gray-800/30 transition-colors duration-150"
                  >
                    <td className="py-4 pl-4">
                      <div className="flex items-center gap-3">
                        <div className="flex h-9 w-9 items-center justify-center rounded-full bg-emerald-500/10 text-emerald-400 font-bold border border-emerald-500/30">
                          {u.nombre.slice(0, 2).toUpperCase()}
                        </div>
                        <div>
                          <p className="font-semibold text-white">{u.nombre}</p>
                          <p className="text-[10px] text-gray-400 font-mono">
                            ID: {u.id.slice(0, 10)}...
                          </p>
                        </div>
                      </div>
                    </td>

                    <td className="py-4">
                      <div className="flex flex-wrap items-center gap-1">
                        {u.rol === 'admin' ? <StatusBadge role="admin" /> : null}
                        {tieneRol(u, 'conductor') ? <StatusBadge role="conductor" /> : null}
                        {tieneRol(u, 'pasajero') ? <StatusBadge role="pasajero" /> : null}
                      </div>
                    </td>

                    <td className="py-4 text-gray-300">
                      <div className="flex items-center gap-1.5">
                        <Phone className="h-3.5 w-3.5 text-gray-400" />
                        <span>{u.telefono || 'Sin teléfono'}</span>
                        {u.telefono_verificado ? (
                          <span title="Teléfono verificado">
                            <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" />
                          </span>
                        ) : null}
                      </div>
                    </td>

                    <td className="py-4">
                      {tieneRol(u, 'conductor') ? (
                        <div>
                          {u.vehiculo ? (
                            <div className="flex items-center gap-1.5 text-gray-300 font-medium">
                              <Car className="h-3.5 w-3.5 text-blue-400" />
                              <span>{u.vehiculo}</span>
                            </div>
                          ) : (
                            <span className="text-gray-400 italic">Sin vehículo</span>
                          )}
                          <p className="text-[10px] text-gray-400 mt-0.5 flex flex-wrap items-center gap-1">
                            {u.dni_conductor ? (
                              <span>
                                DNI: {u.dni_conductor} · Lic: {u.licencia_conductor || '—'} ·
                              </span>
                            ) : null}
                            <span
                              className={`uppercase font-semibold px-1.5 py-0.5 rounded ${
                                u.estado_documentos === 'aprobado'
                                  ? 'bg-emerald-500/15 text-emerald-400'
                                  : u.estado_documentos === 'en_revision'
                                    ? 'bg-blue-500/15 text-blue-300'
                                    : u.estado_documentos === 'rechazado'
                                      ? 'bg-rose-500/15 text-rose-400'
                                      : 'bg-amber-500/15 text-amber-300'
                              }`}
                            >
                              KYC: {u.estado_documentos || 'pendiente'}
                            </span>
                          </p>
                        </div>
                      ) : u.vehiculo ? (
                        <div className="flex items-center gap-1.5 text-gray-300 font-medium">
                          <Car className="h-3.5 w-3.5 text-blue-400" />
                          <span>{u.vehiculo}</span>
                        </div>
                      ) : (
                        <span className="text-gray-400 italic">N/A</span>
                      )}
                    </td>

                    <td className="py-4">
                      <div className="flex items-center gap-1 text-amber-400 font-semibold">
                        <Star className="h-3.5 w-3.5 fill-current" />
                        <span>{u.calificacion_promedio.toFixed(1)}</span>
                      </div>
                      {tieneRol(u, 'conductor') ? (
                        <div className="mt-1 flex items-center gap-1 text-[11px] font-bold">
                          <Wallet className="h-3 w-3 text-violet-300" />
                          <span
                            className={
                              (u.saldo_comisiones ?? 0) < 0
                                ? 'text-rose-400'
                                : 'text-emerald-400'
                            }
                          >
                            S/ {(u.saldo_comisiones ?? 0).toFixed(2)}
                          </span>
                        </div>
                      ) : null}
                    </td>

                    <td className="py-4">
                      <button
                        onClick={() => void toggleConexion(u)}
                        title="Hacer clic para alternar conexión"
                        className="transition-transform active:scale-95"
                      >
                        <StatusBadge isOnline={u.esta_conectado} />
                      </button>
                    </td>

                    <td className="py-4 text-right pr-4">
                      <div className="flex items-center justify-end gap-1">
                        {tieneRol(u, 'conductor') ? (
                          <button
                            onClick={() => setConductorRecarga(u)}
                            className="rounded-lg p-2 text-violet-300 hover:bg-violet-500/20 hover:text-violet-200 transition-colors"
                            title="Recargar Billetera de Comisiones"
                          >
                            <PlusCircle className="h-4 w-4" />
                          </button>
                        ) : null}
                        <button
                          onClick={() => abrirEdicion(u)}
                          className="rounded-lg p-2 text-gray-400 hover:bg-emerald-500/20 hover:text-emerald-400 transition-colors"
                          title="Editar Usuario"
                        >
                          <Edit2 className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Modal de Edición Rápida */}
      {usuarioEditar && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4 overflow-y-auto">
          <div className="glass-panel w-full max-w-lg rounded-3xl p-6 shadow-2xl border border-gray-700 my-auto">
            <div className="flex items-center justify-between pb-4 border-b border-gray-800">
              <div className="flex items-center gap-3">
                <h3 className="text-lg font-bold text-white flex items-center gap-2">
                  <Edit2 className="h-5 w-5 text-emerald-400" />
                  Editar Perfil de Usuario
                </h3>
                <StatusBadge isOnline={usuarioEditar.esta_conectado} />
              </div>
              <button
                onClick={() => setUsuarioEditar(null)}
                className="rounded-lg p-1.5 text-gray-400 hover:text-white hover:bg-gray-800"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={(e) => void guardarEdicion(e)} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-gray-400 mb-1">
                  Nombre Completo
                </label>
                <input
                  type="text"
                  value={editNombre}
                  onChange={(e) => setEditNombre(e.target.value)}
                  required
                  className="w-full rounded-xl bg-gray-900 border border-gray-800 px-3.5 py-2 text-sm text-white focus:border-emerald-500 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-end">
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-gray-400 mb-1">
                    Teléfono
                  </label>
                  <input
                    type="text"
                    value={editTelefono}
                    onChange={(e) => setEditTelefono(e.target.value)}
                    className="w-full rounded-xl bg-gray-900 border border-gray-800 px-3.5 py-2 text-sm text-white focus:border-emerald-500 focus:outline-none"
                  />
                </div>

                <label className="flex items-center gap-2.5 rounded-xl bg-gray-900 border border-gray-800 px-3.5 py-2.5 text-xs font-medium text-gray-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={editTelefonoVerificado}
                    onChange={(e) => setEditTelefonoVerificado(e.target.checked)}
                    className="h-4 w-4 accent-emerald-500 rounded"
                  />
                  <span>Teléfono Verificado</span>
                </label>
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-gray-400 mb-1">
                  Rol Principal en la Plataforma
                </label>
                <select
                  value={editRol}
                  onChange={(e) => {
                    const nuevoRol = e.target.value as UserRole;
                    setEditRol(nuevoRol);
                    if (nuevoRol === 'conductor') setEditEsConductor(true);
                  }}
                  className="w-full rounded-xl bg-gray-900 border border-gray-800 px-3.5 py-2 text-sm text-white focus:border-emerald-500 focus:outline-none"
                >
                  <option value="pasajero">Pasajero</option>
                  <option value="conductor">Conductor</option>
                  <option value="admin">Administrador (Acceso al Panel)</option>
                </select>

                {editRol !== 'conductor' && (
                  <label className="mt-2.5 flex items-center gap-2.5 rounded-xl bg-gray-900/70 border border-gray-800 px-3.5 py-2 text-xs font-medium text-gray-200 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={editEsConductor}
                      onChange={(e) => setEditEsConductor(e.target.checked)}
                      className="h-4 w-4 accent-emerald-500 rounded"
                    />
                    <span>Habilitado también como Conductor (Cuenta Única Multi-Rol)</span>
                  </label>
                )}
              </div>

              {(editRol === 'conductor' || editEsConductor) && (
                <div className="space-y-3 rounded-2xl bg-gray-900/60 border border-gray-800 p-4">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-400">
                    Vehículo y Documentación KYC
                  </p>

                  <div>
                    <label className="block text-[11px] font-semibold uppercase tracking-wider text-gray-400 mb-1">
                      Vehículo (Modelo / Placa / Color)
                    </label>
                    <input
                      type="text"
                      value={editVehiculo}
                      onChange={(e) => setEditVehiculo(e.target.value)}
                      placeholder="Toyota Yaris Blanco - ABC-123"
                      className="w-full rounded-xl bg-gray-950 border border-gray-800 px-3.5 py-2 text-sm text-white focus:border-emerald-500 focus:outline-none"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] font-semibold uppercase tracking-wider text-gray-400 mb-1">
                        DNI Conductor
                      </label>
                      <input
                        type="text"
                        value={editDni}
                        onChange={(e) => setEditDni(e.target.value)}
                        placeholder="12345678"
                        className="w-full rounded-xl bg-gray-950 border border-gray-800 px-3.5 py-2 text-xs text-white focus:border-emerald-500 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold uppercase tracking-wider text-gray-400 mb-1">
                        Licencia (Brevete)
                      </label>
                      <input
                        type="text"
                        value={editLicencia}
                        onChange={(e) => setEditLicencia(e.target.value)}
                        placeholder="Q12345678"
                        className="w-full rounded-xl bg-gray-950 border border-gray-800 px-3.5 py-2 text-xs text-white focus:border-emerald-500 focus:outline-none"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] font-semibold uppercase tracking-wider text-gray-400 mb-1">
                        Póliza SOAT
                      </label>
                      <input
                        type="text"
                        value={editSoat}
                        onChange={(e) => setEditSoat(e.target.value)}
                        placeholder="SOAT-2026-001"
                        className="w-full rounded-xl bg-gray-950 border border-gray-800 px-3.5 py-2 text-xs text-white focus:border-emerald-500 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold uppercase tracking-wider text-gray-400 mb-1">
                        Estado Documentos
                      </label>
                      <select
                        value={editEstadoDocs}
                        onChange={(e) =>
                          setEditEstadoDocs(e.target.value as EstadoDocumentosConductor)
                        }
                        className="w-full rounded-xl bg-gray-950 border border-gray-800 px-3.5 py-2 text-xs text-white focus:border-emerald-500 focus:outline-none"
                      >
                        <option value="pendiente">Pendiente</option>
                        <option value="en_revision">En Revisión</option>
                        <option value="aprobado">Aprobado</option>
                        <option value="rechazado">Rechazado</option>
                      </select>
                    </div>
                  </div>

                  {/* Galería de fotos KYC subidas por el conductor */}
                  <div className="pt-2 border-t border-gray-800/80">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-gray-400 mb-2 flex items-center gap-1.5">
                      <Camera className="h-3.5 w-3.5 text-emerald-400" />
                      Evidencia Fotográfica KYC ({fotosKycEditar.length}/5)
                    </p>
                    {fotosKycEditar.length === 0 ? (
                      <p className="text-xs text-gray-500 italic">
                        El conductor aún no ha subido fotografías de sus documentos.
                      </p>
                    ) : (
                      <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
                        {fotosKycEditar.map((foto) => (
                          <button
                            key={foto.tipo}
                            type="button"
                            onClick={() => setFotoLightbox(foto)}
                            className="group relative overflow-hidden rounded-xl border border-gray-700 hover:border-emerald-400 bg-gray-950 aspect-square"
                          >
                            <img
                              src={foto.url}
                              alt={foto.tipo}
                              className="h-full w-full object-cover group-hover:scale-105 transition-transform"
                            />
                            <span className="absolute bottom-0 inset-x-0 bg-black/75 py-0.5 text-[9px] font-bold uppercase text-white text-center">
                              {foto.tipo}
                            </span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}

              <div className="pt-4 flex items-center justify-end gap-3 border-t border-gray-800">
                <button
                  type="button"
                  onClick={() => setUsuarioEditar(null)}
                  className="rounded-xl px-4 py-2 text-xs font-semibold text-gray-400 hover:text-white"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={guardando}
                  className="flex items-center gap-2 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 px-5 py-2 text-xs font-bold text-white shadow-lg shadow-emerald-500/20 hover:from-emerald-600 hover:to-teal-600"
                >
                  <Save className="h-4 w-4" />
                  {guardando ? 'Guardando...' : 'Guardar Cambios'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {/* Modal Lightbox para ampliar foto KYC */}
      {fotoLightbox ? (
        <div
          onClick={() => setFotoLightbox(null)}
          className="fixed inset-0 z-[60] flex items-center justify-center bg-black/85 p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="max-w-2xl w-full rounded-2xl bg-gray-950 border border-gray-700 p-4 space-y-3"
          >
            <div className="flex items-center justify-between">
              <p className="text-sm font-bold uppercase text-white">
                Documento KYC: {fotoLightbox.tipo}
              </p>
              <button
                onClick={() => setFotoLightbox(null)}
                className="rounded-lg p-1 text-gray-400 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <img
              src={fotoLightbox.url}
              alt={fotoLightbox.tipo}
              className="max-h-[70vh] w-full object-contain rounded-xl bg-black"
            />
          </div>
        </div>
      ) : null}

      {/* Modal de Recarga de Billetera de Comisiones */}
      {conductorRecarga ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
          <div className="glass-panel w-full max-w-md rounded-3xl p-6 shadow-2xl border border-gray-700">
            <div className="flex items-center justify-between pb-3 border-b border-gray-800">
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <Wallet className="h-5 w-5 text-violet-400" />
                Recargar Saldo · {conductorRecarga.nombre}
              </h3>
              <button
                onClick={() => setConductorRecarga(null)}
                className="rounded-lg p-1 text-gray-400 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form
              onSubmit={(e) => void confirmarRecargaBilletera(e)}
              className="mt-4 space-y-4"
            >
              <div className="rounded-xl bg-gray-900/70 border border-gray-800 p-3 flex items-center justify-between text-xs">
                <span className="text-gray-400">Saldo actual:</span>
                <span
                  className={`font-extrabold text-sm ${
                    (conductorRecarga.saldo_comisiones ?? 0) < 0
                      ? 'text-rose-400'
                      : 'text-emerald-400'
                  }`}
                >
                  S/ {(conductorRecarga.saldo_comisiones ?? 0).toFixed(2)}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold uppercase text-gray-400 mb-1">
                    Monto a abonar (S/)
                  </label>
                  <input
                    type="number"
                    step="0.50"
                    min="1"
                    required
                    value={montoRecarga}
                    onChange={(e) => setMontoRecarga(e.target.value)}
                    className="w-full rounded-xl bg-gray-900 border border-gray-800 px-3 py-2 text-sm text-white focus:border-violet-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold uppercase text-gray-400 mb-1">
                    Medio de pago
                  </label>
                  <select
                    value={metodoRecarga}
                    onChange={(e) =>
                      setMetodoRecarga(e.target.value as MetodoPago)
                    }
                    className="w-full rounded-xl bg-gray-900 border border-gray-800 px-3 py-2 text-sm text-white focus:border-violet-500 focus:outline-none"
                  >
                    <option value="yape">Yape</option>
                    <option value="plin">Plin</option>
                    <option value="efectivo">Efectivo</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-semibold uppercase text-gray-400 mb-1">
                  Referencia / Nota (opcional)
                </label>
                <input
                  type="text"
                  value={notaRecarga}
                  onChange={(e) => setNotaRecarga(e.target.value)}
                  placeholder="Ej. Yape op #49281"
                  className="w-full rounded-xl bg-gray-900 border border-gray-800 px-3 py-2 text-xs text-white focus:border-violet-500 focus:outline-none"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-gray-800">
                <button
                  type="button"
                  onClick={() => setConductorRecarga(null)}
                  className="rounded-xl px-4 py-2 text-xs font-semibold text-gray-400 hover:text-white"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={procesandoRecarga}
                  className="rounded-xl bg-violet-600 hover:bg-violet-500 px-5 py-2 text-xs font-bold text-white disabled:opacity-50"
                >
                  {procesandoRecarga ? 'Abonando...' : 'Confirmar Recarga'}
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </AuthGuard>
  );
}
