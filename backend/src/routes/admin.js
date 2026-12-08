import { Router } from 'express';
import multer from 'multer';
import { all, one, col, snapshot, getSettings, saveSettings } from '../db.js';
import { requireAdmin } from '../middleware/auth.js';
import { uid, str, num, bool, strList, specList, uniqueSlug, digits, slugify } from '../utils.js';
import { DEFAULT_SETTINGS } from '../defaults.js';
import { getMail, updateMail, publicMail, sendTestEmail } from '../mail.js';

const router = Router();
router.use(requireAdmin);

/* ------------------------------------------------------------ uploads (stored in the database) */
const ALLOWED = { 'image/jpeg': '.jpg', 'image/png': '.png', 'image/webp': '.webp', 'image/avif': '.avif' };
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 6 * 1024 * 1024, files: 10 },
  fileFilter: (_req, file, cb) => (ALLOWED[file.mimetype] ? cb(null, true) : cb(new Error('Upload a JPG, PNG, WebP or AVIF picture.'))),
});

router.post('/upload', (req, res) => {
  upload.array('files', 10)(req, res, async err => {
    if (err) return res.status(400).json({ error: err.code === 'LIMIT_FILE_SIZE' ? 'Each picture must be 6 MB or smaller.' : err.message });
    try {
      const urls = [];
      for (const f of req.files || []) {
        const name = `${Date.now()}-${uid().slice(0, 8)}${ALLOWED[f.mimetype]}`;
        await col('uploads').insertOne({ name, contentType: f.mimetype, size: f.size, data: f.buffer, createdAt: new Date().toISOString() });
        urls.push(`/uploads/${name}`);
      }
      res.json({ urls });
    } catch (e) {
      console.error(e);
      res.status(500).json({ error: 'The picture could not be saved. Try again.' });
    }
  });
});

/* ------------------------------------------------------------ stats */
router.get('/stats', async (_req, res) => {
  const [settings, products, activeProducts, categories, enquiries, newEnquiries, recent] = await Promise.all([
    getSettings(),
    col('products').countDocuments(),
    col('products').countDocuments({ active: true }),
    col('categories').countDocuments(),
    col('enquiries').countDocuments(),
    col('enquiries').countDocuments({ status: 'new' }),
    col('enquiries').find({}, { projection: { _id: 0 } }).sort({ createdAt: -1 }).limit(5).toArray(),
  ]);
  res.json({
    products, activeProducts, categories, enquiries, newEnquiries, recent,
    // The seeded placeholder is a country code followed by zeros; a real number never ends in seven zeros.
    contactReady: digits(settings.whatsappNumber).length >= 8 && !/0{7,}$/.test(digits(settings.whatsappNumber)),
  });
});

/* ------------------------------------------------------------ categories */
const cleanCategory = (b, db, existing) => {
  const name = str(b.name, 120);
  if (!name) return { error: 'Write a category name.', fields: { name: 'Write a category name.' } };
  return {
    value: {
      ...(existing || { id: uid() }),
      name,
      // the address is set once and then stays, so links and bookmarks keep working after an edit
      slug: existing?.slug || uniqueSlug(name, db.categories),
      description: str(b.description, 400),
      image: str(b.image, 500),
      sortOrder: num(b.sortOrder) ?? (existing?.sortOrder ?? db.categories.length + 1),
    },
  };
};

/* ------------------------------------------------------------ products */
const cleanProduct = (b, db, existing) => {
  const name = str(b.name, 160);
  const fields = {};
  if (!name) fields.name = 'Write a product name.';
  if (!db.categories.some(c => c.id === b.categoryId)) fields.categoryId = 'Choose a category.';
  if (Object.keys(fields).length) return { error: 'Check the highlighted fields.', fields };
  return {
    value: {
      ...(existing || { id: uid(), createdAt: new Date().toISOString() }),
      name,
      slug: existing?.slug || uniqueSlug(name, db.products),
      categoryId: b.categoryId,
      shortDescription: str(b.shortDescription, 220),
      description: str(b.description, 6000),
      images: strList(b.images, 10, 500),
      specs: specList(b.specs),
      price: num(b.price),
      mrp: num(b.mrp),
      // how the price reads on the site; with no price it can only be "on request"
      priceMode: num(b.price) == null ? 'request' : (['exact', 'from', 'request'].includes(b.priceMode) ? b.priceMode : 'exact'),
      priceNote: str(b.priceNote, 60),
      featured: bool(b.featured),
      active: b.active === undefined ? true : bool(b.active),
      inStock: b.inStock === undefined ? true : bool(b.inStock),
      sortOrder: num(b.sortOrder) ?? (existing?.sortOrder ?? db.products.length + 1),
    },
  };
};

/* ------------------------------------------------------------ brands, faqs */
const cleanBrand = (b, db, existing) => {
  const name = str(b.name, 80);
  if (!name) return { error: 'Write a brand name.', fields: { name: 'Write a brand name.' } };
  return { value: { ...(existing || { id: uid() }), name, url: str(b.url, 300), sortOrder: num(b.sortOrder) ?? (existing?.sortOrder ?? db.brands.length + 1) } };
};
const cleanFaq = (b, db, existing) => {
  const question = str(b.question, 240);
  const answer = str(b.answer, 1200);
  const fields = {};
  if (!question) fields.question = 'Write the question.';
  if (!answer) fields.answer = 'Write the answer.';
  if (Object.keys(fields).length) return { error: 'Check the highlighted fields.', fields };
  return { value: { ...(existing || { id: uid() }), question, answer, sortOrder: num(b.sortOrder) ?? (existing?.sortOrder ?? db.faqs.length + 1) } };
};

/** One CRUD router for each simple collection. */
function crud(name, clean, { sort } = {}) {
  router.get(`/${name}`, async (_req, res) => {
    const list = await all(name);
    if (sort) list.sort(sort);
    res.json(list);
  });
  router.get(`/${name}/:id`, async (req, res) => {
    const item = await one(name, { id: req.params.id });
    item ? res.json(item) : res.status(404).json({ error: 'Not found.' });
  });
  router.post(`/${name}`, async (req, res) => {
    const out = clean(req.body || {}, await snapshot(), null);
    if (out.error) return res.status(400).json(out);
    await col(name).insertOne({ ...out.value });
    res.status(201).json(out.value);
  });
  router.put(`/${name}/:id`, async (req, res) => {
    const existing = await one(name, { id: req.params.id });
    if (!existing) return res.status(404).json({ error: 'Not found.' });
    const out = clean(req.body || {}, await snapshot(), existing);
    if (out.error) return res.status(400).json(out);
    await col(name).replaceOne({ id: req.params.id }, { ...out.value });
    res.json(out.value);
  });
  router.delete(`/${name}/:id`, async (req, res) => {
    if (name === 'categories' && (await col('products').countDocuments({ categoryId: req.params.id })) > 0) {
      return res.status(409).json({ error: 'This category still has products. Move or delete them first.' });
    }
    const r = await col(name).deleteOne({ id: req.params.id });
    if (!r.deletedCount) return res.status(404).json({ error: 'Not found.' });
    res.json({ ok: true });
  });
}

crud('products', cleanProduct, { sort: (a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name) });
crud('categories', cleanCategory, { sort: (a, b) => a.sortOrder - b.sortOrder });
crud('brands', cleanBrand, { sort: (a, b) => a.sortOrder - b.sortOrder });
crud('faqs', cleanFaq, { sort: (a, b) => a.sortOrder - b.sortOrder });

/* ------------------------------------------------------------ settings */
const obj = (v) => (v && typeof v === 'object' ? v : {});
/** Wording and logos never save empty: a cleared field goes back to its default. */
const filled = (o, defaults) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, v || defaults[k]]));
const block = (v, keys, caps = {}) => Object.fromEntries(keys.map(k => [k, str(obj(v)[k], caps[k] || 600)]));

/** A number inside [min, max], or the fallback. */
const within = (v, min, max, fallback) => {
  const n = Number(v);
  return v !== '' && v !== null && Number.isFinite(n) && n >= min && n <= max ? n : fallback;
};
const oneOf = (v, list) => (list.includes(v) ? v : list[0]);
const yes = v => (v === undefined ? true : bool(v));
/** Gives every row a unique id: keeps a saved one, otherwise makes one from the label. */
function withIds(rows, prefix) {
  const seen = new Set();
  return rows.map((r, i) => {
    let id = (r.id || slugify(r.label) || `${prefix}-${i + 1}`).slice(0, 40);
    while (seen.has(id)) id = `${id}-${i + 1}`;
    seen.add(id);
    return { ...r, id };
  });
}

/** The pack designer: choices, cells, arithmetic, drawing and wording. */
function cleanBuilder(v) {
  const d = DEFAULT_SETTINGS.builder;
  const b = obj(v);
  const list = x => (Array.isArray(x) ? x : []);

  let chemistries = withIds(
    list(b.chemistries).slice(0, 10).map(c => ({
      id: str(obj(c).id, 40),
      label: str(obj(c).label, 40),
      cellV: within(obj(c).cellV, 0.1, 100, null),
      cellAh: within(obj(c).cellAh, 0.01, 2000, null),
      cell: str(obj(c).cell, 100),
    })).filter(c => c.label && c.cellV && c.cellAh),
    'chem',
  );
  if (!chemistries.length) chemistries = d.chemistries;

  const voltageList = typeof b.voltages === 'string' ? b.voltages.split(/[,;\s]+/).filter(Boolean) : list(b.voltages);
  let voltages = [...new Set(voltageList.map(x => within(x, 0.1, 5000, null)).filter(Boolean))].sort((x, y) => x - y).slice(0, 24);
  if (!voltages.length) voltages = d.voltages;

  const capMin = within(b.capMin, 0.01, 100000, d.capMin);
  let capMax = within(b.capMax, 0.01, 100000, d.capMax);
  if (capMax <= capMin) capMax = capMin * 10;
  const capStep = within(b.capStep, 0.01, capMax - capMin, Math.min(d.capStep, capMax - capMin));

  const vehicles = withIds(
    list(b.vehicles).slice(0, 16).map(x => ({
      id: str(obj(x).id, 40),
      label: str(obj(x).label, 40),
      voltage: within(obj(x).voltage, 0.1, 5000, voltages[0]),
      capacity: Math.min(capMax, Math.max(capMin, within(obj(x).capacity, 0.01, 100000, capMin))),
      chemistry: chemistries.some(c => c.id === obj(x).chemistry) ? obj(x).chemistry : chemistries[0].id,
    })).filter(x => x.label),
    'vehicle',
  );

  return {
    show: yes(b.show),
    showVehicle: yes(b.showVehicle),
    showChemistry: yes(b.showChemistry),
    showVoltage: yes(b.showVoltage),
    showCapacity: yes(b.showCapacity),
    chemistries,
    vehicles,
    defaultVehicle: vehicles.some(x => x.id === b.defaultVehicle) ? b.defaultVehicle : vehicles[0]?.id || '',
    voltages,
    capMin,
    capMax,
    capStep,
    seriesRounding: oneOf(b.seriesRounding, ['round', 'ceil', 'floor']),
    parallelRounding: oneOf(b.parallelRounding, ['ceil', 'round', 'floor']),
    layout: oneOf(b.layout, ['series-across', 'series-down']),
    cellShape: oneOf(b.cellShape, ['round', 'rounded', 'square']),
    cellColor: /^#[0-9a-f]{6}$/i.test(b.cellColor) ? b.cellColor : '',
    cellGap: within(b.cellGap, 0, 12, d.cellGap),
    maxCellSize: within(b.maxCellSize, 4, 80, d.maxCellSize),
    maxDrawn: Math.round(within(b.maxDrawn, 1, 10000, d.maxDrawn)),
    note: str(b.note, 300),
    whatsappMessage: str(b.whatsappMessage, 400) || d.whatsappMessage,
    labels: filled(block(b.labels, Object.keys(d.labels), {}), d.labels),
  };
}

router.get('/settings', async (_req, res) => res.json(await getSettings()));

router.put('/settings', async (req, res) => {
  const b = obj(req.body);
  const fields = {};
  const whatsappNumber = digits(b.whatsappNumber);
  if (whatsappNumber && (whatsappNumber.length < 8 || whatsappNumber.length > 15)) {
    fields.whatsappNumber = 'Write the WhatsApp number with country code, digits only, like 919876543210.';
  }
  const email = str(b.email, 160);
  if (email && !/^\S+@\S+\.\S+$/.test(email)) fields.email = 'Write an email address with an @.';
  if (!str(b.siteName, 80)) fields.siteName = 'Write the business name.';
  if (Object.keys(fields).length) return res.status(400).json({ error: 'Check the highlighted fields.', fields });

  const settings = {
    siteName: str(b.siteName, 80),
    tagline: str(b.tagline, 120),
    phone: str(b.phone, 40),
    whatsappNumber,
    whatsappProductMessage: str(b.whatsappProductMessage, 400) || 'Hello, I would like a quote for {product}.',
    whatsappGeneralMessage: str(b.whatsappGeneralMessage, 400) || 'Hello, I would like a quote.',
    email,
    address: str(b.address, 240),
    hours: str(b.hours, 160),
    social: block(b.social, ['instagram', 'facebook', 'youtube', 'linkedin'], { instagram: 300, facebook: 300, youtube: 300, linkedin: 300 }),
    hero: block(b.hero, ['headline', 'lead', 'image', 'imageAlt'], { headline: 40, lead: 300, image: 500, imageAlt: 200 }),
    custom: block(b.custom, ['heading', 'text', 'image', 'imageAlt'], { heading: 80, text: 400, image: 500, imageAlt: 200 }),
    process: {
      heading: str(obj(b.process).heading, 80),
      steps: (Array.isArray(obj(b.process).steps) ? b.process.steps : []).slice(0, 3).map(st => block(st, ['title', 'text', 'image', 'imageAlt'], { title: 60, text: 240, image: 500, imageAlt: 200 })),
    },
    branding: filled(block(b.branding, ['logoHeader', 'logoOnDark', 'logoOnLight', 'favicon'], { logoHeader: 500, logoOnDark: 500, logoOnLight: 500, favicon: 500 }), DEFAULT_SETTINGS.branding),
    text: filled(block(b.text, Object.keys(DEFAULT_SETTINGS.text), { quoteLabel: 30, whatsappLabel: 30, seeAllLabel: 30, designerHeading: 60, designerSub: 60, rangeHeading: 60, popularHeading: 60, faqHeading: 60, closeText: 200, productsHeading: 40, productsIntro: 240, contactText: 240 }), DEFAULT_SETTINGS.text),
    statement: block(b.statement, ['heading', 'text'], { heading: 40, text: 240 }),
    closing: block(b.closing, ['image', 'imageAlt'], { image: 500, imageAlt: 200 }),
    about: block(b.about, ['heading', 'body', 'image', 'imageAlt'], { heading: 80, body: 3000, image: 500, imageAlt: 200 }),
    showPrices: b.showPrices === undefined ? true : bool(b.showPrices),
    // An older admin page that does not send the designer keeps the saved one.
    builder: b.builder && typeof b.builder === 'object' ? cleanBuilder(b.builder) : (await getSettings()).builder,
    footerLede: str(b.footerLede, 200),
    seo: block(b.seo, ['title', 'description'], { title: 90, description: 200 }),
  };
  await saveSettings(settings);
  res.json(await getSettings());
});

/* ------------------------------------------------------------ enquiries */
router.get('/enquiries', async (_req, res) => {
  res.json(await col('enquiries').find({}, { projection: { _id: 0 } }).sort({ createdAt: -1 }).toArray());
});

router.patch('/enquiries/:id', async (req, res) => {
  const change = {};
  if (['new', 'contacted', 'closed'].includes(req.body?.status)) change.status = req.body.status;
  if (typeof req.body?.notes === 'string') change.notes = str(req.body.notes, 2000);
  const r = await col('enquiries').findOneAndUpdate({ id: req.params.id }, { $set: change }, { returnDocument: 'after', projection: { _id: 0 } });
  r ? res.json(r) : res.status(404).json({ error: 'Not found.' });
});

router.delete('/enquiries/:id', async (req, res) => {
  const r = await col('enquiries').deleteOne({ id: req.params.id });
  if (!r.deletedCount) return res.status(404).json({ error: 'Not found.' });
  res.json({ ok: true });
});

/* ------------------------------------------------------------ enquiry emails (SMTP) */
router.get('/mail', async (_req, res) => res.json(publicMail(await getMail())));

router.put('/mail', async (req, res) => {
  try {
    res.json(publicMail(await updateMail(req.body)));
  } catch (e) {
    if (!e.fields) throw e;
    res.status(400).json({ error: e.message, fields: e.fields });
  }
});

router.post('/mail/test', async (req, res) => {
  try {
    await sendTestEmail(str(req.body?.to, 200));
    res.json({ ok: true });
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
});

export default router;
