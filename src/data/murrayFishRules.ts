export type Jurisdiction = 'NSW_VIC_MURRAY' | 'VIC_TRIBS_LAKES' | 'SA_MURRAY'
export type RuleType =
  | 'SLOT_LIMIT'
  | 'MIN_SIZE'
  | 'NO_MIN_SIZE'
  | 'PROTECTED'
  | 'STRICT_SEASON_SLOT'
  | 'NOXIOUS_PEST'

export type SeasonType = 'cod' | 'trout' | 'crayfish' | null

export interface FishingRule {
  type: RuleType
  description: string
  bagLimit: string
  season: string
  seasonType: SeasonType
  seasonException?: string
}

export interface FishSpecies {
  id: string
  name: string
  alternateNames: string[]
  category: 'Native sportfish' | 'Protected native' | 'Trout' | 'Introduced pest' | 'Crustacean'
  summary: string
  markers: string
  lookalikes?: string
  eatingRating: 'GREAT_EATING' | 'SAFE_WITH_PREP' | 'DO_NOT_KEEP_PROTECTED' | 'NOT_RECOMMENDED'
  eatingAdvice: string
  rules: Record<Jurisdiction, FishingRule>
}

const rule = (
  type: RuleType,
  description: string,
  bagLimit: string,
  season = 'Open year-round',
  seasonType: SeasonType = null,
  seasonException?: string,
): FishingRule => ({ type, description, bagLimit, season, seasonType, seasonException })

export const jurisdictions: Record<Jurisdiction, { label: string; shortLabel: string; description: string }> = {
  NSW_VIC_MURRAY: {
    label: 'NSW / VIC Murray',
    shortLabel: 'Murray channel',
    description: 'Main Murray River channel — NSW DPI rules apply up to the Victorian bank.',
  },
  VIC_TRIBS_LAKES: {
    label: 'VIC Tributaries & Lakes',
    shortLabel: 'VIC tributaries',
    description: 'Goulburn, Campaspe, Ovens, Mitta Mitta, Lake Eildon, Hume and Mulwala.',
  },
  SA_MURRAY: {
    label: 'SA River Murray',
    shortLabel: 'SA River Murray',
    description: 'South Australian stretch from the border to the Lower Lakes — PIRSA rules.',
  },
}

const cod = (bag: string) => rule(
  'SLOT_LIMIT',
  'Slot limit 55–75 cm',
  bag,
  'Closed 1 September – 30 November',
  'cod',
  'Some stocked Victorian lakes have separate rules; check the local water listing before fishing.',
)
const trout = (type: RuleType, size: string) =>
  rule(type, size, '5 per day combined trout', 'River closure June – early September; lakes open year-round', 'trout')
const protectedRule = (description = 'Protected — release immediately') =>
  rule('PROTECTED', description, 'Must not be kept')
const pest = (description: string) => rule('NOXIOUS_PEST', description, 'No size or bag limit')

export const murrayFishRules: FishSpecies[] = [
  {
    id: 'murray_cod',
    name: 'Murray Cod',
    alternateNames: ['Cod', 'Goodoo'],
    category: 'Native sportfish',
    summary: 'A large native predator and one of Australia’s most iconic freshwater fish.',
    markers: 'Broad head, mottled olive-green pattern and a rounded tail.',
    lookalikes: 'Trout Cod: check for a straight head profile, overhanging upper jaw and a dark stripe through the eye.',
    eatingRating: 'GREAT_EATING',
    eatingAdvice: 'Sweet, firm white flesh. Measure carefully and release fish over 75 cm to protect breeding fish. Large predators may contain more mercury; follow current health advice.',
    rules: {
      NSW_VIC_MURRAY: cod('1 per day in the Victorian Murray; 2 per day in NSW inland waters'),
      VIC_TRIBS_LAKES: cod('1 per day in Victorian waters'),
      SA_MURRAY: protectedRule('Protected in the SA River Murray — catch and release only; release immediately.'),
    },
  },
  {
    id: 'golden_perch',
    name: 'Golden Perch',
    alternateNames: ['Yellowbelly', 'Callop'],
    category: 'Native sportfish',
    summary: 'A golden native fish found across rivers, lakes and stocked impoundments.',
    markers: 'Deep golden-yellow body, small mouth and rounded head.',
    eatingRating: 'GREAT_EATING',
    eatingAdvice: 'Bleed and ice immediately. Thick skin and belly fat can taste earthy if not trimmed.',
    rules: {
      NSW_VIC_MURRAY: rule('MIN_SIZE', 'Minimum 30 cm', '5 per day'),
      VIC_TRIBS_LAKES: rule('MIN_SIZE', 'Minimum 30 cm', '5 per day'),
      SA_MURRAY: rule('MIN_SIZE', 'Minimum 33 cm', '5 per day'),
    },
  },
  {
    id: 'silver_perch',
    name: 'Silver Perch',
    alternateNames: ['Burrendong cod'],
    category: 'Protected native',
    summary: 'A threatened native fish; river fish must be returned promptly.',
    markers: 'Silvery deep body, small mouth and a forked tail.',
    lookalikes: 'Juvenile Golden Perch or Murray Cod.',
    eatingRating: 'DO_NOT_KEEP_PROTECTED',
    eatingAdvice: 'Do not keep fish from rivers or streams. Only listed Victorian stocked waters may allow harvest; confirm the local rule first.',
    rules: {
      NSW_VIC_MURRAY: protectedRule('Protected in Murray-Darling rivers; release immediately.'),
      VIC_TRIBS_LAKES: rule('PROTECTED', 'Protected in rivers and streams; 25 cm minimum in specified stocked lakes only', '5 per day in specified stocked waters'),
      SA_MURRAY: protectedRule('Strictly protected — release immediately.'),
    },
  },
  {
    id: 'freshwater_catfish',
    name: 'Freshwater Catfish',
    alternateNames: ['Eel-tailed Catfish'],
    category: 'Protected native',
    summary: 'A native bottom-dweller with whiskers and a distinctive eel-like tail.',
    markers: 'Smooth scaleless skin, barbels around the mouth and a long tapering tail.',
    eatingRating: 'DO_NOT_KEEP_PROTECTED',
    eatingAdvice: 'Do not take. Return it carefully to the water where caught.',
    rules: {
      NSW_VIC_MURRAY: protectedRule('Protected in Murray-Darling riverine waters.'),
      VIC_TRIBS_LAKES: protectedRule('Protected in Victoria and Murray-Darling waters.'),
      SA_MURRAY: protectedRule('Strictly protected — release immediately.'),
    },
  },
  {
    id: 'murray_crayfish',
    name: 'Murray Crayfish',
    alternateNames: ['Murray spiny crayfish'],
    category: 'Crustacean',
    summary: 'A large freshwater crayfish with a restricted season and size window.',
    markers: 'Large spiny crayfish; check carapace length and whether it is carrying eggs.',
    eatingRating: 'GREAT_EATING',
    eatingAdvice: 'Only take where legal, in season and within the slot. Never take berried females.',
    rules: {
      NSW_VIC_MURRAY: rule('STRICT_SEASON_SLOT', 'Carapace 10–12 cm; females carrying eggs or berries must be released', 'Check local daily limit', 'Open 1 June – 31 August in specified Murray sections', 'crayfish'),
      VIC_TRIBS_LAKES: protectedRule('Protected in most Victorian waters; confirm any specific open water listing.'),
      SA_MURRAY: protectedRule('Protected — release immediately.'),
    },
  },
  {
    id: 'trout_cod',
    name: 'Trout Cod',
    alternateNames: ['Blue nose cod'],
    category: 'Protected native',
    summary: 'An endangered native lookalike of Murray Cod. Strictly no take.',
    markers: 'Straight head profile, overhanging upper jaw, dark stripe through eye and speckled pattern.',
    lookalikes: 'Murray Cod. If uncertain, release the fish carefully in the water.',
    eatingRating: 'DO_NOT_KEEP_PROTECTED',
    eatingAdvice: 'Endangered and strictly protected. Do not retain, handle unnecessarily or remove from water.',
    rules: {
      NSW_VIC_MURRAY: protectedRule('Endangered — strictly no take. Release immediately in the water.'),
      VIC_TRIBS_LAKES: protectedRule('Endangered — strictly no take. Release immediately in the water.'),
      SA_MURRAY: protectedRule('Endangered — strictly no take. Release immediately in the water.'),
    },
  },
  {
    id: 'macquarie_perch',
    name: 'Macquarie Perch',
    alternateNames: ['Macca'],
    category: 'Protected native',
    summary: 'An endangered native perch found in selected cool-water rivers and lakes.',
    markers: 'Large white-ringed eye, deep oval body and no teeth on the jaws.',
    eatingRating: 'DO_NOT_KEEP_PROTECTED',
    eatingAdvice: 'Endangered and strictly protected. Release immediately and carefully.',
    rules: {
      NSW_VIC_MURRAY: protectedRule('Endangered — strictly no take. Release immediately.'),
      VIC_TRIBS_LAKES: protectedRule('Endangered — strictly no take. Release immediately.'),
      SA_MURRAY: protectedRule('Endangered — strictly no take. Release immediately.'),
    },
  },
  {
    id: 'river_blackfish',
    name: 'River Blackfish',
    alternateNames: ['Blackfish'],
    category: 'Protected native',
    summary: 'A secretive native fish of cool, flowing streams.',
    markers: 'Elongated dark body, large mouth and rounded tail.',
    eatingRating: 'DO_NOT_KEEP_PROTECTED',
    eatingAdvice: 'Protected across Murray-Darling Basin, South Australia and northern Victorian rivers. Release immediately.',
    rules: {
      NSW_VIC_MURRAY: protectedRule('Protected across the Murray-Darling Basin.'),
      VIC_TRIBS_LAKES: protectedRule('Protected in northern Victorian rivers.'),
      SA_MURRAY: protectedRule('Protected in South Australia.'),
    },
  },
  {
    id: 'brown_trout',
    name: 'Brown Trout',
    alternateNames: ['Brownie'],
    category: 'Trout',
    summary: 'A stocked and wild salmonid common in cooler tributaries and lakes.',
    markers: 'Brown or golden body with dark and red spots, often pale-ringed.',
    eatingRating: 'GREAT_EATING',
    eatingAdvice: 'Clean, flaky pink or white flesh. Keep cold and cook thoroughly.',
    rules: {
      NSW_VIC_MURRAY: trout('NO_MIN_SIZE', 'No minimum size'),
      VIC_TRIBS_LAKES: trout('NO_MIN_SIZE', 'No minimum size'),
      SA_MURRAY: rule('MIN_SIZE', 'Minimum 28 cm', '5 per day combined trout'),
    },
  },
  {
    id: 'rainbow_trout',
    name: 'Rainbow Trout',
    alternateNames: ['Rainbow'],
    category: 'Trout',
    summary: 'A stocked salmonid identified by its colourful lateral stripe.',
    markers: 'Olive back, pink lateral stripe and dark spots across body and tail.',
    eatingRating: 'GREAT_EATING',
    eatingAdvice: 'Best bled and iced right away. Cook thoroughly.',
    rules: {
      NSW_VIC_MURRAY: trout('NO_MIN_SIZE', 'No minimum size'),
      VIC_TRIBS_LAKES: trout('NO_MIN_SIZE', 'No minimum size'),
      SA_MURRAY: rule('MIN_SIZE', 'Minimum 28 cm', '5 per day combined trout'),
    },
  },
  {
    id: 'european_carp',
    name: 'European Carp',
    alternateNames: ['Common carp'],
    category: 'Introduced pest',
    summary: 'An introduced pest fish that must not be returned alive in Victoria or SA.',
    markers: 'Large scales, two pairs of barbels and a deep-bodied shape.',
    eatingRating: 'SAFE_WITH_PREP',
    eatingAdvice: 'May be eaten if caught in cool, clean flowing water, bled promptly and the mud vein is removed. Otherwise dispose of it away from the waterway.',
    rules: {
      NSW_VIC_MURRAY: pest('No size or bag limit. Must not be returned alive in Victoria or SA; humanely dispatch where required.'),
      VIC_TRIBS_LAKES: pest('No size or bag limit. Illegal to return alive; do not use as live bait.'),
      SA_MURRAY: pest('No size or bag limit. Illegal to return alive; humanely dispatch immediately.'),
    },
  },
  {
    id: 'redfin',
    name: 'Redfin',
    alternateNames: ['English Perch', 'European perch'],
    category: 'Introduced pest',
    summary: 'An introduced pest and popular table fish. Never use as live bait.',
    markers: 'Red-orange fins, dark vertical bars and spiny dorsal fin.',
    eatingRating: 'GREAT_EATING',
    eatingAdvice: 'Firm, sweet white fillets. Keep on ice and cook thoroughly.',
    rules: {
      NSW_VIC_MURRAY: pest('No size or bag limit. Declared noxious in Victoria and SA — do not return alive or use as live bait.'),
      VIC_TRIBS_LAKES: pest('No size or bag limit. Do not return alive or use as live bait.'),
      SA_MURRAY: pest('No size or bag limit. Do not return alive or use as live bait.'),
    },
  },
  {
    id: 'goldfish',
    name: 'Goldfish',
    alternateNames: ['Crucian Carp'],
    category: 'Introduced pest',
    summary: 'A widespread introduced fish. Never release it or use it as live bait.',
    markers: 'Usually bronze to gold, with no barbels around the mouth.',
    eatingRating: 'NOT_RECOMMENDED',
    eatingAdvice: 'Bony and not recommended for eating. Dispatch humanely and dispose away from the water.',
    rules: {
      NSW_VIC_MURRAY: pest('No limit. Do not return alive to water.'),
      VIC_TRIBS_LAKES: pest('No limit. Do not return alive to water.'),
      SA_MURRAY: pest('No limit. Do not return alive to water.'),
    },
  },
]

export const speciesById = Object.fromEntries(murrayFishRules.map((fish) => [fish.id, fish])) as Record<string, FishSpecies>

export function getSeasonStatus(
  fish: FishSpecies,
  jurisdiction: Jurisdiction,
  date = new Date(),
  waterType: 'river' | 'listed_lake' = 'river',
) {
  const fishRule = fish.rules[jurisdiction]
  if (!fishRule.seasonType) return { closed: false, label: 'SEASON OPEN' }
  if (jurisdiction === 'VIC_TRIBS_LAKES' && waterType === 'listed_lake') {
    return { closed: false, label: 'SEASON OPEN — LISTED LAKE' }
  }

  const month = date.getMonth()
  const day = date.getDate()
  const codClosed = month >= 9 && month <= 10 || month === 8 && day >= 1
  const troutClosed = month >= 5 && (month <= 7 || month === 8 && day < 7)
  const crayfishClosed = month < 5 || month > 7
  const closed = fishRule.seasonType === 'cod'
    ? codClosed
    : fishRule.seasonType === 'trout'
      ? troutClosed
      : crayfishClosed
  return { closed, label: closed ? 'CLOSED SEASON — RELEASE' : 'SEASON OPEN' }
}
