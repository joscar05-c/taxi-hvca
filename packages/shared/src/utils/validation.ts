export interface ErrorAuthConCodigo extends Error {
  code: string;
}

export interface DocumentosConductorInput {
  vehiculo: string;
  dni_conductor: string;
  licencia_conductor: string;
  soat_conductor: string;
}

export type ContextoErrorAuth = 'general' | 'telefono' | 'login' | 'registro';

const REGEX_TELEFONO_PERU = /^(?:\+?51)?9\d{8}$/;
const REGEX_EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const REGEX_NOMBRE_VALIDO = /^[a-zA-ZáéíóúÁÉÍÓÚñÑüÜ\s'.-]+$/;
const REGEX_CONTIENE_LETRAS = /[a-zA-ZáéíóúÁÉÍÓÚñÑüÜ]{2,}/;
const REGEX_DNI_PERU = /^\d{8}$/;
const REGEX_LICENCIA_PERU = /^[A-Z0-9-]{6,15}$/;
const REGEX_SOAT = /^[A-Z0-9-]{5,25}$/;
const REGEX_CODIGO_OTP = /^\d{6}$/;

/**
 * Crea un objeto Error conservando el código de error para decisiones en UI.
 */
export function crearErrorConCodigo(
  code: string,
  mensaje: string,
): ErrorAuthConCodigo {
  const err = new Error(mensaje) as ErrorAuthConCodigo;
  err.code = code;
  return err;
}

/**
 * Extrae el código estándar (`auth/...` o `permission-denied`) desde un error de Firebase.
 */
export function extraerCodigoErrorFirebase(error: unknown): string {
  if (typeof error === 'object' && error !== null && 'code' in error) {
    const rawCode = String((error as { code?: unknown }).code ?? '').trim();
    if (rawCode) return rawCode;
  }

  if (error instanceof Error) {
    const match = error.message.match(/\(((?:auth|firestore)\/[a-z0-9-]+)\)/i);
    if (match?.[1]) return match[1].toLowerCase();
  }

  return '';
}

/**
 * Valida un número celular peruano (9 dígitos iniciando en 9, con o sin prefijo +51)
 * y lo devuelve normalizado en formato E.164 estricto (`+519XXXXXXXX`).
 */
export function normalizarTelefonoPeruE164(numeroTelefono: string): string {
  const telLimpio = numeroTelefono.trim().replace(/[\s\-()]+/g, '');
  if (!REGEX_TELEFONO_PERU.test(telLimpio)) {
    throw crearErrorConCodigo(
      'auth/invalid-phone-number',
      'Ingresa un número de celular peruano válido (9 dígitos comenzando con 9).',
    );
  }
  const soloDigitos = telLimpio.replace(/^\+?51/, '');
  return `+51${soloDigitos}`;
}

/**
 * Valida y normaliza un correo electrónico.
 */
export function validarEmail(email: string): string {
  const limpio = email.trim().toLowerCase();
  if (!limpio || limpio.length > 254 || !REGEX_EMAIL.test(limpio)) {
    throw crearErrorConCodigo(
      'auth/invalid-email',
      'Ingresa un correo electrónico válido (ejemplo: usuario@correo.com).',
    );
  }
  return limpio;
}

/**
 * Valida y normaliza un nombre completo (mínimo 3 caracteres con letras reales).
 */
export function validarNombreCompleto(nombre: string): string {
  const limpio = nombre.trim().replace(/\s+/g, ' ');
  if (
    limpio.length < 3 ||
    limpio.length > 80 ||
    !REGEX_NOMBRE_VALIDO.test(limpio) ||
    !REGEX_CONTIENE_LETRAS.test(limpio)
  ) {
    throw crearErrorConCodigo(
      'validation/invalid-name',
      'Ingresa tu nombre completo real (mínimo 3 letras, sin números ni símbolos).',
    );
  }
  return limpio;
}

/**
 * Valida contraseña al crear cuenta.
 */
export function validarContrasenaRegistro(password: string): string {
  if (!password || password.trim().length < 6) {
    throw crearErrorConCodigo(
      'auth/weak-password',
      'La contraseña debe tener al menos 6 caracteres.',
    );
  }
  if (password.length > 128) {
    throw crearErrorConCodigo(
      'validation/password-too-long',
      'La contraseña no puede superar los 128 caracteres.',
    );
  }
  return password;
}

/**
 * Valida contraseña al iniciar sesión.
 */
export function validarContrasenaLogin(password: string): string {
  if (!password || password.length === 0) {
    throw crearErrorConCodigo(
      'validation/missing-password',
      'Ingresa tu contraseña para continuar.',
    );
  }
  return password;
}

/**
 * Valida un código OTP SMS de 6 dígitos.
 */
export function validarCodigoOtp(codigo: string): string {
  const limpio = codigo.trim();
  if (!REGEX_CODIGO_OTP.test(limpio)) {
    throw crearErrorConCodigo(
      'auth/invalid-verification-code',
      'El código SMS debe tener exactamente 6 dígitos numéricos.',
    );
  }
  return limpio;
}

/**
 * Valida un DNI peruano (8 dígitos numéricos, descartando ceros consecutivos).
 */
export function validarDniPeruano(dni: string): string {
  const limpio = dni.trim();
  if (!REGEX_DNI_PERU.test(limpio) || limpio === '00000000') {
    throw crearErrorConCodigo(
      'validation/invalid-dni',
      'El DNI debe tener exactamente 8 dígitos numéricos válidos.',
    );
  }
  return limpio;
}

/**
 * Valida y normaliza el paquete completo de documentación KYC del conductor.
 */
export function validarDocumentosConductor(
  datos: DocumentosConductorInput,
): DocumentosConductorInput {
  const vehiculo = datos.vehiculo.trim().replace(/\s+/g, ' ');
  if (
    vehiculo.length < 6 ||
    vehiculo.length > 80 ||
    !/[a-zA-ZáéíóúÁÉÍÓÚñÑ]/.test(vehiculo) ||
    !/\d/.test(vehiculo)
  ) {
    throw crearErrorConCodigo(
      'validation/invalid-vehicle',
      'Ingresa marca, modelo y placa de tu vehículo (ej. Toyota Yaris Blanco · ABC-123).',
    );
  }

  const dni_conductor = validarDniPeruano(datos.dni_conductor);

  const licencia_conductor = datos.licencia_conductor.trim().toUpperCase();
  if (
    !REGEX_LICENCIA_PERU.test(licencia_conductor) ||
    !/\d/.test(licencia_conductor)
  ) {
    throw crearErrorConCodigo(
      'validation/invalid-license',
      'Ingresa un número de licencia (Brevete) válido de 6 a 15 caracteres alfanuméricos (ej. Q12345678).',
    );
  }

  const soat_conductor = datos.soat_conductor.trim().toUpperCase();
  if (!REGEX_SOAT.test(soat_conductor)) {
    throw crearErrorConCodigo(
      'validation/invalid-soat',
      'Ingresa un número o código de póliza SOAT válido (mínimo 5 caracteres alfanuméricos).',
    );
  }

  return {
    vehiculo,
    dni_conductor,
    licencia_conductor,
    soat_conductor,
  };
}

/**
 * Indica si un error corresponde a un teléfono ya vinculado a otra cuenta.
 */
export function esErrorTelefonoEnUso(error: unknown): boolean {
  const code = extraerCodigoErrorFirebase(error);
  return (
    code === 'auth/telefono-ya-registrado' ||
    code === 'auth/account-exists-with-different-credential' ||
    code === 'auth/credential-already-in-use' ||
    code === 'auth/phone-number-already-exists'
  );
}

/**
 * Indica si la sesión OTP expiró o quedó inválida y el usuario debe volver a pedir SMS.
 */
export function esErrorSesionOtpInvalida(error: unknown): boolean {
  const code = extraerCodigoErrorFirebase(error);
  return (
    code === 'auth/code-expired' ||
    code === 'auth/session-expired' ||
    code === 'auth/invalid-verification-id' ||
    code === 'auth/missing-verification-id'
  );
}

/**
 * Traduce cualquier código de Firebase Auth / Firestore a un mensaje claro en español.
 */
export function traducirErrorFirebaseAuth(
  error: unknown,
  contexto: ContextoErrorAuth = 'general',
): string {
  const code = extraerCodigoErrorFirebase(error);

  switch (code) {
    case 'auth/telefono-ya-registrado':
    case 'auth/credential-already-in-use':
    case 'auth/phone-number-already-exists':
      return 'Este número de celular ya está registrado en otra cuenta. Inicia sesión con esa cuenta o utiliza otro número.';
    case 'auth/account-exists-with-different-credential':
      return contexto === 'telefono'
        ? 'Este número de celular ya está registrado en otra cuenta. Inicia sesión con esa cuenta o utiliza otro número.'
        : 'Ya existe una cuenta registrada con otro método de acceso. Inicia sesión usando tu método original.';
    case 'auth/provider-already-linked':
      return 'Tu cuenta ya tiene un número de teléfono vinculado.';
    case 'auth/email-already-in-use':
      return 'Este correo electrónico ya está registrado. Inicia sesión o utiliza otro correo.';
    case 'auth/invalid-email':
      return 'El formato del correo electrónico no es válido.';
    case 'auth/weak-password':
      return 'La contraseña es muy débil. Usa al menos 6 caracteres.';
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Correo o contraseña incorrectos. Verifica tus datos e inténtalo nuevamente.';
    case 'auth/user-disabled':
      return 'Esta cuenta se encuentra deshabilitada. Comunícate con soporte.';
    case 'auth/invalid-verification-code':
      return 'El código SMS ingresado es incorrecto. Verifica los 6 dígitos e inténtalo nuevamente.';
    case 'auth/invalid-verification-id':
    case 'auth/missing-verification-id':
      return 'La sesión de verificación ya no es válida. Solicita un nuevo código SMS.';
    case 'auth/code-expired':
    case 'auth/session-expired':
      return 'El código SMS ha expirado. Solicita un nuevo código.';
    case 'auth/requires-recent-login':
      return 'Por seguridad, cierra sesión y vuelve a iniciar sesión antes de cambiar tu número.';
    case 'auth/too-many-requests':
      return 'Demasiados intentos realizados. Espera unos minutos antes de volver a intentarlo.';
    case 'auth/invalid-phone-number':
      return 'El número de celular ingresado no es válido. Usa 9 dígitos comenzando con 9.';
    case 'auth/missing-client-identifier':
    case 'auth/app-not-authorized':
      return 'La app Android no está autorizada para Phone Auth. Verifica las huellas SHA-1/SHA-256 en Firebase Console.';
    case 'auth/quota-exceeded':
      return 'Se agotó la cuota diaria de envío de SMS en Firebase. Inténtalo más tarde.';
    case 'auth/captcha-check-failed':
      return 'No se pudo completar la verificación de seguridad de Google Play Services.';
    case 'auth/network-request-failed':
      return 'Sin conexión a internet. Verifica tu red e inténtalo nuevamente.';
    case 'auth/operation-not-allowed':
      return 'Este método de acceso no está habilitado en el servidor.';
    case 'permission-denied':
    case 'firestore/permission-denied':
      return 'No tienes permisos suficientes para completar esta operación.';
    default:
      if (error instanceof Error && error.message.trim().length > 0) {
        if (/^Firebase:\s*Error\s*\(/i.test(error.message)) {
          return contexto === 'telefono'
            ? 'No se pudo completar la verificación telefónica. Inténtalo nuevamente.'
            : 'No se pudo completar la operación de autenticación. Inténtalo nuevamente.';
        }
        return error.message;
      }
      return contexto === 'telefono'
        ? 'No se pudo validar el código SMS.'
        : 'Ocurrió un error inesperado de autenticación.';
  }
}
