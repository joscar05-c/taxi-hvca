import * as admin from 'firebase-admin';
import { onDocumentCreated, onDocumentUpdated } from 'firebase-functions/v2/firestore';
import { onSchedule } from 'firebase-functions/v2/scheduler';

if (!admin.apps.length) {
  admin.initializeApp();
}

const db = admin.firestore();
const messaging = admin.messaging();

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
  }
}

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
    } else if (estado === 'en_punto_recojo' || estado === 'en_camino_origen') {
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
          `🚨 ALERTA SOS · ${String(alerta.usuario_nombre || 'Usuario')}`,
          `Emergencia reportada (${String(alerta.usuario_rol || 'viaje')}). Revisa el Panel Admin de inmediato.`,
          { tipo: 'sos', alerta_id: event.params.alertaId },
        ),
      ),
    );
  },
);

/**
 * 5) Cancela automáticamente solicitudes en `buscando` cuya vigencia (`expira_en`) venció.
 */
export const expirarSolicitudesVencidas = onSchedule(
  { schedule: 'every 5 minutes', timeZone: 'America/Lima' },
  async () => {
    const ahoraIso = new Date().toISOString();
    const snap = await db
      .collection('solicitudes_viaje')
      .where('estado', '==', 'buscando')
      .get();

    const batch = db.batch();
    let total = 0;

    snap.docs.forEach((docSnap) => {
      const data = docSnap.data();
      const limite =
        typeof data.expira_en === 'string' && data.expira_en
          ? data.expira_en
          : new Date(
              new Date(String(data.created_at || 0)).getTime() + 15 * 60 * 1000,
            ).toISOString();

      if (limite <= ahoraIso) {
        batch.update(docSnap.ref, {
          estado: 'cancelada',
          cancelado_por: 'admin',
          motivo_cancelacion: 'Expirada automáticamente tras 15 minutos sin ofertas aceptadas.',
        });
        total += 1;
      }
    });

    if (total > 0) {
      await batch.commit();
      console.log(`[expirarSolicitudesVencidas] Expiradas: ${total}`);
    }
  },
);
