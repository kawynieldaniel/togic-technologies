import { initializeApp } from 'firebase/app';
import {
  GoogleAuthProvider,
  getAuth,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  Timestamp,
  collection,
  deleteDoc,
  doc,
  getDocFromServer,
  getDocs,
  getFirestore,
  limit,
  orderBy,
  query,
  serverTimestamp,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import type {
  OrderHistoryAction,
  OrderHistoryRecord,
  OrderRecord,
  OrderStatus,
  OrderUrgency,
  PaymentProvider,
  PaymentStatus,
} from '../types/orders';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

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

async function testConnection(): Promise<void> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (
      error instanceof Error &&
      error.message.includes('the client is offline')
    ) {
      console.error('Please check your Firebase configuration.');
    }
  }
}
void testConnection();

export function toDateOrNull(val: unknown): Date | null {
  if (val instanceof Timestamp) {
    return val.toDate();
  }
  if (
    typeof val === 'object' &&
    val !== null &&
    'toDate' in val &&
    typeof (val as { toDate: () => Date }).toDate === 'function'
  ) {
    return (val as { toDate: () => Date }).toDate();
  }
  return null;
}

export interface NewOrderPayload {
  orderId: string;
  customerName: string;
  customerPhone: string;
  deliveryAddress: string;
  serviceOrProduct: string;
  quantity: number;
  urgency: OrderUrgency;
  instructions: string;
  status: 'pending';
  archived: false;
  paymentStatus: 'unpaid';
  paymentProvider: PaymentProvider;
  transactionRef: '';
  adminNote: '';
  readByAdmin: false;
}

export async function createOrderWithHistory(
  payload: NewOrderPayload
): Promise<void> {
  const orderRef = doc(db, 'orders', payload.orderId);
  const eventId = `ev_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const historyRef = doc(db, 'orders', payload.orderId, 'history', eventId);

  try {
    const batch = writeBatch(db);
    batch.set(orderRef, {
      ...payload,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.set(historyRef, {
      eventId,
      orderId: payload.orderId,
      action: 'created' satisfies OrderHistoryAction,
      fromStatus: 'none',
      toStatus: 'pending',
      note: `Order submitted (${payload.urgency}, Qty ${payload.quantity})`,
      actorEmail: 'customer',
      createdAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `orders/${payload.orderId}`);
  }
}

export async function updateOrderStatusAndHistory(params: {
  order: OrderRecord;
  nextStatus: OrderStatus;
  action: OrderHistoryAction;
  note: string;
  actorEmail: string;
  archived?: boolean;
}): Promise<void> {
  const { order, nextStatus, action, note, actorEmail, archived } = params;
  const orderRef = doc(db, 'orders', order.orderId);
  const eventId = `ev_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const historyRef = doc(db, 'orders', order.orderId, 'history', eventId);

  try {
    const batch = writeBatch(db);
    batch.update(orderRef, {
      status: nextStatus,
      archived: archived !== undefined ? archived : order.archived,
      adminNote: note.slice(0, 500),
      readByAdmin: true,
      updatedAt: serverTimestamp(),
    });
    batch.set(historyRef, {
      eventId,
      orderId: order.orderId,
      action,
      fromStatus: order.status,
      toStatus: nextStatus,
      note: note.slice(0, 500),
      actorEmail: actorEmail.slice(0, 160),
      createdAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `orders/${order.orderId}`);
  }
}

export async function updateOrderArchiveFlag(params: {
  order: OrderRecord;
  archived: boolean;
  actorEmail: string;
}): Promise<void> {
  const { order, archived, actorEmail } = params;
  const orderRef = doc(db, 'orders', order.orderId);
  const eventId = `ev_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const historyRef = doc(db, 'orders', order.orderId, 'history', eventId);

  try {
    const batch = writeBatch(db);
    batch.update(orderRef, {
      archived,
      readByAdmin: true,
      updatedAt: serverTimestamp(),
    });
    batch.set(historyRef, {
      eventId,
      orderId: order.orderId,
      action: archived ? 'archived' : 'restored',
      fromStatus: order.status,
      toStatus: order.status,
      note: archived ? 'Order archived by administrator.' : 'Order restored from archive.',
      actorEmail: actorEmail.slice(0, 160),
      createdAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `orders/${order.orderId}`);
  }
}

export async function updateOrderPaymentDetails(params: {
  order: OrderRecord;
  paymentStatus: PaymentStatus;
  paymentProvider: PaymentProvider;
  transactionRef: string;
  note: string;
  actorEmail: string;
}): Promise<void> {
  const {
    order,
    paymentStatus,
    paymentProvider,
    transactionRef,
    note,
    actorEmail,
  } = params;
  const orderRef = doc(db, 'orders', order.orderId);
  const eventId = `ev_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const historyRef = doc(db, 'orders', order.orderId, 'history', eventId);

  try {
    const batch = writeBatch(db);
    batch.update(orderRef, {
      paymentStatus,
      paymentProvider,
      transactionRef: transactionRef.slice(0, 100),
      readByAdmin: true,
      updatedAt: serverTimestamp(),
    });
    batch.set(historyRef, {
      eventId,
      orderId: order.orderId,
      action: 'payment_updated',
      fromStatus: order.status,
      toStatus: order.status,
      note: note.slice(0, 500),
      actorEmail: actorEmail.slice(0, 160),
      createdAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `orders/${order.orderId}`);
  }
}

export async function markOrderRead(orderId: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'orders', orderId), {
      readByAdmin: true,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `orders/${orderId}`);
  }
}

export async function markAllOrdersRead(unreadOrderIds: string[]): Promise<void> {
  if (unreadOrderIds.length === 0) return;
  try {
    const batch = writeBatch(db);
    for (const orderId of unreadOrderIds.slice(0, 200)) {
      batch.update(doc(db, 'orders', orderId), {
        readByAdmin: true,
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, 'orders');
  }
}

export async function deleteOrderAndHistory(orderId: string): Promise<void> {
  const historyCol = collection(db, 'orders', orderId, 'history');
  try {
    const historySnap = await getDocs(query(historyCol, limit(100)));
    const batch = writeBatch(db);
    historySnap.docs.forEach((d) => batch.delete(d.ref));
    batch.delete(doc(db, 'orders', orderId));
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `orders/${orderId}`);
  }
}

export async function fetchOrderHistory(
  orderId: string
): Promise<OrderHistoryRecord[]> {
  const path = `orders/${orderId}/history`;
  try {
    const q = query(
      collection(db, 'orders', orderId, 'history'),
      orderBy('createdAt', 'desc'),
      limit(50)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        eventId: String(data.eventId || d.id),
        orderId: String(data.orderId || orderId),
        action: data.action,
        fromStatus: data.fromStatus,
        toStatus: data.toStatus,
        note: String(data.note || ''),
        actorEmail: String(data.actorEmail || ''),
        createdAt: toDateOrNull(data.createdAt),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function signInAdminWithGoogle(): Promise<User> {
  const result = await signInWithPopup(auth, googleProvider);
  return result.user;
}

export async function signOutAdmin(): Promise<void> {
  await signOut(auth);
}

export function subscribeToAuth(
  callback: (user: User | null) => void
): () => void {
  return onAuthStateChanged(auth, callback);
}
