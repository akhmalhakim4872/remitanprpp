import { initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDocFromServer,
  getDocs,
  getFirestore,
  limit,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';
import type {
  AdditionalWarrant,
  CalculationResult,
  FormState,
  NoteMode,
  ReleaseStatusKind,
} from './types';
import { formatDateSlash } from './utils/remitanCalc';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}
void testConnection();

export interface SavedRemitanRecord {
  id: string;
  ownerId: string;
  nombor: string;
  nama: string;
  noKes: string;
  tarikhHukum: string;
  tarikhMasuk: string;
  statusKind: ReleaseStatusKind;
  epdStr: string;
  lpdStr: string;
  form: FormState;
  createdAtMs: number;
  updatedAtMs: number;
}

const VALID_NOTE_MODES: readonly NoteMode[] = [
  'auto',
  'cukup_tempoh',
  'bebas_lpd',
  'bebas_parol',
  'bebas_pbsl',
  'tiada',
];

const clampStr = (val: unknown, max: number): string =>
  typeof val === 'string' ? val.slice(0, max) : '';

const clampInt = (val: unknown, max: number): number => {
  const n = typeof val === 'number' ? Math.trunc(val) : Math.trunc(Number(val) || 0);
  if (!Number.isFinite(n) || n < 0) return 0;
  return Math.min(n, max);
};

export function sanitizeFormForFirestore(state: FormState): FormState {
  const warrants: AdditionalWarrant[] = (Array.isArray(state.additionalWarrants)
    ? state.additionalWarrants
    : []
  )
    .slice(0, 20)
    .map((w, idx) => ({
      id: clampStr(w.id || `w-${idx + 1}`, 80),
      noKes: clampStr(w.noKes, 200),
      mahkamah: clampStr(w.mahkamah, 300),
      kesalahan: clampStr(w.kesalahan, 1000),
      tarikhMula: clampStr(w.tarikhMula, 20),
      mode: w.mode === 'concurrent' ? 'concurrent' : 'consecutive',
      hukumanY: clampInt(w.hukumanY, 200),
      hukumanM: clampInt(w.hukumanM, 2400),
      hukumanD: clampInt(w.hukumanD, 36500),
      dendaRM: clampStr(w.dendaRM, 60),
      dendaY: clampInt(w.dendaY, 200),
      dendaM: clampInt(w.dendaM, 2400),
      dendaD: clampInt(w.dendaD, 36500),
      kiraRemitanDenda: Boolean(w.kiraRemitanDenda),
    }));

  return {
    nombor: clampStr(state.nombor, 80),
    nama: clampStr(state.nama, 200),
    namaBapa: clampStr(state.namaBapa, 200),
    noKp: clampStr(state.noKp, 40),
    noKes: clampStr(state.noKes, 200),
    mahkamah: clampStr(state.mahkamah, 300),
    kesalahan: clampStr(state.kesalahan, 1000),
    tarikhHukum: clampStr(state.tarikhHukum, 20),
    tarikhMasuk: clampStr(state.tarikhMasuk, 20),
    tarikhMula: clampStr(state.tarikhMula, 20),
    pindahDari: clampStr(state.pindahDari, 200),
    tarikhCetak: clampStr(state.tarikhCetak, 20),
    asasMulaHukuman: clampStr(state.asasMulaHukuman, 200),
    catatanPengawasan: clampStr(state.catatanPengawasan, 300),
    hukumanY: clampInt(state.hukumanY, 200),
    hukumanM: clampInt(state.hukumanM, 2400),
    hukumanD: clampInt(state.hukumanD, 36500),
    dendaRM: clampStr(state.dendaRM, 60),
    dendaY: clampInt(state.dendaY, 200),
    dendaM: clampInt(state.dendaM, 2400),
    dendaD: clampInt(state.dendaD, 36500),
    kiraRemitanDenda: Boolean(state.kiraRemitanDenda),
    additionalWarrants: warrants,
    pelucutanY: clampInt(state.pelucutanY, 200),
    pelucutanM: clampInt(state.pelucutanM, 2400),
    pelucutanD: clampInt(state.pelucutanD, 36500),
    pelucutanKes: clampStr(state.pelucutanKes, 200),
    tarikhSemakan: clampStr(state.tarikhSemakan, 20),
    noteMode: VALID_NOTE_MODES.includes(state.noteMode) ? state.noteMode : 'auto',
    catatanTambahan: clampStr(state.catatanTambahan, 500),
  };
}

export async function signInWithGoogle() {
  return signInWithPopup(auth, googleProvider);
}

export async function signOutUser() {
  return signOut(auth);
}

const toMillis = (ts: unknown): number => {
  if (ts instanceof Timestamp) return ts.toMillis();
  if (ts && typeof ts === 'object' && 'toMillis' in ts && typeof (ts as { toMillis: () => number }).toMillis === 'function') {
    return (ts as { toMillis: () => number }).toMillis();
  }
  return Date.now();
};

export async function listSavedRemitanRecords(uid: string): Promise<SavedRemitanRecord[]> {
  const path = 'remitanRecords';
  try {
    const q = query(
      collection(db, path),
      where('ownerId', '==', uid),
      limit(50)
    );
    const snap = await getDocs(q);
    const items: SavedRemitanRecord[] = [];
    snap.forEach((d) => {
      const data = d.data();
      items.push({
        id: d.id,
        ownerId: String(data.ownerId || ''),
        nombor: String(data.nombor || ''),
        nama: String(data.nama || ''),
        noKes: String(data.noKes || ''),
        tarikhHukum: String(data.tarikhHukum || ''),
        tarikhMasuk: String(data.tarikhMasuk || ''),
        statusKind: (data.statusKind as ReleaseStatusKind) || 'DALAM_TEMPOH',
        epdStr: String(data.epdStr || ''),
        lpdStr: String(data.lpdStr || ''),
        form: sanitizeFormForFirestore((data.form || {}) as FormState),
        createdAtMs: toMillis(data.createdAt),
        updatedAtMs: toMillis(data.updatedAt),
      });
    });
    return items.sort((a, b) => b.updatedAtMs - a.updatedAtMs);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveRemitanRecord(
  uid: string,
  existingRecordId: string | null,
  state: FormState,
  calc: CalculationResult
): Promise<{ id: string; mode: 'created' | 'updated' }> {
  const cleanForm = sanitizeFormForFirestore(state);
  const namaTrimmed = cleanForm.nama.trim();
  if (!namaTrimmed) {
    throw new Error('Sila isi medan NAMA sebelum menyimpan rekod projek.');
  }

  const summary = {
    nombor: cleanForm.nombor.trim(),
    nama: namaTrimmed.slice(0, 200),
    noKes: clampStr(calc.combinedCaseNumbers || cleanForm.noKes, 200),
    tarikhHukum: cleanForm.tarikhHukum,
    tarikhMasuk: cleanForm.tarikhMasuk,
    statusKind: calc.statusKind,
    epdStr: clampStr(formatDateSlash(calc.effectiveEpdDate) || '', 20),
    lpdStr: clampStr(formatDateSlash(calc.lpdDate) || '', 20),
    form: cleanForm,
  };

  if (existingRecordId) {
    const path = `remitanRecords/${existingRecordId}`;
    try {
      await updateDoc(doc(db, 'remitanRecords', existingRecordId), {
        ...summary,
        updatedAt: serverTimestamp(),
      });
      return { id: existingRecordId, mode: 'updated' };
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  } else {
    const newId = `rec-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    const path = `remitanRecords/${newId}`;
    try {
      await setDoc(doc(db, 'remitanRecords', newId), {
        ownerId: uid,
        ...summary,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      return { id: newId, mode: 'created' };
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, path);
    }
  }
}

export async function deleteRemitanRecord(recordId: string): Promise<void> {
  const path = `remitanRecords/${recordId}`;
  try {
    await deleteDoc(doc(db, 'remitanRecords', recordId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
