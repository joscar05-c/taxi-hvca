import { useEffect, useRef } from 'react';

import { authRepository } from '../data/auth.repository';
import { inicializarNotificacionesHaku } from '../utils/notificaciones';

/**
 * Inicializa canales de notificación de alta prioridad (sonido + vibración)
 * y registra el token push del dispositivo en `perfiles/{uid}` una vez por sesión.
 */
export function useNotificacionesHaku(usuarioId?: string | null) {
  const tokenRegistradoRef = useRef<string | null>(null);

  useEffect(() => {
    if (!usuarioId) return;

    let cancelado = false;
    void inicializarNotificacionesHaku().then(({ pushToken }) => {
      if (cancelado || !pushToken) return;
      const clave = `${usuarioId}:${pushToken}`;
      if (tokenRegistradoRef.current === clave) return;
      tokenRegistradoRef.current = clave;
      void authRepository.actualizarPushToken(pushToken).catch(() => {
        tokenRegistradoRef.current = null;
      });
    });

    return () => {
      cancelado = true;
    };
  }, [usuarioId]);
}
