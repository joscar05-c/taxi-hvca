import { Platform, Vibration } from 'react-native';
import * as Haptics from 'expo-haptics';
import * as Notifications from 'expo-notifications';

export type TipoHaptic = 'ligero' | 'medio' | 'exito' | 'advertencia' | 'error';
export type CanalNotificacionHaku = 'viajes' | 'chat';

const CANAL_VIAJES_ID = 'haku_viajes_urgente';
const CANAL_CHAT_ID = 'haku_chat';

let configurado = false;

/**
 * Configura los canales de Android (alta prioridad con sonido y vibración)
 * y el handler de notificaciones en primer plano para Haku Ride.
 */
export async function inicializarNotificacionesHaku(): Promise<{
  permitido: boolean;
  pushToken: string | null;
}> {
  if (Platform.OS === 'web') {
    return { permitido: false, pushToken: null };
  }

  try {
    if (!configurado) {
      Notifications.setNotificationHandler({
        handleNotification: async () => ({
          shouldShowBanner: true,
          shouldShowList: true,
          shouldPlaySound: true,
          shouldSetBadge: true,
        }),
      });
      configurado = true;
    }

    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync(CANAL_VIAJES_ID, {
        name: 'Alertas de viajes Haku Ride',
        importance: Notifications.AndroidImportance.MAX,
        vibrationPattern: [0, 250, 180, 250],
        lightColor: '#6D28D9',
        sound: 'default',
        enableVibrate: true,
        lockscreenVisibility:
          Notifications.AndroidNotificationVisibility.PUBLIC,
      });

      await Notifications.setNotificationChannelAsync(CANAL_CHAT_ID, {
        name: 'Mensajes de viaje',
        importance: Notifications.AndroidImportance.HIGH,
        vibrationPattern: [0, 150, 100, 150],
        lightColor: '#6D28D9',
        sound: 'default',
        enableVibrate: true,
      });
    }

    const { status: actual } = await Notifications.getPermissionsAsync();
    let finalStatus = actual;
    if (actual !== 'granted') {
      const { status: solicitado } = await Notifications.requestPermissionsAsync();
      finalStatus = solicitado;
    }

    if (finalStatus !== 'granted') {
      return { permitido: false, pushToken: null };
    }

    let pushToken: string | null = null;
    try {
      const tokenObj = await Notifications.getDevicePushTokenAsync();
      if (typeof tokenObj?.data === 'string' && tokenObj.data.trim()) {
        pushToken = tokenObj.data.trim();
      }
    } catch {
      // En emuladores sin Play Services o sin FCM activo puede omitirse el token
    }

    return { permitido: true, pushToken };
  } catch (e) {
    console.warn('[notificaciones] No se pudieron inicializar:', e);
    return { permitido: false, pushToken: null };
  }
}

/**
 * Ejecuta vibración táctil (Haptics nativo + fallback Vibration).
 */
export async function dispararHaptic(tipo: TipoHaptic = 'medio'): Promise<void> {
  if (Platform.OS === 'web') return;

  try {
    switch (tipo) {
      case 'ligero':
        await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        break;
      case 'medio':
        await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
        break;
      case 'exito':
        await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        break;
      case 'advertencia':
        await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
        break;
      case 'error':
        await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
        break;
    }
  } catch {
    try {
      Vibration.vibrate(tipo === 'exito' ? [0, 120, 80, 180] : 140);
    } catch {
      // Ignorar si el dispositivo no soporta vibración
    }
  }
}

/**
 * Emite una alerta inmediata con sonido, vibración y notificación del sistema
 * (visible incluso en segundo plano o pantalla bloqueada).
 */
export async function notificarEventoViaje(params: {
  titulo: string;
  cuerpo: string;
  canal?: CanalNotificacionHaku;
  haptic?: TipoHaptic;
  data?: Record<string, unknown>;
}): Promise<void> {
  void dispararHaptic(params.haptic ?? 'exito');

  if (Platform.OS === 'web') return;

  const channelId =
    params.canal === 'chat' ? CANAL_CHAT_ID : CANAL_VIAJES_ID;

  try {
    await Notifications.scheduleNotificationAsync({
      content: {
        title: params.titulo,
        body: params.cuerpo,
        sound: 'default',
        priority: Notifications.AndroidNotificationPriority.MAX,
        data: params.data ?? {},
      },
      trigger:
        Platform.OS === 'android'
          ? { channelId }
          : null,
    });
  } catch {
    // Si el usuario denegó permisos de notificación, el haptic/toast ya cubrió el aviso
  }
}
