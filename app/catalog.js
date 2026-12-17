// KATALOG PRODUKTÓW
// Żeby dodać nowy produkt: skopiuj jeden blok { ... }, zmień dane i nadaj NOWE unikalne id.
// photo = nazwa pliku z folderu utils (np. 'kubek.jpg'). Zostaw '' jeśli ma być tylko emoji.
// Po zmianach zrestartuj serwer (Ctrl+C, node server.js).

module.exports = [
  {
    id: 'p1',
    name: 'Cloud Mug Set',
    emoji: '☕',
    category: 'Home',
    price: 28,
    stock: 24,
    rating: 4.8,
    tag: 'New',
    description: 'Four stoneware mugs with a soft matte glaze. Dishwasher safe.',
    photo: 'cloud-mug-set.jpg'
  },
  {
    id: 'p2',
    name: 'Halo Desk Lamp',
    emoji: '💡',
    category: 'Home',
    price: 64,
    stock: 12,
    rating: 4.6,
    tag: '',
    description: 'Dimmable LED lamp with a warm-to-cool dial and a weighted base.',
    photo: 'halo-desk-lamp.jpg'
  },
  {
    id: 'p3',
    name: 'Pulse Earbuds',
    emoji: '🎧',
    category: 'Tech',
    price: 89,
    stock: 30,
    rating: 4.5,
    tag: 'Popular',
    description: 'Wireless earbuds with noise cancelling and 28 hours of battery with the case.',
    photo: 'pulse-earbuds.jpg'
  },
  {
    id: 'p4',
    name: 'Orbit Watch',
    emoji: '⌚',
    category: 'Tech',
    price: 149,
    stock: 0,
    rating: 4.4,
    tag: '',
    description: 'Tracks sleep, steps and workouts. Seven-day battery life.',
    photo: 'orbit-watch.jpg'
  },
  {
    id: 'p5',
    name: 'Drift Tote',
    emoji: '👜',
    category: 'Style',
    price: 52,
    stock: 18,
    rating: 4.7,
    tag: 'New',
    description: 'Water-resistant canvas tote with an inside zip pocket.',
    photo: 'drift-tote.jpg'
  },
  {
    id: 'p6',
    name: 'Field Sneakers',
    emoji: '👟',
    category: 'Style',
    price: 98,
    stock: 15,
    rating: 4.9,
    tag: '',
    description: 'Lightweight everyday sneakers with a recycled mesh upper.',
    photo: 'field-sneakers.jpg'
  },
  {
    id: 'p7',
    name: 'Trail Bottle',
    emoji: '🧴',
    category: 'Outdoors',
    price: 32,
    stock: 40,
    rating: 4.6,
    tag: '',
    description: 'Insulated steel bottle. Keeps drinks cold for 24 hours or hot for 12.',
    photo: 'trail-bottle.jpg'
  },
  {
    id: 'p8',
    name: 'Summit Pack',
    emoji: '🎒',
    category: 'Outdoors',
    price: 120,
    stock: 3,
    rating: 4.8,
    tag: 'Popular',
    description: 'A 28-litre daypack with a padded laptop sleeve and a rain cover.',
    photo: 'summit-pack.jpg'
  },
    {
    id: 'p9',
    name: 'Ember Candle',
    emoji: '🕯️',
    category: 'Home',
    price: 22,
    stock: 35,
    rating: 4.7,
    tag: 'New',
    description: 'Soy wax candle with notes of cedar and amber. Burns for 45 hours.',
    photo: 'ember-candle.jpg'
  },
  {
    id: 'p10',
    name: 'Woven Throw Blanket',
    emoji: '🛋️',
    category: 'Home',
    price: 58,
    stock: 14,
    rating: 4.8,
    tag: '',
    description: 'Soft cotton throw with a chunky weave. Machine washable.',
    photo: 'woven-throw-blanket.jpg'
  },
  {
    id: 'p11',
    name: 'Terra Plant Pot',
    emoji: '🪴',
    category: 'Home',
    price: 19,
    stock: 50,
    rating: 4.5,
    tag: '',
    description: 'Hand-finished terracotta pot with a drainage hole and saucer.',
    photo: 'terra-plant-pot.jpg'
  },
  {
    id: 'p12',
    name: 'Volt Power Bank',
    emoji: '🔋',
    category: 'Tech',
    price: 45,
    stock: 28,
    rating: 4.6,
    tag: 'Popular',
    description: '20,000 mAh power bank with fast charging and two USB-C ports.',
    photo: 'volt-power-bank.jpg'
  },
  {
    id: 'p13',
    name: 'Beam Speaker',
    emoji: '🔊',
    category: 'Tech',
    price: 79,
    stock: 20,
    rating: 4.4,
    tag: '',
    description: 'Portable Bluetooth speaker with deep bass and 16 hours of playtime.',
    photo: 'beam-speaker.jpg'
  },
  {
    id: 'p14',
    name: 'Click Keyboard',
    emoji: '⌨️',
    category: 'Tech',
    price: 110,
    stock: 9,
    rating: 4.9,
    tag: 'New',
    description: 'Compact mechanical keyboard with hot-swappable switches.',
    photo: 'click-keyboard.jpg'
  },
  {
    id: 'p15',
    name: 'Aviator Sunglasses',
    emoji: '🕶️',
    category: 'Style',
    price: 68,
    stock: 22,
    rating: 4.5,
    tag: '',
    description: 'Polarized lenses with a lightweight metal frame and UV400 protection.',
    photo: 'aviator-sunglasses.jpg'
  },
  {
    id: 'p16',
    name: 'Nomad Cap',
    emoji: '🧢',
    category: 'Style',
    price: 26,
    stock: 45,
    rating: 4.3,
    tag: '',
    description: 'Cotton twill cap with an adjustable strap and embroidered logo.',
    photo: 'nomad-cap.jpg'
  },
  {
    id: 'p17',
    name: 'Cedar Wallet',
    emoji: '👛',
    category: 'Style',
    price: 39,
    stock: 0,
    rating: 4.6,
    tag: '',
    description: 'Slim leather wallet with six card slots and a coin pocket.',
    photo: 'cedar-wallet.jpg'
  },
  {
    id: 'p18',
    name: 'Ridge Tent',
    emoji: '⛺',
    category: 'Outdoors',
    price: 189,
    stock: 6,
    rating: 4.8,
    tag: 'Popular',
    description: 'Two-person lightweight tent with a waterproof fly. Sets up in 5 minutes.',
    photo: 'ridge-tent.jpg'
  },
  {
    id: 'p19',
    name: 'Cove Hammock',
    emoji: '🏕️',
    category: 'Outdoors',
    price: 49,
    stock: 17,
    rating: 4.7,
    tag: '',
    description: 'Ultralight nylon hammock with tree straps included. Holds up to 200 kg.',
    photo: 'cove-hammock.jpg'
  },
  {
    id: 'p20',
    name: 'Lumen Wall Clock',
    emoji: '🕰️',
    category: 'Home',
    price: 34,
    stock: 21,
    rating: 4.6,
    tag: 'New',
    description: 'Minimalist silent wall clock with a matte frame and clear dial.',
    photo: 'lumen-wall-clock.jpg'
  }

  // Nowy produkt dopisz tutaj (pamiętaj o przecinku po poprzednim bloku):
  // {
  //   id: 'p9',
  //   name: 'Nazwa',
  //   emoji: '📦',
  //   category: 'Home',
  //   price: 10,
  //   stock: 5,
  //   rating: 0,
  //   tag: '',
  //   description: 'Opis',
  //   photo: 'nazwa-pliku.jpg'
  // }
];