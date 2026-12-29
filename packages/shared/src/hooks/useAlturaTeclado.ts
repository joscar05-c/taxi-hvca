import { useEffect, useState } from 'react';
import { Keyboard, Platform } from 'react-native';

/**
 * Devuelve la altura actual en píxeles del teclado virtual en Android e iOS.
 * Especialmente confiable dentro de `<Modal transparent>` en Android (MIUI/HyperOS Edge-to-Edge),
 * donde `KeyboardAvoidingView` suele ignorar `adjustResize`.
 */
export function useAlturaTeclado(): number {
  const [altura, setAltura] = useState(0);

  useEffect(() => {
    const eventoMostrar =
      Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const eventoOcultar =
      Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';

    const subMostrar = Keyboard.addListener(eventoMostrar, (e) => {
      const h = e?.endCoordinates?.height ?? 0;
      setAltura(h > 0 ? h : 0);
    });
    const subOcultar = Keyboard.addListener(eventoOcultar, () => {
      setAltura(0);
    });

    return () => {
      subMostrar.remove();
      subOcultar.remove();
    };
  }, []);

  return altura;
}
