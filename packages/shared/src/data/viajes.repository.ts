import {
  addDoc,
  collection,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  query,
  runTransaction,
  where,
} from 'firebase/firestore';

import {
  TARIFAS_POR_DEFECTO,
  type CalificacionViaje,
  type ConfiguracionTarifas,
  type Coordenadas,
  type MetodoPago,
  type OfertaConductor,
  type Profile,
  type SolicitudEnProgreso,
  type SolicitudEstado,
  type SolicitudViaje,
} from '../domain/types';
import { db } from './firebaseClient';

const COLECCION_SOLICITUDES = 'solicitudes_viaje';
const COLECCION_OFERTAS = 'ofertas_conductores';
const COLECCION_PERFILES = 'perfiles';
const COLECCION_CALIFICACIONES = 'calificaciones_viaje';
const COLECCION_CONFIGURACION = 'configuracion_plataforma';
const COLECCION_MOVIMIENTOS = 'movimientos_billetera';
const DOC_TARIFAS = 'tarifas';
const MINUTOS_EXPIRACION_SOLICITUD = 15;

const TRANSICIONES_PERMITIDAS: Record<SolicitudEstado, SolicitudEnProgreso[]> = {
  buscando: ['aceptado'],
  aceptado: ['en_camino_origen', 'en_punto_recojo'],
  en_camino_origen: ['en_punto_recojo', 'en_curso'],
  en_punto_recojo: ['en_curso'],
  en_curso: ['completado'],
  completado: [],
  cancelada: [],
};

function normalizarConfiguracionTarifas(
  raw?: Partial<ConfiguracionTarifas> | null,
): ConfiguracionTarifas {
  const tarifaBase = Number(raw?.tarifa_base);
  const precioPorKm = Number(raw?.precio_por_km);
  const tarifaMinima = Number(raw?.tarifa_minima);
  const comision = Number(raw?.comision_porcentaje);

  return {
    tarifa_base:
      Number.isFinite(tarifaBase) && tarifaBase >= 0
        ? tarifaBase
        : TARIFAS_POR_DEFECTO.tarifa_base,
    precio_por_km:
      Number.isFinite(precioPorKm) && precioPorKm >= 0
        ? precioPorKm
        : TARIFAS_POR_DEFECTO.precio_por_km,
    tarifa_minima:
      Number.isFinite(tarifaMinima) && tarifaMinima > 0
        ? tarifaMinima
        : TARIFAS_POR_DEFECTO.tarifa_minima,
    comision_porcentaje:
      Number.isFinite(comision) && comision >= 0 && comision <= 100
        ? comision
        : TARIFAS_POR_DEFECTO.comision_porcentaje,
    recargas_habilitadas: raw?.recargas_habilitadas === true,
    updated_at: raw?.updated_at ?? TARIFAS_POR_DEFECTO.updated_at,
    updated_by: raw?.updated_by ?? null,
  };
}

/**
 * Capa de datos del flujo de viajes en tiempo real utilizando Cloud Firestore:
 * solicitudes del pasajero, ofertas de los conductores, transacciones atómicas
 * y suscripciones en tiempo real con onSnapshot.
 */
export const viajesRepository = {
  /**
   * Obtiene los parámetros de tarifas vigentes desde `configuracion_plataforma/tarifas`
   * (o devuelve `TARIFAS_POR_DEFECTO` si aún no se han configurado).
   */
  async obtenerConfiguracionTarifas(): Promise<ConfiguracionTarifas> {
    try {
      const ref = doc(db, COLECCION_CONFIGURACION, DOC_TARIFAS);
      const snap = await getDoc(ref);
      if (!snap.exists()) return TARIFAS_POR_DEFECTO;
      return normalizarConfiguracionTarifas(snap.data() as Partial<ConfiguracionTarifas>);
    } catch {
      return TARIFAS_POR_DEFECTO;
    }
  },

  /**
   * Escucha cambios en tiempo real de `configuracion_plataforma/tarifas`.
   */
  suscribirConfiguracionTarifas(
    callback: (config: ConfiguracionTarifas) => void,
    onError?: (error: Error) => void,
  ): () => void {
    const ref = doc(db, COLECCION_CONFIGURACION, DOC_TARIFAS);
    return onSnapshot(
      ref,
      (snap) => {
        if (!snap.exists()) {
          callback(TARIFAS_POR_DEFECTO);
          return;
        }
        callback(
          normalizarConfiguracionTarifas(snap.data() as Partial<ConfiguracionTarifas>),
        );
      },
      (error) => {
        console.warn('[viajesRepository] Error en suscribirConfiguracionTarifas:', error);
        onError?.(error);
      },
    );
  },

  /**
   * Publica una solicitud de viaje en `solicitudes_viaje` con estado
   * `buscando` (queda visible para los conductores suscritos).
   */
  async crearSolicitud(
    pasajeroId: string,
    origen: Coordenadas,
    destino: Coordenadas,
    precioInicial: number,
    extras?: {
      origen_direccion?: string;
      destino_direccion?: string;
      distancia_km?: number;
      metodo_pago?: MetodoPago;
    },
  ): Promise<SolicitudViaje> {
    if (!Number.isFinite(precioInicial) || precioInicial <= 0) {
      throw new Error('El precio inicial debe ser un monto válido mayor a 0.');
    }

    const ahoraDate = new Date();
    const ahora = ahoraDate.toISOString();
    const expiraEn = new Date(
      ahoraDate.getTime() + MINUTOS_EXPIRACION_SOLICITUD * 60 * 1000,
    ).toISOString();
    const metodoPago: MetodoPago = extras?.metodo_pago ?? 'efectivo';
    const data: Omit<SolicitudViaje, 'id'> = {
      pasajero_id: pasajeroId,
      origen_lat: origen.latitude,
      origen_lng: origen.longitude,
      destino_lat: destino.latitude,
      destino_lng: destino.longitude,
      origen_direccion: extras?.origen_direccion ?? null,
      destino_direccion: extras?.destino_direccion ?? null,
      distancia_km:
        typeof extras?.distancia_km === 'number' ? extras.distancia_km : null,
      precio_inicial: Math.round(precioInicial * 100) / 100,
      metodo_pago: metodoPago,
      estado: 'buscando',
      conductor_id: null,
      precio_final: null,
      expira_en: expiraEn,
      created_at: ahora,
    };

    const docRef = await addDoc(collection(db, COLECCION_SOLICITUDES), data);
    return { id: docRef.id, ...data };
  },

  /**
   * Registra o actualiza de forma atómica la oferta de un conductor para una solicitud.
   * Verifica que la solicitud exista y continúe en estado `buscando`.
   */
  async enviarOferta(
    solicitudId: string,
    conductorId: string,
    precio: number,
    metaConductor?: {
      conductor_nombre?: string;
      conductor_vehiculo?: string | null;
      conductor_calificacion?: number;
      conductor_telefono?: string;
    },
  ): Promise<OfertaConductor> {
    if (!Number.isFinite(precio) || precio <= 0) {
      throw new Error('El precio de la oferta debe ser mayor a 0.');
    }

    const precioRedondeado = Math.round(precio * 100) / 100;
    const solicitudRef = doc(db, COLECCION_SOLICITUDES, solicitudId);
    const ofertaId = `${solicitudId}_${conductorId}`;
    const ofertaRef = doc(db, COLECCION_OFERTAS, ofertaId);

    return runTransaction(db, async (transaction) => {
      const solicitudSnap = await transaction.get(solicitudRef);
      if (!solicitudSnap.exists()) {
        throw new Error('La solicitud de viaje ya no existe.');
      }

      const solicitudData = solicitudSnap.data() as Omit<SolicitudViaje, 'id'>;
      if (solicitudData.pasajero_id === conductorId) {
        throw new Error('No puedes ofertar en tu propia solicitud de viaje.');
      }
      if (solicitudData.estado !== 'buscando') {
        throw new Error(
          solicitudData.estado === 'cancelada'
            ? 'El pasajero canceló esta solicitud de viaje.'
            : 'Esta solicitud ya fue tomada por otro conductor.',
        );
      }

      const ahora = new Date().toISOString();
      const data: Omit<OfertaConductor, 'id'> = {
        solicitud_id: solicitudId,
        conductor_id: conductorId,
        precio: precioRedondeado,
        ...(metaConductor?.conductor_nombre
          ? { conductor_nombre: metaConductor.conductor_nombre }
          : {}),
        ...(metaConductor?.conductor_vehiculo !== undefined
          ? { conductor_vehiculo: metaConductor.conductor_vehiculo }
          : {}),
        ...(typeof metaConductor?.conductor_calificacion === 'number'
          ? { conductor_calificacion: metaConductor.conductor_calificacion }
          : {}),
        ...(metaConductor?.conductor_telefono
          ? { conductor_telefono: metaConductor.conductor_telefono }
          : {}),
        created_at: ahora,
      };

      transaction.set(ofertaRef, data);
      return { id: ofertaId, ...data };
    });
  },

  /**
   * El pasajero acepta la oferta de un conductor de forma atómica (`runTransaction`):
   * - Verifica que la solicitud siga en estado `buscando` (evita doble aceptación o aceptar viaje cancelado).
   * - Verifica que la oferta exista en `ofertas_conductores` y coincida en conductor y precio.
   */
  async aceptarOferta(
    solicitudId: string,
    conductorId: string,
    precioFinal: number,
    ofertaId?: string,
  ): Promise<SolicitudViaje> {
    const solicitudRef = doc(db, COLECCION_SOLICITUDES, solicitudId);
    const idOfertaEfectivo = ofertaId || `${solicitudId}_${conductorId}`;
    const ofertaRef = doc(db, COLECCION_OFERTAS, idOfertaEfectivo);

    return runTransaction(db, async (transaction) => {
      const solicitudSnap = await transaction.get(solicitudRef);
      if (!solicitudSnap.exists()) {
        throw new Error('No se encontró la solicitud de viaje.');
      }

      const solicitudActual = solicitudSnap.data() as Omit<SolicitudViaje, 'id'>;
      if (solicitudActual.pasajero_id === conductorId) {
        throw new Error('No puedes aceptar una oferta de tu propia cuenta.');
      }
      if (solicitudActual.estado === 'cancelada') {
        throw new Error('No se puede aceptar la oferta porque la solicitud fue cancelada.');
      }
      if (solicitudActual.estado !== 'buscando') {
        throw new Error('Esta solicitud ya cuenta con un conductor asignado.');
      }

      const ofertaSnap = await transaction.get(ofertaRef);
      if (!ofertaSnap.exists()) {
        throw new Error('La oferta seleccionada ya no está disponible.');
      }

      const ofertaData = ofertaSnap.data() as Omit<OfertaConductor, 'id'>;
      if (
        ofertaData.solicitud_id !== solicitudId ||
        ofertaData.conductor_id !== conductorId
      ) {
        throw new Error('La oferta no corresponde a esta solicitud o conductor.');
      }

      const precioOferta = Number(ofertaData.precio);
      if (!Number.isFinite(precioOferta) || precioOferta <= 0) {
        throw new Error('El precio de la oferta es inválido.');
      }
      if (Math.abs(precioOferta - Number(precioFinal)) > 0.001) {
        throw new Error(
          'El precio de la oferta cambió recientemente. Revisa la nueva oferta antes de aceptar.',
        );
      }

      transaction.update(solicitudRef, {
        estado: 'aceptado',
        conductor_id: conductorId,
        precio_final: precioOferta,
      });

      return {
        id: solicitudSnap.id,
        ...solicitudActual,
        estado: 'aceptado',
        conductor_id: conductorId,
        precio_final: precioOferta,
      };
    });
  },

  /**
   * Avanza el ciclo de vida del viaje validando estrictamente la transición de estado
   * dentro de una transacción (`aceptado` -> `en_camino_origen` -> `en_curso` -> `completado`).
   */
  async actualizarEstadoViaje(
    solicitudId: string,
    nuevoEstado: SolicitudEnProgreso,
  ): Promise<SolicitudViaje> {
    const docRef = doc(db, COLECCION_SOLICITUDES, solicitudId);
    const tarifasRef = doc(db, COLECCION_CONFIGURACION, DOC_TARIFAS);

    return runTransaction(db, async (transaction) => {
      const snap = await transaction.get(docRef);
      if (!snap.exists()) {
        throw new Error('No se encontró la solicitud de viaje.');
      }

      const actual = snap.data() as Omit<SolicitudViaje, 'id'>;
      if (actual.estado === 'cancelada') {
        throw new Error('El viaje fue cancelado y no puede continuar.');
      }
      if (actual.estado === 'completado') {
        throw new Error('El viaje ya fue marcado como completado.');
      }

      const permitidos = TRANSICIONES_PERMITIDAS[actual.estado] ?? [];
      if (!permitidos.includes(nuevoEstado)) {
        throw new Error(
          `Transición de estado no permitida (${actual.estado} → ${nuevoEstado}).`,
        );
      }

      if (nuevoEstado === 'completado' && actual.conductor_id) {
        const perfilConductorRef = doc(db, COLECCION_PERFILES, actual.conductor_id);
        const movimientoRef = doc(db, COLECCION_MOVIMIENTOS, `com_${solicitudId}`);

        const [tarifasSnap, conductorSnap, movSnap] = await Promise.all([
          transaction.get(tarifasRef),
          transaction.get(perfilConductorRef),
          transaction.get(movimientoRef),
        ]);

        const config = normalizarConfiguracionTarifas(
          tarifasSnap.exists()
            ? (tarifasSnap.data() as Partial<ConfiguracionTarifas>)
            : null,
        );
        const precioCobrado = Number(actual.precio_final ?? actual.precio_inicial ?? 0);
        const comisionPct = config.comision_porcentaje;
        const comisionMonto =
          Math.round(precioCobrado * (comisionPct / 100) * 100) / 100;

        const updatesCompletado: Partial<SolicitudViaje> = {
          estado: 'completado',
          comision_porcentaje: comisionPct,
          comision_monto: comisionMonto,
        };
        transaction.update(docRef, updatesCompletado);

        if (conductorSnap.exists() && !movSnap.exists() && comisionMonto > 0) {
          const perfilData = conductorSnap.data() as Profile;
          const saldoPrevio =
            typeof perfilData.saldo_comisiones === 'number' &&
            Number.isFinite(perfilData.saldo_comisiones)
              ? perfilData.saldo_comisiones
              : 0;
          const saldoResultante =
            Math.round((saldoPrevio - comisionMonto) * 100) / 100;
          const ahora = new Date().toISOString();

          transaction.update(perfilConductorRef, {
            saldo_comisiones: saldoResultante,
            updated_at: ahora,
          });

          transaction.set(movimientoRef, {
            conductor_id: actual.conductor_id,
            tipo: 'comision_viaje',
            monto: -comisionMonto,
            saldo_resultante: saldoResultante,
            solicitud_id: solicitudId,
            descripcion: `Comisión ${comisionPct}% de viaje #${solicitudId.slice(0, 6)} (S/ ${precioCobrado.toFixed(2)})`,
            metodo_recarga: null,
            registrado_por: actual.conductor_id,
            created_at: ahora,
          });
        }

        return {
          id: snap.id,
          ...actual,
          ...updatesCompletado,
        };
      }

      const updates: Partial<SolicitudViaje> = {
        estado: nuevoEstado,
        ...(nuevoEstado === 'en_punto_recojo'
          ? { llegada_origen_at: new Date().toISOString() }
          : {}),
      };

      transaction.update(docRef, updates);
      return {
        id: snap.id,
        ...actual,
        ...updates,
      };
    });
  },

  /**
   * Cancela una solicitud de viaje de forma atómica verificando que no haya sido completada.
   */
  async cancelarSolicitud(
    solicitudId: string,
    opciones?: {
      canceladoPor?: 'pasajero' | 'conductor' | 'admin';
      motivo?: string;
    },
  ): Promise<SolicitudViaje> {
    const docRef = doc(db, COLECCION_SOLICITUDES, solicitudId);

    return runTransaction(db, async (transaction) => {
      const snap = await transaction.get(docRef);
      if (!snap.exists()) {
        throw new Error('No se encontró la solicitud de viaje.');
      }

      const actual = snap.data() as Omit<SolicitudViaje, 'id'>;
      if (actual.estado === 'completado') {
        throw new Error('No se puede cancelar un viaje que ya fue completado.');
      }
      if (actual.estado === 'cancelada') {
        return { id: snap.id, ...actual };
      }

      if (
        opciones?.canceladoPor === 'conductor' &&
        actual.estado !== 'aceptado' &&
        actual.estado !== 'en_camino_origen' &&
        actual.estado !== 'en_punto_recojo' &&
        actual.estado !== 'en_curso'
      ) {
        throw new Error(
          'Solo puedes cancelar un viaje que ya te haya sido asignado.',
        );
      }

      const motivoLimpio = opciones?.motivo?.trim();
      const updates: Partial<SolicitudViaje> = {
        estado: 'cancelada',
        ...(opciones?.canceladoPor ? { cancelado_por: opciones.canceladoPor } : {}),
        ...(motivoLimpio ? { motivo_cancelacion: motivoLimpio } : {}),
      };

      transaction.update(docRef, updates);
      return {
        id: snap.id,
        ...actual,
        ...updates,
      };
    });
  },

  /**
   * Escucha en tiempo real la aparición de solicitudes en estado `buscando`.
   * Notifica altas/modificaciones y bajas (cuando una solicitud es cancelada o aceptada).
   */
  suscribirNuevasSolicitudes(
    callback: (solicitud: SolicitudViaje) => void,
    onRemoved?: (solicitudId: string) => void,
    onError?: (error: Error) => void,
  ): () => void {
    const q = query(
      collection(db, COLECCION_SOLICITUDES),
      where('estado', '==', 'buscando'),
    );

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        snapshot.docChanges().forEach((change) => {
          if (change.type === 'added' || change.type === 'modified') {
            callback({
              id: change.doc.id,
              ...change.doc.data(),
            } as SolicitudViaje);
          } else if (change.type === 'removed') {
            onRemoved?.(change.doc.id);
          }
        });
      },
      (error) => {
        console.warn('[viajesRepository] Error en suscribirNuevasSolicitudes:', error);
        onError?.(error);
      },
    );

    return unsubscribe;
  },

  /**
   * Escucha en tiempo real las ofertas recibidas para una solicitud (creadas o actualizadas).
   * Devuelve una función para cancelar la suscripción.
   */
  suscribirOfertas(
    solicitudId: string,
    callback: (oferta: OfertaConductor) => void,
    onRemoved?: (ofertaId: string) => void,
    onError?: (error: Error) => void,
  ): () => void {
    const q = query(
      collection(db, COLECCION_OFERTAS),
      where('solicitud_id', '==', solicitudId),
    );

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        snapshot.docChanges().forEach((change) => {
          if (change.type === 'added' || change.type === 'modified') {
            callback({
              id: change.doc.id,
              ...change.doc.data(),
            } as OfertaConductor);
          } else if (change.type === 'removed') {
            onRemoved?.(change.doc.id);
          }
        });
      },
      (error) => {
        console.warn('[viajesRepository] Error en suscribirOfertas:', error);
        onError?.(error);
      },
    );

    return unsubscribe;
  },

  /**
   * Escucha en tiempo real los cambios de estado de una solicitud.
   * Devuelve una función para cancelar la suscripción.
   */
  suscribirCambiosSolicitud(
    solicitudId: string,
    callback: (solicitud: SolicitudViaje) => void,
    onError?: (error: Error) => void,
  ): () => void {
    const docRef = doc(db, COLECCION_SOLICITUDES, solicitudId);
    const unsubscribe = onSnapshot(
      docRef,
      (snap) => {
        if (snap.exists()) {
          callback({
            id: snap.id,
            ...snap.data(),
          } as SolicitudViaje);
        }
      },
      (error) => {
        console.warn('[viajesRepository] Error en suscribirCambiosSolicitud:', error);
        onError?.(error);
      },
    );

    return unsubscribe;
  },

  /**
   * Recupera la solicitud/viaje activo más reciente del pasajero para restaurar
   * su estado si cerró o recargó la aplicación.
   */
  async obtenerViajeActivoPasajero(
    pasajeroId: string,
  ): Promise<SolicitudViaje | null> {
    const q = query(
      collection(db, COLECCION_SOLICITUDES),
      where('pasajero_id', '==', pasajeroId),
    );
    const snap = await getDocs(q);
    const activos: SolicitudViaje[] = [];
    snap.forEach((d) => {
      const sol = { id: d.id, ...d.data() } as SolicitudViaje;
      if (
        sol.estado === 'buscando' ||
        sol.estado === 'aceptado' ||
        sol.estado === 'en_camino_origen' ||
        sol.estado === 'en_punto_recojo' ||
        sol.estado === 'en_curso'
      ) {
        activos.push(sol);
      }
    });
    activos.sort((a, b) => b.created_at.localeCompare(a.created_at));
    return activos[0] ?? null;
  },

  /**
   * Recupera el viaje activo más reciente asignado al conductor.
   */
  async obtenerViajeActivoConductor(
    conductorId: string,
  ): Promise<SolicitudViaje | null> {
    const q = query(
      collection(db, COLECCION_SOLICITUDES),
      where('conductor_id', '==', conductorId),
    );
    const snap = await getDocs(q);
    const activos: SolicitudViaje[] = [];
    snap.forEach((d) => {
      const sol = { id: d.id, ...d.data() } as SolicitudViaje;
      if (
        sol.estado === 'aceptado' ||
        sol.estado === 'en_camino_origen' ||
        sol.estado === 'en_punto_recojo' ||
        sol.estado === 'en_curso'
      ) {
        activos.push(sol);
      }
    });
    activos.sort((a, b) => b.created_at.localeCompare(a.created_at));
    return activos[0] ?? null;
  },

  /**
   * Recupera los IDs de solicitudes que siguen en estado `buscando` para las cuales
   * el conductor ya envió una oferta (evita perder seguimiento al reabrir la app).
   */
  async obtenerOfertasPendientesConductor(
    conductorId: string,
  ): Promise<string[]> {
    const q = query(
      collection(db, COLECCION_OFERTAS),
      where('conductor_id', '==', conductorId),
    );
    const snap = await getDocs(q);
    const solicitudIds = new Set<string>();
    snap.forEach((d) => {
      const data = d.data() as Partial<OfertaConductor>;
      if (typeof data.solicitud_id === 'string' && data.solicitud_id) {
        solicitudIds.add(data.solicitud_id);
      }
    });

    const verificaciones = await Promise.all(
      Array.from(solicitudIds).map(async (id) => {
        const sSnap = await getDoc(doc(db, COLECCION_SOLICITUDES, id)).catch(
          () => null,
        );
        if (!sSnap || !sSnap.exists()) return null;
        const sol = sSnap.data() as Omit<SolicitudViaje, 'id'>;
        return sol.estado === 'buscando' ? id : null;
      }),
    );

    return verificaciones.filter((id): id is string => Boolean(id));
  },

  /**
   * Se suscribe en tiempo real al historial de viajes del usuario (ordenado del más reciente al más antiguo).
   */
  suscribirHistorialViajes(
    usuarioId: string,
    rol: 'pasajero' | 'conductor',
    callback: (viajes: SolicitudViaje[]) => void,
    onError?: (error: Error) => void,
  ): () => void {
    const campo = rol === 'pasajero' ? 'pasajero_id' : 'conductor_id';
    const q = query(
      collection(db, COLECCION_SOLICITUDES),
      where(campo, '==', usuarioId),
    );

    return onSnapshot(
      q,
      (snap) => {
        const lista: SolicitudViaje[] = [];
        snap.forEach((d) => {
          lista.push({ id: d.id, ...d.data() } as SolicitudViaje);
        });
        lista.sort((a, b) => b.created_at.localeCompare(a.created_at));
        callback(lista);
      },
      (error) => {
        console.warn('[viajesRepository] Error en suscribirHistorialViajes:', error);
        onError?.(error);
      },
    );
  },

  /**
   * Registra la calificación mutua de un viaje completado en una única transacción
   * atómica, impidiendo calificaciones duplicadas y recalculando el promedio.
   */
  async calificarViaje(params: {
    solicitudId: string;
    evaluadorId: string;
    evaluadoId: string;
    rolEvaluador: 'pasajero' | 'conductor';
    estrellas: number;
    comentario?: string;
  }): Promise<void> {
    const estrellasValidas = Math.max(1, Math.min(5, Math.round(params.estrellas)));
    const ahora = new Date().toISOString();
    const calificacionId = `${params.solicitudId}_${params.rolEvaluador}`;
    const comentarioLimpio = params.comentario?.trim() || null;

    const calificacionRef = doc(db, COLECCION_CALIFICACIONES, calificacionId);
    const solicitudRef = doc(db, COLECCION_SOLICITUDES, params.solicitudId);
    const perfilRef = doc(db, COLECCION_PERFILES, params.evaluadoId);

    await runTransaction(db, async (transaction) => {
      // Todas las lecturas antes de cualquier escritura (requisito de Firestore)
      const [calificacionSnap, solicitudSnap, perfilSnap] = await Promise.all([
        transaction.get(calificacionRef),
        transaction.get(solicitudRef),
        transaction.get(perfilRef),
      ]);

      if (calificacionSnap.exists()) {
        throw new Error('Ya registraste tu calificación para este viaje.');
      }

      if (!solicitudSnap.exists()) {
        throw new Error('No se encontró la solicitud de viaje.');
      }

      const solicitudData = solicitudSnap.data() as Omit<SolicitudViaje, 'id'>;
      if (solicitudData.estado !== 'completado') {
        throw new Error('Solo puedes calificar viajes completados.');
      }

      const calificacionExistente =
        params.rolEvaluador === 'pasajero'
          ? solicitudData.calificacion_conductor
          : solicitudData.calificacion_pasajero;
      if (calificacionExistente != null) {
        throw new Error('Este viaje ya fue calificado.');
      }

      const calificacionDoc: Omit<CalificacionViaje, 'id'> = {
        solicitud_id: params.solicitudId,
        evaluador_id: params.evaluadorId,
        evaluado_id: params.evaluadoId,
        rol_evaluador: params.rolEvaluador,
        estrellas: estrellasValidas,
        comentario: comentarioLimpio,
        created_at: ahora,
      };

      const campoSolicitud =
        params.rolEvaluador === 'pasajero'
          ? 'calificacion_conductor'
          : 'calificacion_pasajero';

      transaction.set(calificacionRef, calificacionDoc);
      transaction.update(solicitudRef, {
        [campoSolicitud]: estrellasValidas,
        ...(comentarioLimpio ? { comentario_calificacion: comentarioLimpio } : {}),
      });

      if (perfilSnap.exists()) {
        const data = perfilSnap.data() as Profile;
        const totalPrevio =
          typeof data.total_calificaciones === 'number' && data.total_calificaciones > 0
            ? data.total_calificaciones
            : 1;
        const promedioPrevio =
          typeof data.calificacion_promedio === 'number'
            ? data.calificacion_promedio
            : 5.0;
        const nuevoTotal = totalPrevio + 1;
        const nuevoPromedio =
          Math.round(
            ((promedioPrevio * totalPrevio + estrellasValidas) / nuevoTotal) * 100,
          ) / 100;

        transaction.update(perfilRef, {
          calificacion_promedio: nuevoPromedio,
          total_calificaciones: nuevoTotal,
          updated_at: ahora,
        });
      }
    });
  },
};
