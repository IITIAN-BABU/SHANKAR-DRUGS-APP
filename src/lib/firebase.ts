import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';

const firebaseConfig = {
  apiKey: 'AIzaSyAHiU30jiWbxVZn3q42rH_-2bJyb-UGjHA',
  authDomain: 'shankar-drugs.firebaseapp.com',
  projectId: 'shankar-drugs',
  storageBucket: 'shankar-drugs.firebasestorage.app',
  messagingSenderId: '61973806143',
  appId: '1:61973806143:web:74ae6a1581a68e5d19cc8a',
};

const app = initializeApp(firebaseConfig);

export const db = getFirestore(app);
export const auth = getAuth(app);
export const firebaseProjectId = firebaseConfig.projectId;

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
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null,
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    operationType,
    path,
  };
  console.error('Firestore operation failed:', operationType, path);
  throw new Error(JSON.stringify(errInfo));
}
