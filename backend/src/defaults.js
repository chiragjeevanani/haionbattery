// Starter content for the site's editable settings. Used by the seed and merged under saved
// settings on every load, so a setting added in a later version always has a value.
const img = id => `/assets/img/photo-${id}-960.jpg`;

export const PHOTO = {
  bank: '/assets/img/photo-f78835636-1280.jpg',
  terminal: img('f78835637'),
  evPack: img('f23083583'),
  storage: img('f159414990'),
  rickshaw: img('f71573466'),
  bms: img('f112489495'),
  solar: img('f123189212'),
};

export const DEFAULT_SETTINGS = {
  siteName: 'NV Lithium OEM',
  tagline: 'Innovate · Manufacture · Power',
  phone: '+91 00000 00000',
  whatsappNumber: '910000000000',
  whatsappProductMessage: 'Hello NV Lithium OEM, I would like a quote for {product}.',
  whatsappGeneralMessage: 'Hello NV Lithium OEM, I would like a quote for a vehicle battery.',
  email: '',
  address: '',
  hours: '',
  social: { instagram: '', facebook: '', youtube: '', linkedin: '' },
  hero: {
    headline: 'Batteries for electric vehicles',
    lead: 'LiFePO4 and NMC battery packs from 12 V to 96 V for cars, bikes, scooters, e-rickshaws and solar storage, made to your voltage, capacity and size.',
    image: PHOTO.bank,
    imageAlt: 'A bank of yellow LiFePO4 cells joined by aluminium busbars',
  },
  statement: {
    heading: 'Built around the vehicle.',
    text: 'Voltage, current, size and BMS are set by what you ride, not by what is on a shelf.',
  },
  process: {
    heading: 'How a pack is made',
    steps: [
      { title: 'Choose the cells', text: 'LiFePO4 or NMC, picked for the current the vehicle draws and the range it needs.', image: PHOTO.terminal, imageAlt: 'Copper terminals and bolted busbars on LiFePO4 cells' },
      { title: 'Fit the BMS', text: 'A battery management board guards every cell against over-charge, over-discharge, short circuit and heat.', image: PHOTO.bms, imageAlt: 'Two green BMS circuit boards beside a ruler' },
      { title: 'Build it to the vehicle', text: 'The pack is assembled to the tray, the connectors and the controller it will meet.', image: PHOTO.evPack, imageAlt: 'An open EV battery pack with cells, busbars and wiring' },
    ],
  },
  custom: {
    heading: 'Custom battery packs',
    text: 'Tell us the voltage, capacity, peak current and the space in your vehicle. We choose the cells and the BMS and quote a pack that fits.',
    image: PHOTO.evPack,
    imageAlt: 'An open EV battery pack with cells, busbars and wiring',
  },
  closing: {
    image: PHOTO.storage,
    imageAlt: 'Rows of white battery storage containers beside a solar field',
  },
  about: {
    heading: 'About NV Lithium OEM',
    body: 'NV Lithium OEM designs and assembles lithium ion battery packs for electric vehicles and energy storage, as an OEM supplier.\n\nEach pack is built around a choice of cells and a battery management system that suits the vehicle.',
    image: PHOTO.terminal,
    imageAlt: 'Copper and aluminium terminals on LiFePO4 cells',
  },
  showPrices: true,
  branding: { logoHeader: '/logo-header.png', logoOnDark: '/logo-light.png', logoOnLight: '/logo.png', favicon: '/favicon.png' },
  text: {
    quoteLabel: 'Get a quote',
    whatsappLabel: 'Chat on WhatsApp',
    seeAllLabel: 'See all batteries',
    designerHeading: 'Design your pack.',
    designerSub: 'See the cells it takes.',
    rangeHeading: 'Packs for every vehicle',
    popularHeading: 'Popular battery packs',
    faqHeading: 'Questions before you order',
    closeText: 'Tell us the vehicle, voltage and capacity you need and we reply with a price.',
    productsHeading: 'Batteries',
    productsIntro: 'Battery packs for cars, bikes, scooters, e-rickshaws and solar storage. Open one to ask for a price.',
    contactText: 'Tell us the vehicle, voltage and capacity you need. Or reach us directly.',
  },
  // The "Design your pack" section on the home page: choices, cells, the arithmetic and the drawing.
  builder: {
    show: true,
    showVehicle: true,
    showChemistry: true,
    showVoltage: true,
    showCapacity: true,
    chemistries: [
      { id: 'lfp', label: 'LiFePO4', cellV: 3.2, cellAh: 6, cell: '32700 cell of 6 Ah' },
      { id: 'nmc', label: 'NMC', cellV: 3.7, cellAh: 5, cell: '21700 cell of 5 Ah' },
    ],
    vehicles: [
      { id: 'car', label: 'Car', voltage: 96, capacity: 100, chemistry: 'nmc' },
      { id: 'bike', label: 'Motorbike or scooter', voltage: 72, capacity: 30, chemistry: 'nmc' },
      { id: 'ebike', label: 'E-bike', voltage: 48, capacity: 15, chemistry: 'nmc' },
      { id: 'rickshaw', label: 'E-rickshaw', voltage: 48, capacity: 40, chemistry: 'lfp' },
      { id: 'solar', label: 'Solar storage', voltage: 51.2, capacity: 100, chemistry: 'lfp' },
    ],
    defaultVehicle: 'car',
    voltages: [12, 24, 36, 48, 51.2, 60, 72, 96],
    capMin: 5,
    capMax: 200,
    capStep: 5,
    seriesRounding: 'round',
    parallelRounding: 'ceil',
    layout: 'series-across',
    cellShape: 'round',
    cellColor: '',
    cellGap: 3,
    maxCellSize: 36,
    maxDrawn: 3000,
    note: 'Indicative layout with a {cell}. We confirm the final design with you.',
    whatsappMessage: 'Hello {site}, I would like a quote for a {summary}.',
    labels: {
      vehicle: 'Vehicle',
      chemistry: 'Chemistry',
      voltage: 'Voltage',
      capacity: 'Capacity',
      layout: 'Layout',
      packVoltage: 'Voltage',
      packCapacity: 'Capacity',
      energy: 'Energy',
      cells: 'cells',
      quoteButton: 'Get a quote for this pack',
      whatsappButton: 'Send on WhatsApp',
      tooMany: 'Too many cells to draw',
    },
  },
  footerLede: 'OEM lithium ion battery packs for electric cars, bikes, scooters, rickshaws and solar storage.',
  seo: {
    title: 'NV Lithium OEM: lithium ion batteries for electric vehicles',
    description: 'OEM lithium ion battery packs for electric cars, bikes, scooters, e-rickshaws and solar storage, made to your voltage and size.',
  },
};

/** Saved values win; anything missing falls back to the default. Arrays and strings are taken as saved. */
export function withDefaults(saved, base = DEFAULT_SETTINGS) {
  const out = {};
  for (const key of Object.keys(base)) {
    const b = base[key];
    const s = saved?.[key];
    if (b && typeof b === 'object' && !Array.isArray(b)) out[key] = withDefaults(s && typeof s === 'object' ? s : {}, b);
    else out[key] = s === undefined || s === null ? b : s;
  }
  return out;
}
