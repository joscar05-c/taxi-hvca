import { StyleSheet, Text, View } from 'react-native';

import { LogoHaku } from './LogoHaku';
import { colores, radios, sombras } from './theme';

export interface CabeceraAuthProps {
  rol: 'pasajero' | 'conductor';
  titulo: string;
  subtitulo: string;
}

/**
 * Encabezado de marca Haku Ride reutilizable para pantallas de Login y Registro.
 */
export function CabeceraAuth({ rol, titulo, subtitulo }: CabeceraAuthProps) {
  const esConductor = rol === 'conductor';

  return (
    <View style={styles.contenedor}>
      <View style={styles.filaMarca}>
        <View style={sombras.suave}>
          <LogoHaku size={50} variante={esConductor ? 'conductor' : 'oficial'} />
        </View>
        <View>
          <View style={styles.filaNombre}>
            <Text style={styles.marcaHaku}>Haku</Text>
            <Text style={styles.marcaRide}>Ride</Text>
          </View>
          <View
            style={[
              styles.badgeRol,
              esConductor ? styles.badgeConductor : styles.badgePasajero,
            ]}
          >
            <Text
              style={[
                styles.textoBadge,
                esConductor ? styles.textoConductor : styles.textoPasajero,
              ]}
            >
              {esConductor ? 'MODO CONDUCTOR' : 'PASAJERO'}
            </Text>
          </View>
        </View>
      </View>

      <Text style={styles.titulo}>{titulo}</Text>
      <Text style={styles.subtitulo}>{subtitulo}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  contenedor: {
    marginBottom: 20,
  },
  filaMarca: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 18,
  },
  filaNombre: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 4,
  },
  marcaHaku: {
    fontSize: 22,
    fontWeight: '900',
    color: colores.primario,
    letterSpacing: -0.5,
  },
  marcaRide: {
    fontSize: 22,
    fontWeight: '800',
    color: colores.texto,
    letterSpacing: -0.4,
  },
  badgeRol: {
    alignSelf: 'flex-start',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: radios.sm - 2,
    borderWidth: 1,
    marginTop: 3,
  },
  badgePasajero: {
    backgroundColor: colores.primarioSuave,
    borderColor: colores.primarioBorde,
  },
  badgeConductor: {
    backgroundColor: colores.acentoSuave,
    borderColor: colores.acentoBorde,
  },
  textoBadge: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  textoPasajero: {
    color: colores.primario,
  },
  textoConductor: {
    color: colores.texto,
  },
  titulo: {
    fontSize: 26,
    fontWeight: '800',
    color: colores.texto,
    letterSpacing: -0.4,
  },
  subtitulo: {
    fontSize: 14,
    color: colores.textoSuave,
    marginTop: 4,
    lineHeight: 20,
  },
});
