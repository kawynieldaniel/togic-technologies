export type OrderStatus =
  | 'pending'
  | 'accepted'
  | 'processing'
  | 'delivered'
  | 'cancelled'
  | 'rejected';

export type PaymentStatus = 'unpaid' | 'pending' | 'paid' | 'failed';

export type PaymentProvider = 'none' | 'mtn_momo' | 'airtel_money' | 'card';

export type OrderUrgency =
  | 'Standard Schedule'
  | 'Same-Day Urgent'
  | 'Product Delivery';

export type OrderHistoryAction =
  | 'created'
  | 'accepted'
  | 'processing'
  | 'delivered'
  | 'cancelled'
  | 'rejected'
  | 'archived'
  | 'restored'
  | 'payment_updated'
  | 'note_updated';

export interface OrderRecord {
  orderId: string;
  customerName: string;
  customerPhone: string;
  deliveryAddress: string;
  serviceOrProduct: string;
  quantity: number;
  urgency: OrderUrgency;
  instructions: string;
  status: OrderStatus;
  archived: boolean;
  paymentStatus: PaymentStatus;
  paymentProvider: PaymentProvider;
  transactionRef: string;
  adminNote: string;
  readByAdmin: boolean;
  createdAt: Date | null;
  updatedAt: Date | null;
}

export interface OrderHistoryRecord {
  eventId: string;
  orderId: string;
  action: OrderHistoryAction;
  fromStatus: 'none' | OrderStatus;
  toStatus: OrderStatus;
  note: string;
  actorEmail: string;
  createdAt: Date | null;
}

export const ORDER_CONSTRAINTS = {
  customerName: { minLength: 2, maxLength: 120 },
  customerPhone: {
    minLength: 9,
    maxLength: 24,
    pattern: /^[0-9+\-()\s]{9,24}$/,
  },
  deliveryAddress: { minLength: 2, maxLength: 250 },
  serviceOrProduct: { minLength: 2, maxLength: 120 },
  quantity: { min: 1, max: 500 },
  instructions: { maxLength: 1000 },
  adminNote: { maxLength: 500 },
  transactionRef: { maxLength: 100 },
} as const;
