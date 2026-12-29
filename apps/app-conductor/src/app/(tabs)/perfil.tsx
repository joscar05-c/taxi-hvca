import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { Redirect } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  Button,
  CabeceraPantallaStitch,
  DOCUMENTOS_KYC_ITEMS,
  Icono,
  Input,
  SeccionLegalYCuenta,
  SeccionVerificacionTelefono,
  TarjetaCambioApp,
  authRepository,
  colores,
  kycRepository,
  radios,
  sombras,
  traducirErrorFirebaseAuth,
  useAlturaTeclado,
  useAuthStore,
  useDialog,
  useToast,
  validarDocumentosConductor,
  type DocumentoKycFoto,
  type NombreIcono,
  type TipoDocumentoKyc,
} from '@hvca/shared';

export default function PantallaPerfilConductor() {
  const insets = useSafeAreaInsets();
  const alturaTeclado = useAlturaTeclado();
  const { session, perfil, setPerfil } = useAuthStore();
  const dialog = useDialog();
  const toast = useToast();
  const [cerrandoSesion, setCerrandoSesion] = useState(false);

  const [vehiculo, setVehiculo] = useState(perfil?.vehiculo ?? '');
  const [dni, setDni] = useState(perfil?.dni_conductor ?? '');
  const [licencia, setLicencia] = useState(perfil?.licencia_conductor ?? '');
  const [soat, setSoat] = useState(perfil?.soat_conductor ?? '');
  const [guardandoDocs, setGuardandoDocs] = useState(false);
  const [errorDocs, setErrorDocs] = useState<string | null>(null);
  const [exitoDocs, setExitoDocs] = useState<string | null>(null);
  const [fotosKyc, setFotosKyc] = useState<
    Partial<Record<TipoDocumentoKyc, DocumentoKycFoto>>
  >({});
  const [subiendoFotoTipo, setSubiendoFotoTipo] =
    useState<TipoDocumentoKyc | null>(null);

  const userId = session?.user?.id;

  useEffect(() => {
    if (!userId) return;
    return kycRepository.suscribirFotosKyc(userId, setFotosKyc);
  }, [userId]);

  useEffect(() => {
    if (perfil?.vehiculo) setVehiculo(perfil.vehiculo);
  }, [perfil?.vehiculo]);

  useEffect(() => {
    if (perfil?.dni_conductor) setDni(perfil.dni_conductor);
  }, [perfil?.dni_conductor]);

  useEffect(() => {
    if (perfil?.licencia_conductor) setLicencia(perfil.licencia_conductor);
  }, [perfil?.licencia_conductor]);

  useEffect(() => {
    if (perfil?.soat_conductor) setSoat(perfil.soat_conductor);
  }, [perfil?.soat_conductor]);

  if (!session) {
    return <Redirect href="/login" />;
  }

  async function handleGuardarDocumentos() {
    setErrorDocs(null);
    setExitoDocs(null);

    let datosValidos;
    try {
      datosValidos = validarDocumentosConductor({
        vehiculo,
        dni_conductor: dni,
        licencia_conductor: licencia,
        soat_conductor: soat,
      });
    } catch (e: unknown) {
      setErrorDocs(
        e instanceof Error
          ? e.message
          : 'Revisa los datos de tu vehículo y documentación.',
      );
      return;
    }

    setGuardandoDocs(true);
    try {
      const actualizado =
        await authRepository.actualizarDocumentosConductor(datosValidos);
      setPerfil(actualizado);
      setExitoDocs(
        'Documentación enviada a revisión. Un administrador validará tu cuenta pronto.',
      );
      toast.exito(
        'Documentos enviados',
        'Tus documentos fueron enviados para revisión por el equipo de Haku Ride.',
      );
    } catch (e: unknown) {
      setErrorDocs(traducirErrorFirebaseAuth(e, 'general'));
    } finally {
      setGuardandoDocs(false);
    }
  }

  async function seleccionarFotoKyc(
    tipo: TipoDocumentoKyc,
    origen: 'camara' | 'galeria',
  ) {
    if (!userId) return;
    setErrorDocs(null);

    try {
      const permiso =
        origen === 'camara'
          ? await ImagePicker.requestCameraPermissionsAsync()
          : await ImagePicker.requestMediaLibraryPermissionsAsync();

      if (!permiso.granted) {
        toast.advertencia(
          'Permiso requerido',
          origen === 'camara'
            ? 'Autoriza el acceso a la cámara para fotografiar tus documentos.'
            : 'Autoriza el acceso a tu galería para adjuntar la foto.',
        );
        return;
      }

      const opciones: ImagePicker.ImagePickerOptions = {
        mediaTypes: ['images'],
        allowsEditing: true,
        quality: 0.45,
        base64: true,
      };

      const res =
        origen === 'camara'
          ? await ImagePicker.launchCameraAsync(opciones)
          : await ImagePicker.launchImageLibraryAsync(opciones);

      if (res.canceled || !res.assets?.[0]?.uri) return;
      const asset = res.assets[0];

      setSubiendoFotoTipo(tipo);
      await kycRepository.subirFotoDocumento({
        uid: userId,
        tipo,
        uri: asset.uri,
        base64: asset.base64,
      });
      toast.exito(
        'Foto cargada',
        'El documento fotográfico quedó registrado para revisión del administrador.',
      );
    } catch (e) {
      setErrorDocs(
        e instanceof Error
          ? e.message
          : 'No se pudo subir la fotografía del documento.',
      );
    } finally {
      setSubiendoFotoTipo(null);
    }
  }

  function abrirOpcionesFotoKyc(tipo: TipoDocumentoKyc, titulo: string) {
    dialog.mostrar({
      tipo: 'info',
      icono: 'camara',
      titulo,
      mensaje: 'Elige cómo deseas cargar la fotografía de este documento:',
      botones: [
        {
          texto: 'Tomar foto',
          variante: 'primario',
          onPress: () => void seleccionarFotoKyc(tipo, 'camara'),
        },
        {
          texto: 'Galería',
          variante: 'secundario',
          onPress: () => void seleccionarFotoKyc(tipo, 'galeria'),
        },
      ],
    });
  }

  function handleCerrarSesion() {
    dialog.confirmar({
      tipo: 'advertencia',
      icono: 'salir',
      titulo: 'Cerrar sesión',
      mensaje:
        '¿Estás seguro de que deseas salir de tu cuenta de Haku Ride Conductor?',
      textoCancelar: 'Cancelar',
      textoConfirmar: 'Sí, salir',
      varianteConfirmar: 'peligro',
      onConfirmar: async () => {
        setCerrandoSesion(true);
        try {
          await authRepository.cerrarSesion();
        } catch (e: unknown) {
          toast.error(
            'Error al salir',
            e instanceof Error ? e.message : 'No se pudo cerrar sesión.',
          );
        } finally {
          setCerrandoSesion(false);
        }
      },
    });
  }

  const iniciales = (perfil?.nombre || session.user.email || 'C')
    .slice(0, 2)
    .toUpperCase();

  const estadoDocs = perfil?.estado_documentos ?? 'pendiente';
  const infoDocs: {
    etiqueta: string;
    badgeStyle: object;
    textoStyle: object;
    avisoStyle: object | null;
    avisoTextoStyle: object | null;
    iconoAviso: NombreIcono | null;
    colorIconoAviso: string;
    mensaje: string | null;
  } = (() => {
    switch (estadoDocs) {
      case 'aprobado':
        return {
          etiqueta: 'APROBADO',
          badgeStyle: styles.badgeDocsOk,
          textoStyle: styles.textoBadgeDocsOk,
          avisoStyle: null,
          avisoTextoStyle: null,
          iconoAviso: null,
          colorIconoAviso: colores.exitoOscuro,
          mensaje: null,
        };
      case 'en_revision':
        return {
          etiqueta: 'EN REVISIÓN',
          badgeStyle: styles.badgeDocsRevision,
          textoStyle: styles.textoBadgeDocsRevision,
          avisoStyle: styles.avisoDocsRevision,
          avisoTextoStyle: styles.textoAvisoDocsRevision,
          iconoAviso: 'reloj',
          colorIconoAviso: colores.acentoOscuro,
          mensaje:
            'Tus documentos están siendo revisados por el equipo de Haku Ride. Podrás conectarte y ofertar apenas sean aprobados.',
        };
      case 'rechazado':
        return {
          etiqueta: 'RECHAZADO',
          badgeStyle: styles.badgeDocsRechazado,
          textoStyle: styles.textoBadgeDocsRechazado,
          avisoStyle: styles.avisoDocsRechazado,
          avisoTextoStyle: styles.textoAvisoDocsRechazado,
          iconoAviso: 'error',
          colorIconoAviso: colores.peligroOscuro,
          mensaje:
            'Tu documentación fue observada o rechazada. Verifica tus datos de vehículo, DNI, brevete y SOAT y vuelve a enviarlos.',
        };
      default:
        return {
          etiqueta: 'PENDIENTE',
          badgeStyle: styles.badgeDocsPendiente,
          textoStyle: styles.textoBadgeDocsPendiente,
          avisoStyle: styles.avisoDocsPendiente,
          avisoTextoStyle: styles.textoAvisoDocsPendiente,
          iconoAviso: 'documento',
          colorIconoAviso: colores.advertenciaOscuro,
          mensaje:
            'Completa tu vehículo, DNI, brevete y SOAT para enviar tu cuenta a validación.',
        };
    }
  })();

  return (
    <View style={styles.pantalla}>
      <CabeceraPantallaStitch titulo="Perfil" rol="conductor" />

      <ScrollView
        contentContainerStyle={[
          styles.contenido,
          {
            paddingBottom:
              alturaTeclado > 0
                ? alturaTeclado + 24
                : Math.max(insets.bottom, 20) + 18,
          },
        ]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.columnaCentral}>
          {/* Cabecera del Conductor fiel a Stitch */}
          <View style={[styles.headerPerfil, sombras.suave]}>
            <View style={styles.avatar}>
              <Text style={styles.textoAvatar}>{iniciales}</Text>
            </View>

            <View style={styles.infoUsuario}>
              <Text style={styles.nombre} numberOfLines={2}>
                {perfil?.nombre || 'Conductor Haku Ride'}
              </Text>
              <Text style={styles.email} numberOfLines={1}>
                {perfil?.vehiculo || session.user.email || 'Vehículo pendiente'}
              </Text>
            </View>

            <View style={styles.pillRatingStitch}>
              <Icono nombre="estrella" size={13} color={colores.acentoOscuro} relleno />
              <Text style={styles.textoRatingStitch}>
                {(perfil?.calificacion_promedio ?? 5.0).toFixed(2)}
              </Text>
            </View>
          </View>

          {/* Métricas de Operación */}
          <View style={styles.filaMetricas}>
            <View style={[styles.cardMetrica, sombras.suave]}>
              <View style={styles.filaEstadoMetrica}>
                <Icono
                  nombre="estrella"
                  size={16}
                  color={colores.acento}
                  relleno
                />
                <Text style={styles.valorMetrica}>
                  {(perfil?.calificacion_promedio ?? 5.0).toFixed(1)}
                </Text>
              </View>
              <Text style={styles.etiquetaMetrica}>Reputación</Text>
            </View>
            <View style={[styles.cardMetrica, sombras.suave]}>
              <View style={styles.filaEstadoMetrica}>
                <View
                  style={[
                    styles.puntoEstado,
                    {
                      backgroundColor: perfil?.esta_conectado
                        ? colores.exito
                        : colores.textoSuave,
                    },
                  ]}
                />
                <Text
                  style={[
                    styles.valorMetrica,
                    {
                      color: perfil?.esta_conectado
                        ? colores.exitoOscuro
                        : colores.textoSuave,
                    },
                  ]}
                >
                  {perfil?.esta_conectado ? 'En Línea' : 'Desconectado'}
                </Text>
              </View>
              <Text style={styles.etiquetaMetrica}>Estado</Text>
            </View>
          </View>

          {/* Documentación y Vehículo (KYC) */}
          <View style={[styles.cardVehiculo, sombras.suave]}>
            <View style={styles.cabeceraDocs}>
              <View style={styles.filaTituloDocs}>
                <Icono nombre="credencial" size={18} color={colores.secundario} />
                <Text style={styles.tituloSeccion}>Documentación y Vehículo</Text>
              </View>
              <View style={[styles.badgeDocs, infoDocs.badgeStyle]}>
                <Text style={[styles.textoBadgeDocs, infoDocs.textoStyle]}>
                  {infoDocs.etiqueta}
                </Text>
              </View>
            </View>

            {infoDocs.mensaje && infoDocs.avisoStyle && infoDocs.avisoTextoStyle ? (
              <View style={[styles.avisoDocsBase, infoDocs.avisoStyle]}>
                {infoDocs.iconoAviso ? (
                  <Icono
                    nombre={infoDocs.iconoAviso}
                    size={16}
                    color={infoDocs.colorIconoAviso}
                  />
                ) : null}
                <Text style={[styles.textoAvisoDocsBase, infoDocs.avisoTextoStyle]}>
                  {infoDocs.mensaje}
                </Text>
              </View>
            ) : null}

            {exitoDocs ? (
              <View style={styles.bannerExito}>
                <Text style={styles.exito}>{exitoDocs}</Text>
              </View>
            ) : null}
            {errorDocs ? (
              <View style={styles.bannerError}>
                <Text style={styles.error}>{errorDocs}</Text>
              </View>
            ) : null}

            <Input
              etiqueta="Vehículo (Marca, Modelo, Placa)"
              value={vehiculo}
              onChangeText={setVehiculo}
              placeholder="Toyota Yaris Blanco · ABC-123"
              autoCapitalize="words"
              contenedorEstilo={styles.campoDoc}
            />
            <Input
              etiqueta="DNI del Conductor (8 dígitos)"
              value={dni}
              onChangeText={(txt) => setDni(txt.replace(/\D/g, ''))}
              placeholder="12345678"
              keyboardType="number-pad"
              maxLength={8}
              contenedorEstilo={styles.campoDoc}
            />
            <Input
              etiqueta="Licencia de Conducir (Brevete)"
              value={licencia}
              onChangeText={setLicencia}
              placeholder="Q12345678"
              autoCapitalize="characters"
              contenedorEstilo={styles.campoDoc}
            />
            <Input
              etiqueta="Número / Póliza SOAT vigente"
              value={soat}
              onChangeText={setSoat}
              placeholder="SOAT-2026-00123"
              autoCapitalize="characters"
              contenedorEstilo={styles.campoDoc}
            />

            <Button
              label="Guardar Documentación"
              onPress={() => void handleGuardarDocumentos()}
              cargando={guardandoDocs}
              estilo={styles.botonDocs}
            />

            {/* Evidencia fotográfica KYC */}
            <View style={styles.bloqueFotosKyc}>
              <View style={styles.cabeceraFotosKyc}>
                <Icono nombre="camara" size={16} color={colores.primario} />
                <Text style={styles.tituloFotosKyc}>
                  Fotos de Verificación ({Object.keys(fotosKyc).length}/
                  {DOCUMENTOS_KYC_ITEMS.length})
                </Text>
              </View>
              <Text style={styles.subtituloFotosKyc}>
                Adjunta fotos nítidas para acelerar la aprobación en el Panel Admin.
              </Text>

              <View style={styles.gridFotosKyc}>
                {DOCUMENTOS_KYC_ITEMS.map((item) => {
                  const foto = fotosKyc[item.tipo];
                  const subiendo = subiendoFotoTipo === item.tipo;
                  return (
                    <Pressable
                      key={item.tipo}
                      disabled={Boolean(subiendoFotoTipo)}
                      onPress={() => abrirOpcionesFotoKyc(item.tipo, item.titulo)}
                      style={({ pressed }) => [
                        styles.tarjetaFotoKyc,
                        foto && styles.tarjetaFotoKycOk,
                        pressed && { opacity: 0.82 },
                      ]}
                    >
                      {subiendo ? (
                        <View style={styles.previewPlaceholder}>
                          <ActivityIndicator size="small" color={colores.primario} />
                        </View>
                      ) : foto?.url ? (
                        <Image
                          source={{ uri: foto.url }}
                          style={styles.previewFotoKyc}
                          resizeMode="cover"
                        />
                      ) : (
                        <View style={styles.previewPlaceholder}>
                          <Icono nombre="camara" size={20} color={colores.textoSuave} />
                        </View>
                      )}
                      <View style={styles.infoFotoKyc}>
                        <Text style={styles.tituloItemFoto} numberOfLines={1}>
                          {item.titulo}
                        </Text>
                        <Text
                          style={[
                            styles.estadoItemFoto,
                            foto && styles.estadoItemFotoOk,
                          ]}
                          numberOfLines={1}
                        >
                          {subiendo
                            ? 'Subiendo...'
                            : foto
                              ? 'Cargada · Toca para cambiar'
                              : item.subtitulo}
                        </Text>
                      </View>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          </View>

          {/* Validación Telefónica Obligatoria */}
          <SeccionVerificacionTelefono perfil={perfil} />

          {/* Acceso directo a Haku Ride Pasajero */}
          <TarjetaCambioApp
            destino="pasajero"
            urlTienda={process.env.EXPO_PUBLIC_PASAJERO_STORE_URL}
          />

          {/* Cumplimiento legal y eliminación de cuenta (Google Play) */}
          <SeccionLegalYCuenta rol="conductor" />

          {/* Cerrar Sesión */}
          <Button
            label="Cerrar Sesión"
            variante="peligro"
            icono={<Icono nombre="salir" size={17} color="#FFFFFF" />}
            onPress={handleCerrarSesion}
            cargando={cerrandoSesion}
            estilo={styles.botonSalir}
          />
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  pantalla: {
    flex: 1,
    backgroundColor: colores.superficie,
  },
  cabeceraSuperior: {
    paddingHorizontal: 20,
    paddingBottom: 14,
    backgroundColor: colores.secundario,
    borderBottomWidth: 1,
    borderBottomColor: colores.secundarioMedio,
  },
  tituloPantalla: {
    fontSize: 22,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: -0.3,
  },
  subtituloPantalla: {
    fontSize: 13,
    color: 'rgba(247, 248, 250, 0.78)',
    marginTop: 2,
  },
  contenido: {
    padding: 16,
    alignItems: 'center',
  },
  columnaCentral: {
    width: '100%',
    maxWidth: 480,
  },
  headerPerfil: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    backgroundColor: colores.fondo,
    padding: 16,
    borderRadius: radios.lg,
    borderWidth: 1,
    borderColor: colores.borde,
    marginBottom: 12,
  },
  avatar: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: colores.primario,
    borderWidth: 2,
    borderColor: colores.acento,
    alignItems: 'center',
    justifyContent: 'center',
  },
  textoAvatar: {
    color: colores.acento,
    fontSize: 22,
    fontWeight: '900',
  },
  infoUsuario: {
    flex: 1,
  },
  nombre: {
    fontSize: 19,
    fontWeight: '900',
    fontStyle: 'italic',
    color: colores.texto,
    lineHeight: 23,
  },
  pillRatingStitch: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colores.acentoSuave,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: radios.pill,
  },
  textoRatingStitch: {
    fontSize: 13,
    fontWeight: '800',
    color: colores.texto,
  },
  email: {
    fontSize: 13,
    color: colores.textoSuave,
    marginTop: 2,
  },
  badgeRol: {
    backgroundColor: colores.primarioSuave,
    alignSelf: 'flex-start',
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: radios.sm - 2,
    marginTop: 6,
    borderWidth: 1,
    borderColor: colores.primarioBorde,
  },
  textoBadgeRol: {
    color: colores.primario,
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.4,
  },
  filaMetricas: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 12,
  },
  cardMetrica: {
    flex: 1,
    backgroundColor: colores.fondo,
    borderRadius: radios.lg - 2,
    padding: 14,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colores.borde,
  },
  filaEstadoMetrica: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  puntoEstado: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  valorMetrica: {
    fontSize: 17,
    fontWeight: '800',
    color: colores.texto,
  },
  etiquetaMetrica: {
    fontSize: 11,
    color: colores.textoSuave,
    marginTop: 3,
    fontWeight: '600',
  },
  cardVehiculo: {
    backgroundColor: colores.fondo,
    borderRadius: radios.lg,
    padding: 18,
    borderWidth: 1,
    borderColor: colores.borde,
    marginBottom: 4,
  },
  cabeceraDocs: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: colores.bordeSuave,
    paddingBottom: 10,
  },
  filaTituloDocs: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  tituloSeccion: {
    fontSize: 15,
    color: colores.texto,
    fontWeight: '800',
  },
  badgeDocs: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: radios.sm,
    borderWidth: 1,
  },
  badgeDocsOk: {
    backgroundColor: colores.exitoSuave,
    borderColor: colores.exitoBorde,
  },
  badgeDocsPendiente: {
    backgroundColor: colores.primarioSuave,
    borderColor: colores.primarioBorde,
  },
  badgeDocsRevision: {
    backgroundColor: colores.primarioSuave,
    borderColor: colores.primarioBorde,
  },
  badgeDocsRechazado: {
    backgroundColor: colores.peligroSuave,
    borderColor: colores.peligroBorde,
  },
  textoBadgeDocs: {
    fontSize: 10,
    fontWeight: '800',
  },
  textoBadgeDocsOk: {
    color: colores.exitoOscuro,
  },
  textoBadgeDocsPendiente: {
    color: colores.advertenciaOscuro,
  },
  textoBadgeDocsRevision: {
    color: colores.primario,
  },
  textoBadgeDocsRechazado: {
    color: colores.peligroOscuro,
  },
  avisoDocsBase: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    borderWidth: 1,
    borderRadius: 10,
    padding: 10,
    marginBottom: 12,
  },
  avisoDocsPendiente: {
    backgroundColor: colores.advertenciaSuave,
    borderColor: colores.advertenciaBorde,
  },
  avisoDocsRevision: {
    backgroundColor: colores.primarioSuave,
    borderColor: colores.primarioBorde,
  },
  avisoDocsRechazado: {
    backgroundColor: colores.peligroSuave,
    borderColor: colores.peligroBorde,
  },
  textoAvisoDocsBase: {
    flex: 1,
    fontSize: 12,
    lineHeight: 17,
  },
  textoAvisoDocsPendiente: {
    color: colores.advertenciaOscuro,
  },
  textoAvisoDocsRevision: {
    color: colores.primario,
  },
  textoAvisoDocsRechazado: {
    color: colores.peligroOscuro,
  },
  campoDoc: {
    marginBottom: 12,
  },
  botonDocs: {
    marginTop: 4,
  },
  bannerError: {
    backgroundColor: colores.peligroSuave,
    borderRadius: radios.sm + 2,
    paddingHorizontal: 10,
    paddingVertical: 8,
    marginBottom: 12,
  },
  error: {
    color: colores.peligroOscuro,
    fontSize: 12,
    fontWeight: '600',
  },
  bannerExito: {
    backgroundColor: colores.exitoSuave,
    borderRadius: radios.sm + 2,
    paddingHorizontal: 10,
    paddingVertical: 8,
    marginBottom: 12,
  },
  exito: {
    color: colores.exitoOscuro,
    fontSize: 12,
    fontWeight: '600',
  },
  botonSalir: {
    marginTop: 12,
  },
  bloqueFotosKyc: {
    marginTop: 18,
    paddingTop: 14,
    borderTopWidth: 1,
    borderTopColor: colores.bordeSuave,
  },
  cabeceraFotosKyc: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  tituloFotosKyc: {
    fontSize: 14,
    fontWeight: '800',
    color: colores.texto,
  },
  subtituloFotosKyc: {
    fontSize: 12,
    color: colores.textoSuave,
    marginTop: 3,
    marginBottom: 10,
  },
  gridFotosKyc: {
    gap: 8,
  },
  tarjetaFotoKyc: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 8,
    borderRadius: radios.md,
    borderWidth: 1,
    borderColor: colores.borde,
    backgroundColor: colores.superficie,
  },
  tarjetaFotoKycOk: {
    borderColor: colores.exitoBorde,
    backgroundColor: '#F0FDF4',
  },
  previewFotoKyc: {
    width: 52,
    height: 44,
    borderRadius: radios.sm,
    backgroundColor: colores.bordeSuave,
  },
  previewPlaceholder: {
    width: 52,
    height: 44,
    borderRadius: radios.sm,
    backgroundColor: colores.superficieSecundaria,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: colores.borde,
  },
  infoFotoKyc: {
    flex: 1,
  },
  tituloItemFoto: {
    fontSize: 13,
    fontWeight: '700',
    color: colores.texto,
  },
  estadoItemFoto: {
    fontSize: 11,
    color: colores.textoSuave,
    marginTop: 2,
  },
  estadoItemFotoOk: {
    color: colores.exitoOscuro,
    fontWeight: '700',
  },
});
