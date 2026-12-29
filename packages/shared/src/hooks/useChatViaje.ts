import { useCallback, useEffect, useRef, useState } from 'react';

import { chatRepository } from '../data/chat.repository';
import type { MensajeChatViaje, UserRole } from '../domain/types';
import { dispararHaptic, notificarEventoViaje } from '../utils/notificaciones';

export interface UseChatViajeParams {
  solicitudId?: string | null;
  usuarioId?: string | null;
  rol: UserRole;
  nombreUsuario?: string | null;
  abierto: boolean;
}

export interface UseChatViajeResult {
  mensajes: MensajeChatViaje[];
  noLeidos: number;
  enviando: boolean;
  enviar: (texto: string) => Promise<void>;
  marcarLeidos: () => void;
}

/**
 * Gestiona el chat en tiempo real del viaje activo:
 * - Suscripción `onSnapshot` a `solicitudes_viaje/{id}/mensajes`
 * - Contador de no leídos mientras el modal está cerrado
 * - Alerta con sonido, vibración y notificación del sistema al recibir un nuevo mensaje
 */
export function useChatViaje({
  solicitudId,
  usuarioId,
  rol,
  nombreUsuario,
  abierto,
}: UseChatViajeParams): UseChatViajeResult {
  const [mensajes, setMensajes] = useState<MensajeChatViaje[]>([]);
  const [noLeidos, setNoLeidos] = useState(0);
  const [enviando, setEnviando] = useState(false);

  const abiertoRef = useRef(abierto);
  const inicializadoRef = useRef(false);
  const idsVistosRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    abiertoRef.current = abierto;
    if (abierto) {
      setNoLeidos(0);
    }
  }, [abierto]);

  useEffect(() => {
    if (!solicitudId) {
      setMensajes([]);
      setNoLeidos(0);
      inicializadoRef.current = false;
      idsVistosRef.current = new Set();
      return;
    }

    inicializadoRef.current = false;
    idsVistosRef.current = new Set();

    return chatRepository.suscribirMensajes(solicitudId, (lista) => {
      setMensajes(lista);

      if (!inicializadoRef.current) {
        lista.forEach((m) => idsVistosRef.current.add(m.id));
        inicializadoRef.current = true;
        return;
      }

      const nuevosOtros = lista.filter(
        (m) =>
          !idsVistosRef.current.has(m.id) &&
          m.remitente_id !== usuarioId,
      );

      lista.forEach((m) => idsVistosRef.current.add(m.id));

      const ultimo = nuevosOtros[nuevosOtros.length - 1];
      if (ultimo) {
        if (!abiertoRef.current) {
          setNoLeidos((prev) => prev + nuevosOtros.length);
          void notificarEventoViaje({
            titulo:
              ultimo.remitente_nombre?.trim() ||
              (ultimo.remitente_rol === 'conductor'
                ? 'Mensaje de tu conductor'
                : 'Mensaje de tu pasajero'),
            cuerpo: ultimo.texto,
            canal: 'chat',
            haptic: 'medio',
            data: { tipo: 'chat_viaje', solicitudId },
          });
        } else {
          void dispararHaptic('ligero');
        }
      }
    });
  }, [solicitudId, usuarioId]);

  const marcarLeidos = useCallback(() => {
    setNoLeidos(0);
  }, []);

  const enviar = useCallback(
    async (texto: string) => {
      if (!solicitudId || !usuarioId) return;
      const limpio = texto.trim();
      if (!limpio) return;

      setEnviando(true);
      try {
        await chatRepository.enviarMensaje({
          solicitudId,
          remitenteId: usuarioId,
          remitenteRol: rol,
          remitenteNombre: nombreUsuario,
          texto: limpio,
        });
        void dispararHaptic('ligero');
      } finally {
        setEnviando(false);
      }
    },
    [solicitudId, usuarioId, rol, nombreUsuario],
  );

  return { mensajes, noLeidos, enviando, enviar, marcarLeidos };
}
