import type { DeliveryOption, Kind, Product } from '../types'
import type { Api } from './index'

// Photos live in frontend/public/photos. Credits are in CREDITS.md there.
const photo = (name: string) => `/photos/${name}.jpg`

const kinds: Kind[] = [
  {
    id: 'monkey',
    name: 'Monkey',
    iAm: "I'm a monkey",
    plural: 'Monkeys',
    photo: photo('kind-monkey'),
    tagline: 'Swing in, stock up',
    currency: { name: 'Bananas', one: 'banana', many: 'bananas' },
    addressHint: 'Third branch, the big fig tree',
    theme: {
      bg: '#f1f6e4',
      card: '#fbfdf5',
      text: '#22301f',
      muted: '#66755c',
      line: '#c5d6a4',
      accent: '#2f7d4f',
      accentDark: '#25633f',
      onAccent: '#ffffff',
      border: '2px solid',
      radius: '18px',
      font: "ui-rounded, 'Trebuchet MS', system-ui, sans-serif",
    },
  },
  {
    id: 'cat',
    name: 'Cat',
    iAm: "I'm a cat",
    plural: 'Cats',
    photo: photo('kind-cat'),
    tagline: 'Only the finest, obviously',
    currency: { name: 'Fish', one: 'fish', many: 'fish' },
    addressHint: 'The sunny windowsill',
    theme: {
      bg: '#fbf4f7',
      card: '#ffffff',
      text: '#2b1f29',
      muted: '#86707f',
      line: '#e6d3dd',
      accent: '#8a3f6b',
      accentDark: '#6d3054',
      onAccent: '#ffffff',
      border: '1px solid',
      radius: '4px',
      font: "Georgia, 'Times New Roman', serif",
    },
  },
  {
    id: 'dog',
    name: 'Dog',
    iAm: "I'm a dog",
    plural: 'Dogs',
    photo: photo('kind-dog'),
    tagline: 'Everything is the best thing ever',
    currency: { name: 'Bones', one: 'bone', many: 'bones' },
    addressHint: 'Under the kitchen table',
    theme: {
      bg: '#fff5dc',
      card: '#fffdf6',
      text: '#3a2a14',
      muted: '#8a7355',
      line: '#e9b872',
      accent: '#d9641e',
      accentDark: '#b65017',
      onAccent: '#ffffff',
      border: '3px dashed',
      radius: '26px',
      font: "'Comic Sans MS', 'Chalkboard SE', ui-rounded, sans-serif",
    },
  },
  {
    id: 'car',
    name: 'Car',
    iAm: "I'm a car",
    plural: 'Cars',
    photo: photo('kind-car'),
    tagline: 'Parts and pampering',
    currency: { name: 'Mileage', one: 'km', many: 'km', joined: true },
    addressHint: 'Garage 4, left bay',
    theme: {
      bg: '#eceff2',
      card: '#ffffff',
      text: '#1b1f24',
      muted: '#5f6975',
      line: '#aeb7c1',
      accent: '#f2b90c',
      accentDark: '#d4a108',
      onAccent: '#1b1f24',
      border: '2px solid',
      radius: '2px',
      font: "ui-monospace, 'SF Mono', Menlo, monospace",
    },
  },
  {
    id: 'hercules',
    name: 'Hercules',
    iAm: "I'm Hercules",
    plural: 'Heroes',
    photo: photo('kind-hercules'),
    tagline: 'From zero to hero',
    currency: { name: 'Drachmas', one: 'drachma', many: 'drachmas' },
    addressHint: 'Top of Mount Olympus, ask for Dad',
    theme: {
      bg: '#f4f1e8',
      card: '#fffdf7',
      text: '#1d2540',
      muted: '#6b7088',
      line: '#d4b25a',
      accent: '#2456a6',
      accentDark: '#1b4283',
      onAccent: '#ffffff',
      border: '3px double',
      radius: '0px',
      font: "'Palatino Linotype', Palatino, 'Book Antiqua', Georgia, serif",
    },
  },
]

type Courier = { photo: string; options: (DeliveryOption & { message: string })[] }

const couriers: Record<string, Courier> = {
  monkey: {
    photo: photo('del-monkey'),
    options: [
      { id: 'standard', name: 'Branch by branch', description: 'A monkey takes the scenic route', fee: 2, eta: 'about 3 vines away', fast: false, message: 'A monkey will swing by with your items' },
      { id: 'fast', name: 'Vine express', description: 'No snack breaks, promise', fee: 6, eta: 'one big swing away', fast: true, message: 'A monkey is swinging over at full speed' },
    ],
  },
  cat: {
    photo: photo('del-cat'),
    options: [
      { id: 'standard', name: 'Whenever', description: 'A cat brings it when it feels like it', fee: 1, eta: 'sometime after its nap', fast: false, message: 'A cat will bring your items, eventually' },
      { id: 'fast', name: '3am zoomies', description: 'Unreasonably fast, slightly chaotic', fee: 5, eta: 'already knocking things over nearby', fast: true, message: 'A cat is zooming over with your items' },
    ],
  },
  dog: {
    photo: photo('del-dog'),
    options: [
      { id: 'standard', name: 'Walkies', description: 'A good dog, stopping to sniff things', fee: 1, eta: 'a few lamp posts away', fast: false, message: 'A very good dog will bring your items' },
      { id: 'fast', name: 'Fetch mode', description: 'Someone said the word "ball"', fee: 4, eta: 'as fast as four legs can go', fast: true, message: 'A very good dog is sprinting over with your items' },
    ],
  },
  car: {
    photo: photo('del-car'),
    options: [
      { id: 'standard', name: 'Sunday drive', description: 'A pickup truck, obeying every speed limit', fee: 3, eta: '2 traffic lights away', fast: false, message: 'A pickup truck will haul your items over' },
      { id: 'fast', name: 'Pedal to the metal', description: 'Takes the motorway, skips the queue', fee: 9, eta: 'just around the corner', fast: true, message: 'A pickup truck is racing over with your items' },
    ],
  },
  hercules: {
    photo: photo('del-hercules'),
    options: [
      { id: 'standard', name: 'Chariot', description: 'A sturdy chariot, mind the potholes', fee: 3, eta: 'two city-states away', fast: false, message: 'A chariot will bring your items' },
      { id: 'fast', name: 'Pegasus air', description: 'Winged horse, straight over the traffic', fee: 10, eta: 'one flap of the wings away', fast: true, message: 'A winged horse is flying over with your items' },
    ],
  },
}

const p = (kindId: string, name: string, photoName: string, price: number, description: string): Product => ({
  id: `${kindId}-${name.toLowerCase().replace(/\W+/g, '-')}`,
  kindId,
  name,
  photo: photo(photoName),
  price,
  description,
})

const products: Product[] = [
  p('monkey', 'Climbing Rope', 'monkey-rope', 12, 'Extra grippy, tail approved'),
  p('monkey', 'Coconut', 'monkey-coconut', 4, 'For drinking or for throwing'),
  p('monkey', 'Leaf Umbrella', 'monkey-leaf', 7, 'Rainy season essential'),
  p('monkey', 'Cymbals', 'monkey-cymbals', 20, 'Annoy the whole troop'),
  p('monkey', 'Flea Comb', 'monkey-comb', 5, 'Best shared with a friend'),
  p('monkey', 'Mango Crate', 'monkey-mango', 15, 'Twelve ripe ones'),

  p('cat', 'Cardboard Box', 'cat-box', 2, 'If it fits, you sits'),
  p('cat', 'Ball of Yarn', 'cat-yarn', 3, 'Hours of unravelling'),
  p('cat', 'Catnip Pouch', 'cat-catnip', 9, 'The good stuff'),
  p('cat', 'Scratching Post', 'cat-post', 14, 'Spare the sofa'),
  p('cat', 'Laser Dot', 'cat-laser', 11, 'You will never catch it'),
  p('cat', 'Glass to Knock Over', 'cat-glass', 6, 'Comes pre-placed on an edge'),

  p('dog', 'Tennis Ball', 'dog-ball', 3, 'Slightly pre-slobbered'),
  p('dog', 'Squeaky Toy', 'dog-toy', 6, 'Squeaks forever'),
  p('dog', 'Stick', 'dog-stick', 1, 'A really good one'),
  p('dog', 'Frisbee', 'dog-frisbee', 8, 'Flies far, comes back with you'),
  p('dog', 'Comfy Bed', 'dog-bed', 25, 'You will sleep on the floor anyway'),
  p('dog', 'Slipper', 'dog-slipper', 5, 'Just the left one'),

  p('car', 'Fresh Tyre', 'car-tyre', 30, 'Round and ready'),
  p('car', 'Motor Oil', 'car-oil', 12, 'Silky smooth 5W-30'),
  p('car', 'Car Wash', 'car-wash', 9, 'Bubbles included'),
  p('car', 'Spare Battery', 'car-battery', 22, 'For cold mornings'),
  p('car', 'Wrench Set', 'car-wrench', 16, 'For your mechanic'),
  p('car', 'Fuzzy Dice', 'car-dice', 4, 'Hang them with pride'),

  p('hercules', 'Hero Sandals', 'hercules-sandals', 18, 'For going the distance'),
  p('hercules', 'Training Weights', 'hercules-weights', 25, 'Trainer with hooves not included'),
  p('hercules', 'Flexing Oil', 'hercules-oil', 8, 'Extra virgin, extra shiny'),
  p('hercules', 'Lion Skin Cloak', 'hercules-lion', 40, 'The lion had it coming'),
  p('hercules', 'Fan Vase', 'hercules-vase', 30, 'Your greatest hits, painted on pottery'),
  p('hercules', 'Thunderbolt', 'hercules-bolt', 60, 'A little gift from Dad'),
]

const wait = (ms = 250) => new Promise((resolve) => setTimeout(resolve, ms))

export const mockApi: Api = {
  async getKinds() {
    await wait()
    return kinds
  },

  async getProducts(kindId) {
    await wait()
    return products.filter((product) => product.kindId === kindId)
  },

  async getDeliveryOptions(kindId) {
    await wait()
    return couriers[kindId].options
  },

  async placeOrder({ kindId, items, address, deliveryId }) {
    await wait(600)
    const courier = couriers[kindId]
    const option = courier.options.find((o) => o.id === deliveryId) ?? courier.options[0]
    const subtotal = items.reduce((sum, item) => sum + item.product.price * item.qty, 0)
    return {
      id: Math.random().toString(36).slice(2, 8).toUpperCase(),
      kindId,
      items,
      address,
      subtotal,
      deliveryFee: option.fee,
      total: subtotal + option.fee,
      delivery: { name: option.name, fast: option.fast, photo: courier.photo, message: option.message, eta: option.eta },
    }
  },
}
