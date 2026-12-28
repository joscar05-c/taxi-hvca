import { useEffect, useRef } from 'react';
import { onAuthStateChanged, type User as FirebaseUser } from 'firebase/auth';

import { authRepository } from '../data/auth.repository';
import { auth } from '../data/firebaseClient';
import { tieneRol, type UserRole } from '../domain/types';
import { useAuthStore } from '../store/useAuthStore';

/**
 * Inicializa la autenticación al montar la app y la mantiene sincronizada con Firebase Auth.
 * Sin estado local: todo se escribe directamente en `useAuthStore` (SSOT).
 * - Se suscribe a `onAuthStateChanged()` para reflejar cada cambio en el store.
 * - Se suscribe en tiempo real al perfil del usuario en Firestore (`perfiles/{uid}`).
 * - Bajo Cuenta Única Multi-Rol, si el usuario inicia sesión en la otra app con su
 *   misma cuenta, activa automáticamente el rol correspondiente (`pasajero` o `conductor`)
 *   sin expulsarlo ni exigir otro correo.
 * Colocar una sola vez en el root de la app (ej. `_layout.tsx`).
 */
export function useAuthInit(rolRequerido?: UserRole): void {
  const setSession = useAuthStore((state) => state.setSession);
  const setPerfil = useAuthStore((state) => state.setPerfil);
  const setAuthError = useAuthStore((state) => state.setAuthError);
  const activacionIntentadaRef = useRef<string | null>(null);

  useEffect(() => {
    let activo = true;
    let unsubscribePerfil: (() => void) | null = null;

    function limpiarSuscripcionPerfil() {
      if (unsubscribePerfil) {
        unsubscribePerfil();
        unsubscribePerfil = null;
      }
    }

    const unsubscribeAuth = onAuthStateChanged(
      auth,
      (firebaseUser: FirebaseUser | null) => {
        if (!activo) return;
        limpiarSuscripcionPerfil();
        activacionIntentadaRef.current = null;
        setSession(firebaseUser);

        if (!firebaseUser) {
          setPerfil(null);
          return;
        }

        unsubscribePerfil = authRepository.suscribirPerfil(
          firebaseUser.uid,
          (perfil) => {
            if (!activo) return;
            if (perfil) {
              setAuthError(null);
              setPerfil(perfil);

              const faltaRol =
                rolRequerido &&
                (!tieneRol(perfil, rolRequerido) ||
                  (rolRequerido === 'conductor' && !perfil.estado_documentos));
              const claveActivacion = `${firebaseUser.uid}:${rolRequerido ?? ''}`;

              if (
                faltaRol &&
                rolRequerido &&
                activacionIntentadaRef.current !== claveActivacion
              ) {
                activacionIntentadaRef.current = claveActivacion;
                void authRepository
                  .activarRolEnPerfil(rolRequerido)
                  .catch((err) => {
                    console.warn(
                      '[useAuthInit] No se pudo activar rol secundario en perfil:',
                      err,
                    );
                  });
              }
            } else {
              setPerfil(null);
            }
          },
          (e) => {
            if (activo) {
              console.warn('No se pudo cargar el perfil de Firestore:', e);
              setPerfil(null);
            }
          },
        );
      },
    );

    return () => {
      activo = false;
      limpiarSuscripcionPerfil();
      unsubscribeAuth();
    };
  }, [rolRequerido, setSession, setPerfil, setAuthError]);
}