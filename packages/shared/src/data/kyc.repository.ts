import {
  collection,
  doc,
  onSnapshot,
  setDoc,
} from 'firebase/firestore';
import { getDownloadURL, ref, uploadBytes } from 'firebase/storage';

import type { DocumentoKycFoto, TipoDocumentoKyc } from '../domain/types';
import { db, storage } from './firebaseClient';

const COLECCION_PERFILES = 'perfiles';
const SUBCOLECCION_DOCS_KYC = 'documentos_kyc';

async function intentarSubirAStorage(
  uid: string,
  tipo: TipoDocumentoKyc,
  uri: string,
): Promise<{ url: string; storagePath: string } | null> {
  try {
    const resp = await fetch(uri);
    const blob = await resp.blob();
    const storagePath = `kyc_conductores/${uid}/${tipo}.jpg`;
    const storageRef = ref(storage, storagePath);
    await uploadBytes(storageRef, blob, { contentType: 'image/jpeg' });
    const url = await getDownloadURL(storageRef);
    return { url, storagePath };
  } catch (e) {
    console.warn(
      '[kycRepository] Firebase Storage no disponible aún, usando respaldo comprimido en Firestore:',
      e,
    );
    return null;
  }
}

/**
 * Gestiona la subida y lectura en tiempo real de fotografías KYC del conductor
 * (`DNI`, `licencia`, `SOAT`, `vehículo`, `selfie`).
 * Intenta Firebase Storage primero y cae limpiamente a respaldo JPEG comprimido en Firestore
 * si el bucket de Storage todavía no está aprovisionado en Firebase Console.
 */
export const kycRepository = {
  async subirFotoDocumento(params: {
    uid: string;
    tipo: TipoDocumentoKyc;
    uri: string;
    base64?: string | null;
  }): Promise<DocumentoKycFoto> {
    const ahora = new Date().toISOString();
    const subidoStorage = await intentarSubirAStorage(
      params.uid,
      params.tipo,
      params.uri,
    );

    let docFoto: DocumentoKycFoto;
    if (subidoStorage) {
      docFoto = {
        tipo: params.tipo,
        url: subidoStorage.url,
        storage_path: subidoStorage.storagePath,
        origen: 'storage',
        updated_at: ahora,
      };
    } else {
      const b64 = params.base64?.trim();
      if (!b64) {
        throw new Error(
          'No se pudo subir la imagen a Storage ni leer el respaldo comprimido. Intenta tomar la foto nuevamente.',
        );
      }
      if (b64.length > 900_000) {
        throw new Error(
          'La foto es demasiado pesada para respaldo directo. Intenta con otra imagen más ligera.',
        );
      }
      docFoto = {
        tipo: params.tipo,
        url: `data:image/jpeg;base64,${b64}`,
        storage_path: null,
        origen: 'firestore',
        updated_at: ahora,
      };
    }

    const docRef = doc(
      db,
      COLECCION_PERFILES,
      params.uid,
      SUBCOLECCION_DOCS_KYC,
      params.tipo,
    );
    await setDoc(docRef, docFoto);
    return docFoto;
  },

  suscribirFotosKyc(
    uid: string,
    callback: (fotos: Partial<Record<TipoDocumentoKyc, DocumentoKycFoto>>) => void,
    onError?: (error: Error) => void,
  ): () => void {
    const colRef = collection(db, COLECCION_PERFILES, uid, SUBCOLECCION_DOCS_KYC);
    return onSnapshot(
      colRef,
      (snap) => {
        const mapa: Partial<Record<TipoDocumentoKyc, DocumentoKycFoto>> = {};
        snap.forEach((d) => {
          const data = d.data() as DocumentoKycFoto;
          if (data?.tipo) {
            mapa[data.tipo] = data;
          }
        });
        callback(mapa);
      },
      (error) => {
        console.warn('[kycRepository] Error en suscribirFotosKyc:', error);
        onError?.(error);
      },
    );
  },
};
