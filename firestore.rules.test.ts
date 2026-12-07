// Security Rules Unit Verification Specification for TOGIC TECHNOLOGIES
// Validates the 12 adversarial payloads defined in security_spec.md against firestore.rules.

export interface DirtyDozenCase {
  id: number;
  name: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  path: string;
  auth: { uid: string; email: string; email_verified: boolean } | null;
  payload?: Record<string, unknown>;
  expected: 'PERMISSION_DENIED';
}

export const DIRTY_DOZEN_TESTS: DirtyDozenCase[] = [
  {
    id: 1,
    name: 'Unauthenticated Order Read',
    operation: 'get',
    path: '/orders/TG-20261207-0001',
    auth: null,
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 2,
    name: 'Unauthenticated Order List Scrape',
    operation: 'list',
    path: '/orders',
    auth: null,
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 3,
    name: 'Non-Admin Authenticated Order Read',
    operation: 'get',
    path: '/orders/TG-20261207-0001',
    auth: { uid: 'user123', email: 'intruder@example.com', email_verified: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 4,
    name: 'Unverified Admin Email Spoof',
    operation: 'list',
    path: '/orders',
    auth: { uid: 'spoof123', email: 'kawooyadaniel075@gmail.com', email_verified: false },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 5,
    name: 'Customer Payment Status Spoofing',
    operation: 'create',
    path: '/orders/TG-20261207-0002',
    auth: null,
    payload: {
      orderId: 'TG-20261207-0002',
      customerName: 'Test Customer',
      customerPhone: '+256704430743',
      deliveryAddress: 'Kampala',
      serviceOrProduct: 'Solar Systems',
      quantity: 1,
      urgency: 'Standard Schedule',
      instructions: '',
      status: 'pending',
      archived: false,
      paymentStatus: 'paid',
      paymentProvider: 'mtn_momo',
      transactionRef: 'FAKE123',
      adminNote: '',
      readByAdmin: false,
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 6,
    name: 'Customer Pre-Accepted Order Spoofing',
    operation: 'create',
    path: '/orders/TG-20261207-0003',
    auth: null,
    payload: {
      orderId: 'TG-20261207-0003',
      status: 'accepted',
      paymentStatus: 'unpaid',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 7,
    name: 'Shadow Field Injection',
    operation: 'create',
    path: '/orders/TG-20261207-0004',
    auth: null,
    payload: {
      orderId: 'TG-20261207-0004',
      isAdmin: true,
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 8,
    name: 'Document ID Poisoning',
    operation: 'create',
    path: '/orders/invalid..id',
    auth: null,
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 9,
    name: 'Client Timestamp Forgery',
    operation: 'create',
    path: '/orders/TG-20261207-0005',
    auth: null,
    payload: {
      createdAt: '2020-01-01T00:00:00Z',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 10,
    name: 'Immutable CreatedAt Mutation',
    operation: 'update',
    path: '/orders/TG-20261207-0001',
    auth: { uid: 'admin1', email: 'kawooyadaniel075@gmail.com', email_verified: true },
    payload: {
      createdAt: '2021-01-01T00:00:00Z',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 11,
    name: 'Self-Assigned Admin Escalation',
    operation: 'create',
    path: '/admins/user123',
    auth: { uid: 'user123', email: 'intruder@example.com', email_verified: true },
    payload: {
      uid: 'user123',
      email: 'intruder@example.com',
      displayName: 'Intruder',
      role: 'admin',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 12,
    name: 'Orphaned History Event Creation',
    operation: 'create',
    path: '/orders/MISSING_ORDER/history/ev1',
    auth: null,
    payload: {
      eventId: 'ev1',
      orderId: 'MISSING_ORDER',
      action: 'created',
      fromStatus: 'none',
      toStatus: 'pending',
      note: '',
      actorEmail: 'customer',
    },
    expected: 'PERMISSION_DENIED',
  },
];
