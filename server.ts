import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import express, { type NextFunction, type Request, type Response } from 'express';
import { getApp, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth, type DecodedIdToken } from 'firebase-admin/auth';
import {
  generateVAPIDKeys,
  sendNotification,
  setVapidDetails,
  type PushSubscription,
} from 'web-push';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const DATA_DIR = path.resolve(__dirname, '.data');
const VAPID_FILE = path.resolve(DATA_DIR, 'vapid-keys.json');
const SUBSCRIPTIONS_FILE = path.resolve(DATA_DIR, 'push-subscriptions.json');

interface FirebaseAppletConfig {
  projectId: string;
  firestoreDatabaseId?: string;
}

const firebaseConfigPath = path.resolve(__dirname, 'firebase-applet-config.json');
const firebaseConfig: FirebaseAppletConfig = JSON.parse(
  fs.readFileSync(firebaseConfigPath, 'utf8')
);

const adminApp = getApps().length
  ? getApp()
  : initializeApp({ projectId: firebaseConfig.projectId });
const adminAuth = getAuth(adminApp);

const ALLOWED_ADMIN_EMAILS = (
  process.env.ADMIN_EMAILS || 'kawooyadaniel075@gmail.com'
)
  .split(',')
  .map((email) => email.trim().toLowerCase())
  .filter(Boolean);

const ORDER_NOTIFY_SECRET =
  process.env.ORDER_NOTIFY_SECRET || crypto.randomBytes(32).toString('hex');

const VALID_URGENCIES = new Set([
  'Standard Schedule',
  'Same-Day Urgent',
  'Product Delivery',
]);

const VALID_PAYMENT_PROVIDERS = new Set([
  'none',
  'mtn_momo',
  'airtel_money',
  'card',
]);

interface StoredSubscription {
  id: string;
  adminUid: string;
  adminEmail: string;
  deviceLabel: string;
  subscription: PushSubscription;
  createdAt: string;
}

function ensureDataDir(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true, mode: 0o700 });
  }
}

function loadOrCreateVapidKeys(): {
  publicKey: string;
  privateKey: string;
  subject: string;
} {
  const subject =
    process.env.VAPID_SUBJECT || 'mailto:kawooyadaniel075@gmail.com';
  if (process.env.VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY) {
    return {
      publicKey: process.env.VAPID_PUBLIC_KEY,
      privateKey: process.env.VAPID_PRIVATE_KEY,
      subject,
    };
  }

  ensureDataDir();
  if (fs.existsSync(VAPID_FILE)) {
    try {
      const saved = JSON.parse(fs.readFileSync(VAPID_FILE, 'utf8'));
      if (saved.publicKey && saved.privateKey) {
        return {
          publicKey: saved.publicKey,
          privateKey: saved.privateKey,
          subject,
        };
      }
    } catch {
      // Regenerate below if corrupted
    }
  }

  const generated = generateVAPIDKeys();
  fs.writeFileSync(
    VAPID_FILE,
    JSON.stringify(
      { publicKey: generated.publicKey, privateKey: generated.privateKey },
      null,
      2
    ),
    { mode: 0o600 }
  );
  return {
    publicKey: generated.publicKey,
    privateKey: generated.privateKey,
    subject,
  };
}

const vapid = loadOrCreateVapidKeys();
setVapidDetails(vapid.subject, vapid.publicKey, vapid.privateKey);

function readSubscriptions(): StoredSubscription[] {
  ensureDataDir();
  if (!fs.existsSync(SUBSCRIPTIONS_FILE)) {
    return [];
  }
  try {
    const parsed = JSON.parse(fs.readFileSync(SUBSCRIPTIONS_FILE, 'utf8'));
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeSubscriptions(items: StoredSubscription[]): void {
  ensureDataDir();
  fs.writeFileSync(SUBSCRIPTIONS_FILE, JSON.stringify(items, null, 2), {
    mode: 0o600,
  });
}

function signOrderNotifyToken(orderId: string, issuedAt: number): string {
  return crypto
    .createHmac('sha256', ORDER_NOTIFY_SECRET)
    .update(`${orderId}:${issuedAt}`)
    .digest('hex');
}

function verifyOrderNotifyToken(
  orderId: string,
  issuedAt: number,
  token: string
): boolean {
  if (!token || typeof token !== 'string') return false;
  if (Date.now() - issuedAt > 10 * 60 * 1000) return false;
  const expected = signOrderNotifyToken(orderId, issuedAt);
  const expectedBuf = Buffer.from(expected, 'utf8');
  const providedBuf = Buffer.from(token, 'utf8');
  if (expectedBuf.length !== providedBuf.length) return false;
  return crypto.timingSafeEqual(expectedBuf, providedBuf);
}

interface AuthenticatedRequest extends Request {
  adminUser?: DecodedIdToken;
}

async function requireAdmin(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Missing administrator authentication token.' });
    return;
  }

  const idToken = authHeader.slice('Bearer '.length).trim();
  if (!idToken) {
    res.status(401).json({ error: 'Empty authentication token.' });
    return;
  }

  try {
    const decoded = await adminAuth.verifyIdToken(idToken);
    const email = (decoded.email || '').toLowerCase();
    if (!decoded.email_verified || !ALLOWED_ADMIN_EMAILS.includes(email)) {
      res.status(403).json({ error: 'Account is not authorized as an administrator.' });
      return;
    }
    req.adminUser = decoded;
    next();
  } catch {
    res.status(401).json({ error: 'Invalid or expired administrator token.' });
  }
}

async function dispatchPushToAdmins(payload: {
  title: string;
  body: string;
  orderId?: string;
  url: string;
}): Promise<{ sent: number; failed: number; total: number }> {
  const subscriptions = readSubscriptions();
  if (subscriptions.length === 0) {
    return { sent: 0, failed: 0, total: 0 };
  }

  const activeSubs: StoredSubscription[] = [];
  let sent = 0;
  let failed = 0;

  await Promise.all(
    subscriptions.map(async (item) => {
      try {
        await sendNotification(
          item.subscription,
          JSON.stringify(payload),
          { TTL: 3600 }
        );
        sent += 1;
        activeSubs.push(item);
      } catch (err: unknown) {
        const statusCode =
          typeof err === 'object' && err !== null && 'statusCode' in err
            ? Number((err as { statusCode: number }).statusCode)
            : 0;
        if (statusCode !== 404 && statusCode !== 410) {
          activeSubs.push(item);
        }
        failed += 1;
      }
    })
  );

  if (activeSubs.length !== subscriptions.length) {
    writeSubscriptions(activeSubs);
  }

  return { sent, failed, total: subscriptions.length };
}

function getPaymentProviderStatus() {
  const mtnReady = Boolean(
    process.env.MTN_MOMO_API_KEY && process.env.MTN_MOMO_SUBSCRIPTION_KEY
  );
  const airtelReady = Boolean(
    process.env.AIRTEL_MONEY_CLIENT_ID && process.env.AIRTEL_MONEY_CLIENT_SECRET
  );
  const cardReady = Boolean(process.env.PAYMENT_GATEWAY_SECRET_KEY);
  const webhookReady = Boolean(process.env.PAYMENT_WEBHOOK_SECRET);

  return {
    ready: (mtnReady || airtelReady || cardReady) && webhookReady,
    providers: {
      mtn_momo: mtnReady,
      airtel_money: airtelReady,
      card: cardReady,
    },
    webhookConfigured: webhookReady,
  };
}

async function startServer(): Promise<void> {
  const app = express();
  const httpServer = http.createServer(app);
  app.disable('x-powered-by');
  app.use(express.json({ limit: '64kb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true, service: 'TOGIC TECHNOLOGIES API' });
  });

  // 1. Validate & Prepare Customer Order on Backend
  app.post('/api/orders/prepare', (req: Request, res: Response) => {
    const body = req.body as Record<string, unknown>;
    const customerName =
      typeof body.customerName === 'string' ? body.customerName.trim() : '';
    const customerPhone =
      typeof body.customerPhone === 'string' ? body.customerPhone.trim() : '';
    const deliveryAddress =
      typeof body.deliveryAddress === 'string' ? body.deliveryAddress.trim() : '';
    const serviceOrProduct =
      typeof body.serviceOrProduct === 'string'
        ? body.serviceOrProduct.trim()
        : '';
    const urgency =
      typeof body.urgency === 'string' ? body.urgency.trim() : '';
    const instructions =
      typeof body.instructions === 'string' ? body.instructions.trim() : '';
    const paymentProvider =
      typeof body.paymentProvider === 'string' ? body.paymentProvider.trim() : 'none';
    const rawQuantity = Number(body.quantity);
    const quantity = Number.isInteger(rawQuantity) ? rawQuantity : 0;

    const fieldErrors: Record<string, string> = {};
    if (customerName.length < 2 || customerName.length > 120) {
      fieldErrors.customerName = 'Full name must be between 2 and 120 characters.';
    }
    const compactPhone = customerPhone.replace(/[\s\-()]/g, '');
    if (
      !/^[0-9+\-()\s]{9,24}$/.test(customerPhone) ||
      !/^\+?\d{9,15}$/.test(compactPhone)
    ) {
      fieldErrors.customerPhone = 'Provide a valid phone number (9 to 15 digits).';
    }
    if (deliveryAddress.length < 2 || deliveryAddress.length > 250) {
      fieldErrors.deliveryAddress =
        'Delivery address or site location must be between 2 and 250 characters.';
    }
    if (serviceOrProduct.length < 2 || serviceOrProduct.length > 120) {
      fieldErrors.serviceOrProduct = 'Please select a valid service or product.';
    }
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > 500) {
      fieldErrors.quantity = 'Quantity must be a whole number from 1 to 500.';
    }
    if (!VALID_URGENCIES.has(urgency)) {
      fieldErrors.urgency = 'Select a valid service priority.';
    }
    if (instructions.length > 1000) {
      fieldErrors.instructions = 'Additional instructions cannot exceed 1000 characters.';
    }
    if (!VALID_PAYMENT_PROVIDERS.has(paymentProvider)) {
      fieldErrors.paymentProvider = 'Invalid payment provider selection.';
    }

    if (Object.keys(fieldErrors).length > 0) {
      res.status(400).json({ error: 'Validation failed.', fieldErrors });
      return;
    }

    const now = new Date();
    const dateStamp = now.toISOString().slice(0, 10).replace(/-/g, '');
    const suffix = crypto.randomBytes(3).toString('hex').toUpperCase();
    const orderId = `TG-${dateStamp}-${suffix}`;
    const issuedAt = Date.now();
    const notifyToken = signOrderNotifyToken(orderId, issuedAt);

    res.json({
      orderId,
      issuedAt,
      notifyToken,
      sanitizedOrder: {
        orderId,
        customerName,
        customerPhone,
        deliveryAddress,
        serviceOrProduct,
        quantity,
        urgency,
        instructions,
        status: 'pending',
        archived: false,
        paymentStatus: 'unpaid',
        paymentProvider,
        transactionRef: '',
        adminNote: '',
        readByAdmin: false,
      },
    });
  });

  // 2. Dispatch Phone Push Notification on Confirmed Order Creation
  app.post('/api/orders/notify', async (req: Request, res: Response) => {
    const body = req.body as Record<string, unknown>;
    const orderId = typeof body.orderId === 'string' ? body.orderId.trim() : '';
    const issuedAt = Number(body.issuedAt);
    const notifyToken =
      typeof body.notifyToken === 'string' ? body.notifyToken.trim() : '';
    const customerName =
      typeof body.customerName === 'string' ? body.customerName.trim() : 'Customer';
    const serviceOrProduct =
      typeof body.serviceOrProduct === 'string'
        ? body.serviceOrProduct.trim()
        : 'Service Order';
    const deliveryAddress =
      typeof body.deliveryAddress === 'string'
        ? body.deliveryAddress.trim()
        : '';
    const quantity = Number.isInteger(Number(body.quantity))
      ? Number(body.quantity)
      : 1;

    if (
      !/^[A-Za-z0-9_-]{6,40}$/.test(orderId) ||
      !Number.isFinite(issuedAt) ||
      !verifyOrderNotifyToken(orderId, issuedAt, notifyToken)
    ) {
      res.status(403).json({ error: 'Invalid order notification signature.' });
      return;
    }

    const result = await dispatchPushToAdmins({
      title: `New Order: ${orderId}`,
      body: `${serviceOrProduct} (Qty ${quantity}) · ${customerName}${
        deliveryAddress ? ` — ${deliveryAddress}` : ''
      }`,
      orderId,
      url: `/?view=admin&order=${encodeURIComponent(orderId)}`,
    });

    res.json({ ok: true, pushResult: result });
  });

  // 3. Admin Push Subscription Endpoints
  app.get('/api/push/public-key', (_req: Request, res: Response) => {
    res.json({ publicKey: vapid.publicKey });
  });

  app.get(
    '/api/push/status',
    requireAdmin,
    (req: AuthenticatedRequest, res: Response) => {
      const subs = readSubscriptions();
      const uid = req.adminUser?.uid;
      res.json({
        totalDevices: subs.length,
        userDevices: subs
          .filter((s) => s.adminUid === uid)
          .map((s) => ({
            id: s.id,
            deviceLabel: s.deviceLabel,
            createdAt: s.createdAt,
          })),
      });
    }
  );

  app.post(
    '/api/push/subscribe',
    requireAdmin,
    (req: AuthenticatedRequest, res: Response) => {
      const body = req.body as Record<string, unknown>;
      const rawSub = body.subscription as PushSubscription | undefined;
      const deviceLabel =
        typeof body.deviceLabel === 'string' && body.deviceLabel.trim()
          ? body.deviceLabel.trim().slice(0, 120)
          : 'Admin Device';

      if (
        !rawSub ||
        typeof rawSub.endpoint !== 'string' ||
        !rawSub.endpoint.startsWith('https://') ||
        !rawSub.keys ||
        typeof rawSub.keys.p256dh !== 'string' ||
        typeof rawSub.keys.auth !== 'string'
      ) {
        res.status(400).json({ error: 'Invalid Web Push subscription payload.' });
        return;
      }

      const subs = readSubscriptions();
      const id = crypto
        .createHash('sha256')
        .update(rawSub.endpoint)
        .digest('hex')
        .slice(0, 24);

      const entry: StoredSubscription = {
        id,
        adminUid: req.adminUser!.uid,
        adminEmail: (req.adminUser!.email || '').toLowerCase(),
        deviceLabel,
        subscription: {
          endpoint: rawSub.endpoint,
          keys: {
            p256dh: rawSub.keys.p256dh,
            auth: rawSub.keys.auth,
          },
        },
        createdAt: new Date().toISOString(),
      };

      const filtered = subs.filter((s) => s.id !== id);
      filtered.push(entry);
      writeSubscriptions(filtered);

      res.json({ ok: true, subscriptionId: id, totalDevices: filtered.length });
    }
  );

  app.post(
    '/api/push/unsubscribe',
    requireAdmin,
    (req: AuthenticatedRequest, res: Response) => {
      const body = req.body as Record<string, unknown>;
      const endpoint = typeof body.endpoint === 'string' ? body.endpoint : '';
      const subscriptionId =
        typeof body.subscriptionId === 'string' ? body.subscriptionId : '';

      const subs = readSubscriptions();
      const next = subs.filter((s) => {
        if (s.adminUid !== req.adminUser!.uid) return true;
        if (endpoint && s.subscription.endpoint === endpoint) return false;
        if (subscriptionId && s.id === subscriptionId) return false;
        return true;
      });
      writeSubscriptions(next);
      res.json({ ok: true, totalDevices: next.length });
    }
  );

  app.post(
    '/api/push/test',
    requireAdmin,
    async (_req: AuthenticatedRequest, res: Response) => {
      const result = await dispatchPushToAdmins({
        title: 'TOGIC TECHNOLOGIES Alert Test',
        body: 'Phone push notifications are active for incoming customer orders.',
        url: '/?view=admin',
      });
      res.json({ ok: true, ...result });
    }
  );

  // 4. Payment Integration Preparation Endpoints
  app.get('/api/payments/config', (_req: Request, res: Response) => {
    const status = getPaymentProviderStatus();
    res.json({
      ...status,
      mode: status.ready ? 'live' : 'preparation',
      message: status.ready
        ? 'Online payment verification is active.'
        : 'Payment provider credentials are not configured yet. Orders default to Unpaid until verified.',
    });
  });

  app.post(
    '/api/payments/verify',
    requireAdmin,
    (req: AuthenticatedRequest, res: Response) => {
      const status = getPaymentProviderStatus();
      if (!status.ready) {
        res.status(503).json({
          verified: false,
          error:
            'Online payment verification is inactive until provider API keys and webhook secret are configured in server environment secrets.',
        });
        return;
      }

      const body = req.body as Record<string, unknown>;
      const orderId = typeof body.orderId === 'string' ? body.orderId.trim() : '';
      const transactionRef =
        typeof body.transactionRef === 'string' ? body.transactionRef.trim() : '';
      const provider =
        typeof body.paymentProvider === 'string' ? body.paymentProvider.trim() : '';

      if (
        !/^[A-Za-z0-9_-]{6,40}$/.test(orderId) ||
        transactionRef.length < 4 ||
        !VALID_PAYMENT_PROVIDERS.has(provider) ||
        provider === 'none'
      ) {
        res.status(400).json({
          verified: false,
          error: 'Valid orderId, paymentProvider, and transactionRef are required.',
        });
        return;
      }

      // Real gateway API verification hook goes here once provider credentials are active.
      res.status(501).json({
        verified: false,
        error:
          'Connect your specific Mobile Money / card provider verification endpoint in server.ts before marking live transactions Paid.',
      });
    }
  );

  // 5. Vite Dev Middleware / Production Static Serving
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        ws: {
          server: httpServer,
        },
      },
      appType: 'spa',
    });
      app.use(vite.middlewares);
  } else {
    app.get('/robots.txt', (_req: Request, res: Response) => {
      res.type('text/plain').send(
        'User-agent: *\nAllow: /\nDisallow: /api/\n'
      );
    });

    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));

    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`TOGIC TECHNOLOGIES server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
