import { StyleSheet, View, type ColorValue } from 'react-native';
import { Redirect, Tabs } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  Icono,
  colores,
  useAuthStore,
  type NombreIcono,
} from '@hvca/shared';

function TabIcono({
  nombre,
  color,
  focused,
}: {
  nombre: NombreIcono;
  color: ColorValue;
  focused: boolean;
}) {
  return (
    <View style={styles.iconoWrap}>
      <Icono nombre={nombre} size={21} color={color} activo={focused} />
    </View>
  );
}

export default function TabsLayout() {
  const { session } = useAuthStore();
  const insets = useSafeAreaInsets();

  if (!session) {
    return <Redirect href="/login" />;
  }

  const paddingInferior = Math.max(insets.bottom, 16);

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colores.primario,
        tabBarInactiveTintColor: colores.textoSuave,
        tabBarLabelStyle: styles.etiqueta,
        tabBarStyle: [
          styles.barra,
          {
            height: 62 + paddingInferior,
            paddingBottom: paddingInferior,
          },
        ],
      }}
    >
      <Tabs.Screen
        name="mapa"
        options={{
          title: 'Inicio',
          tabBarIcon: ({ color, focused }) => (
            <TabIcono nombre="mapa" color={color} focused={focused} />
          ),
        }}
      />
      <Tabs.Screen
        name="historial"
        options={{
          title: 'Mis viajes',
          tabBarIcon: ({ color, focused }) => (
            <TabIcono nombre="taxi" color={color} focused={focused} />
          ),
        }}
      />
      <Tabs.Screen
        name="pagos"
        options={{
          title: 'Pagos',
          tabBarIcon: ({ color, focused }) => (
            <TabIcono nombre="billetera" color={color} focused={focused} />
          ),
        }}
      />
      <Tabs.Screen
        name="perfil"
        options={{
          title: 'Perfil',
          tabBarIcon: ({ color, focused }) => (
            <TabIcono nombre="perfil" color={color} focused={focused} />
          ),
        }}
      />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  barra: {
    backgroundColor: colores.fondo,
    borderTopWidth: 1,
    borderTopColor: colores.borde,
    paddingTop: 6,
    elevation: 10,
    shadowColor: '#2E1065',
    shadowOffset: { width: 0, height: -2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
  },
  etiqueta: {
    fontSize: 11,
    fontWeight: '700',
    marginTop: 2,
  },
  iconoWrap: {
    alignItems: 'center',
    justifyContent: 'center',
  },
});
