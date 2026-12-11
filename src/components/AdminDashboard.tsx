import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Archive,
  ArchiveRestore,
   Sun,
  Moon,
  ArrowLeft,
  Bell,
  BellOff,
  Check,
  CheckCircle2,
  Clock,
  CreditCard,
  Loader2,
  LogOut,
  Phone,
  Search,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  X,
  XCircle,
} from 'lucide-react';
import {
  collection,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
} from 'firebase/firestore';
import type { User } from 'firebase/auth';
import { COMPANY_INFO } from '../data/togicData';
import {
  OperationType,
  db,
  deleteOrderAndHistory,
  fetchOrderHistory,
  handleFirestoreError,
  markAllOrdersRead,
  markOrderRead,
  signInAdminWithGoogle,
  signOutAdmin,
  toDateOrNull,
  updateOrderArchiveFlag,
  updateOrderPaymentDetails,
  updateOrderStatusAndHistory,
} from '../lib/firebase';
import type {
  OrderHistoryRecord,
  OrderRecord,
  OrderStatus,
  PaymentProvider,
  PaymentStatus,
} from '../types/orders';
import { PWAInstallButton } from './PWAInstallButton';
import { PhoneLink } from './PhoneLink';

interface AdminDashboardProps {
  user: User | null;
  authReady: boolean;
  initialSelectedOrderId?: string;
  onExitAdmin: () => void;
    darkMode: boolean;
  onToggleTheme: () => void;
}

type StatusFilter =
  | 'active'
  | 'pending'
  | 'accepted'
  | 'processing'
  | 'delivered'
  | 'cancelled'
  | 'archived';

const STATUS_TABS: { id: StatusFilter; label: string }[] = [
  { id: 'active', label: 'All Active' },
  { id: 'pending', label: 'Pending' },
  { id: 'accepted', label: 'Accepted' },
  { id: 'processing', label: 'Processing' },
  { id: 'delivered', label: 'Delivered' },
  { id: 'cancelled', label: 'Cancelled / Rejected' },
  { id: 'archived', label: 'Archived' },
];

const STATUS_META: Record<
  OrderStatus,
  { label: string; badgeClass: string }
> = {
  pending: {
    label: 'Pending',
    badgeClass: 'bg-amber-50 text-amber-900 border-amber-200',
  },
  accepted: {
    label: 'Accepted',
    badgeClass: 'bg-sky-50 text-sky-900 border-sky-200',
  },
  processing: {
    label: 'Processing',
    badgeClass: 'bg-indigo-50 text-indigo-900 border-indigo-200',
  },
  delivered: {
    label: 'Delivered',
    badgeClass: 'bg-emerald-50 text-emerald-900 border-emerald-200',
  },
  cancelled: {
    label: 'Cancelled',
    badgeClass: 'bg-slate-100 text-slate-700 border-slate-300',
  },
  rejected: {
    label: 'Rejected',
    badgeClass: 'bg-red-50 text-red-900 border-red-200',
  },
};

const PAYMENT_META: Record<PaymentStatus, { label: string; textClass: string }> =
  {
    unpaid: { label: 'Unpaid', textClass: 'text-slate-700' },
    pending: { label: 'Pending', textClass: 'text-amber-800' },
    paid: { label: 'Paid', textClass: 'text-emerald-800' },
    failed: { label: 'Failed', textClass: 'text-red-800' },
  };

function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const buffer = new ArrayBuffer(rawData.length);
  const outputArray = new Uint8Array(buffer);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

function playNotificationTone() {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(784, ctx.currentTime);
    osc.frequency.setValueAtTime(1046, ctx.currentTime + 0.12);
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.35);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.36);
  } catch {
    // Browser autoplay policy may skip before user gesture
  }
}

export const AdminDashboard: React.FC<AdminDashboardProps> = ({
  user,
  authReady,
  initialSelectedOrderId,
  onExitAdmin,
    darkMode,
  onToggleTheme,
}) => {
  const [authError, setAuthError] = useState<string | null>(null);
  const [signingIn, setSigningIn] = useState(false);

  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [loadingOrders, setLoadingOrders] = useState(false);
  const [accessDenied, setAccessDenied] = useState(false);

  const [statusFilter, setStatusFilter] = useState<StatusFilter>('active');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedOrder, setSelectedOrder] = useState<OrderRecord | null>(null);
  const [orderHistory, setOrderHistory] = useState<OrderHistoryRecord[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(false);

  const [adminNoteInput, setAdminNoteInput] = useState('');
  const [txRefInput, setTxRefInput] = useState('');
  const [paymentProviderInput, setPaymentProviderInput] =
    useState<PaymentProvider>('none');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [actionBusy, setActionBusy] = useState(false);
  const [actionFeedback, setActionFeedback] = useState<string | null>(null);

  // Notifications state
  const [showNotifTray, setShowNotifTray] = useState(false);
  const [liveToastOrder, setLiveToastOrder] = useState<OrderRecord | null>(
    null
  );
  const knownOrderIdsRef = useRef<Set<string> | null>(null);

  // Phone Push State
  const [pushPermission, setPushPermission] = useState<NotificationPermission>(
    typeof Notification !== 'undefined' ? Notification.permission : 'default'
  );
  const [pushSubscribed, setPushSubscribed] = useState(false);
  const [pushDeviceCount, setPushDeviceCount] = useState(0);
  const [pushMessage, setPushMessage] = useState<string | null>(null);
  const [pushBusy, setPushBusy] = useState(false);
  const [isInIframe] = useState(() => {
    try {
      return window.self !== window.top;
    } catch {
      return true;
    }
  });

  // Payment Gateway Status
  const [paymentGatewayStatus, setPaymentGatewayStatus] = useState<{
    ready: boolean;
    message: string;
  }>({
    ready: false,
    message: 'Checking payment provider configuration...',
  });

  // Subscribe to real-time orders when signed in
  useEffect(() => {
    if (!authReady || !user) {
      setOrders([]);
      setAccessDenied(false);
      knownOrderIdsRef.current = null;
      return;
    }

    setLoadingOrders(true);
    setAccessDenied(false);

    const q = query(
      collection(db, 'orders'),
      orderBy('createdAt', 'desc'),
      limit(100)
    );

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const nextOrders: OrderRecord[] = snapshot.docs.map((docSnap) => {
          const d = docSnap.data();
          return {
            orderId: String(d.orderId || docSnap.id),
            customerName: String(d.customerName || ''),
            customerPhone: String(d.customerPhone || ''),
            deliveryAddress: String(d.deliveryAddress || ''),
            serviceOrProduct: String(d.serviceOrProduct || ''),
            quantity: Number(d.quantity || 1),
            urgency: d.urgency || 'Standard Schedule',
            instructions: String(d.instructions || ''),
            status: (d.status as OrderStatus) || 'pending',
            archived: Boolean(d.archived),
            paymentStatus: (d.paymentStatus as PaymentStatus) || 'unpaid',
            paymentProvider: (d.paymentProvider as PaymentProvider) || 'none',
            transactionRef: String(d.transactionRef || ''),
            adminNote: String(d.adminNote || ''),
            readByAdmin: Boolean(d.readByAdmin),
            createdAt: toDateOrNull(d.createdAt),
            updatedAt: toDateOrNull(d.updatedAt),
          };
        });

        // Detect newly arriving orders after initial snapshot load
        if (knownOrderIdsRef.current !== null) {
          const brandNew = nextOrders.find(
            (o) => !knownOrderIdsRef.current!.has(o.orderId) && !o.readByAdmin
          );
          if (brandNew) {
            setLiveToastOrder(brandNew);
            playNotificationTone();
          }
        }
        knownOrderIdsRef.current = new Set(nextOrders.map((o) => o.orderId));

        setOrders(nextOrders);
        setLoadingOrders(false);

        setSelectedOrder((prev) => {
          if (!prev) return null;
          return nextOrders.find((o) => o.orderId === prev.orderId) || null;
        });
      },
      (error) => {
        setLoadingOrders(false);
        const msg = error instanceof Error ? error.message : String(error);
        if (msg.includes('permission') || msg.includes('Missing or insufficient')) {
          setAccessDenied(true);
          return;
        }
        handleFirestoreError(error, OperationType.LIST, 'orders');
      }
    );

    return unsubscribe;
  }, [authReady, user]);

  // Open specific order when navigated from a push notification
  useEffect(() => {
    if (!initialSelectedOrderId || orders.length === 0) return;
    const match = orders.find((o) => o.orderId === initialSelectedOrderId);
    if (match) {
      void handleOpenOrder(match);
    }
  }, [initialSelectedOrderId, orders.length]);

  // Check server push status & payment config when admin is authenticated
  useEffect(() => {
    if (!authReady || !user || accessDenied) return;

    const loadBackendStatus = async () => {
      try {
        const payRes = await fetch('/api/payments/config');
        if (payRes.ok) {
          const payJson = await payRes.json();
          setPaymentGatewayStatus({
            ready: Boolean(payJson.ready),
            message: String(payJson.message || ''),
          });
        }

        const idToken = await user.getIdToken();
        const pushRes = await fetch('/api/push/status', {
          headers: { Authorization: `Bearer ${idToken}` },
        });
        if (pushRes.ok) {
          const pushJson = await pushRes.json();
          setPushDeviceCount(Number(pushJson.totalDevices || 0));
        }

        if ('serviceWorker' in navigator && 'PushManager' in window) {
          const reg = await navigator.serviceWorker.ready;
          const existingSub = await reg.pushManager.getSubscription();
          setPushSubscribed(Boolean(existingSub));
        }
      } catch {
        // Non-blocking
      }
    };

    void loadBackendStatus();
  }, [authReady, user, accessDenied]);

  const handleOpenOrder = async (order: OrderRecord) => {
    setSelectedOrder(order);
    setAdminNoteInput(order.adminNote || '');
    setTxRefInput(order.transactionRef || '');
    setPaymentProviderInput(order.paymentProvider || 'none');
    setConfirmDeleteId(null);
    setActionFeedback(null);
    setShowNotifTray(false);

    if (!order.readByAdmin) {
      void markOrderRead(order.orderId);
    }

    setLoadingHistory(true);
    try {
      const history = await fetchOrderHistory(order.orderId);
      setOrderHistory(history);
    } catch {
      setOrderHistory([]);
    } finally {
      setLoadingHistory(false);
    }
  };

  const handleSignIn = async () => {
    setSigningIn(true);
    setAuthError(null);
    setAccessDenied(false);
    try {
      await signInAdminWithGoogle();
    } catch (error) {
      setAuthError(
        error instanceof Error
          ? error.message
          : 'Google sign-in was cancelled or blocked.'
      );
    } finally {
      setSigningIn(false);
    }
  };

  const handleStatusChange = async (
    order: OrderRecord,
    nextStatus: OrderStatus,
    action:
      | 'accepted'
      | 'processing'
      | 'delivered'
      | 'cancelled'
      | 'rejected'
  ) => {
    if (!user) return;
    setActionBusy(true);
    setActionFeedback(null);
    try {
      const note =
        adminNoteInput.trim() || `Status updated to ${STATUS_META[nextStatus].label}.`;
      await updateOrderStatusAndHistory({
        order,
        nextStatus,
        action,
        note,
        actorEmail: user.email || user.uid,
      });
      const updatedHistory = await fetchOrderHistory(order.orderId);
      setOrderHistory(updatedHistory);
      setActionFeedback(`Order ${order.orderId} marked ${STATUS_META[nextStatus].label}.`);
    } catch (error) {
      setActionFeedback(
        error instanceof Error ? error.message : 'Unable to update order status.'
      );
    } finally {
      setActionBusy(false);
    }
  };

  const handleArchiveToggle = async (order: OrderRecord) => {
    if (!user) return;
    setActionBusy(true);
    setActionFeedback(null);
    try {
      await updateOrderArchiveFlag({
        order,
        archived: !order.archived,
        actorEmail: user.email || user.uid,
      });
      const updatedHistory = await fetchOrderHistory(order.orderId);
      setOrderHistory(updatedHistory);
      setActionFeedback(
        !order.archived ? 'Order moved to archive.' : 'Order restored from archive.'
      );
    } finally {
      setActionBusy(false);
    }
  };

  const handleDeleteOrder = async (orderId: string) => {
    setActionBusy(true);
    try {
      await deleteOrderAndHistory(orderId);
      setSelectedOrder(null);
      setConfirmDeleteId(null);
    } finally {
      setActionBusy(false);
    }
  };

  const handleVerifyPaymentOnBackend = async (order: OrderRecord) => {
    if (!user) return;
    setActionBusy(true);
    setActionFeedback(null);
    try {
      const idToken = await user.getIdToken();
      const res = await fetch('/api/payments/verify', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({
          orderId: order.orderId,
          paymentProvider: paymentProviderInput,
          transactionRef: txRefInput.trim(),
        }),
      });
      const data = await res.json();
      setActionFeedback(
        data.error ||
          'Online payment verification requires active provider credentials.'
      );
    } catch {
      setActionFeedback('Unable to contact backend payment verification.');
    } finally {
      setActionBusy(false);
    }
  };

  const handleSavePaymentPrepDetails = async (
    order: OrderRecord,
    nextStatus: Exclude<PaymentStatus, 'paid'>
  ) => {
    if (!user) return;
    setActionBusy(true);
    setActionFeedback(null);
    try {
      await updateOrderPaymentDetails({
        order,
        paymentStatus: nextStatus,
        paymentProvider: paymentProviderInput,
        transactionRef: txRefInput.trim(),
        note: `Payment preparation updated (${nextStatus}, ref: ${
          txRefInput.trim() || 'none'
        }).`,
        actorEmail: user.email || user.uid,
      });
      const updatedHistory = await fetchOrderHistory(order.orderId);
      setOrderHistory(updatedHistory);
      setActionFeedback(`Payment state saved as ${nextStatus.toUpperCase()}.`);
    } finally {
      setActionBusy(false);
    }
  };

  const handleEnablePhonePush = async () => {
    if (!user) return;
    if (!('Notification' in window) || !('serviceWorker' in navigator) || !('PushManager' in window)) {
      setPushMessage(
        'Web Push is not supported in this browser. Open this app in Chrome on Android or desktop.'
      );
      return;
    }

    setPushBusy(true);
    setPushMessage(null);
    try {
      const permission = await Notification.requestPermission();
      setPushPermission(permission);
      if (permission !== 'granted') {
        setPushMessage(
          'Notification permission was not granted. Allow notifications in browser site settings.'
        );
        return;
      }

      const keyRes = await fetch('/api/push/public-key');
      const { publicKey } = await keyRes.json();
      const registration = await navigator.serviceWorker.ready;
      const existingSub = await registration.pushManager.getSubscription();
      const subscription =
        existingSub ||
        (await registration.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(publicKey),
        }));

      const subJson = subscription.toJSON();
      const deviceLabel = /android/i.test(navigator.userAgent)
        ? 'Android Phone'
        : /iphone|ipad/i.test(navigator.userAgent)
        ? 'iOS Device'
        : 'Desktop Browser';

      const idToken = await user.getIdToken();
      const res = await fetch('/api/push/subscribe', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({ subscription: subJson, deviceLabel }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to register device.');
      }

      // Mirror registration record in Firestore pushSubscriptions collection
      try {
        await setDoc(doc(db, 'pushSubscriptions', data.subscriptionId), {
          subscriptionId: data.subscriptionId,
          adminUid: user.uid,
          endpoint: subscription.endpoint.slice(0, 600),
          deviceLabel,
          createdAt: serverTimestamp(),
        });
      } catch {
        // Backend subscription already saved
      }

      setPushSubscribed(true);
      setPushDeviceCount(Number(data.totalDevices || 1));
      setPushMessage(
        `Push alerts enabled on this ${deviceLabel}. Tap "Test Alert" to verify.`
      );
    } catch (error) {
      setPushMessage(
        error instanceof Error
          ? error.message
          : 'Could not enable push notifications.'
      );
    } finally {
      setPushBusy(false);
    }
  };

  const handleDisablePhonePush = async () => {
    if (!user) return;
    setPushBusy(true);
    try {
      let endpoint = '';
      if ('serviceWorker' in navigator) {
        const reg = await navigator.serviceWorker.ready;
        const sub = await reg.pushManager.getSubscription();
        if (sub) {
          endpoint = sub.endpoint;
          await sub.unsubscribe();
        }
      }
      const idToken = await user.getIdToken();
      const res = await fetch('/api/push/unsubscribe', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({ endpoint }),
      });
      const data = await res.json();
      setPushSubscribed(false);
      setPushDeviceCount(Number(data.totalDevices || 0));
      setPushMessage('Push alerts disabled on this device.');
    } finally {
      setPushBusy(false);
    }
  };

  const handleSendTestPush = async () => {
    if (!user) return;
    setPushBusy(true);
    setPushMessage(null);
    try {
      const idToken = await user.getIdToken();
      const res = await fetch('/api/push/test', {
        method: 'POST',
        headers: { Authorization: `Bearer ${idToken}` },
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to send test alert.');
      setPushMessage(
        data.sent > 0
          ? `Test notification sent to ${data.sent} registered device(s).`
          : 'No active device subscriptions found yet. Enable alerts on your phone first.'
      );
    } catch (error) {
      setPushMessage(
        error instanceof Error ? error.message : 'Test alert failed.'
      );
    } finally {
      setPushBusy(false);
    }
  };

  const unreadOrders = useMemo(
    () => orders.filter((o) => !o.readByAdmin && !o.archived),
    [orders]
  );

  const metrics = useMemo(() => {
    const active = orders.filter((o) => !o.archived);
    return {
      totalActive: active.length,
      pending: active.filter((o) => o.status === 'pending').length,
      inProgress: active.filter(
        (o) => o.status === 'accepted' || o.status === 'processing'
      ).length,
      delivered: active.filter((o) => o.status === 'delivered').length,
      cancelled: active.filter(
        (o) => o.status === 'cancelled' || o.status === 'rejected'
      ).length,
      unread: unreadOrders.length,
    };
  }, [orders, unreadOrders.length]);

  const filteredOrders = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return orders.filter((order) => {
      if (statusFilter === 'archived') {
        if (!order.archived) return false;
      } else {
        if (order.archived) return false;
        if (statusFilter === 'cancelled') {
          if (order.status !== 'cancelled' && order.status !== 'rejected') {
            return false;
          }
        } else if (statusFilter !== 'active') {
          if (order.status !== statusFilter) return false;
        }
      }

      if (!q) return true;
      return (
        order.orderId.toLowerCase().includes(q) ||
        order.customerName.toLowerCase().includes(q) ||
        order.customerPhone.toLowerCase().includes(q) ||
        order.deliveryAddress.toLowerCase().includes(q) ||
        order.serviceOrProduct.toLowerCase().includes(q)
      );
    });
  }, [orders, statusFilter, searchQuery]);

  // Auth loading state
  if (!authReady) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
        <div className="flex items-center gap-3 text-slate-700 text-sm font-medium">
          <Loader2 className="w-5 h-5 animate-spin text-blue-600" />
          <span>Checking administrator session...</span>
        </div>
      </div>
    );
  }

  // Unauthenticated or Unauthorized Admin Gate
  if (!user || accessDenied) {
    return (
      <div className="min-h-screen bg-[#060816] text-white flex flex-col justify-between p-4 sm:p-6">
        <div className="max-w-7xl w-full mx-auto flex items-center justify-between">
          <button
            type="button"
            onClick={onExitAdmin}
            className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-lg border border-slate-700 bg-slate-900/70 text-slate-200 hover:text-white text-sm font-medium transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4 shrink-0" />
            <span>Back to Website</span>
          </button>
          <PWAInstallButton variant="dark" />
        </div>

        <div className="max-w-md w-full mx-auto rounded-2xl border border-slate-800 bg-[#0B0F26] p-6 sm:p-8 my-8">
          <div className="flex items-center gap-3">
            <img
              src={COMPANY_INFO.logoPath}
              alt="TOGIC TECHNOLOGIES emblem"
              referrerPolicy="no-referrer"
              className="w-11 h-11 rounded-lg object-contain bg-[#060616] shrink-0"
            />
            <div>
              <p className="text-xs text-sky-400 font-medium">
                Restricted Operations Console
              </p>
              <h1 className="font-display text-xl font-bold text-white">
                TOGIC Admin Sign-In
              </h1>
            </div>
          </div>

          <p className="mt-4 text-sm text-slate-300 leading-relaxed">
            Sign in with your authorized administrator Google account to manage
            incoming orders, update statuses, review history, and receive real-time
            notifications.
          </p>

          {(authError || accessDenied) && (
            <div
              role="alert"
              className="mt-4 rounded-xl border border-red-500/40 bg-red-950/50 p-3.5 flex items-start gap-2.5 text-sm text-red-200"
            >
              <ShieldAlert className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold">Administrator Access Required</p>
                <p className="mt-0.5 text-xs text-red-200/90">
                  {accessDenied
                    ? `Signed-in account (${user?.email || 'unknown'}) is not authorized to view customer orders.`
                    : authError}
                </p>
              </div>
            </div>
          )}

          <div className="mt-6 flex flex-col gap-3">
            {!user ? (
              <button
                type="button"
                disabled={signingIn}
                onClick={handleSignIn}
                className="w-full inline-flex items-center justify-center gap-2 min-h-[48px] px-5 py-3 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-sm font-semibold transition-colors cursor-pointer disabled:opacity-60"
              >
                {signingIn ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <ShieldCheck className="w-4 h-4" />
                )}
                <span>
                  {signingIn ? 'Signing in...' : 'Sign in with Google'}
                </span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => void signOutAdmin()}
                className="w-full inline-flex items-center justify-center gap-2 min-h-[48px] px-5 py-3 rounded-lg border border-slate-700 bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold transition-colors cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
                <span>Sign Out &amp; Switch Account</span>
              </button>
            )}
          </div>
        </div>

        <p className="text-center text-xs text-slate-500">
          {COMPANY_INFO.name} · {COMPANY_INFO.motto}
        </p>
      </div>
    );
  }

  return (
    <div className={`min-h-screen flex flex-col ${
  darkMode
    ? 'bg-slate-950 text-slate-100'
    : 'bg-slate-50 text-slate-900'
}`}>
      {/* Admin Top Header */}
      <header className="sticky top-0 z-30 bg-[#060816] text-white border-b border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={onExitAdmin}
              className="inline-flex items-center gap-1.5 min-h-[40px] px-3 py-1.5 rounded-lg border border-slate-700 bg-slate-900 text-slate-200 hover:text-white text-xs sm:text-sm font-medium whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4 shrink-0" />
              <span className="hidden sm:inline">Storefront</span>
            </button>
            <div className="min-w-0">
              <p className="font-display font-bold text-sm sm:text-base text-white truncate">
                TOGIC Order Console
              </p>
              <p className="text-xs text-slate-400 truncate hidden sm:block">
                {user.email}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
  type="button"
  onClick={onToggleTheme}
  aria-label={darkMode ? 'Switch to light mode' : 'Switch to dark mode'}
  title={darkMode ? 'Switch to light mode' : 'Switch to dark mode'}
  className="inline-flex items-center justify-center min-w-[44px] min-h-[44px] rounded-lg border border-slate-700 bg-slate-900 text-slate-200 hover:text-white cursor-pointer"
>
  {darkMode ? (
    <Sun className="w-5 h-5" />
  ) : (
    <Moon className="w-5 h-5" />
  )}
</button>
            <div className="hidden md:block">
              <PWAInstallButton variant="dark" />
            </div>

            {/* In-App Unread Notifications Button */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setShowNotifTray((prev) => !prev)}
                aria-label="Toggle order notifications"
                className="relative inline-flex items-center justify-center gap-1.5 min-w-[44px] min-h-[44px] px-3 rounded-lg border border-slate-700 bg-slate-900 text-slate-200 hover:text-white cursor-pointer"
              >
                <Bell className="w-4 h-4" />
                <span className="font-mono text-xs font-semibold tabular-nums">
                  {metrics.unread}
                </span>
              </button>

              {showNotifTray && (
                <div className="absolute right-0 mt-2 w-80 max-w-[calc(100vw-2rem)] rounded-xl border border-slate-200 bg-white text-slate-900 shadow-2xl p-4 z-40">
                  <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-200">
                    <p className="font-display text-sm font-bold">
                      Unread Orders ({unreadOrders.length})
                    </p>
                    {unreadOrders.length > 0 && (
                      <button
                        type="button"
                        onClick={() =>
                          void markAllOrdersRead(
                            unreadOrders.map((o) => o.orderId)
                          )
                        }
                        className="text-xs font-semibold text-blue-700 hover:underline cursor-pointer"
                      >
                        Mark All Read
                      </button>
                    )}
                  </div>

                  {unreadOrders.length === 0 ? (
                    <p className="py-5 text-center text-xs text-slate-500">
                      All incoming orders have been reviewed.
                    </p>
                  ) : (
                    <ul className="mt-2 max-h-72 overflow-y-auto divide-y divide-slate-100">
                      {unreadOrders.slice(0, 8).map((o) => (
                        <li key={o.orderId}>
                          <button
                            type="button"
                            onClick={() => void handleOpenOrder(o)}
                            className="w-full text-left py-2.5 px-2 hover:bg-slate-50 rounded-lg transition-colors cursor-pointer"
                          >
                            <p className="font-mono text-xs font-bold text-blue-700 tabular-nums">
                              {o.orderId}
                            </p>
                            <p className="text-sm font-semibold text-slate-900 truncate">
                              {o.serviceOrProduct} (Qty {o.quantity})
                            </p>
                            <p className="text-xs text-slate-500 truncate">
                              {o.customerName} · {o.deliveryAddress}
                            </p>
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => void signOutAdmin()}
              aria-label="Sign out"
              className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-3 py-2 rounded-lg border border-slate-700 bg-slate-900 text-slate-200 hover:text-white text-xs sm:text-sm font-medium whitespace-nowrap cursor-pointer"
            >
              <LogOut className="w-4 h-4 shrink-0" />
              <span className="hidden sm:inline">Sign Out</span>
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
        {/* Live Incoming Order Banner */}
        {liveToastOrder && (
          <div
            role="status"
            className="rounded-xl border border-blue-300 bg-blue-50 px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
          >
            <div className="flex items-start gap-3 min-w-0">
              <Bell className="w-5 h-5 text-blue-700 shrink-0 mt-0.5" />
              <div className="min-w-0">
                <p className="text-sm font-bold text-slate-900">
                  New Order Arrived: {liveToastOrder.orderId}
                </p>
                <p className="text-xs sm:text-sm text-slate-700 truncate">
                  {liveToastOrder.serviceOrProduct} (Qty{' '}
                  {liveToastOrder.quantity}) · {liveToastOrder.customerName} —{' '}
                  {liveToastOrder.deliveryAddress}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => {
                  const target = liveToastOrder;
                  setLiveToastOrder(null);
                  void handleOpenOrder(target);
                }}
                className="min-h-[40px] px-4 py-1.5 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-xs font-semibold cursor-pointer"
              >
                Open Order
              </button>
              <button
                type="button"
                onClick={() => setLiveToastOrder(null)}
                aria-label="Dismiss new order alert"
                className="min-w-[40px] min-h-[40px] inline-flex items-center justify-center rounded-lg text-slate-600 hover:bg-blue-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* KPI Summary Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 sm:gap-4">
          {[
            { label: 'Active Orders', value: metrics.totalActive },
            { label: 'Pending', value: metrics.pending },
            { label: 'In Progress', value: metrics.inProgress },
            { label: 'Delivered', value: metrics.delivered },
            { label: 'Cancelled', value: metrics.cancelled },
            { label: 'Unread Alerts', value: metrics.unread },
          ].map((kpi) => (
            <div
              key={kpi.label}
              className="rounded-xl border border-slate-200 bg-white p-4 min-w-0"
            >
              <p className="text-xs text-slate-500 truncate">{kpi.label}</p>
              <p className="mt-1 font-display text-2xl font-bold text-slate-900 tabular-nums">
                {kpi.value}
              </p>
            </div>
          ))}
        </div>

        {/* Phone Push Notifications & Payment Preparation Bar */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="font-display text-base font-bold text-slate-900">
                  Phone &amp; Background Push Notifications
                </h2>
                <p className="mt-1 text-xs sm:text-sm text-slate-600">
                  Receive real-time alerts on your Android phone or browser even
                  when the app is closed ({pushDeviceCount} device
                  {pushDeviceCount === 1 ? '' : 's'} registered).
                </p>
              </div>
              <span className="text-xs font-mono text-slate-600">
                Permission: {pushPermission}
              </span>
            </div>

            {isInIframe && (
              <p className="mt-2 text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
                Browser notification prompts may be restricted inside an embedded
                preview iframe. Open the Shared/Development App URL directly in
                Chrome on your Android phone or desktop tab to subscribe.
              </p>
            )}

            {pushMessage && (
              <p className="mt-3 text-xs sm:text-sm text-slate-800 bg-slate-100 rounded-lg px-3 py-2">
                {pushMessage}
              </p>
            )}

            <div className="mt-4 flex flex-wrap gap-2.5">
              {!pushSubscribed ? (
                <button
                  type="button"
                  disabled={pushBusy}
                  onClick={() => void handleEnablePhonePush()}
                  className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-lg bg-slate-900 hover:bg-blue-700 text-white text-sm font-semibold transition-colors cursor-pointer disabled:opacity-60"
                >
                  <Bell className="w-4 h-4 shrink-0" />
                  <span>Enable Push Alerts on This Device</span>
                </button>
              ) : (
                <button
                  type="button"
                  disabled={pushBusy}
                  onClick={() => void handleDisablePhonePush()}
                  className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-sm font-medium transition-colors cursor-pointer disabled:opacity-60"
                >
                  <BellOff className="w-4 h-4 shrink-0" />
                  <span>Disable on This Device</span>
                </button>
              )}

              <button
                type="button"
                disabled={pushBusy}
                onClick={() => void handleSendTestPush()}
                className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-sm font-medium transition-colors cursor-pointer disabled:opacity-60"
              >
                <span>Send Test Alert</span>
              </button>

              <div className="md:hidden">
                <PWAInstallButton variant="light" />
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-display text-base font-bold text-slate-900">
                  Online Payment Gateway Status
                </h2>
                <span className="text-xs font-semibold text-slate-700">
                  {paymentGatewayStatus.ready ? 'Active' : 'Preparation Mode'}
                </span>
              </div>
              <p className="mt-1 text-xs sm:text-sm text-slate-600 leading-relaxed">
                {paymentGatewayStatus.message}
              </p>
            </div>
            <p className="mt-4 pt-3 border-t border-slate-100 text-xs text-slate-500">
              Supports MTN MoMo, Airtel Money, and Card transaction references.
              Orders cannot be marked Paid until real backend credentials verify
              the transaction.
            </p>
          </div>
        </div>

        {/* Orders Filter & Search Controls */}
        <section className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-6">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <h2 className="font-display text-lg sm:text-xl font-bold text-slate-900">
              Customer Orders ({filteredOrders.length})
            </h2>

            <div className="relative w-full lg:w-80">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search ID, name, phone, service..."
                className="w-full min-h-[44px] pl-10 pr-4 py-2 rounded-lg border border-slate-300 bg-white text-base sm:text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20"
              />
            </div>
          </div>

          <div
            role="tablist"
            aria-label="Filter orders by status"
            className="mt-4 flex flex-wrap gap-1.5 p-1.5 rounded-xl bg-slate-100 border border-slate-200"
          >
            {STATUS_TABS.map((tab) => {
              const active = statusFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setStatusFilter(tab.id)}
                  className={`min-h-[40px] px-3.5 py-1.5 rounded-lg text-xs sm:text-sm font-medium transition-colors whitespace-nowrap cursor-pointer ${
                    active
                      ? 'bg-slate-900 text-white'
                      : 'text-slate-700 hover:text-slate-900 hover:bg-white'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          {/* Orders List / Table */}
          {loadingOrders ? (
            <div className="py-12 flex items-center justify-center gap-2 text-sm text-slate-600">
              <Loader2 className="w-5 h-5 animate-spin text-blue-600" />
              <span>Loading real-time orders...</span>
            </div>
          ) : filteredOrders.length === 0 ? (
            <div className="py-12 text-center">
              <p className="font-display text-base font-semibold text-slate-900">
                No orders match this view
              </p>
              <p className="mt-1 text-sm text-slate-600">
                New customer orders appear here immediately without refreshing.
              </p>
            </div>
          ) : (
            <>
              {/* Desktop Data Table */}
              <div className="hidden lg:block mt-5 overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 text-xs font-semibold text-slate-500">
                      <th className="py-3 pr-4">Order ID</th>
                      <th className="py-3 pr-4">Customer</th>
                      <th className="py-3 pr-4">Service / Product</th>
                      <th className="py-3 pr-4">Address</th>
                      <th className="py-3 pr-4">Payment</th>
                      <th className="py-3 pr-4">Status</th>
                      <th className="py-3 pr-4">Created</th>
                      <th className="py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm">
                    {filteredOrders.map((order) => {
                      const st = STATUS_META[order.status];
                      const pm = PAYMENT_META[order.paymentStatus];
                      return (
                        <tr
                          key={order.orderId}
                          className={`hover:bg-slate-50/90 transition-colors ${
                            !order.readByAdmin ? 'bg-blue-50/40' : ''
                          }`}
                        >
                          <td className="py-3.5 pr-4 font-mono text-xs font-bold text-slate-900 tabular-nums whitespace-nowrap">
                            {order.orderId}
                            {!order.readByAdmin && (
                              <span className="block text-[11px] font-sans font-semibold text-blue-700">
                                New Unread
                              </span>
                            )}
                          </td>
                          <td className="py-3.5 pr-4">
                            <p className="font-semibold text-slate-900">
                              {order.customerName}
                            </p>
                            <PhoneLink
                              phone={order.customerPhone}
                              aria-label={`Call ${order.customerName} at ${order.customerPhone}`}
                              className="font-mono text-xs text-blue-700 hover:underline tabular-nums"
                            >
                              {order.customerPhone}
                            </PhoneLink>
                          </td>
                          <td className="py-3.5 pr-4">
                            <p className="font-medium text-slate-900">
                              {order.serviceOrProduct}
                            </p>
                            <p className="text-xs text-slate-500 tabular-nums">
                              Qty {order.quantity} · {order.urgency}
                            </p>
                          </td>
                          <td className="py-3.5 pr-4 max-w-[200px] truncate text-slate-700">
                            {order.deliveryAddress}
                          </td>
                          <td className={`py-3.5 pr-4 text-xs font-semibold ${pm.textClass}`}>
                            {pm.label}
                          </td>
                          <td className="py-3.5 pr-4">
                            <span
                              className={`inline-flex items-center px-2.5 py-1 rounded-md border text-xs font-semibold ${st.badgeClass}`}
                            >
                              {st.label}
                            </span>
                          </td>
                          <td className="py-3.5 pr-4 text-xs text-slate-500 tabular-nums whitespace-nowrap">
                            {order.createdAt
                              ? order.createdAt.toLocaleString()
                              : 'Just now'}
                          </td>
                          <td className="py-3.5 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-1.5">
                              {order.status === 'pending' && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    void handleStatusChange(
                                      order,
                                      'accepted',
                                      'accepted'
                                    )
                                  }
                                  className="min-h-[36px] px-3 py-1 rounded-md bg-slate-900 hover:bg-blue-700 text-white text-xs font-semibold cursor-pointer"
                                >
                                  Accept
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => void handleOpenOrder(order)}
                                className="min-h-[36px] px-3 py-1 rounded-md border border-slate-300 bg-white hover:bg-slate-100 text-slate-800 text-xs font-medium cursor-pointer"
                              >
                                Manage
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Mobile & Tablet Stacked Cards */}
              <div className="lg:hidden mt-4 space-y-3">
                {filteredOrders.map((order) => {
                  const st = STATUS_META[order.status];
                  const pm = PAYMENT_META[order.paymentStatus];
                  return (
                    <article
                      key={order.orderId}
                      className={`rounded-xl border p-4 space-y-3 ${
                        !order.readByAdmin
                          ? 'border-blue-300 bg-blue-50/40'
                          : 'border-slate-200 bg-white'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="font-mono text-xs font-bold text-blue-700 tabular-nums">
                            {order.orderId}{' '}
                            {!order.readByAdmin ? '· New' : ''}
                          </p>
                          <h3 className="mt-0.5 font-display text-base font-bold text-slate-900">
                            {order.serviceOrProduct} (Qty {order.quantity})
                          </h3>
                        </div>
                        <span
                          className={`inline-flex items-center px-2.5 py-1 rounded-md border text-xs font-semibold shrink-0 ${st.badgeClass}`}
                        >
                          {st.label}
                        </span>
                      </div>

                      <div className="text-xs sm:text-sm text-slate-700 space-y-1">
                        <p>
                          <strong>Customer:</strong> {order.customerName} ·{' '}
                          <PhoneLink
                            phone={order.customerPhone}
                            aria-label={`Call ${order.customerName} at ${order.customerPhone}`}
                            className="font-mono text-blue-700 underline"
                          >
                            {order.customerPhone}
                          </PhoneLink>
                        </p>
                        <p>
                          <strong>Address:</strong> {order.deliveryAddress}
                        </p>
                        <p className="text-xs text-slate-500 tabular-nums">
                          {order.urgency} · Payment: {pm.label} ·{' '}
                          {order.createdAt
                            ? order.createdAt.toLocaleString()
                            : 'Just now'}
                        </p>
                      </div>

                      <div className="pt-2 border-t border-slate-100 flex flex-wrap gap-2">
                        {order.status === 'pending' && (
                          <button
                            type="button"
                            onClick={() =>
                              void handleStatusChange(
                                order,
                                'accepted',
                                'accepted'
                              )
                            }
                            className="flex-1 min-h-[44px] px-4 py-2 rounded-lg bg-slate-900 hover:bg-blue-700 text-white text-sm font-semibold cursor-pointer"
                          >
                            Accept
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => void handleOpenOrder(order)}
                          className="flex-1 min-h-[44px] px-4 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-900 text-sm font-medium cursor-pointer"
                        >
                          Manage &amp; History
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            </>
          )}
        </section>
      </main>

      {/* Order Detail, Status, Payment & History Modal */}
      {selectedOrder && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="admin-order-modal-title"
          className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setSelectedOrder(null)}
        >
          <div
            className="w-full sm:max-w-2xl rounded-t-2xl sm:rounded-2xl bg-white border border-slate-200 p-5 sm:p-7 shadow-2xl max-h-[92vh] overflow-y-auto space-y-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4">
              <div className="min-w-0">
                <p className="font-mono text-xs font-bold text-blue-700 tabular-nums">
                  {selectedOrder.orderId}
                </p>
                <h3
                  id="admin-order-modal-title"
                  className="mt-1 font-display text-xl sm:text-2xl font-bold text-slate-900"
                >
                  {selectedOrder.serviceOrProduct} (Qty {selectedOrder.quantity})
                </h3>
                <p className="mt-1 text-xs text-slate-500">
                  Status: {STATUS_META[selectedOrder.status].label} · Payment:{' '}
                  {PAYMENT_META[selectedOrder.paymentStatus].label}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedOrder(null)}
                aria-label="Close order details"
                className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100 shrink-0 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {actionFeedback && (
              <div className="rounded-lg border border-blue-200 bg-blue-50 px-3.5 py-2.5 text-sm text-slate-900">
                {actionFeedback}
              </div>
            )}

            {/* Customer Details */}
            <dl className="rounded-xl border border-slate-200 bg-slate-50 p-4 grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
              <div>
                <dt className="text-xs text-slate-500">Customer Name</dt>
                <dd className="font-semibold text-slate-900">
                  {selectedOrder.customerName}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Phone Number</dt>
                <dd>
                  <PhoneLink
                    phone={selectedOrder.customerPhone}
                    aria-label={`Call ${selectedOrder.customerName} at ${selectedOrder.customerPhone}`}
                    className="inline-flex items-center gap-1.5 font-mono font-semibold text-blue-700 hover:underline tabular-nums"
                  >
                    <Phone className="w-3.5 h-3.5" />
                    <span>{selectedOrder.customerPhone}</span>
                  </PhoneLink>
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Delivery Address</dt>
                <dd className="font-medium text-slate-900">
                  {selectedOrder.deliveryAddress}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Priority &amp; Date</dt>
                <dd className="text-slate-800 tabular-nums">
                  {selectedOrder.urgency} ·{' '}
                  {selectedOrder.createdAt
                    ? selectedOrder.createdAt.toLocaleString()
                    : 'Just now'}
                </dd>
              </div>
              <div className="sm:col-span-2">
                <dt className="text-xs text-slate-500">
                  Customer Instructions
                </dt>
                <dd className="text-slate-800">
                  {selectedOrder.instructions || 'None'}
                </dd>
              </div>
            </dl>

            {/* Status Update Workflow */}
            <div className="space-y-3">
              <label
                htmlFor="admin-order-note"
                className="block text-sm font-semibold text-slate-900"
              >
                Admin Note / Status Reason
              </label>
              <input
                id="admin-order-note"
                type="text"
                maxLength={500}
                value={adminNoteInput}
                onChange={(e) => setAdminNoteInput(e.target.value)}
                placeholder="Add dispatch technician name, delivery time, or rejection reason..."
                className="w-full min-h-[44px] px-3.5 py-2 rounded-lg border border-slate-300 text-base sm:text-sm text-slate-900 focus:outline-none focus:border-blue-600"
              />

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                <button
                  type="button"
                  disabled={actionBusy}
                  onClick={() =>
                    void handleStatusChange(
                      selectedOrder,
                      'accepted',
                      'accepted'
                    )
                  }
                  className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-3 py-2 rounded-lg bg-sky-700 hover:bg-sky-800 text-white text-xs sm:text-sm font-semibold cursor-pointer disabled:opacity-60"
                >
                  <Check className="w-4 h-4 shrink-0" />
                  <span>Accept</span>
                </button>
                <button
                  type="button"
                  disabled={actionBusy}
                  onClick={() =>
                    void handleStatusChange(
                      selectedOrder,
                      'processing',
                      'processing'
                    )
                  }
                  className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-3 py-2 rounded-lg bg-indigo-700 hover:bg-indigo-800 text-white text-xs sm:text-sm font-semibold cursor-pointer disabled:opacity-60"
                >
                  <Clock className="w-4 h-4 shrink-0" />
                  <span>Processing</span>
                </button>
                <button
                  type="button"
                  disabled={actionBusy}
                  onClick={() =>
                    void handleStatusChange(
                      selectedOrder,
                      'delivered',
                      'delivered'
                    )
                  }
                  className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-3 py-2 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs sm:text-sm font-semibold cursor-pointer disabled:opacity-60"
                >
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>Delivered</span>
                </button>
                <button
                  type="button"
                  disabled={actionBusy}
                  onClick={() =>
                    void handleStatusChange(
                      selectedOrder,
                      'rejected',
                      'rejected'
                    )
                  }
                  className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-3 py-2 rounded-lg border border-red-300 bg-red-50 hover:bg-red-100 text-red-900 text-xs sm:text-sm font-semibold cursor-pointer disabled:opacity-60"
                >
                  <XCircle className="w-4 h-4 shrink-0" />
                  <span>Reject</span>
                </button>
                <button
                  type="button"
                  disabled={actionBusy}
                  onClick={() =>
                    void handleStatusChange(
                      selectedOrder,
                      'cancelled',
                      'cancelled'
                    )
                  }
                  className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-3 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-slate-800 text-xs sm:text-sm font-medium cursor-pointer disabled:opacity-60"
                >
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>Cancel</span>
                </button>
                <button
                  type="button"
                  disabled={actionBusy}
                  onClick={() => void handleArchiveToggle(selectedOrder)}
                  className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-3 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-slate-800 text-xs sm:text-sm font-medium cursor-pointer disabled:opacity-60"
                >
                  {selectedOrder.archived ? (
                    <>
                      <ArchiveRestore className="w-4 h-4 shrink-0" />
                      <span>Restore</span>
                    </>
                  ) : (
                    <>
                      <Archive className="w-4 h-4 shrink-0" />
                      <span>Archive</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            {/* Payment Preparation & Verification Panel */}
            <div className="pt-4 border-t border-slate-200 space-y-3">
              <div className="flex items-center gap-2">
                <CreditCard className="w-4 h-4 text-slate-700" />
                <h4 className="font-display text-sm font-bold text-slate-900">
                  Payment Preparation &amp; Verification
                </h4>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="admin-payment-provider"
                    className="block text-xs font-medium text-slate-600 mb-1"
                  >
                    Payment Provider
                  </label>
                  <select
                    id="admin-payment-provider"
                    value={paymentProviderInput}
                    onChange={(e) =>
                      setPaymentProviderInput(e.target.value as PaymentProvider)
                    }
                    className="w-full min-h-[44px] px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm text-slate-900"
                  >
                    <option value="none">None / Cash on Delivery</option>
                    <option value="mtn_momo">MTN MoMo</option>
                    <option value="airtel_money">Airtel Money</option>
                    <option value="card">Card / Bank</option>
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="admin-tx-ref"
                    className="block text-xs font-medium text-slate-600 mb-1"
                  >
                    Transaction Reference
                  </label>
                  <input
                    id="admin-tx-ref"
                    type="text"
                    maxLength={100}
                    value={txRefInput}
                    onChange={(e) => setTxRefInput(e.target.value)}
                    placeholder="Provider transaction ID"
                    className="w-full min-h-[44px] px-3 py-2 rounded-lg border border-slate-300 bg-white font-mono text-sm text-slate-900"
                  />
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={actionBusy}
                  onClick={() =>
                    void handleSavePaymentPrepDetails(selectedOrder, 'pending')
                  }
                  className="min-h-[40px] px-3.5 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-800 cursor-pointer"
                >
                  Save Ref as Pending
                </button>
                <button
                  type="button"
                  disabled={actionBusy}
                  onClick={() =>
                    void handleSavePaymentPrepDetails(selectedOrder, 'failed')
                  }
                  className="min-h-[40px] px-3.5 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-800 cursor-pointer"
                >
                  Mark Failed
                </button>
                <button
                  type="button"
                  disabled={actionBusy}
                  onClick={() => void handleVerifyPaymentOnBackend(selectedOrder)}
                  className="min-h-[40px] px-3.5 py-2 rounded-lg bg-slate-900 hover:bg-blue-700 text-white text-xs font-semibold cursor-pointer"
                >
                  Verify Online Payment (Backend)
                </button>
              </div>
            </div>

            {/* Order History Timeline */}
            <div className="pt-4 border-t border-slate-200">
              <h4 className="font-display text-sm font-bold text-slate-900">
                Order History
              </h4>
              {loadingHistory ? (
                <p className="mt-2 text-xs text-slate-500">Loading history...</p>
              ) : orderHistory.length === 0 ? (
                <p className="mt-2 text-xs text-slate-500">
                  No history events recorded yet.
                </p>
              ) : (
                <ul className="mt-3 space-y-2.5">
                  {orderHistory.map((ev) => (
                    <li
                      key={ev.eventId}
                      className="rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-semibold text-slate-900">
                          {ev.action.replace('_', ' ')} ({ev.fromStatus} →{' '}
                          {ev.toStatus})
                        </span>
                        <span className="font-mono text-slate-500 tabular-nums">
                          {ev.createdAt
                            ? ev.createdAt.toLocaleString()
                            : 'Just now'}
                        </span>
                      </div>
                      {ev.note && (
                        <p className="mt-1 text-slate-700">{ev.note}</p>
                      )}
                      <p className="mt-0.5 text-[11px] text-slate-500">
                        By {ev.actorEmail}
                      </p>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {/* Delete Order (Two-Step Inline Confirmation) */}
            <div className="pt-4 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3">
              {confirmDeleteId === selectedOrder.orderId ? (
                <div className="w-full rounded-xl border border-red-300 bg-red-50 p-3 flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs sm:text-sm font-semibold text-red-900">
                    Permanently delete order {selectedOrder.orderId} and its
                    history?
                  </p>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={actionBusy}
                      onClick={() => void handleDeleteOrder(selectedOrder.orderId)}
                      className="min-h-[40px] px-4 py-1.5 rounded-lg bg-red-700 hover:bg-red-800 text-white text-xs font-semibold cursor-pointer"
                    >
                      Confirm Delete
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(null)}
                      className="min-h-[40px] px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-slate-800 text-xs font-medium cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmDeleteId(selectedOrder.orderId)}
                  className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 py-2 rounded-lg border border-red-200 text-red-700 hover:bg-red-50 text-xs font-semibold cursor-pointer"
                >
                  <Trash2 className="w-4 h-4 shrink-0" />
                  <span>Delete Order Permanently</span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
