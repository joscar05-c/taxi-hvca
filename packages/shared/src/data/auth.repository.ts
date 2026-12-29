import {
  createUserWithEmailAndPassword,
  deleteUser,
  signInWithEmailAndPassword,
  signOut,
  GoogleAuthProvider,
  PhoneAuthProvider,
  signInWithCredential,
  updatePhoneNumber,
  type ApplicationVerifier,
  type User,
} from 'firebase/auth';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  query,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';

import {
  tieneRol,
  type LugarFavorito,
  type Profile,
  type RiderStatus,
  type UserRole,
} from '../domain/types';
import {
  crearErrorConCodigo,
  extraerCodigoErrorFirebase,
  normalizarTelefonoPeruE164,
  traducirErrorFirebaseAuth,
  validarCodigoOtp,
  validarContrasenaLogin,
  validarContrasenaRegistro,
  validarDniPeruano,
  validarDocumentosConductor,
  validarEmail,
  validarNombreCompleto,
} from '../utils/validation';
import { auth, db } from './firebaseClient';
import { iniciarVerificacionTelefonoNativa } from './phoneAuth';

const COLECCION_PERFILES = 'perfiles';
const COLECCION_TELEFONOS = 'telefonos_registrados';
const COLECCION_DNIS = 'dnis_registrados';

export { normalizarTelefonoPeruE164 };

function extraerTelefonoE164Seguro(valor?: string | null): string | null {
  if (!valor || !valor.trim()) return null;
  try {
    return normalizarTelefonoPeruE164(valor);
  } catch {
    return null;
  }
}

async function reclamarTelefonoEnIndice(
  uid: string,
  telefonoE164: string,
  telefonoAnterior?: string | null,
): Promise<void> {
  const ahora = new Date().toISOString();
  const refNuevo = doc(db, COLECCION_TELEFONOS, telefonoE164);
  const existente = await getDoc(refNuevo);

  if (existente.exists()) {
    const ownerUid = String(existente.data()?.uid ?? '');
    if (ownerUid && ownerUid !== uid) {
      throw crearErrorConCodigo(
        'auth/telefono-ya-registrado',
        'Este número de celular ya está registrado en otra cuenta. Inicia sesión con esa cuenta o utiliza otro número.',
      );
    }
    await setDoc(refNuevo, {
      uid,
      created_at: String(existente.data()?.created_at ?? ahora),
      updated_at: ahora,
    });
  } else {
    await setDoc(refNuevo, {
      uid,
      created_at: ahora,
      updated_at: ahora,
    });
  }

  const anteriorNormalizado = extraerTelefonoE164Seguro(telefonoAnterior);
  if (anteriorNormalizado && anteriorNormalizado !== telefonoE164) {
    try {
      const refAnterior = doc(db, COLECCION_TELEFONOS, anteriorNormalizado);
      const snapAnterior = await getDoc(refAnterior);
      if (snapAnterior.exists() && snapAnterior.data()?.uid === uid) {
        await deleteDoc(refAnterior);
      }
    } catch {
      // Mejor esfuerzo: no bloquear si el registro anterior ya no existía o pertenecía a otro usuario
    }
  }
}

async function reclamarDniEnIndice(
  uid: string,
  dniLimpio: string,
  dniAnterior?: string | null,
): Promise<void> {
  const ahora = new Date().toISOString();
  const refNuevo = doc(db, COLECCION_DNIS, dniLimpio);
  const existente = await getDoc(refNuevo);

  if (existente.exists()) {
    const ownerUid = String(existente.data()?.uid ?? '');
    if (ownerUid && ownerUid !== uid) {
      throw crearErrorConCodigo(
        'validation/dni-ya-registrado',
        'Este número de DNI ya está registrado en otra cuenta de conductor.',
      );
    }
    await setDoc(refNuevo, {
      uid,
      created_at: String(existente.data()?.created_at ?? ahora),
      updated_at: ahora,
    });
  } else {
    await setDoc(refNuevo, {
      uid,
      created_at: ahora,
      updated_at: ahora,
    });
  }

  const anteriorLimpio = dniAnterior?.trim() ?? '';
  if (anteriorLimpio && anteriorLimpio !== dniLimpio && /^\d{8}$/.test(anteriorLimpio)) {
    try {
      const refAnterior = doc(db, COLECCION_DNIS, anteriorLimpio);
      const snapAnterior = await getDoc(refAnterior);
      if (snapAnterior.exists() && snapAnterior.data()?.uid === uid) {
        await deleteDoc(refAnterior);
      }
    } catch {
      // Mejor esfuerzo
    }
  }
}

function construirRolesActivos(
  perfil: Pick<Profile, 'rol' | 'roles'> | null,
  rolNuevo: UserRole,
): UserRole[] {
  const conjunto = new Set<UserRole>();
  if (perfil?.rol === 'pasajero' || perfil?.rol === 'conductor') {
    conjunto.add(perfil.rol);
  }
  if (Array.isArray(perfil?.roles)) {
    for (const r of perfil.roles) {
      if (r === 'pasajero' || r === 'conductor') {
        conjunto.add(r);
      }
    }
  }
  // Todo conductor también puede viajar como pasajero en su cuenta única
  if (rolNuevo === 'conductor') {
    conjunto.add('pasajero');
  }
  conjunto.add(rolNuevo);
  return Array.from(conjunto);
}

export const authRepository = {
  /**
   * Registra un nuevo usuario en Firebase Auth y crea su documento en Firestore.
   */
  async registrarConEmail(datos: {
    email: string;
    password: string;
    nombre: string;
    telefono: string;
    rol: UserRole;
    vehiculo?: string | null;
  }): Promise<{ user: User; perfil: Profile }> {
    const emailLimpio = validarEmail(datos.email);
    const passwordValida = validarContrasenaRegistro(datos.password);
    const nombreLimpio = validarNombreCompleto(datos.nombre);
    const telefonoE164 = normalizarTelefonoPeruE164(datos.telefono);

    let cred;
    try {
      cred = await createUserWithEmailAndPassword(
        auth,
        emailLimpio,
        passwordValida,
      );
    } catch (error) {
      throw crearErrorConCodigo(
        extraerCodigoErrorFirebase(error) || 'auth/register-failed',
        traducirErrorFirebaseAuth(error, 'registro'),
      );
    }

    const perfil = await this.crearPerfil(cred.user.uid, {
      nombre: nombreLimpio,
      telefono: telefonoE164,
      rol: datos.rol,
      vehiculo: datos.vehiculo,
      email: emailLimpio,
      telefono_verificado: false,
    });
    return { user: cred.user, perfil };
  },

  /**
   * Inicia sesión con correo y contraseña en Firebase Auth.
   * Bajo arquitectura de Cuenta Única Multi-Rol, si la cuenta ya existe con otro rol,
   * habilita automáticamente el rol de la app actual (en modo `pendiente` para conductores).
   */
  async iniciarSesionConEmail(
    email: string,
    password: string,
    rolEsperado?: UserRole,
  ): Promise<User> {
    const emailLimpio = validarEmail(email);
    const passwordValida = validarContrasenaLogin(password);

    let cred;
    try {
      cred = await signInWithEmailAndPassword(auth, emailLimpio, passwordValida);
    } catch (error) {
      throw crearErrorConCodigo(
        extraerCodigoErrorFirebase(error) || 'auth/login-failed',
        traducirErrorFirebaseAuth(error, 'login'),
      );
    }

    if (rolEsperado) {
      await this.activarRolEnPerfil(rolEsperado).catch(() => undefined);
    }
    return cred.user;
  },

  /**
   * Inicia sesión o registra usuario mediante Google Sign-In con su idToken.
   * Bajo Cuenta Única Multi-Rol, reutiliza la misma cuenta entre app-pasajero y app-conductor.
   */
  async iniciarSesionConGoogle(
    idToken: string,
    rolPorDefecto: UserRole = 'pasajero',
  ): Promise<{ user: User; perfil: Profile }> {
    const credential = GoogleAuthProvider.credential(idToken);
    const cred = await signInWithCredential(auth, credential);
    const user = cred.user;

    // Verificar si ya tiene perfil en Firestore
    let perfil = await this.obtenerPerfil(user.uid);
    if (perfil) {
      perfil = await this.activarRolEnPerfil(rolPorDefecto);
    } else {
      perfil = await this.crearPerfil(user.uid, {
        nombre: user.displayName || user.email?.split('@')[0] || 'Usuario',
        telefono: user.phoneNumber || '',
        rol: rolPorDefecto,
        email: user.email,
        foto_url: user.photoURL,
        telefono_verificado: Boolean(user.phoneNumber),
      });
    }

    // Si la cuenta de Google ya traía un teléfono verificado en Firebase Auth, sincronizar el índice único
    const telefonoAuthE164 = extraerTelefonoE164Seguro(user.phoneNumber);
    if (telefonoAuthE164) {
      await reclamarTelefonoEnIndice(user.uid, telefonoAuthE164).catch(() => undefined);
    }

    return { user, perfil };
  },

  /**
   * Habilita el rol solicitado (`pasajero` o `conductor`) dentro del perfil único
   * del usuario autenticado sin sobrescribir su `rol` original ni auto-aprobar KYC.
   */
  async activarRolEnPerfil(rol: UserRole): Promise<Profile> {
    const user = auth.currentUser;
    if (!user) throw new Error('Sesión no iniciada.');

    const perfilActual = await this.obtenerPerfil(user.uid);
    if (!perfilActual) {
      return this.crearPerfil(user.uid, {
        nombre: user.displayName || user.email?.split('@')[0] || 'Usuario',
        telefono: user.phoneNumber || '',
        rol,
        email: user.email,
        foto_url: user.photoURL,
        telefono_verificado: Boolean(user.phoneNumber),
      });
    }

    const yaTieneRol = tieneRol(perfilActual, rol);
    const faltaEstadoDocs =
      rol === 'conductor' && !perfilActual.estado_documentos;
    const rolesCalculados = construirRolesActivos(perfilActual, rol);
    const rolesActuales = Array.isArray(perfilActual.roles)
      ? perfilActual.roles
      : [];
    const rolesCambiaron =
      rolesCalculados.length !== rolesActuales.length ||
      rolesCalculados.some((r) => !rolesActuales.includes(r));

    if (yaTieneRol && !faltaEstadoDocs && !rolesCambiaron) {
      return perfilActual;
    }

    const ahora = new Date().toISOString();
    const payload: Record<string, unknown> = {
      roles: rolesCalculados,
      updated_at: ahora,
    };

    if (faltaEstadoDocs) {
      payload.estado_documentos = 'pendiente';
    }

    const docRef = doc(db, COLECCION_PERFILES, user.uid);
    await updateDoc(docRef, payload);

    const actualizado = await this.obtenerPerfil(user.uid);
    return actualizado ?? {
      ...perfilActual,
      roles: rolesCalculados,
      ...(faltaEstadoDocs ? { estado_documentos: 'pendiente' as const } : {}),
      updated_at: ahora,
    };
  },

  /**
   * Cierra la sesión activa en Firebase Auth.
   */
  async cerrarSesion(): Promise<void> {
    await signOut(auth);
  },

  /**
   * Obtiene el perfil del usuario autenticado actualmente en Firebase.
   */
  async obtenerPerfilActual(): Promise<Profile | null> {
    const user = auth.currentUser;
    if (!user) return null;
    return this.obtenerPerfil(user.uid);
  },

  /**
   * Obtiene un perfil por su UID de Firebase.
   */
  async obtenerPerfil(usuarioId: string): Promise<Profile | null> {
    const docRef = doc(db, COLECCION_PERFILES, usuarioId);
    const snap = await getDoc(docRef);
    if (!snap.exists()) return null;
    return { id: snap.id, ...snap.data() } as Profile;
  },

  /**
   * Crea o inicializa el documento de perfil en Firestore.
   * Garantiza que un cliente no pueda sobrescribir su rol ni auto-promoverse.
   */
  async crearPerfil(
    usuarioId: string,
    datos: {
      nombre: string;
      telefono: string;
      rol: UserRole;
      vehiculo?: string | null;
      email?: string | null;
      foto_url?: string | null;
      telefono_verificado?: boolean;
    },
  ): Promise<Profile> {
    const rolSeguro: UserRole =
      datos.rol === 'conductor' ? 'conductor' : 'pasajero';

    const docRef = doc(db, COLECCION_PERFILES, usuarioId);
    const existente = await getDoc(docRef);
    if (existente.exists()) {
      return { id: existente.id, ...existente.data() } as Profile;
    }

    const ahora = new Date().toISOString();
    const nuevoPerfil: Profile = {
      id: usuarioId,
      rol: rolSeguro,
      roles: rolSeguro === 'conductor' ? ['pasajero', 'conductor'] : ['pasajero'],
      nombre: datos.nombre,
      telefono: datos.telefono,
      telefono_verificado: Boolean(datos.telefono_verificado),
      email: datos.email ?? null,
      foto_url: datos.foto_url ?? null,
      calificacion_promedio: 5.0,
      total_calificaciones: 1,
      estado: 'disponible',
      esta_conectado: false,
      ubicacion_actual: null,
      ubicacion_lat: null,
      ubicacion_lng: null,
      vehiculo: datos.vehiculo ?? null,
      ...(rolSeguro === 'conductor' ? { estado_documentos: 'pendiente' as const } : {}),
      created_at: ahora,
      updated_at: ahora,
    };

    await setDoc(docRef, nuevoPerfil);
    return nuevoPerfil;
  },

  /**
   * Verifica en el índice único `telefonos_registrados` si el número ya está
   * verificado por otra cuenta ANTES de enviar un SMS por Firebase Phone Auth.
   */
  async verificarDisponibilidadTelefono(
    numeroTelefono: string,
  ): Promise<{
    disponible: boolean;
    esPropio: boolean;
    telefonoE164: string;
  }> {
    const user = auth.currentUser;
    if (!user) {
      throw crearErrorConCodigo(
        'auth/unauthenticated',
        'Debes iniciar sesión para verificar tu teléfono.',
      );
    }

    const telefonoE164 = normalizarTelefonoPeruE164(numeroTelefono);
    const snap = await getDoc(doc(db, COLECCION_TELEFONOS, telefonoE164));

    if (!snap.exists()) {
      return { disponible: true, esPropio: false, telefonoE164 };
    }

    const ownerUid = String(snap.data()?.uid ?? '');
    if (ownerUid === user.uid) {
      return { disponible: true, esPropio: true, telefonoE164 };
    }

    return { disponible: false, esPropio: false, telefonoE164 };
  },

  /**
   * Verifica en el índice único `dnis_registrados` si el DNI ya pertenece a otro conductor.
   */
  async verificarDisponibilidadDni(
    dni: string,
  ): Promise<{
    disponible: boolean;
    esPropio: boolean;
    dniLimpio: string;
  }> {
    const user = auth.currentUser;
    if (!user) {
      throw crearErrorConCodigo(
        'auth/unauthenticated',
        'Debes iniciar sesión para guardar tu documentación.',
      );
    }

    const dniLimpio = validarDniPeruano(dni);
    const snap = await getDoc(doc(db, COLECCION_DNIS, dniLimpio));

    if (!snap.exists()) {
      return { disponible: true, esPropio: false, dniLimpio };
    }

    const ownerUid = String(snap.data()?.uid ?? '');
    if (ownerUid === user.uid) {
      return { disponible: true, esPropio: true, dniLimpio };
    }

    return { disponible: false, esPropio: false, dniLimpio };
  },

  /**
   * Envía un SMS real mediante Firebase Phone Auth en entorno web (usando RecaptchaVerifier),
   * comprobando primero que el número no esté en uso por otra cuenta.
   */
  async enviarCodigoSmsWeb(
    numeroTelefono: string,
    appVerifier: ApplicationVerifier,
  ): Promise<{ verificationId: string; telefonoE164: string }> {
    const user = auth.currentUser;
    if (!user) throw new Error('Debes iniciar sesión para verificar tu teléfono.');

    const estadoTelefono = await this.verificarDisponibilidadTelefono(numeroTelefono);
    if (!estadoTelefono.disponible) {
      throw crearErrorConCodigo(
        'auth/telefono-ya-registrado',
        'Este número de celular ya está registrado y verificado en otra cuenta. Inicia sesión con esa cuenta o utiliza otro número.',
      );
    }

    const provider = new PhoneAuthProvider(auth);
    try {
      const verificationId = await provider.verifyPhoneNumber(
        estadoTelefono.telefonoE164,
        appVerifier,
      );
      return { verificationId, telefonoE164: estadoTelefono.telefonoE164 };
    } catch (error) {
      throw crearErrorConCodigo(
        extraerCodigoErrorFirebase(error) || 'auth/phone-send-failed',
        traducirErrorFirebaseAuth(error, 'telefono'),
      );
    }
  },

  /**
   * Envía un SMS de verificación mediante el SDK nativo de Firebase Auth
   * (Google Play Services / Play Integrity en Android; APNs en iOS),
   * comprobando primero que el número no pertenezca a otra cuenta.
   */
  async enviarCodigoSmsNativo(
    numeroTelefono: string,
    forzarReenvio = false,
  ): Promise<{
    verificationId: string;
    telefonoE164: string;
    codigoAutoVerificado: string | null;
  }> {
    const user = auth.currentUser;
    if (!user) throw new Error('Debes iniciar sesión para verificar tu teléfono.');

    const estadoTelefono = await this.verificarDisponibilidadTelefono(numeroTelefono);
    if (!estadoTelefono.disponible) {
      throw crearErrorConCodigo(
        'auth/telefono-ya-registrado',
        'Este número de celular ya está registrado y verificado en otra cuenta. Inicia sesión con esa cuenta o utiliza otro número.',
      );
    }

    try {
      const resultado = await iniciarVerificacionTelefonoNativa(
        estadoTelefono.telefonoE164,
        forzarReenvio,
      );
      return {
        verificationId: resultado.verificationId,
        telefonoE164: estadoTelefono.telefonoE164,
        codigoAutoVerificado: resultado.codigoAutoVerificado,
      };
    } catch (error) {
      throw crearErrorConCodigo(
        extraerCodigoErrorFirebase(error) || 'auth/phone-send-failed',
        traducirErrorFirebaseAuth(error, 'telefono'),
      );
    }
  },

  /**
   * Si Firebase Auth ya tiene un `phoneNumber` vinculado al usuario actual,
   * refresca el token y sincroniza `perfiles/{uid}` y `telefonos_registrados`.
   */
  async sincronizarTelefonoYaVerificadoEnAuth(): Promise<Profile | null> {
    const user = auth.currentUser;
    if (!user || !user.phoneNumber) return null;

    await user.getIdToken(true);
    const perfilActual = await this.obtenerPerfil(user.uid);
    const telefonoE164 = extraerTelefonoE164Seguro(user.phoneNumber);
    if (telefonoE164) {
      await reclamarTelefonoEnIndice(
        user.uid,
        telefonoE164,
        perfilActual?.telefono,
      );
    }

    const perfilDocRef = doc(db, COLECCION_PERFILES, user.uid);
    const ahora = new Date().toISOString();
    await updateDoc(perfilDocRef, {
      telefono: user.phoneNumber,
      telefono_verificado: true,
      updated_at: ahora,
    });

    return this.obtenerPerfil(user.uid);
  },

  /**
   * Confirma el código SMS de 6 dígitos emitido por Firebase Phone Auth,
   * vincula el número a Firebase Auth (`updatePhoneNumber`), refresca el token JWT,
   * reserva el número en `telefonos_registrados` y actualiza `perfiles/{uid}`.
   */
  async confirmarCodigoTelefonoFirebase(
    verificationId: string,
    codigoIngresado: string,
    telefonoE164: string,
  ): Promise<Profile> {
    const user = auth.currentUser;
    if (!user) throw new Error('Sesión no iniciada.');

    const verifLimpio = verificationId.trim();
    if (!verifLimpio) {
      throw crearErrorConCodigo(
        'auth/missing-verification-id',
        'No hay solicitud de verificación activa. Solicita un nuevo código SMS.',
      );
    }

    const codigoLimpio = validarCodigoOtp(codigoIngresado);
    const telefonoNormalizado = normalizarTelefonoPeruE164(telefonoE164);

    // Doble verificación contra carreras simultáneas antes de vincular la credencial
    const estadoTelefono = await this.verificarDisponibilidadTelefono(telefonoNormalizado);
    if (!estadoTelefono.disponible) {
      throw crearErrorConCodigo(
        'auth/telefono-ya-registrado',
        'Este número de celular ya está registrado y verificado en otra cuenta. Inicia sesión con esa cuenta o utiliza otro número.',
      );
    }

    const perfilPrevio = await this.obtenerPerfil(user.uid);
    const credential = PhoneAuthProvider.credential(verifLimpio, codigoLimpio);

    try {
      await updatePhoneNumber(user, credential);
    } catch (error) {
      throw crearErrorConCodigo(
        extraerCodigoErrorFirebase(error) || 'auth/phone-confirm-failed',
        traducirErrorFirebaseAuth(error, 'telefono'),
      );
    }

    await user.getIdToken(true);
    const telefonoFinal = user.phoneNumber ?? telefonoNormalizado;
    const telefonoFinalE164 = extraerTelefonoE164Seguro(telefonoFinal) ?? telefonoNormalizado;

    await reclamarTelefonoEnIndice(
      user.uid,
      telefonoFinalE164,
      perfilPrevio?.telefono,
    );

    const perfilDocRef = doc(db, COLECCION_PERFILES, user.uid);
    const ahora = new Date().toISOString();
    await updateDoc(perfilDocRef, {
      telefono: telefonoFinal,
      telefono_verificado: true,
      updated_at: ahora,
    });

    const actualizado = await this.obtenerPerfil(user.uid);
    if (!actualizado) {
      throw new Error('No se pudo recuperar el perfil actualizado.');
    }
    return actualizado;
  },

  async actualizarVehiculo(vehiculo: string): Promise<Profile> {
    const user = auth.currentUser;
    if (!user) throw new Error('Sesión no iniciada.');

    const docRef = doc(db, COLECCION_PERFILES, user.uid);
    const ahora = new Date().toISOString();
    await updateDoc(docRef, { vehiculo, updated_at: ahora });

    const actualizado = await this.obtenerPerfil(user.uid);
    if (!actualizado) throw new Error('No se encontró el perfil.');
    return actualizado;
  },

  async actualizarEstado(estado: RiderStatus): Promise<Profile> {
    const user = auth.currentUser;
    if (!user) throw new Error('Sesión no iniciada.');

    const docRef = doc(db, COLECCION_PERFILES, user.uid);
    const ahora = new Date().toISOString();
    await updateDoc(docRef, { estado, updated_at: ahora });

    const actualizado = await this.obtenerPerfil(user.uid);
    if (!actualizado) throw new Error('No se encontró el perfil.');
    return actualizado;
  },

  async actualizarConexion(estaConectado: boolean): Promise<Profile> {
    const user = auth.currentUser;
    if (!user) throw new Error('Sesión no iniciada.');

    const docRef = doc(db, COLECCION_PERFILES, user.uid);
    const ahora = new Date().toISOString();
    await updateDoc(docRef, {
      esta_conectado: estaConectado,
      updated_at: ahora,
    });

    const actualizado = await this.obtenerPerfil(user.uid);
    if (!actualizado) throw new Error('No se encontró el perfil.');
    return actualizado;
  },

  /**
   * Se suscribe en tiempo real a los cambios de un perfil en Firestore.
   */
  suscribirPerfil(
    usuarioId: string,
    callback: (perfil: Profile | null) => void,
    onError?: (error: Error) => void,
  ): () => void {
    const docRef = doc(db, COLECCION_PERFILES, usuarioId);
    return onSnapshot(
      docRef,
      (snap) => {
        if (!snap.exists()) {
          callback(null);
          return;
        }
        callback({ id: snap.id, ...snap.data() } as Profile);
      },
      (error) => {
        console.warn('[authRepository] Error en suscribirPerfil:', error);
        onError?.(error);
      },
    );
  },

  async actualizarDocumentosConductor(datos: {
    vehiculo: string;
    dni_conductor: string;
    licencia_conductor: string;
    soat_conductor: string;
  }): Promise<Profile> {
    const user = auth.currentUser;
    if (!user) throw new Error('Sesión no iniciada.');

    const datosValidos = validarDocumentosConductor(datos);
    const estadoDni = await this.verificarDisponibilidadDni(
      datosValidos.dni_conductor,
    );
    if (!estadoDni.disponible) {
      throw crearErrorConCodigo(
        'validation/dni-ya-registrado',
        'Este número de DNI ya está registrado en otra cuenta de conductor.',
      );
    }

    const perfilPrevio = await this.obtenerPerfil(user.uid);
    await reclamarDniEnIndice(
      user.uid,
      datosValidos.dni_conductor,
      perfilPrevio?.dni_conductor,
    );

    const docRef = doc(db, COLECCION_PERFILES, user.uid);
    const ahora = new Date().toISOString();
    await updateDoc(docRef, {
      vehiculo: datosValidos.vehiculo,
      dni_conductor: datosValidos.dni_conductor,
      licencia_conductor: datosValidos.licencia_conductor,
      soat_conductor: datosValidos.soat_conductor,
      estado_documentos: 'en_revision',
      updated_at: ahora,
    });

    const actualizado = await this.obtenerPerfil(user.uid);
    if (!actualizado) throw new Error('No se encontró el perfil.');
    return actualizado;
  },

  async actualizarUbicacion(latitud: number, longitud: number): Promise<void> {
    const user = auth.currentUser;
    if (!user) throw new Error('Sesión no iniciada.');

    const docRef = doc(db, COLECCION_PERFILES, user.uid);
    const ahora = new Date().toISOString();
    await updateDoc(docRef, {
      ubicacion_lat: latitud,
      ubicacion_lng: longitud,
      ubicacion_actual: `SRID=4326;POINT(${longitud} ${latitud})`,
      updated_at: ahora,
    });
  },

  async actualizarPushToken(token: string): Promise<void> {
    const user = auth.currentUser;
    const limpio = token.trim();
    if (!user || !limpio) return;

    const docRef = doc(db, COLECCION_PERFILES, user.uid);
    const ahora = new Date().toISOString();
    await updateDoc(docRef, {
      push_token: limpio,
      push_token_updated_at: ahora,
      updated_at: ahora,
    });
  },

  async guardarLugaresFavoritos(lugares: LugarFavorito[]): Promise<LugarFavorito[]> {
    const user = auth.currentUser;
    if (!user) throw new Error('Sesión no iniciada.');

    const limpios = lugares.slice(0, 8).map((l) => ({
      id: l.id,
      etiqueta: l.etiqueta.trim().slice(0, 32),
      direccion: l.direccion.trim().slice(0, 140),
      latitude: l.latitude,
      longitude: l.longitude,
      tipo: l.tipo ?? 'otro',
    }));

    const docRef = doc(db, COLECCION_PERFILES, user.uid);
    await updateDoc(docRef, {
      lugares_favoritos: limpios,
      updated_at: new Date().toISOString(),
    });
    return limpios;
  },

  /**
   * Elimina los datos personales del usuario (cumplimiento obligatorio Google Play Store),
   * libera índices de unicidad (teléfono y DNI), borra fotos KYC y elimina las credenciales de Firebase Auth.
   */
  async eliminarMiCuenta(): Promise<{ authEliminada: boolean }> {
    const user = auth.currentUser;
    if (!user) throw new Error('Sesión no iniciada.');

    const uid = user.uid;
    const estadosActivos = new Set([
      'buscando',
      'aceptado',
      'en_camino_origen',
      'en_punto_recojo',
      'en_curso',
    ]);

    const [snapPasajero, snapConductor] = await Promise.all([
      getDocs(query(collection(db, 'solicitudes_viaje'), where('pasajero_id', '==', uid))),
      getDocs(query(collection(db, 'solicitudes_viaje'), where('conductor_id', '==', uid))),
    ]);

    const tieneViajeActivo = [...snapPasajero.docs, ...snapConductor.docs].some((d) =>
      estadosActivos.has(String(d.data().estado ?? '')),
    );
    if (tieneViajeActivo) {
      throw new Error(
        'Tienes un viaje activo en este momento. Finalízalo o cancélalo antes de eliminar tu cuenta.',
      );
    }

    const perfilActual = await this.obtenerPerfil(uid);
    const ahora = new Date().toISOString();

    // 1) Liberar índices de unicidad de teléfono y DNI (mejor esfuerzo)
    const telE164 = extraerTelefonoE164Seguro(perfilActual?.telefono);
    if (telE164) {
      await deleteDoc(doc(db, COLECCION_TELEFONOS, telE164)).catch(() => undefined);
    }
    const dniLimpio = perfilActual?.dni_conductor?.replace(/\D/g, '') ?? '';
    if (dniLimpio.length === 8) {
      await deleteDoc(doc(db, COLECCION_DNIS, dniLimpio)).catch(() => undefined);
    }

    // 2) Eliminar subcolección de fotos KYC
    try {
      const kycSnap = await getDocs(
        collection(db, COLECCION_PERFILES, uid, 'documentos_kyc'),
      );
      await Promise.all(kycSnap.docs.map((d) => deleteDoc(d.ref).catch(() => undefined)));
    } catch {
      // Continuar limpieza
    }

    // 3) Anonimizar perfil para preservar integridad referencial de viajes completados sin PII
    await updateDoc(doc(db, COLECCION_PERFILES, uid), {
      nombre: 'Cuenta eliminada',
      telefono: '',
      telefono_verificado: false,
      email: null,
      foto_url: null,
      esta_conectado: false,
      estado: 'offline',
      ubicacion_actual: null,
      ubicacion_lat: null,
      ubicacion_lng: null,
      vehiculo: null,
      dni_conductor: null,
      licencia_conductor: null,
      soat_conductor: null,
      lugares_favoritos: [],
      push_token: null,
      push_token_updated_at: null,
      cuenta_eliminada: true,
      updated_at: ahora,
    });

    // 4) Registrar constancia de solicitud en solicitudes_eliminacion
    await addDoc(collection(db, 'solicitudes_eliminacion'), {
      uid,
      correo: null,
      telefono: null,
      motivo: 'Eliminación voluntaria desde la app móvil',
      origen: 'app_movil',
      estado: 'completada',
      created_at: ahora,
    }).catch(() => undefined);

    // 5) Eliminar credenciales en Firebase Auth
    let authEliminada = false;
    try {
      await deleteUser(user);
      authEliminada = true;
    } catch (err) {
      const code = extraerCodigoErrorFirebase(err);
      if (code !== 'auth/requires-recent-login') {
        console.warn('[authRepository] No se pudo eliminar Auth user:', err);
      }
      await signOut(auth).catch(() => undefined);
    }

    return { authEliminada };
  },
};