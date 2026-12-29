import * as admin from 'firebase-admin';
import { onDocumentCreated, onDocumentUpdated } from 'firebase-functions/v2/firestore';
import { onSchedule } from 'firebase-functions/v2/scheduler';

if (!admin.apps.length) {
  admin.initializeApp();
}

const db = admin.firestore();
const messaging = admin.messaging();

const CODIGOS_TOKEN_INVALIDO = new Set([
  'messaging/registration-token-not-registered',
  'messaging/invalid-registration-token',
]);

async function limpiarPushTokenInvalido(uid: string, error: unknown): Promise<void> {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code?: unknown }).code ?? '')
      : '';
  if (!CODIGOS_TOKEN_INVALIDO.has(code)) return;

  try {
    await db.collection('perfiles').doc(uid).update({
      push_token: null,
      push_token_updated_at: new Date().toISOString(),
    });
  } catch {
    // Limpieza en mejor esfuerzo
  }
}

async function enviarPushAUsuario(
  uid: string | null | undefined,
  titulo: string,
  cuerpo: string,
  data: Record<string, string> = {},
): Promise<void> {
  if (!uid) return;
  const perfilSnap = await db.collection('perfiles').doc(uid).get();
  const pushToken = perfilSnap.data()?.push_token;
  if (typeof pushToken !== 'string' || !pushToken.trim()) return;

  try {
    await messaging.send({
      token: pushToken.trim(),
      notification: { title: titulo, body: cuerpo },
      android: {
        priority: 'high',
        notification: {
          channelId: data.canal === 'chat' ? 'haku_chat' : 'haku_viajes_urgente',
          color: '#6D28D9',
          sound: 'default',
        },
      },
      data,
    });
  } catch (err) {
    console.warn(`[FCM] Error enviando push a ${uid}:`, err);
    await limpiarPushTokenInvalido(uid, err);
  }
}

async function enviarPushMulticast(
  destinatarios: Array<{ uid: string; token: string }>,
  titulo: string,
  cuerpo: string,
  data: Record<string, string> = {},
): Promise<void> {
  if (destinatarios.length === 0) return;

  const TAMANO_LOTE = 500;
  for (let i = 0; i < destinatarios.length; i += TAMANO_LOTE) {
    const lote = destinatarios.slice(i, i + TAMANO_LOTE);
    try {
      const resp = await messaging.sendEachForMulticast({
        tokens: lote.map((d) => d.token),
        notification: { title: titulo, body: cuerpo },
        android: {
          priority: 'high',
          notification: {
            channelId: data.canal === 'chat' ? 'haku_chat' : 'haku_viajes_urgente',
            color: '#6D28D9',
            sound: 'default',
          },
        },
        data,
      });

      if (resp.failureCount > 0) {
        await Promise.all(
          resp.responses.map((r, idx) =>
            !r.success && r.error ? limpiarPushTokenInvalido(lote[idx]!.uid, r.error) : Promise.resolve(),
          ),
        );
      }
    } catch (err) {
      console.warn('[FCM] Error enviando multicast:', err);
    }
  }
}

/**
 * 0) Notifica por FCM a los conductores conectados y aprobados cuando nace una nueva solicitud de viaje.
 */
export const notificarNuevaSolicitudCercana = onDocumentCreated(
  'solicitudes_viaje/{solicitudId}',
  async (event) => {
    const sol = event.data?.data();
    if (!sol || sol.estado !== 'buscando') return;

    const solicitudId = event.params.solicitudId;
    const pasajeroId = typeof sol.pasajero_id === 'string' ? sol.pasajero_id : '';
    const precio = Number(sol.precio_inicial ?? 0).toFixed(2);
    const origen = String(sol.origen_direccion || 'Huancavelica').slice(0, 50);
    const destino = String(sol.destino_direccion || 'Destino solicitado').slice(0, 50);

    const conductoresSnap = await db
      .collection('perfiles')
      .where('esta_conectado', '==', true)
      .where('estado_documentos', '==', 'aprobado')
      .get();

    const destinatarios: Array<{ uid: string; token: string }> = [];
    for (const docSnap of conductoresSnap.docs) {
      if (docSnap.id === pasajeroId) continue; // Nunca notificar al propio pasajero (Cuenta Única Multi-Rol)
      const data = docSnap.data();
      const esConductor =
        data.rol === 'conductor' ||
        (Array.isArray(data.roles) && data.roles.includes('conductor'));
      const estaDisponible = data.estado === 'disponible';
      const token = typeof data.push_token === 'string' ? data.push_token.trim() : '';

      if (esConductor && estaDisponible && token) {
        destinatarios.push({ uid: docSnap.id, token });
      }
    }

    await enviarPushMulticast(
      destinatarios,
      `Nueva carrera · S/ ${precio}`,
      `${origen} → ${destino}`,
      { tipo: 'nueva_solicitud', solicitud_id: solicitudId },
    );
  },
);

/**
 * 1) Notifica por FCM al pasajero cuando un conductor envía una oferta.
 */
export const notificarNuevaOferta = onDocumentCreated(
  'ofertas_conductores/{ofertaId}',
  async (event) => {
    const oferta = event.data?.data();
    if (!oferta?.solicitud_id) return;

    const solSnap = await db
      .collection('solicitudes_viaje')
      .doc(String(oferta.solicitud_id))
      .get();
    const pasajeroId = solSnap.data()?.pasajero_id as string | undefined;
    const precio = Number(oferta.precio ?? 0).toFixed(2);
    const nombreCond = String(oferta.conductor_nombre || 'Un conductor');

    await enviarPushAUsuario(
      pasajeroId,
      `Nueva oferta · S/ ${precio}`,
      `${nombreCond} ofrece llevarte ahora en Haku Ride.`,
      { tipo: 'nueva_oferta', solicitud_id: String(oferta.solicitud_id) },
    );
  },
);

/**
 * 2) Notifica cambios de estado del viaje al conductor y al pasajero.
 */
export const notificarCambioSolicitud = onDocumentUpdated(
  'solicitudes_viaje/{solicitudId}',
  async (event) => {
    const antes = event.data?.before.data();
    const despues = event.data?.after.data();
    if (!antes || !despues || antes.estado === despues.estado) return;

    const solicitudId = event.params.solicitudId;
    const estado = String(despues.estado);
    const precio = Number(despues.precio_final ?? despues.precio_inicial ?? 0).toFixed(2);

    if (estado === 'aceptado') {
      await enviarPushAUsuario(
        despues.conductor_id,
        `¡Oferta aceptada! · S/ ${precio}`,
        'Dirígete al punto de recojo del pasajero.',
        { tipo: 'oferta_aceptada', solicitud_id: solicitudId },
      );
    } else if (estado === 'en_camino_origen') {
      await enviarPushAUsuario(
        despues.pasajero_id,
        'Tu conductor está en camino',
        'Sigue su recorrido en tiempo real desde el mapa de Haku Ride.',
        { tipo: 'conductor_en_camino', solicitud_id: solicitudId },
      );
    } else if (estado === 'en_punto_recojo') {
      await enviarPushAUsuario(
        despues.pasajero_id,
        '¡Tu conductor llegó al punto de recojo!',
        'Sal a abordar tu taxi Haku Ride.',
        { tipo: 'conductor_llego', solicitud_id: solicitudId },
      );
    } else if (estado === 'en_curso') {
      await enviarPushAUsuario(
        despues.pasajero_id,
        'Viaje iniciado',
        'En camino hacia tu destino.',
        { tipo: 'viaje_iniciado', solicitud_id: solicitudId },
      );
    } else if (estado === 'completado') {
      await enviarPushAUsuario(
        despues.pasajero_id,
        '¡Llegaste a tu destino!',
        'Gracias por viajar con Haku Ride. Califica a tu conductor.',
        { tipo: 'viaje_completado', solicitud_id: solicitudId },
      );
    } else if (estado === 'cancelada') {
      const canceladoPor = String(despues.cancelado_por ?? '');
      if (canceladoPor === 'pasajero' && despues.conductor_id) {
        await enviarPushAUsuario(
          despues.conductor_id,
          'Viaje cancelado por el pasajero',
          'Regresaste al radar de solicitudes cercanas.',
          { tipo: 'viaje_cancelado', solicitud_id: solicitudId },
        );
      } else if (canceladoPor === 'conductor' && despues.pasajero_id) {
        await enviarPushAUsuario(
          despues.pasajero_id,
          'Viaje cancelado',
          'El conductor canceló el viaje. Puedes pedir otro taxi.',
          { tipo: 'viaje_cancelado', solicitud_id: solicitudId },
        );
      }
    }
  },
);

/**
 * 3) Notifica mensajes del chat en viaje a la contraparte.
 */
export const notificarMensajeChat = onDocumentCreated(
  'solicitudes_viaje/{solicitudId}/mensajes/{mensajeId}',
  async (event) => {
    const msg = event.data?.data();
    if (!msg) return;

    const solicitudId = event.params.solicitudId;
    const solSnap = await db.collection('solicitudes_viaje').doc(solicitudId).get();
    const sol = solSnap.data();
    if (!sol) return;

    const destinatarioId =
      msg.remitente_id === sol.pasajero_id ? sol.conductor_id : sol.pasajero_id;

    await enviarPushAUsuario(
      destinatarioId,
      String(msg.remitente_nombre || 'Mensaje de viaje'),
      String(msg.texto || '').slice(0, 140),
      { tipo: 'chat_viaje', canal: 'chat', solicitud_id: solicitudId },
    );
  },
);

/**
 * 4) Notifica inmediatamente a los administradores ante una alerta SOS.
 */
export const notificarAlertaSos = onDocumentCreated(
  'alertas_sos/{alertaId}',
  async (event) => {
    const alerta = event.data?.data();
    if (!alerta) return;

    const adminsSnap = await db
      .collection('perfiles')
      .where('rol', '==', 'admin')
      .get();

    await Promise.all(
      adminsSnap.docs.map((d) =>
        enviarPushAUsuario(
          d.id,
          `ALERTA SOS · ${String(alerta.usuario_nombre || 'Usuario')}`,
          `Emergencia reportada (${String(alerta.usuario_rol || 'viaje')}). Revisa el Panel Admin de inmediato.`,
          { tipo: 'sos', alerta_id: event.params.alertaId },
        ),
      ),
    );
  },
);

/**
 * 5) Cancela automáticamente solicitudes en `buscando` cuya vigencia (`expira_en`) venció
 *    en lotes seguros de máximo 450 operaciones y notifica al pasajero.
 */
export const expirarSolicitudesVencidas = onSchedule(
  { schedule: 'every 5 minutes', timeZone: 'America/Lima' },
  async () => {
    const ahoraIso = new Date().toISOString();
    const snap = await db
      .collection('solicitudes_viaje')
      .where('estado', '==', 'buscando')
      .get();

    const vencidas = snap.docs.filter((docSnap) => {
      const data = docSnap.data();
      const limite =
        typeof data.expira_en === 'string' && data.expira_en
          ? data.expira_en
          : new Date(
              new Date(String(data.created_at || 0)).getTime() + 15 * 60 * 1000,
            ).toISOString();
      return limite <= ahoraIso;
    });

    if (vencidas.length === 0) return;

    const TAMANO_BATCH = 450;
    for (let i = 0; i < vencidas.length; i += TAMANO_BATCH) {
      const lote = vencidas.slice(i, i + TAMANO_BATCH);
      const batch = db.batch();
      for (const docSnap of lote) {
        batch.update(docSnap.ref, {
          estado: 'cancelada',
          cancelado_por: 'admin',
          motivo_cancelacion:
            'Expirada automáticamente tras 15 minutos sin ofertas aceptadas.',
        });
      }
      await batch.commit();
    }

    await Promise.all(
      vencidas.map((docSnap) => {
        const data = docSnap.data();
        const pasajeroId =
          typeof data.pasajero_id === 'string' ? data.pasajero_id : null;
        return enviarPushAUsuario(
          pasajeroId,
          'Tu solicitud expiró',
          'No se aceptó ninguna oferta en 15 min. Puedes volver a solicitar un taxi cuando gustes.',
          { tipo: 'viaje_expirado', solicitud_id: docSnap.id },
        );
      }),
    );

    console.log(`[expirarSolicitudesVencidas] Expiradas: ${vencidas.length}`);
  },
);
