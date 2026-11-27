const express = require('express');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const multer = require('multer');

const app = express();
const PORT = process.env.PORT || 3000;
const IS_VERCEL = Boolean(process.env.VERCEL);

const SEED_DATA_FILE = path.join(__dirname, 'data', 'store.json');
const DATA_DIR = IS_VERCEL ? '/tmp/clarina-data' : path.join(__dirname, 'data');
const DATA_FILE = path.join(DATA_DIR, 'store.json');
const UPLOADS_DIR = IS_VERCEL ? '/tmp/clarina-uploads' : path.join(__dirname, 'uploads');
const IMGES_DIR = path.join(__dirname, 'imges');
const PUBLIC_DIR = path.join(__dirname, 'public');

const MAX_FIRESTORE_IMAGE_BYTES = 750 * 1024;
const TOKEN_TTL_MS = 7 * 24 * 60 * 60 * 1000;

class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

function ensureLocalDirs() {
  [DATA_DIR, UPLOADS_DIR].forEach((dir) => {
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
  });
  if (!IS_VERCEL && !fs.existsSync(PUBLIC_DIR)) {
    fs.mkdirSync(PUBLIC_DIR, { recursive: true });
  }
}

// Configure multer in memory so uploads work on read-only serverless filesystems
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 4 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (file.mimetype && file.mimetype.startsWith('image/')) {
      cb(null, true);
    } else {
      cb(new Error('Only image files are allowed'));
    }
  }
});

function getDefaultData() {
  return {
    settings: {
      storeName: 'CLARINA Beauty',
      tagline: 'Natural Beauty, Reimagined',
      announcement:
        'Free Home Delivery All Over Pakistan on Orders Over Rs. 3,000 | Cash on Delivery Available | 100% Original Turkish Formula',
      currency: 'Rs.',
      deliveryFee: 200,
      freeShippingThreshold: 3000,
      whatsappPrimary: '03040007365',
      whatsappSecondary: '03210007365',
      supportEmail: 'orders@clarina.store',
      adminEmail: 'clarinabeauty@gmail.com',
      adminPassword: 'clarina123987@'
    },
    banners: [
      {
        id: 'banner-1',
        image: '/imges/bananer 1.jpg',
        title: "Turkey's No. 1 Natural Hair Care Oil",
        subtitle:
          'In collaboration with Mecitefendi — 100% Natural, Rich in Vitamin E & Promotes Hair Growth. Now in Pakistan!',
        ctaText: 'SHOP NOW',
        targetProductId: 'prod-1',
        active: true
      },
      {
        id: 'banner-2',
        image: '/imges/banaer2.jpg',
        title: 'Natural Beauty, Reimagined',
        subtitle: 'Discover our premium Turkish skincare, hair care & cosmetics collection.',
        ctaText: 'EXPLORE COLLECTION',
        targetProductId: 'prod-1',
        active: true
      }
    ],
    products: [
      {
        id: 'prod-1',
        title: 'Mecitefendi 100% Natural Hair Care Oil (Saç Bakım Kürü)',
        urduTitle: 'مسیٹ فنڈی بالوں کا بہترین علاج — 100% قدرتی فارمولا',
        subtitle: 'Enriched with Vitamin E • Paraben-Free Turkish Formula • 200ml',
        brand: 'Mecitefendi × CLARINA Beauty',
        origin: 'Made in Turkey',
        category: 'Hair Care',
        sku: 'MCF-HCO-001',
        price: 2500,
        compareAtPrice: 4000,
        stock: 50,
        active: true,
        featured: true,
        rating: 4.9,
        reviewCount: 142,
        badges: ['100% Natural', 'Made in Turkey', 'Rich in Vitamin E', 'Paraben Free'],
        images: [
          '/imges/product 1.jpg',
          '/imges/product 1 (2).jpeg',
          '/imges/product 1 (3).png'
        ],
        shortDescription:
          "Turkey's No. 1 Natural Hair Care Cure (%100 Doğal Saç Bakım Kürü) enriched with Vitamin E. Developed with a paraben-free botanical formula to strengthen hair roots, boost natural hair growth, repair dry & broken strands, and deliver silky shine from the very first week.",
        description:
          "Discover the secret behind strong, thick, and radiant hair with Mecitefendi 100% Natural Hair Care Oil, brought to Pakistan exclusively by CLARINA Beauty.\n\nCrafted in Turkey under the advanced 'Geliştirilmiş Formül' (Enhanced Formula), this 100% natural, paraben-free hair care cure is deeply enriched with Vitamin E and nourishing botanical oils. It penetrates directly into hair follicles to stop hair fall, awaken dormant roots, repair split ends and dryness, and shield your hair against daily heat and environmental damage.\n\nSuitable for both men and women and safe for all hair types—including color-treated, dry, brittle, and thinning hair.",
        benefits: [
          {
            en: 'Strengthens hair roots & reduces hair fall',
            ur: 'بالوں کی جڑوں کو مضبوط بنائے'
          },
          {
            en: 'Promotes faster, thicker & healthier hair growth',
            ur: 'بالوں کی افزائش میں مدد دے'
          },
          {
            en: 'Restores natural silky shine & softness',
            ur: 'بالوں کو قدرتی چمک دے'
          },
          {
            en: 'Repairs damaged, split & dry hair strands',
            ur: 'ٹوٹے اور خشک بالوں کو ٹھیک کرے'
          },
          {
            en: 'Protects hair from heat & environmental damage',
            ur: 'بالوں کو نقصان سے بچائے'
          }
        ],
        howToUse: [
          'Take a generous amount of Mecitefendi Natural Hair Care Oil into your palm.',
          'Gently massage into your scalp using circular fingertips motion for 5–7 minutes to stimulate blood circulation.',
          'Spread evenly along the length and tips of your hair.',
          'Leave on for at least 1–2 hours (or overnight for deep conditioning), then wash off with a mild shampoo.',
          'Use 2–3 times a week for visibly stronger, longer, and shinier hair.'
        ],
        specs: {
          Brand: 'Mecitefendi (Official Collaboration with CLARINA Beauty)',
          Origin: 'Made in Turkey',
          Formula: '100% Natural • Paraben Free (Paraben İçermez)',
          KeyIngredient: 'Vitamin E Enriched Botanical Cure',
          NetVolume: '200 ml Sealed Bottle + Original Box',
          Delivery: 'Home Delivery All Over Pakistan (Cash on Delivery)'
        }
      }
    ],
    orders: [],
    nextOrderNumber: 1001
  };
}

function getSeedData() {
  try {
    if (fs.existsSync(SEED_DATA_FILE)) {
      const raw = fs.readFileSync(SEED_DATA_FILE, 'utf8');
      return JSON.parse(raw);
    }
  } catch (err) {
    console.error('Failed to read seed store.json, using defaults:', err);
  }
  return getDefaultData();
}

// ================= FIREBASE SETUP =================

let firebaseCtx = null;
let firebaseInitAttempted = false;
let firestoreSeedPromise = null;

function getFirebaseCredentials() {
  if (process.env.FIREBASE_SERVICE_ACCOUNT_JSON) {
    const parsed = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT_JSON);
    if (parsed.private_key) {
      parsed.private_key = parsed.private_key.replace(/\\n/g, '\n');
    }
    return parsed;
  }

  const projectId = process.env.FIREBASE_PROJECT_ID;
  const clientEmail = process.env.FIREBASE_CLIENT_EMAIL;
  const privateKey = process.env.FIREBASE_PRIVATE_KEY;

  if (projectId && clientEmail && privateKey) {
    return {
      project_id: projectId,
      client_email: clientEmail,
      private_key: privateKey.replace(/\\n/g, '\n')
    };
  }
  return null;
}

function getFirebase() {
  if (firebaseInitAttempted) return firebaseCtx;
  firebaseInitAttempted = true;

  try {
    const credentials = getFirebaseCredentials();
    if (!credentials) {
      if (IS_VERCEL) {
        console.warn(
          'Firebase credentials are not configured. Falling back to ephemeral /tmp storage on Vercel.'
        );
      }
      return null;
    }

    const admin = require('firebase-admin');
    const storageBucket = process.env.FIREBASE_STORAGE_BUCKET || undefined;
    const appInstance = admin.apps.length
      ? admin.app()
      : admin.initializeApp({
          credential: admin.credential.cert(credentials),
          ...(storageBucket ? { storageBucket } : {})
        });

    firebaseCtx = {
      admin,
      db: appInstance.firestore(),
      bucket: storageBucket ? appInstance.storage().bucket(storageBucket) : null
    };
  } catch (err) {
    console.error('Firebase initialization failed:', err);
    firebaseCtx = null;
  }
  return firebaseCtx;
}

async function ensureFirestoreSeeded(db) {
  if (firestoreSeedPromise) return firestoreSeedPromise;

  firestoreSeedPromise = (async () => {
    const configRef = db.collection('store_config').doc('main');
    const configSnap = await configRef.get();
    if (configSnap.exists) return;

    const seed = getSeedData();
    const batch = db.batch();

    batch.set(configRef, {
      settings: seed.settings,
      banners: seed.banners || [],
      nextOrderNumber: seed.nextOrderNumber || 1001
    });

    (seed.products || []).forEach((product, idx) => {
      const ref = db.collection('products').doc(product.id);
      batch.set(ref, { ...product, sortOrder: idx });
    });

    (seed.orders || []).forEach((order) => {
      const ref = db.collection('orders').doc(order.id);
      batch.set(ref, order);
    });

    await batch.commit();
  })().catch((err) => {
    firestoreSeedPromise = null;
    throw err;
  });

  return firestoreSeedPromise;
}

// ================= LOCAL JSON STORAGE FALLBACK =================

function readLocalStore() {
  ensureLocalDirs();
  if (!fs.existsSync(DATA_FILE)) {
    const initial = getSeedData();
    fs.writeFileSync(DATA_FILE, JSON.stringify(initial, null, 2), 'utf8');
    return initial;
  }
  try {
    const raw = fs.readFileSync(DATA_FILE, 'utf8');
    return JSON.parse(raw);
  } catch (err) {
    console.error('Failed to read store.json, restoring defaults:', err);
    const fallback = getSeedData();
    fs.writeFileSync(DATA_FILE, JSON.stringify(fallback, null, 2), 'utf8');
    return fallback;
  }
}

function writeLocalStore(data) {
  ensureLocalDirs();
  const tmpFile = `${DATA_FILE}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(data, null, 2), 'utf8');
  fs.renameSync(tmpFile, DATA_FILE);
}

// ================= UNIFIED DATA HELPERS =================

async function getConfig() {
  const fb = getFirebase();
  if (!fb) {
    const store = readLocalStore();
    return {
      settings: store.settings,
      banners: store.banners || [],
      nextOrderNumber: store.nextOrderNumber || 1001
    };
  }
  await ensureFirestoreSeeded(fb.db);
  const configRef = fb.db.collection('store_config').doc('main');
  const snap = await configRef.get();
  const data = snap.data();

  // Upgrade initial legacy default credentials once in existing Firestore docs
  if (
    data &&
    data.settings &&
    data.settings.adminPassword === 'clarina123' &&
    !data.settings.adminEmail
  ) {
    const updatedSettings = {
      ...data.settings,
      adminEmail: 'clarinabeauty@gmail.com',
      adminPassword: 'clarina123987@'
    };
    await configRef.update({ settings: updatedSettings });
    data.settings = updatedSettings;
  }
  return data;
}

async function getAllProducts() {
  const fb = getFirebase();
  if (!fb) {
    return readLocalStore().products || [];
  }
  await ensureFirestoreSeeded(fb.db);
  const snap = await fb.db.collection('products').get();
  return snap.docs
    .map((d) => d.data())
    .sort((a, b) => (a.sortOrder ?? 9999) - (b.sortOrder ?? 9999))
    .map(({ sortOrder, ...product }) => product);
}

async function getAllOrders() {
  const fb = getFirebase();
  if (!fb) {
    return readLocalStore().orders || [];
  }
  await ensureFirestoreSeeded(fb.db);
  const snap = await fb.db.collection('orders').get();
  return snap.docs
    .map((d) => d.data())
    .sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')));
}

async function saveUploadedImages(files) {
  if (!files || files.length === 0) return [];
  const fb = getFirebase();
  const urls = [];

  for (const file of files) {
    const ext = path.extname(file.originalname).toLowerCase() || '.jpg';
    const base = path
      .basename(file.originalname, ext)
      .replace(/[^a-zA-Z0-9_-]/g, '-')
      .slice(0, 40);
    const filename = `${Date.now()}-${crypto.randomBytes(3).toString('hex')}-${base}${ext}`;

    if (fb && fb.bucket) {
      const storageFile = fb.bucket.file(`uploads/${filename}`);
      await storageFile.save(file.buffer, {
        metadata: { contentType: file.mimetype || 'image/jpeg' }
      });
      await storageFile.makePublic();
      urls.push(`https://storage.googleapis.com/${fb.bucket.name}/uploads/${filename}`);
    } else if (fb) {
      if (file.buffer.length > MAX_FIRESTORE_IMAGE_BYTES) {
        throw new HttpError(
          400,
          `Image "${file.originalname}" is too large (${Math.round(
            file.buffer.length / 1024
          )} KB). Keep uploads under 750 KB or configure FIREBASE_STORAGE_BUCKET.`
        );
      }
      await fb.db.collection('uploads').doc(filename).set({
        mimeType: file.mimetype || 'image/jpeg',
        data: file.buffer,
        size: file.buffer.length,
        createdAt: new Date().toISOString()
      });
      urls.push(`/uploads/${filename}`);
    } else {
      ensureLocalDirs();
      fs.writeFileSync(path.join(UPLOADS_DIR, filename), file.buffer);
      urls.push(`/uploads/${filename}`);
    }
  }

  return urls;
}

// ================= STATELESS ADMIN AUTH =================

function getTokenSecret(adminPassword) {
  if (process.env.ADMIN_TOKEN_SECRET) {
    return process.env.ADMIN_TOKEN_SECRET;
  }
  const base = process.env.FIREBASE_PRIVATE_KEY || 'clarina-local-secret';
  return crypto
    .createHash('sha256')
    .update(`${base}:${adminPassword || 'clarina123'}`)
    .digest('hex');
}

function createAdminToken(adminPassword) {
  const payload = Buffer.from(
    JSON.stringify({
      iat: Date.now(),
      exp: Date.now() + TOKEN_TTL_MS
    })
  ).toString('base64url');
  const sig = crypto
    .createHmac('sha256', getTokenSecret(adminPassword))
    .update(payload)
    .digest('base64url');
  return `${payload}.${sig}`;
}

function verifyAdminToken(token, adminPassword) {
  if (!token || !token.includes('.')) return false;
  const [payload, sig] = token.split('.');
  if (!payload || !sig) return false;

  const expectedSig = crypto
    .createHmac('sha256', getTokenSecret(adminPassword))
    .update(payload)
    .digest('base64url');

  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return false;
  }

  try {
    const data = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    return Number(data.exp) > Date.now();
  } catch {
    return false;
  }
}

async function requireAdmin(req, res, next) {
  try {
    const auth = req.headers.authorization || '';
    const token = auth.startsWith('Bearer ') ? auth.slice(7).trim() : '';
    if (!token) {
      return res.status(401).json({ error: 'Unauthorized. Please log in as admin.' });
    }
    const config = await getConfig();
    if (!verifyAdminToken(token, config.settings && config.settings.adminPassword)) {
      return res.status(401).json({ error: 'Unauthorized. Please log in as admin.' });
    }
    next();
  } catch (err) {
    next(err);
  }
}

// ================= MIDDLEWARE & STATIC ROUTES =================

app.use(express.json({ limit: '5mb' }));
app.use(express.urlencoded({ extended: true }));

app.use('/imges', express.static(IMGES_DIR));
app.use('/uploads', express.static(UPLOADS_DIR));

// Serve images stored in Firestore when running on serverless Vercel
app.get('/uploads/:filename', async (req, res, next) => {
  try {
    const fb = getFirebase();
    if (!fb) return next();
    const doc = await fb.db.collection('uploads').doc(req.params.filename).get();
    if (!doc.exists) return res.status(404).send('Not found');

    const fileData = doc.data();
    res.setHeader('Content-Type', fileData.mimeType || 'image/jpeg');
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    res.send(Buffer.from(fileData.data));
  } catch (err) {
    next(err);
  }
});

app.use(express.static(PUBLIC_DIR));

app.get('/', (_req, res) => {
  res.sendFile(path.join(PUBLIC_DIR, 'index.html'));
});

app.get('/product', (_req, res) => {
  res.sendFile(path.join(PUBLIC_DIR, 'product.html'));
});

app.get('/admin', (_req, res) => {
  res.sendFile(path.join(PUBLIC_DIR, 'admin.html'));
});

// ================= PUBLIC STORE API =================

app.get('/api/store', async (_req, res, next) => {
  try {
    const [config, products] = await Promise.all([getConfig(), getAllProducts()]);
    const { adminPassword, adminEmail, ...publicSettings } = config.settings;
    res.json({
      settings: publicSettings,
      banners: (config.banners || []).filter((b) => b.active !== false),
      products: products.filter((p) => p.active !== false)
    });
  } catch (err) {
    next(err);
  }
});

app.post('/api/orders', async (req, res) => {
  try {
    const { customerName, phone, email, city, address, paymentMethod, notes, items } = req.body;

    if (!customerName || !String(customerName).trim()) {
      return res.status(400).json({ error: 'Customer full name is required.' });
    }
    if (!phone || !String(phone).trim()) {
      return res.status(400).json({ error: 'Phone / WhatsApp number is required.' });
    }
    if (!city || !String(city).trim()) {
      return res.status(400).json({ error: 'City is required.' });
    }
    if (!address || !String(address).trim()) {
      return res.status(400).json({ error: 'Complete delivery address is required.' });
    }
    if (!Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ error: 'Your cart is empty.' });
    }

    const fb = getFirebase();
    let newOrder;

    if (fb) {
      await ensureFirestoreSeeded(fb.db);
      newOrder = await fb.db.runTransaction(async (tx) => {
        const configRef = fb.db.collection('store_config').doc('main');
        const configSnap = await tx.get(configRef);
        const config = configSnap.data();

        // Aggregate requested quantities per productId so duplicate items validate stock accurately
        const productRefs = new Map();
        for (const reqItem of items) {
          if (!reqItem.productId) {
            throw new HttpError(400, 'One or more selected products are no longer available.');
          }
          if (!productRefs.has(reqItem.productId)) {
            productRefs.set(reqItem.productId, fb.db.collection('products').doc(reqItem.productId));
          }
        }

        const productSnaps = new Map();
        for (const [productId, ref] of productRefs.entries()) {
          productSnaps.set(productId, await tx.get(ref));
        }

        const verifiedItems = [];
        const stockDeductions = new Map();
        let subtotal = 0;

        for (const reqItem of items) {
          const snap = productSnaps.get(reqItem.productId);
          const product = snap && snap.exists ? snap.data() : null;
          if (!product || product.active === false) {
            throw new HttpError(400, 'One or more selected products are no longer available.');
          }
          const qty = Math.max(1, Math.min(99, parseInt(reqItem.quantity, 10) || 1));
          const alreadyDeducted = stockDeductions.get(product.id) || 0;
          const remainingStock = product.stock - alreadyDeducted;
          if (remainingStock < qty) {
            throw new HttpError(
              400,
              `Only ${product.stock} unit(s) left in stock for ${product.title}.`
            );
          }
          stockDeductions.set(product.id, alreadyDeducted + qty);

          const lineTotal = product.price * qty;
          subtotal += lineTotal;
          verifiedItems.push({
            productId: product.id,
            title: product.title,
            sku: product.sku || '',
            image: (product.images && product.images[0]) || '',
            price: product.price,
            quantity: qty,
            lineTotal
          });
        }

        for (const [productId, deducted] of stockDeductions.entries()) {
          const product = productSnaps.get(productId).data();
          tx.update(productRefs.get(productId), {
            stock: Math.max(0, product.stock - deducted)
          });
        }

        const threshold = Number(config.settings.freeShippingThreshold) || 3000;
        const baseDelivery = Number(config.settings.deliveryFee) || 0;
        const deliveryFee = subtotal >= threshold ? 0 : baseDelivery;
        const total = subtotal + deliveryFee;

        const orderNum = config.nextOrderNumber || 1001;
        tx.update(configRef, { nextOrderNumber: orderNum + 1 });

        const createdOrder = {
          id: `CLR-${orderNum}`,
          customerName: String(customerName).trim(),
          phone: String(phone).trim(),
          email: email ? String(email).trim() : '',
          city: String(city).trim(),
          address: String(address).trim(),
          paymentMethod: paymentMethod || 'Cash on Delivery (COD)',
          notes: notes ? String(notes).trim() : '',
          items: verifiedItems,
          subtotal,
          deliveryFee,
          total,
          status: 'Pending',
          adminNote: '',
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString()
        };

        tx.set(fb.db.collection('orders').doc(createdOrder.id), createdOrder);
        return createdOrder;
      });
    } else {
      const store = readLocalStore();
      const verifiedItems = [];
      let subtotal = 0;

      for (const reqItem of items) {
        const product = store.products.find((p) => p.id === reqItem.productId && p.active !== false);
        if (!product) {
          return res.status(400).json({ error: 'One or more selected products are no longer available.' });
        }
        const qty = Math.max(1, Math.min(99, parseInt(reqItem.quantity, 10) || 1));
        if (product.stock < qty) {
          return res.status(400).json({
            error: `Only ${product.stock} unit(s) left in stock for ${product.title}.`
          });
        }
        const lineTotal = product.price * qty;
        subtotal += lineTotal;
        verifiedItems.push({
          productId: product.id,
          title: product.title,
          sku: product.sku || '',
          image: (product.images && product.images[0]) || '',
          price: product.price,
          quantity: qty,
          lineTotal
        });
      }

      for (const item of verifiedItems) {
        const prod = store.products.find((p) => p.id === item.productId);
        if (prod) {
          prod.stock = Math.max(0, prod.stock - item.quantity);
        }
      }

      const threshold = Number(store.settings.freeShippingThreshold) || 3000;
      const baseDelivery = Number(store.settings.deliveryFee) || 0;
      const deliveryFee = subtotal >= threshold ? 0 : baseDelivery;
      const total = subtotal + deliveryFee;

      const orderNum = store.nextOrderNumber || 1001;
      store.nextOrderNumber = orderNum + 1;

      newOrder = {
        id: `CLR-${orderNum}`,
        customerName: String(customerName).trim(),
        phone: String(phone).trim(),
        email: email ? String(email).trim() : '',
        city: String(city).trim(),
        address: String(address).trim(),
        paymentMethod: paymentMethod || 'Cash on Delivery (COD)',
        notes: notes ? String(notes).trim() : '',
        items: verifiedItems,
        subtotal,
        deliveryFee,
        total,
        status: 'Pending',
        adminNote: '',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };

      store.orders.unshift(newOrder);
      writeLocalStore(store);
    }

    res.status(201).json({
      message: 'Order placed successfully!',
      order: newOrder
    });
  } catch (err) {
    if (err instanceof HttpError) {
      return res.status(err.status).json({ error: err.message });
    }
    console.error('Order creation error:', err);
    res.status(500).json({ error: 'Unable to place order right now. Please try again.' });
  }
});

app.get('/api/orders/track', async (req, res, next) => {
  try {
    const q = String(req.query.q || '').trim().toLowerCase();
    if (!q) {
      return res.status(400).json({ error: 'Please enter an Order ID or Phone Number.' });
    }
    const orders = await getAllOrders();
    const normalizedPhoneQuery = q.replace(/[^0-9]/g, '');

    const matches = orders
      .filter((o) => {
        const idMatch = String(o.id || '').toLowerCase() === q;
        const phoneClean = (o.phone || '').replace(/[^0-9]/g, '');
        const phoneMatch = normalizedPhoneQuery.length >= 6 && phoneClean.includes(normalizedPhoneQuery);
        return idMatch || phoneMatch;
      })
      .map((o) => ({
        id: o.id,
        customerName: o.customerName,
        city: o.city,
        status: o.status,
        paymentMethod: o.paymentMethod,
        items: o.items,
        subtotal: o.subtotal,
        deliveryFee: o.deliveryFee,
        total: o.total,
        createdAt: o.createdAt,
        updatedAt: o.updatedAt
      }));

    res.json({ orders: matches });
  } catch (err) {
    next(err);
  }
});

// ================= ADMIN API =================

app.post('/api/admin/login', async (req, res, next) => {
  try {
    const { email, password } = req.body || {};
    const config = await getConfig();
    const expectedEmail = String(config.settings.adminEmail || 'clarinabeauty@gmail.com')
      .trim()
      .toLowerCase();
    const providedEmail = String(email || '').trim().toLowerCase();

    if (!providedEmail || providedEmail !== expectedEmail || !password || password !== config.settings.adminPassword) {
      return res.status(401).json({ error: 'Invalid admin email or password.' });
    }
    const token = createAdminToken(config.settings.adminPassword);
    res.json({ token, storeName: config.settings.storeName });
  } catch (err) {
    next(err);
  }
});

app.post('/api/admin/logout', requireAdmin, (_req, res) => {
  res.json({ ok: true });
});

app.get('/api/admin/dashboard', requireAdmin, async (_req, res, next) => {
  try {
    const [config, orders, products] = await Promise.all([
      getConfig(),
      getAllOrders(),
      getAllProducts()
    ]);

    const totalRevenue = orders
      .filter((o) => o.status !== 'Cancelled')
      .reduce((sum, o) => sum + (Number(o.total) || 0), 0);

    const pendingOrders = orders.filter((o) => o.status === 'Pending').length;
    const confirmedOrders = orders.filter((o) => o.status === 'Confirmed').length;
    const shippedOrders = orders.filter((o) => o.status === 'Shipped').length;
    const deliveredOrders = orders.filter((o) => o.status === 'Delivered').length;
    const lowStockProducts = products.filter((p) => p.stock <= 5).length;

    const { adminPassword, adminEmail, ...safeSettings } = config.settings;

    res.json({
      stats: {
        totalOrders: orders.length,
        pendingOrders,
        confirmedOrders,
        shippedOrders,
        deliveredOrders,
        totalRevenue,
        totalProducts: products.length,
        lowStockProducts
      },
      orders,
      products,
      banners: config.banners || [],
      settings: safeSettings
    });
  } catch (err) {
    next(err);
  }
});

app.patch('/api/admin/orders/:id', requireAdmin, async (req, res, next) => {
  try {
    const { status, adminNote } = req.body || {};
    const validStatuses = ['Pending', 'Confirmed', 'Packed', 'Shipped', 'Delivered', 'Cancelled'];
    if (status && !validStatuses.includes(status)) {
      return res.status(400).json({ error: 'Invalid order status.' });
    }

    const fb = getFirebase();
    let updatedOrder;

    if (fb) {
      await ensureFirestoreSeeded(fb.db);
      updatedOrder = await fb.db.runTransaction(async (tx) => {
        const orderRef = fb.db.collection('orders').doc(req.params.id);
        const orderSnap = await tx.get(orderRef);
        if (!orderSnap.exists) {
          throw new HttpError(404, 'Order not found.');
        }

        const order = orderSnap.data();
        const shouldRestore = status && order.status !== 'Cancelled' && status === 'Cancelled';
        const shouldDeduct = status && order.status === 'Cancelled' && status !== 'Cancelled';

        if (shouldRestore || shouldDeduct) {
          const itemRefs = new Map();
          for (const item of order.items || []) {
            if (item.productId && !itemRefs.has(item.productId)) {
              itemRefs.set(item.productId, fb.db.collection('products').doc(item.productId));
            }
          }
          const prodSnaps = new Map();
          for (const [pid, ref] of itemRefs.entries()) {
            prodSnaps.set(pid, await tx.get(ref));
          }
          for (const item of order.items || []) {
            const pSnap = prodSnaps.get(item.productId);
            if (pSnap && pSnap.exists) {
              const prod = pSnap.data();
              const nextStock = shouldRestore
                ? prod.stock + item.quantity
                : Math.max(0, prod.stock - item.quantity);
              tx.update(itemRefs.get(item.productId), { stock: nextStock });
              prod.stock = nextStock;
            }
          }
        }

        if (status) order.status = status;
        if (adminNote !== undefined) order.adminNote = String(adminNote);
        order.updatedAt = new Date().toISOString();

        tx.set(orderRef, order);
        return order;
      });
    } else {
      const store = readLocalStore();
      const order = store.orders.find((o) => o.id === req.params.id);
      if (!order) {
        return res.status(404).json({ error: 'Order not found.' });
      }
      if (status) {
        if (order.status !== 'Cancelled' && status === 'Cancelled') {
          for (const item of order.items || []) {
            const prod = store.products.find((p) => p.id === item.productId);
            if (prod) prod.stock += item.quantity;
          }
        } else if (order.status === 'Cancelled' && status !== 'Cancelled') {
          for (const item of order.items || []) {
            const prod = store.products.find((p) => p.id === item.productId);
            if (prod) prod.stock = Math.max(0, prod.stock - item.quantity);
          }
        }
        order.status = status;
      }
      if (adminNote !== undefined) {
        order.adminNote = String(adminNote);
      }
      order.updatedAt = new Date().toISOString();
      writeLocalStore(store);
      updatedOrder = order;
    }

    res.json({ order: updatedOrder });
  } catch (err) {
    if (err instanceof HttpError) {
      return res.status(err.status).json({ error: err.message });
    }
    next(err);
  }
});

app.delete('/api/admin/orders/:id', requireAdmin, async (req, res, next) => {
  try {
    const fb = getFirebase();
    if (fb) {
      await ensureFirestoreSeeded(fb.db);
      const orderRef = fb.db.collection('orders').doc(req.params.id);
      const snap = await orderRef.get();
      if (!snap.exists) {
        return res.status(404).json({ error: 'Order not found.' });
      }
      await orderRef.delete();
    } else {
      const store = readLocalStore();
      const idx = store.orders.findIndex((o) => o.id === req.params.id);
      if (idx === -1) {
        return res.status(404).json({ error: 'Order not found.' });
      }
      store.orders.splice(idx, 1);
      writeLocalStore(store);
    }
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

function parseArrayField(val) {
  if (Array.isArray(val)) return val;
  if (!val) return [];
  if (typeof val === 'string') {
    try {
      const parsed = JSON.parse(val);
      if (Array.isArray(parsed)) return parsed;
    } catch {
      return val
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean);
    }
  }
  return [];
}

function parseJsonField(val, fallback) {
  if (val && typeof val === 'object') return val;
  if (typeof val === 'string' && val.trim()) {
    try {
      return JSON.parse(val);
    } catch {
      return fallback;
    }
  }
  return fallback;
}

app.post('/api/admin/products', requireAdmin, upload.array('imageFiles', 8), async (req, res) => {
  try {
    const body = req.body || {};
    if (!body.title || !String(body.title).trim()) {
      return res.status(400).json({ error: 'Product title is required.' });
    }
    const price = Number(body.price);
    if (!Number.isFinite(price) || price < 0) {
      return res.status(400).json({ error: 'Valid product price is required.' });
    }

    const uploadedUrls = await saveUploadedImages(req.files);
    const existingOrPastedUrls = parseArrayField(body.imageUrls);
    const images = [...existingOrPastedUrls, ...uploadedUrls].filter(Boolean);

    if (images.length === 0) {
      return res.status(400).json({ error: 'Please provide at least one product image.' });
    }

    const newProduct = {
      id: `prod-${Date.now()}`,
      title: String(body.title).trim(),
      urduTitle: body.urduTitle ? String(body.urduTitle).trim() : '',
      subtitle: body.subtitle ? String(body.subtitle).trim() : '',
      brand: body.brand ? String(body.brand).trim() : 'CLARINA Beauty',
      origin: body.origin ? String(body.origin).trim() : '',
      category: body.category ? String(body.category).trim() : 'Skincare & Beauty',
      sku: body.sku ? String(body.sku).trim() : `CLR-${Date.now().toString().slice(-5)}`,
      price,
      compareAtPrice: body.compareAtPrice ? Number(body.compareAtPrice) : null,
      stock: Number.isFinite(Number(body.stock)) ? Number(body.stock) : 20,
      active: body.active !== 'false' && body.active !== false,
      featured: body.featured === 'true' || body.featured === true,
      rating: 5.0,
      reviewCount: 0,
      badges: parseArrayField(body.badges),
      images,
      shortDescription: body.shortDescription ? String(body.shortDescription).trim() : '',
      description: body.description ? String(body.description).trim() : '',
      benefits: parseJsonField(body.benefits, []),
      howToUse: parseArrayField(body.howToUse),
      specs: parseJsonField(body.specs, {})
    };

    const fb = getFirebase();
    if (fb) {
      await ensureFirestoreSeeded(fb.db);
      await fb.db
        .collection('products')
        .doc(newProduct.id)
        .set({ ...newProduct, sortOrder: Date.now() });
    } else {
      const store = readLocalStore();
      store.products.push(newProduct);
      writeLocalStore(store);
    }

    res.status(201).json({ product: newProduct });
  } catch (err) {
    if (err instanceof HttpError) {
      return res.status(err.status).json({ error: err.message });
    }
    console.error('Create product error:', err);
    res.status(500).json({ error: 'Failed to create product.' });
  }
});

app.put('/api/admin/products/:id', requireAdmin, upload.array('imageFiles', 8), async (req, res) => {
  try {
    const fb = getFirebase();
    let product;
    let store;

    if (fb) {
      await ensureFirestoreSeeded(fb.db);
      const snap = await fb.db.collection('products').doc(req.params.id).get();
      if (!snap.exists) {
        return res.status(404).json({ error: 'Product not found.' });
      }
      product = snap.data();
    } else {
      store = readLocalStore();
      product = store.products.find((p) => p.id === req.params.id);
      if (!product) {
        return res.status(404).json({ error: 'Product not found.' });
      }
    }

    const body = req.body || {};
    if (body.title !== undefined) product.title = String(body.title).trim();
    if (body.urduTitle !== undefined) product.urduTitle = String(body.urduTitle).trim();
    if (body.subtitle !== undefined) product.subtitle = String(body.subtitle).trim();
    if (body.brand !== undefined) product.brand = String(body.brand).trim();
    if (body.origin !== undefined) product.origin = String(body.origin).trim();
    if (body.category !== undefined) product.category = String(body.category).trim();
    if (body.sku !== undefined) product.sku = String(body.sku).trim();
    if (body.price !== undefined) product.price = Number(body.price);
    if (body.compareAtPrice !== undefined) {
      product.compareAtPrice = body.compareAtPrice ? Number(body.compareAtPrice) : null;
    }
    if (body.stock !== undefined) product.stock = Math.max(0, Number(body.stock));
    if (body.active !== undefined) product.active = body.active !== 'false' && body.active !== false;
    if (body.featured !== undefined) product.featured = body.featured === 'true' || body.featured === true;
    if (body.badges !== undefined) product.badges = parseArrayField(body.badges);
    if (body.shortDescription !== undefined) product.shortDescription = String(body.shortDescription).trim();
    if (body.description !== undefined) product.description = String(body.description).trim();
    if (body.benefits !== undefined) product.benefits = parseJsonField(body.benefits, product.benefits);
    if (body.howToUse !== undefined) product.howToUse = parseArrayField(body.howToUse);
    if (body.specs !== undefined) product.specs = parseJsonField(body.specs, product.specs);

    const uploadedUrls = await saveUploadedImages(req.files);
    if (body.imageUrls !== undefined || uploadedUrls.length > 0) {
      const keptUrls = body.imageUrls !== undefined ? parseArrayField(body.imageUrls) : product.images;
      const merged = [...keptUrls, ...uploadedUrls].filter(Boolean);
      if (merged.length > 0) {
        product.images = merged;
      }
    }

    if (fb) {
      await fb.db.collection('products').doc(product.id).set(product);
      const { sortOrder, ...cleanProduct } = product;
      return res.json({ product: cleanProduct });
    }

    writeLocalStore(store);
    res.json({ product });
  } catch (err) {
    if (err instanceof HttpError) {
      return res.status(err.status).json({ error: err.message });
    }
    console.error('Update product error:', err);
    res.status(500).json({ error: 'Failed to update product.' });
  }
});

app.delete('/api/admin/products/:id', requireAdmin, async (req, res, next) => {
  try {
    const fb = getFirebase();
    if (fb) {
      await ensureFirestoreSeeded(fb.db);
      const prodRef = fb.db.collection('products').doc(req.params.id);
      const snap = await prodRef.get();
      if (!snap.exists) {
        return res.status(404).json({ error: 'Product not found.' });
      }
      await prodRef.delete();
    } else {
      const store = readLocalStore();
      const idx = store.products.findIndex((p) => p.id === req.params.id);
      if (idx === -1) {
        return res.status(404).json({ error: 'Product not found.' });
      }
      store.products.splice(idx, 1);
      writeLocalStore(store);
    }
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

app.put('/api/admin/settings', requireAdmin, async (req, res, next) => {
  try {
    const {
      storeName,
      tagline,
      announcement,
      deliveryFee,
      freeShippingThreshold,
      whatsappPrimary,
      whatsappSecondary,
      supportEmail,
      newAdminPassword,
      banners
    } = req.body || {};

    const fb = getFirebase();
    let settings;
    let updatedBanners;

    if (fb) {
      await ensureFirestoreSeeded(fb.db);
      const configRef = fb.db.collection('store_config').doc('main');
      const snap = await configRef.get();
      const config = snap.data();

      settings = { ...config.settings };
      updatedBanners = Array.isArray(banners) ? banners : config.banners || [];

      if (storeName !== undefined) settings.storeName = String(storeName).trim();
      if (tagline !== undefined) settings.tagline = String(tagline).trim();
      if (announcement !== undefined) settings.announcement = String(announcement).trim();
      if (deliveryFee !== undefined) settings.deliveryFee = Math.max(0, Number(deliveryFee));
      if (freeShippingThreshold !== undefined) {
        settings.freeShippingThreshold = Math.max(0, Number(freeShippingThreshold));
      }
      if (whatsappPrimary !== undefined) settings.whatsappPrimary = String(whatsappPrimary).trim();
      if (whatsappSecondary !== undefined) settings.whatsappSecondary = String(whatsappSecondary).trim();
      if (supportEmail !== undefined) settings.supportEmail = String(supportEmail).trim();
      if (newAdminPassword && String(newAdminPassword).trim().length >= 4) {
        settings.adminPassword = String(newAdminPassword).trim();
      }

      await configRef.update({ settings, banners: updatedBanners });
    } else {
      const store = readLocalStore();
      if (storeName !== undefined) store.settings.storeName = String(storeName).trim();
      if (tagline !== undefined) store.settings.tagline = String(tagline).trim();
      if (announcement !== undefined) store.settings.announcement = String(announcement).trim();
      if (deliveryFee !== undefined) store.settings.deliveryFee = Math.max(0, Number(deliveryFee));
      if (freeShippingThreshold !== undefined) {
        store.settings.freeShippingThreshold = Math.max(0, Number(freeShippingThreshold));
      }
      if (whatsappPrimary !== undefined) store.settings.whatsappPrimary = String(whatsappPrimary).trim();
      if (whatsappSecondary !== undefined) store.settings.whatsappSecondary = String(whatsappSecondary).trim();
      if (supportEmail !== undefined) store.settings.supportEmail = String(supportEmail).trim();
      if (newAdminPassword && String(newAdminPassword).trim().length >= 4) {
        store.settings.adminPassword = String(newAdminPassword).trim();
      }
      if (Array.isArray(banners)) {
        store.banners = banners;
      }

      writeLocalStore(store);
      settings = store.settings;
      updatedBanners = store.banners;
    }

    const { adminPassword, adminEmail, ...safeSettings } = settings;
    res.json({ settings: safeSettings, banners: updatedBanners });
  } catch (err) {
    next(err);
  }
});

// Error handler for multer & general errors
app.use((err, _req, res, _next) => {
  console.error(err);
  const status = err instanceof HttpError ? err.status : 400;
  res.status(status).json({ error: err.message || 'Bad request' });
});

if (require.main === module && !IS_VERCEL) {
  app.listen(PORT, () => {
    console.log(`CLARINA Beauty Shopify-style store running at http://localhost:${PORT}`);
    console.log(`Admin Panel available at http://localhost:${PORT}/admin`);
  });
}

module.exports = app;
