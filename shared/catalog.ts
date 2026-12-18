import type { Background, Design, DesignState, Settings } from './types'

export const BACKGROUNDS: Background[] = [
  { id: 'blush', name: 'Blush pink', kind: 'color', color: '#f6d3dc' },
  { id: 'white', name: 'Clean white', kind: 'color', color: '#fbfaf6' },
  { id: 'sky', name: 'Sky blue', kind: 'color', color: '#d6e8f6' },
  { id: 'mint', name: 'Mint', kind: 'color', color: '#d6efe1' },
  { id: 'lilac', name: 'Lilac', kind: 'color', color: '#e4dcf3' },
  { id: 'cream', name: 'Cream', kind: 'color', color: '#f3e7d0' },
  { id: 'wood', name: 'Wooden wall', kind: 'pattern', color: '#9a6a45' },
  { id: 'hearts', name: 'Little hearts', kind: 'pattern', color: '#f8dbe3' },
  { id: 'dots', name: 'Polka dots', kind: 'pattern', color: '#fdf1f4' },
  { id: 'stars', name: 'Night stars', kind: 'pattern', color: '#1f2a4d' },
  { id: 'grid', name: 'Notebook grid', kind: 'pattern', color: '#f4f6ef' },
  { id: 'chalk', name: 'Chalkboard', kind: 'pattern', color: '#2f4f3e' },
  { id: 'peach', name: 'Peach', kind: 'color', color: '#f8d7bd' },
]

export const ACCENTS = ['#e0457b', '#d7263d', '#2b2d42', '#7a4a2a', '#2a9d8f', '#6d5bd0', '#f08a24', '#1d6fb8']

export const SIZES = {
  round: { label: 'Round canvas', short: 'Round', dims: '4.7 inch circle', mmW: 119, mmH: 119, grid: 0 },
  '8x8': { label: '8 × 8 inch frame', short: '8×8', dims: '8 × 8 inch', mmW: 203, mmH: 203, grid: 9 },
  a4: { label: 'A4 frame', short: 'A4', dims: '8.3 × 11.7 inch', mmW: 210, mmH: 297, grid: 12 },
  a3: { label: 'A3 frame', short: 'A3', dims: '11.7 × 16.5 inch', mmW: 297, mmH: 420, grid: 15 },
} as const

export const DEFAULT_SETTINGS: Settings = {
  // Sample prices: 690 and 1,680 come from your current products; A4 and A3 are placeholders to set in Admin > Settings.
  sizePrices: { round: 690, '8x8': 1680, a4: 2490, a3: 3490 },
  addons: [
    { id: 'wrap', name: 'Gift wrap with card', price: 120, desc: 'Ready to hand over' },
    { id: 'led', name: 'Warm LED lights', price: 350, desc: 'Glows at night' },
    { id: 'express', name: 'Express crafting', price: 250, desc: 'Ships 2 days sooner' },
    { id: 'round', name: 'Add a Round Canvas', price: 690, desc: 'A second mini gift' },
  ],
  whatsapp: '8801700000000',
  dailyCapacity: 12,
  craftDays: 5,
  advance: 300,
  delivery: { dhaka: 80, outside: 130 },
  // Placeholder numbers: set your real bKash and Nagad numbers in Admin > Settings.
  payNumbers: { bkash: '01700000000', nagad: '01700000000' },
  payType: 'send-money',
}

// Categories the customer browses. Each design can be in several.
export const CATEGORY_GROUPS: { title: string; items: { id: string; name: string; icon: string }[] }[] = [
  {
    title: 'Occasions',
    items: [
      { id: 'birthday-her', name: 'Birthday for her', icon: 'cake' },
      { id: 'birthday-him', name: 'Birthday for him', icon: 'balloons' },
      { id: 'anniversary', name: 'Anniversary', icon: 'hearts' },
      { id: 'wedding', name: 'Newlyweds', icon: 'ring' },
      { id: 'baby', name: 'New baby', icon: 'pram' },
      { id: 'farewell', name: 'Farewell & team', icon: 'trophy' },
      { id: 'graduation', name: 'Graduation', icon: 'gradcap' },
    ],
  },
  {
    title: 'Special person',
    items: [
      { id: 'love', name: 'GF / BF / Spouse', icon: 'heart' },
      { id: 'friends', name: 'Friends & Besties', icon: 'star' },
      { id: 'mother', name: 'Mom', icon: 'bouquet' },
      { id: 'father', name: 'Dad', icon: 'cricket' },
      { id: 'grandparents', name: 'Dadu & Dadi', icon: 'tea' },
      { id: 'teacher', name: 'Teacher', icon: 'books' },
      { id: 'pet', name: 'Pet', icon: 'paw' },
    ],
  },
  {
    title: 'Festivals',
    items: [
      { id: 'eid', name: 'Eid', icon: 'moon' },
      { id: 'christmas', name: 'Christmas', icon: 'xmas' },
      { id: 'newyear', name: 'New Year', icon: 'star' },
      { id: 'valentine', name: "Valentine's", icon: 'rose' },
    ],
  },
  {
    title: 'Passion & profession',
    items: [
      { id: 'profession', name: 'Profession', icon: 'stethoscope' },
      { id: 'travel', name: 'Travel', icon: 'plane' },
      { id: 'sports', name: 'Sports', icon: 'football' },
      { id: 'corporate', name: 'Corporate', icon: 'laptop' },
    ],
  },
]
export const ALL_CATEGORIES = CATEGORY_GROUPS.flatMap((g) => g.items)

const base = (o: Partial<DesignState>): DesignState => ({
  size: '8x8',
  bg: 'blush',
  accent: '#e0457b',
  title: 'Happy Birthday',
  subtitle: 'Nusrat',
  day: '22',
  month: 'MAR',
  books: ['Nusrat', 'Dreams', '2026'],
  note: 'You make every day brighter',
  elements: { top: 'heart', shelf: 'trophy', plant: 'plant', accent: 'bow' },
  photos: {},
  ...o,
})

const d = (
  id: string,
  name: string,
  tagline: string,
  categories: string[],
  photos: string[],
  made: number,
  defaults: Partial<DesignState>,
  extra: Partial<Design> = {},
): Design => ({
  id,
  name,
  tagline,
  product: defaults.size === 'round' ? 'round' : 'capsule',
  categories,
  photos: photos.map((p) => `designs/${p}.jpg`),
  status: 'published',
  made,
  defaults: base(defaults),
  ...extra,
})

// "made" counts are placeholders until real order numbers come in.
export const SEED_DESIGNS: Design[] = [
  d('bday-her', 'Birthday Bloom', 'A pink memory wall for her big day', ['birthday-her', 'love', 'friends'], ['bday-her', 'bday-her-2'], 0, {}),
  d('bday-him', 'Birthday Classic', 'Warm wood tones for his birthday', ['birthday-him', 'love', 'friends'], ['bday-him', 'bday-him-2'], 0, {
    bg: 'wood', accent: '#7a4a2a', subtitle: 'Arif', books: ['Arif', 'Legend', '1996'], note: 'Cheers to another great year', elements: { top: 'clock', shelf: 'trophy', plant: 'camera', accent: 'star' },
  }),
  d('sweet-16', 'Sweet Sixteen', 'Her 16th, in her favourite photos', ['birthday-her'], ['sweet-16'], 0, {
    title: 'Happy 16th', subtitle: 'Mahi', books: ['Mahi', 'Sweet 16', 'Dreams'], elements: { top: 'heart', shelf: 'trophy', plant: 'camera', accent: 'bow' },
  }),
  d('anniversary', 'Our Anniversary', 'Every year of your love story on one wall', ['anniversary', 'love', 'valentine'], ['anniversary', 'anniversary-2'], 0, {
    bg: 'white', accent: '#d7263d', title: 'Happy Anniversary', subtitle: 'Rafi & Tania', books: ['Rafi', 'Tania', 'Forever'], note: 'Still my favourite person', elements: { top: 'hearts', shelf: 'ring', plant: 'bouquet', accent: 'bow' },
  }),
  d('story-of-us', 'Story of Us', 'A sweet couple capsule', ['wedding', 'love', 'valentine', 'anniversary'], ['story-of-us'], 0, {
    bg: 'white', accent: '#7a4a2a', title: 'Story of Us', subtitle: 'Since 2019', books: ['Us', 'Love', 'Always'], elements: { top: 'heart', shelf: 'trophy', plant: 'plant', accent: 'bow' },
  }),
  d('bestie', 'B.E.S.T.I.E', 'For the friend who is family', ['friends', 'birthday-her'], ['bestie', 'bestie-2'], 0, {
    bg: 'hearts', accent: '#2b2d42', title: 'B.E.S.T.I.E', subtitle: 'Sinha & Shuchi', books: ['Sinha', 'Shuchi', 'Besties'], note: 'Partners in crime forever', elements: { top: 'heart', shelf: 'trophy', plant: 'bouquet', accent: 'bow' },
  }),
  d('friends', 'F.R.I.E.N.D.S', 'Your whole squad, until you meet again', ['friends', 'farewell', 'graduation'], ['friends', 'friends-2', 'farewell'], 0, {
    bg: 'sky', accent: '#2b2d42', title: 'F.R.I.E.N.D.S', subtitle: 'Batch of 2026', books: ['Memories', 'Squad', '2026'], note: 'Until we meet again', elements: { top: 'heart', shelf: 'trophy', plant: 'scooter', accent: 'star' },
  }),
  d('team', 'T.E.A.M', 'Farewell or thank-you gift for colleagues', ['farewell', 'corporate'], ['team', 'team-2'], 0, {
    bg: 'white', accent: '#2b2d42', title: 'T.E.A.M', subtitle: 'Best of luck, Sabbir!', books: ['Team', 'Goals', '2026'], note: 'Wishing you the very best', elements: { top: 'star', shelf: 'trophy', plant: 'laptop', accent: 'bow' },
  }),
  d('corporate', 'Best of Luck', 'Corporate farewell with your company logo', ['corporate', 'farewell', 'profession'], ['corporate', 'corporate-2'], 0, {
    bg: 'white', accent: '#1d6fb8', title: 'Best of Luck', subtitle: 'On your next adventure', books: ['Career', 'Success', 'Team'], note: 'Thank you for everything', elements: { top: 'heart', shelf: 'trophy', plant: 'books', accent: 'star' },
  }),
  d('new-baby', 'Welcome Baby', 'Baby’s first days, kept forever', ['baby'], ['new-baby', 'new-baby-2'], 0, {
    bg: 'lilac', accent: '#e0457b', title: 'Welcome Baby', subtitle: 'Mahnoor Zuhan', day: '22', month: 'JAN', books: ['Mahnoor', 'Little', 'Princess'], note: 'Our little miracle', elements: { top: 'heart', shelf: 'pram', plant: 'balloons', accent: 'bow' },
  }),
  d('teacher-round', 'Thank You, Teacher', 'Mini round canvas for Teachers’ Day', ['teacher'], ['teacher-round'], 0, {
    size: 'round', bg: 'peach', accent: '#2f4f3e', title: 'Thank You, Teacher!', subtitle: 'Great teachers inspire', books: ['Wisdom', 'Kindness', 'Patience'], note: 'Thank you for believing in me', elements: { top: 'heart', shelf: 'bouquet', plant: 'star', accent: 'bow' },
  }),
  d('father-round', 'Super Dad Mini', 'Round canvas with one photo and a wish', ['father'], ['father-round'], 0, {
    size: 'round', bg: 'peach', accent: '#7a4a2a', title: "Happy Father's Day", subtitle: 'To my hero', books: ['Hero', 'Dad', 'Love'], note: 'You are my first hero', elements: { top: 'heart', shelf: 'bouquet', plant: 'crown', accent: 'bow' },
  }),
  d('teachers-day', 'Teachers’ Day Classroom', 'A classroom scene for a favourite teacher', ['teacher', 'profession'], ['teachers-day', 'teachers-day-2'], 0, {
    size: 'a4', bg: 'grid', accent: '#2f4f3e', title: "Happy Teachers' Day", subtitle: 'Thank you, Ma’am', books: ['Science', 'Wisdom', 'Kindness'], note: 'Good teachers change the world', elements: { top: 'clock', shelf: 'globe', plant: 'books', accent: 'star' },
  }),
  d('dad-cricket', 'Cricket Dad', 'For the dad who lives for cricket', ['father', 'sports', 'birthday-him'], ['dad-cricket', 'dad-strong'], 0, {
    bg: 'grid', accent: '#2a9d8f', title: 'Strong Dad', subtitle: 'Our Captain', books: ['Strong', 'Honest', 'Loving'], note: 'Best dad ever', elements: { top: 'clock', shelf: 'cricket', plant: 'tea', accent: 'trophy' },
  }),
  d('mom-daughter', 'Mom & Me', 'For the woman who made you', ['mother', 'birthday-her'], ['mom-daughter'], 0, {
    bg: 'cream', accent: '#e0457b', title: 'Happy Birthday Ammu', subtitle: 'Love, your daughter', books: ['Ammu', 'Love', 'Home'], note: 'Some love just grows deeper', elements: { top: 'heart', shelf: 'trophy', plant: 'bouquet', accent: 'bow' },
  }),
  d('travel', 'Wanderlust', 'Trips and adventures in one frame', ['travel', 'friends', 'love'], ['travel'], 0, {
    bg: 'white', accent: '#1d6fb8', title: 'Some Trips Never End', subtitle: 'Different horizons', books: ['Sajek', 'Cox’s Bazar', 'Nepal'], note: 'Collect moments, not things', elements: { top: 'clock', shelf: 'globe', plant: 'plane', accent: 'camera' },
  }),
  // New concept designs, shown with a live preview until the first one is crafted and photographed.
  d('eid', 'Eid Mubarak Family', 'Family photos for Eid salami season', ['eid'], [], 0, {
    bg: 'stars', accent: '#2a9d8f', title: 'Eid Mubarak', subtitle: 'The Rahman family', books: ['Family', 'Blessings', 'Eid'], note: 'May joy fill your home', elements: { top: 'moon', shelf: 'lantern', plant: 'gift', accent: 'star' },
  }, { isNew: true }),
  d('dadu-dadi', 'Our Dadu & Dadi', 'Grandparents and every generation after', ['grandparents'], [], 0, {
    bg: 'cream', accent: '#7a4a2a', title: 'Our Dadu & Dadi', subtitle: 'The roots of our family', books: ['Dadu', 'Dadi', 'Family'], note: 'Our first home is your heart', elements: { top: 'clock', shelf: 'tea', plant: 'plant', accent: 'heart' },
  }, { isNew: true }),
  d('for-my-love', 'For My Love', 'A Valentine’s capsule for GF, BF or spouse', ['love', 'valentine'], [], 0, {
    bg: 'hearts', accent: '#d7263d', title: 'Forever Yours', subtitle: 'Happy Valentine’s Day', day: '14', month: 'FEB', books: ['You', 'Me', 'Us'], note: 'You are my favourite place', elements: { top: 'hearts', shelf: 'rose', plant: 'bouquet', accent: 'bow' },
  }, { isNew: true }),
  d('pawfect', 'Pawfect Friend', 'For the furry member of the family', ['pet'], [], 0, {
    bg: 'mint', accent: '#7a4a2a', title: 'Pawfect Friend', subtitle: 'Mishti, 3 years', books: ['Mishti', 'Naps', 'Treats'], note: 'Who rescued who?', elements: { top: 'paw', shelf: 'football', plant: 'plant', accent: 'heart' },
  }, { isNew: true }),
  d('christmas', 'Merry Christmas', 'Family memories for the festive season', ['christmas'], [], 0, {
    bg: 'white', accent: '#d7263d', title: 'Merry Christmas', subtitle: 'The Gomes family', day: '25', month: 'DEC', books: ['Joy', 'Family', 'Peace'], note: 'Home for the holidays', elements: { top: 'star', shelf: 'xmas', plant: 'gift', accent: 'bow' },
  }, { isNew: true }),
  d('new-year', 'Hello 2027', 'The best moments of your year', ['newyear', 'friends'], [], 0, {
    bg: 'stars', accent: '#f08a24', title: 'Hello 2027', subtitle: 'Our best year yet', day: '01', month: 'JAN', books: ['2026', 'Memories', 'Next'], note: 'New year, same us', elements: { top: 'star', shelf: 'trophy', plant: 'balloons', accent: 'star' },
  }, { isNew: true }),
  d('doctor', 'Dr. Proud', 'For a new doctor or a favourite one', ['profession', 'graduation'], [], 0, {
    bg: 'sky', accent: '#1d6fb8', title: 'Congratulations, Doctor', subtitle: 'Dr. Ayesha Karim', books: ['Anatomy', 'MBBS', 'Care'], note: 'Healing hands, kind heart', elements: { top: 'clock', shelf: 'stethoscope', plant: 'plant', accent: 'gradcap' },
  }, { isNew: true }),
  d('graduate', 'Convocation Day', 'Caps in the air, memories on the wall', ['graduation', 'friends'], [], 0, {
    bg: 'white', accent: '#2b2d42', title: 'Class of 2026', subtitle: 'BBA, Dhaka University', books: ['Exams', 'Friends', 'Degree'], note: 'We made it!', elements: { top: 'star', shelf: 'gradcap', plant: 'books', accent: 'trophy' },
  }, { isNew: true }),
]
