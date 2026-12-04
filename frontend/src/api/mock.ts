import type { Kind, Product } from '../types'
import type { Api } from './index'

// Meme templates hosted by Imgflip.
const img = (file: string) => `https://i.imgflip.com/${file}`

const kinds: Kind[] = [
  {
    id: 'monkey',
    name: 'Monkey',
    meme: 'funny monkey',
    image: img('2gnnjh.jpg'),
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
    meme: 'funny cat',
    image: img('345v97.jpg'),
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
    meme: 'funny dog',
    image: img('43a45p.png'),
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
    meme: 'funny car',
    image: img('22bdq6.jpg'),
    tagline: 'Parts and pampering',
    currency: { name: 'Octane', one: 'octane', many: 'octane' },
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
]

const deliveries: Record<string, { meme: string; image: string; message: string; eta: string }> = {
  monkey: { meme: 'monkey swinging', image: img('58eyvu.png'), message: 'A monkey will swing by with your items', eta: 'about 3 vines away' },
  cat: { meme: 'cat walking away', image: img('2fm6x.jpg'), message: 'A cat will bring your items, when it feels like it', eta: 'sometime after its nap' },
  dog: { meme: 'dog running fetch', image: img('wxica.jpg'), message: 'A very good dog will fetch your items', eta: 'as fast as four legs can go' },
  car: { meme: 'pickup truck driving', image: img('grr.jpg'), message: 'A pickup truck will haul your items over', eta: '2 traffic lights away' },
}

const p = (kindId: string, name: string, meme: string, image: string, price: number, description: string): Product => ({
  id: `${kindId}-${name.toLowerCase().replace(/\W+/g, '-')}`,
  kindId,
  name,
  meme,
  image: img(image),
  price,
  description,
})

const products: Product[] = [
  p('monkey', 'Climbing Rope', 'monkey climbing rope', '1bij.jpg', 12, 'Extra grippy, tail approved'),
  p('monkey', 'Coconut', 'monkey coconut', '1o00in.jpg', 4, 'For drinking or for throwing'),
  p('monkey', 'Leaf Umbrella', 'monkey in the rain', '2odckz.jpg', 7, 'Rainy season essential'),
  p('monkey', 'Cymbals', 'monkey cymbals toy', '1w7ygt.jpg', 20, 'Annoy the whole troop'),
  p('monkey', 'Flea Comb', 'monkeys grooming', '28j0te.jpg', 5, 'Best shared with a friend'),
  p('monkey', 'Mango Crate', 'monkey eating mango', 'gtj5t.jpg', 15, 'Twelve ripe ones'),

  p('cat', 'Cardboard Box', 'cat in box', '64sz4u.png', 2, 'If it fits, you sits'),
  p('cat', 'Ball of Yarn', 'cat yarn', '1itoun.jpg', 3, 'Hours of unravelling'),
  p('cat', 'Catnip Pouch', 'cat catnip', '21uy0f.jpg', 9, 'The good stuff'),
  p('cat', 'Scratching Post', 'cat scratching post', '2reqtg.png', 14, 'Spare the sofa'),
  p('cat', 'Laser Dot', 'cat laser pointer', '2kbn1e.jpg', 11, 'You will never catch it'),
  p('cat', 'Glass to Knock Over', 'cat knocking glass off table', '1e7ql7.jpg', 6, 'Comes pre-placed on an edge'),

  p('dog', 'Tennis Ball', 'dog tennis ball', '1ur9b0.jpg', 3, 'Slightly pre-slobbered'),
  p('dog', 'Squeaky Toy', 'dog squeaky toy', '1yxkcp.jpg', 6, 'Squeaks forever'),
  p('dog', 'Stick', 'dog carrying big stick', '19vcz0.jpg', 1, 'A really good one'),
  p('dog', 'Frisbee', 'dog catching frisbee', '1h7in3.jpg', 8, 'Flies far, comes back with you'),
  p('dog', 'Comfy Bed', 'dog sleeping in bed', '1nck6k.jpg', 25, 'You will sleep on the floor anyway'),
  p('dog', 'Slipper', 'dog stealing slipper', '23ls.jpg', 5, 'Just the left one'),

  p('car', 'Fresh Tyre', 'tire rolling', '30b1gx.jpg', 30, 'Round and ready'),
  p('car', 'Motor Oil', 'pouring motor oil', '1bgw.jpg', 12, 'Silky smooth 5W-30'),
  p('car', 'Car Wash', 'car wash fail', 'gk5el.jpg', 9, 'Bubbles included'),
  p('car', 'Spare Battery', 'car battery jump start', '3qqcim.png', 22, 'For cold mornings'),
  p('car', 'Wrench Set', 'mechanic wrench', '27qxmb.jpg', 16, 'For your mechanic'),
  p('car', 'Fuzzy Dice', 'fuzzy dice car', '2ybua0.png', 4, 'Hang them with pride'),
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

  async placeOrder({ kindId, items, address }) {
    await wait(600)
    return {
      id: Math.random().toString(36).slice(2, 8).toUpperCase(),
      kindId,
      items,
      address,
      total: items.reduce((sum, item) => sum + item.product.price * item.qty, 0),
      delivery: deliveries[kindId],
    }
  },
}
