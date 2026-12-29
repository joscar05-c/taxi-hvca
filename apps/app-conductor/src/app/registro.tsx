import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Link, Redirect } from 'expo-router';

import {
  Button,
  BotonGoogle,
  Input,
  PantallaAuthStitch,
  authRepository,
  colores,
  normalizarTelefonoPeruE164,
  radios,
  traducirErrorFirebaseAuth,
  useAuthStore,
  useGoogleLogin,
  validarContrasenaRegistro,
  validarEmail,
  validarNombreCompleto,
} from '@hvca/shared';

export default function PantallaRegistro() {
  const { session, authError, setAuthError } = useAuthStore();
  const [nombre, setNombre] = useState('');
  const [email, setEmail] = useState('');
  const [telefono, setTelefono] = useState('');
  const [password, setPassword] = useState('');
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const {
    iniciarConGoogle,
    cargando: cargandoGoogle,
    error: errorGoogle,
  } = useGoogleLogin('conductor');

  const errorVisible = error || errorGoogle || authError;

  if (session) {
    return <Redirect href="/(tabs)/inicio" />;
  }

  async function registrar() {
    setError(null);
    setAuthError(null);

    if (!nombre.trim() || !email.trim() || !telefono.trim() || !password) {
      setError('Completa todos los campos.');
      return;
    }

    let nombreValido: string;
    let emailValido: string;
    let telefonoValido: string;
    let passwordValida: string;
    try {
      nombreValido = validarNombreCompleto(nombre);
      emailValido = validarEmail(email);
      telefonoValido = normalizarTelefonoPeruE164(telefono);
      passwordValida = validarContrasenaRegistro(password);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Revisa los datos ingresados.');
      return;
    }

    setCargando(true);
    try {
      await authRepository.registrarConEmail({
        email: emailValido,
        password: passwordValida,
        nombre: nombreValido,
        telefono: telefonoValido,
        rol: 'conductor',
      });
      setError(null);
    } catch (e) {
      setError(traducirErrorFirebaseAuth(e, 'registro'));
    } finally {
      setCargando(false);
    }
  }

  return (
    <PantallaAuthStitch
      rol="conductor"
      titulo="Afíliate hoy"
      subtitulo="Regístrate en Haku Ride Conductor y genera ingresos en Huancavelica"
    >
      <BotonGoogle
        onPress={() => {
          setAuthError(null);
          void iniciarConGoogle();
        }}
        cargando={cargandoGoogle}
        label="Registrarse con Google"
      />

      <View style={styles.separadorContainer}>
        <View style={styles.linea} />
        <Text style={styles.textoSeparador}>o con correo electrónico</Text>
        <View style={styles.linea} />
      </View>

      <Input
        etiqueta="Nombre completo"
        value={nombre}
        onChangeText={setNombre}
        autoCapitalize="words"
        autoComplete="name"
        placeholder="Carlos Quispe"
        testID="registro-nombre"
      />
      <Input
        etiqueta="Correo electrónico"
        value={email}
        onChangeText={setEmail}
        keyboardType="email-address"
        autoComplete="email"
        placeholder="carlos@ejemplo.com"
        contenedorEstilo={styles.campo}
        testID="registro-email"
      />
      <Input
        etiqueta="Número de celular"
        prefijo="+51"
        value={telefono}
        onChangeText={setTelefono}
        keyboardType="phone-pad"
        autoComplete="tel"
        placeholder="967 845 210"
        contenedorEstilo={styles.campo}
        testID="registro-telefono"
      />
      <Input
        etiqueta="Contraseña"
        value={password}
        onChangeText={setPassword}
        esContrasena
        autoComplete="password-new"
        placeholder="Mínimo 6 caracteres"
        contenedorEstilo={styles.campo}
        testID="registro-password"
      />

      {errorVisible ? (
        <View style={styles.bannerError}>
          <Text style={styles.textoError}>{errorVisible}</Text>
        </View>
      ) : null}

      <Button
        label="Crear cuenta de conductor"
        tamano="lg"
        onPress={registrar}
        cargando={cargando}
        estilo={styles.boton}
      />

      <View style={styles.pieEnlace}>
        <Text style={styles.textoPie}>¿Ya tienes cuenta? </Text>
        <Link href="/login" style={styles.enlace}>
          Inicia sesión
        </Link>
      </View>
    </PantallaAuthStitch>
  );
}

const styles = StyleSheet.create({
  campo: {
    marginTop: 14,
  },
  bannerError: {
    marginTop: 14,
    backgroundColor: colores.peligroSuave,
    borderRadius: radios.md,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  textoError: {
    color: colores.peligroOscuro,
    fontSize: 13,
    fontWeight: '600',
  },
  boton: {
    marginTop: 18,
  },
  separadorContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: 18,
  },
  linea: {
    flex: 1,
    height: 1,
    backgroundColor: colores.borde,
  },
  textoSeparador: {
    paddingHorizontal: 12,
    fontSize: 12,
    color: colores.textoSuave,
    fontWeight: '500',
  },
  pieEnlace: {
    marginTop: 20,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
  },
  textoPie: {
    fontSize: 14,
    color: colores.textoSuave,
  },
  enlace: {
    fontSize: 14,
    color: colores.primario,
    fontWeight: '800',
  },
});
