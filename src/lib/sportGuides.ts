import type { PartsGroupId } from '@/lib/partsCatalog';
import type { Sport } from '@/types';

/**
 * Beginner overviews for the Get started pages. Plain general information,
 * not coaching or medical advice. Prices are rough guides: check them
 * before relying on them, and edit this file to change anything.
 */
export interface SportGuide {
  id: Sport;
  name: string;
  summary: string;
  what: string;
  who: string;
  toStart: string[];
  later: { item: string; note: string }[];
  fit: string;
  findClub: { label: string; url: string }[];
  parts?: PartsGroupId;
  /** A YouTube video that allows embedding. `id` is the part after watch?v= */
  video?: { id: string; title: string; by: string };
}

const DISABILITY_SPORT = [
  { label: 'Scottish Disability Sport', url: 'https://scottishdisabilitysport.com/take-part/' },
  { label: 'Disability Sport Wales', url: 'https://www.disabilitysportwales.com/' },
  { label: 'Disability Sport NI', url: 'https://www.dsni.co.uk/' },
];

export const SPORT_GUIDES: SportGuide[] = [
  {
    id: 'basketball',
    name: 'Wheelchair basketball',
    video: { id: '0RWvXzYKoHM', title: 'Paralympic Sports A-Z: Wheelchair basketball', by: 'Paralympic Games' },
    summary: 'A fast five-a-side team game on a standard court.',
    what: 'Five a side on a standard basketball court, with the hoop at the usual height. You push and dribble: after two pushes you need to bounce, pass or shoot.',
    who: 'People with a lower-limb impairment, and in many UK clubs non-disabled players too. For competition each player gets a points rating based on how their impairment affects movement, and the five on court share a points limit.',
    toStart: ['A sports wheelchair (clubs usually lend one)', 'A ball (the club provides it)', 'Comfortable sports clothes'],
    later: [
      { item: 'Your own court chair', note: 'Angled wheels for quick turning and anti-tip wheels at the back. Roughly £1,500 to £5,000 or more new; used chairs cost much less.' },
      { item: 'Straps', note: 'Waist, thigh or feet, fitted to you.' },
      { item: 'Spares', note: 'Tyres, inner tubes and a pump.' },
      { item: 'Gloves', note: 'Optional. Many players go without.' },
    ],
    fit: 'Seat width matters most. Try several chairs at your club before buying.',
    findClub: [{ label: 'British Wheelchair Basketball club finder', url: 'https://britishwheelchairbasketball.co.uk/get-involved/play' }],
    parts: 'court',
  },
  {
    id: 'rugby',
    name: 'Wheelchair rugby',
    video: { id: 'tSzFmlWgVsM', title: 'Paralympic Sports A-Z: Wheelchair Rugby', by: 'Paralympic Games' },
    summary: 'A full-contact, mixed team game played indoors.',
    what: 'Four a side on a basketball court with a ball like a volleyball. You score by carrying it over the goal line. Chairs are allowed to hit each other, and the ball has to be bounced or passed every ten seconds.',
    who: 'The competitive game is for people with impairments affecting both arms and legs, such as some spinal cord injuries, limb differences or neurological conditions. Clubs can tell you whether you are likely to be eligible.',
    toStart: ['A rugby chair (clubs usually lend one)', 'Gloves for grip (ask the club)', 'Comfortable clothes and trainers'],
    later: [
      { item: 'Your own rugby chair', note: 'A reinforced frame with bumpers or wings, built for your playing role. Usually several thousand pounds new.' },
      { item: 'Gloves', note: 'Grippy gloves to handle the ball and push.' },
      { item: 'Straps', note: 'To hold your trunk, hips and legs in place.' },
      { item: 'Spares', note: 'Tyres, inner tubes, and tools for quick wheel changes.' },
    ],
    fit: 'Chair setup depends on your position and classification, so get coaching advice before buying.',
    findClub: [{ label: 'GB Wheelchair Rugby club finder', url: 'https://gbwr.org.uk/find-a-club' }],
    parts: 'court',
  },
  {
    id: 'racing',
    name: 'Wheelchair racing',
    video: { id: '2DcNY6WRZ5c', title: 'Racing Wheelchair Techniques', by: 'Dare2tri' },
    summary: 'Track and road racing in a three-wheeled chair.',
    what: 'Races run from sprints on the track to marathons on the road, in a long, low, three-wheeled chair.',
    who: 'People with a range of impairments, including spinal cord injury, limb loss and cerebral palsy. Athletes are grouped into classes for competition.',
    toStart: ['A racing chair (ask an athletics club about loans)', 'A helmet', 'Close-fitting sports clothes'],
    later: [
      { item: 'Your own racing chair', note: 'Made to your measurements. New custom chairs usually cost £2,000 or more, often a lot more.' },
      { item: 'Racing gloves', note: 'Hard moulded or padded gloves that strike the push-rim.' },
      { item: 'Tyres and grip', note: 'Narrow high-pressure tyres and push-rim grip tape.' },
      { item: 'Indoor roller', note: 'For training when the weather is bad.' },
    ],
    fit: 'A racing chair has to fit closely. Try the sport first and get measured before you order.',
    findClub: [{ label: 'England Athletics', url: 'https://www.englandathletics.org/' }, ...DISABILITY_SPORT],
    parts: 'racing',
  },
  {
    id: 'handcycling',
    name: 'Handcycling',
    video: { id: '1NjjGWcBoxs', title: 'Introduction to the Handcycle', by: 'British Cycling' },
    summary: 'Cycling powered by your arms, for leisure or racing.',
    what: 'A three-wheeled cycle you pedal with hand cranks. People use it for leisure rides, fitness, road races and time trials.',
    who: 'Anyone who cannot use, or prefers not to use, their legs for cycling, provided their arms and shoulders can do the work.',
    toStart: ['A handcycle to try (look for a taster day)', 'A helmet', 'Clothes that will not catch in the cranks'],
    later: [
      { item: 'Your own handcycle', note: 'An attachment that clips to your wheelchair, an upright cycle, or a low recumbent. Roughly £1,500 to £6,000 or more.' },
      { item: 'Lights and a flag', note: 'Low cycles are harder for drivers to see.' },
      { item: 'Gloves', note: 'For grip and comfort on longer rides.' },
      { item: 'Spares', note: 'Tubes, tyre levers, a pump and chain lube.' },
    ],
    fit: 'The type of handcycle depends on your balance, transfers and what you want to do. Try more than one.',
    findClub: [{ label: 'Cycling UK adaptive cycling', url: 'https://www.cyclinguk.org/article/handcycles-inclusive-cycling-guide-disabled-riders' }, ...DISABILITY_SPORT],
    parts: 'handcycle',
  },
  {
    id: 'boccia',
    name: 'Boccia',
    video: { id: 'eYXL_782-Lo', title: 'Paralympic Sports A-Z: Boccia', by: 'Paralympic Games' },
    summary: 'A precision ball game played seated, indoors.',
    what: 'Players throw, roll or kick red and blue balls to get them closest to a white target ball, the jack. It is played one against one, in pairs or in teams.',
    who: 'Recreationally, almost anyone. Paralympic competition is for people with severe impairments affecting movement, and some players use a ramp with an assistant.',
    toStart: ['Nothing of your own: clubs usually supply balls and ramps', 'Comfortable clothes'],
    later: [
      { item: 'Your own set of balls', note: 'Six red, six blue and a jack. Competition sets can be around £280; recreational sets cost less.' },
      { item: 'Ramp', note: 'For players who cannot throw. Specialist ramps can cost £1,000 or more.' },
    ],
    fit: 'Balls come in different softnesses. Try a club set before choosing.',
    findClub: [{ label: 'Boccia England', url: 'https://www.bocciaengland.org.uk/' }, ...DISABILITY_SPORT],
  },
  {
    id: 'tennis',
    name: 'Wheelchair tennis',
    video: { id: 'uKTdxygcat4', title: 'Paralympic Sports A-Z: Wheelchair Tennis', by: 'Paralympic Games' },
    summary: 'Tennis on a normal court, with two bounces allowed.',
    what: 'The court, net and rackets are the same as in standing tennis. The ball may bounce twice, as long as the first bounce is in court. You can play with wheelchair or standing players.',
    who: 'People with a physical impairment. Competition has open and quad divisions.',
    toStart: ['A sports wheelchair (many sessions lend one)', 'A racket (often available to borrow)', 'Comfortable sports clothes'],
    later: [
      { item: 'Your own tennis chair', note: 'Angled wheels and one or two anti-tip wheels for fast turns. Roughly £1,500 to £5,000 or more new.' },
      { item: 'Racket and balls', note: 'A comfortable grip size matters more than price.' },
      { item: 'Gloves or grip tape', note: 'Helpful if you push while holding the racket.' },
    ],
    fit: 'Try chairs at a session before buying, especially the seat width and balance point.',
    findClub: [{ label: 'LTA wheelchair tennis', url: 'https://www.lta.org.uk/play/inclusion-disability/wheelchair-tennis/' }],
    parts: 'court',
  },
  {
    id: 'swimming',
    name: 'Para-swimming',
    video: { id: 'UBwvL9yOgu0', title: 'Paralympic Sport A-Z: Swimming', by: 'Paralympic Games' },
    summary: 'Swimming for fitness or competition, with classes for different impairments.',
    what: 'The same strokes and pools as other swimming. For competition, swimmers are placed in classes according to how their impairment affects each stroke.',
    who: 'Swimmers with physical, visual or intellectual impairments. Many mainstream swimming clubs welcome disabled swimmers.',
    toStart: ['A swimsuit', 'Goggles', 'A swim cap if the pool asks for one'],
    later: [
      { item: 'Training aids', note: 'Pull buoy, kickboard or paddles, as your coach suggests.' },
      { item: 'Classification', note: 'Needed before competing. Ask your club how to apply.' },
    ],
    fit: 'Check the pool has the access you need, such as a hoist or steps, before your first visit.',
    findClub: [
      { label: 'Swim England becoming a para-swimmer', url: 'https://www.swimming.org/sport/becoming-a-para-swimmer' },
      { label: 'Swim Wales para pathway', url: 'https://www.swimwales.org/para-pathway-2/' },
      ...DISABILITY_SPORT.filter((d) => d.label !== 'Disability Sport Wales'),
    ],
  },
];
