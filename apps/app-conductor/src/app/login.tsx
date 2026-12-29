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
  radios,
  traducirErrorFirebaseAuth,
  useAuthStore,
  useGoogleLogin,
  validarContrasenaLogin,
  validarEmail,
} from '@hvca/shared';

export default function PantallaLogin() {
  const { session, authError, setAuthError } = useAuthStore();
  const [email, setEmail] = useState('');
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

  async function iniciarSesion() {
    setError(null);
    setAuthError(null);
    if (!email.trim() || !password) {
      setError('Completa el correo y la contraseña.');
      return;
    }

    let emailValido: string;
    let passwordValida: string;
    try {
      emailValido = validarEmail(email);
      passwordValida = validarContrasenaLogin(password);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Revisa tus credenciales.');
      return;
    }

    setCargando(true);
    try {
      await authRepository.iniciarSesionConEmail(
        emailValido,
        passwordValida,
        'conductor',
      );
    } catch (e) {
      setError(traducirErrorFirebaseAuth(e, 'login'));
    } finally {
      setCargando(false);
    }
  }

  return (
    <PantallaAuthStitch
      rol="conductor"
      titulo={'¡Bienvenido,\nConductor!'}
      subtitulo="Conéctate en Huancavelica y recibe viajes seguros cuando tú quieras"
    >
      <Input
        etiqueta="Correo electrónico"
        value={email}
        onChangeText={setEmail}
        keyboardType="email-address"
        autoComplete="email"
        placeholder="tucorreo@ejemplo.com"
        testID="login-email"
      />
      <Input
        etiqueta="Contraseña"
        value={password}
        onChangeText={setPassword}
        esContrasena
        autoComplete="password"
        placeholder="••••••••"
        testID="login-password"
        contenedorEstilo={styles.campo}
      />

      {errorVisible ? (
        <View style={styles.bannerError}>
          <Text style={styles.textoError}>{errorVisible}</Text>
        </View>
      ) : null}

      <Button
        label="Continuar"
        tamano="lg"
        onPress={iniciarSesion}
        cargando={cargando}
        estilo={styles.boton}
      />

      <View style={styles.separadorContainer}>
        <View style={styles.linea} />
        <Text style={styles.textoSeparador}>o continúa con</Text>
        <View style={styles.linea} />
      </View>

      <BotonGoogle
        onPress={() => {
          setAuthError(null);
          void iniciarConGoogle();
        }}
        cargando={cargandoGoogle}
        label="Continuar con Google"
      />

      <View style={styles.pieEnlace}>
        <Text style={styles.textoPie}>¿Aún no conduces con nosotros? </Text>
        <Link href="/registro" style={styles.enlace}>
          Regístrate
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
