export const config = { maxDuration: 30 };

const natureTerms = [
  'nature','landscape','forest','trees','river','waterfall','ocean','sea','lake',
  'mountain','mountains','sky','clouds','sunset','sunrise','rain','rainforest',
  'field','grass','flowers','flower','beach','coast','snow','desert','valley',
  'hills','water','waves','meadow','nature video','scenic'
];
const humanTerms = [
  'people','person','human','humans','man','woman','men','women','boy','girl',
  'child','children','baby','face','portrait','selfie','family','crowd','group',
  'couple','model','worker','farmer','hiker','tourist','traveler','traveller',
  'walking','running','dancing','swimming','diving','person walking','people walking'
];
const sceneQueries = [
  'river landscape nature','green forest trees','mountain landscape nature',
  'ocean waves coastline','waterfall forest nature','sunrise sky clouds',
  'green meadow hills','lake mountain landscape','rain falling nature',
  'sunset nature landscape'
];

function chooseQuery(text, index) {
  const t = String(text || '').toLowerCase();
  const map = [
    [/নদী|জল|পানি|river|water/, 'river landscape nature'],
    [/পাহাড়|পাহাড়|পর্বত|mountain|hill/, 'mountain landscape nature'],
    [/সমুদ্র|সাগর|ঢেউ|sea|ocean|beach/, 'ocean waves coastline'],
    [/বন|জঙ্গল|গাছ|বৃক্ষ|forest|tree/, 'green forest trees'],
    [/বৃষ্টি|বর্ষা|rain/, 'rain falling nature'],
    [/সূর্যোদয়|সূর্যোদয়|ভোর|সকাল|sunrise|morning/, 'sunrise sky clouds'],
    [/সূর্যাস্ত|সন্ধ্যা|গোধূলি|sunset|evening/, 'sunset nature landscape'],
    [/হ্রদ|lake/, 'lake mountain landscape'],
    [/ফুল|বাগান|flower|garden/, 'flowers meadow nature'],
    [/মাঠ|ঘাস|ফসল|field|grass|meadow/, 'green meadow hills'],
    [/বরফ|তুষার|snow/, 'snow mountain landscape'],
    [/মরুভূমি|desert/, 'desert landscape']
  ];
  const found = map.find(([pattern]) => pattern.test(t));
  return found ? found[1] : sceneQueries[index % sceneQueries.length];
}

function containsHumanTag(tags) {
  const words = String(tags || '').toLowerCase().split(/[,;]+/).map(x => x.trim());
  return words.some(tag => humanTerms.some(term => tag === term || tag.includes(term)));
}

function hasNatureTag(tags) {
  const value = String(tags || '').toLowerCase();
  return natureTerms.some(term => value.includes(term));
}

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' });
  try {
    const key = process.env.PIXABAY_API_KEY;
    if (!key) return res.status(503).json({ videoUrl: null, reason: 'PIXABAY_API_KEY is not configured' });
    const { text = '', sceneIndex = 0 } = req.body || {};
    const q = chooseQuery(text, Number.isInteger(sceneIndex) ? sceneIndex : 0);
    const params = new URLSearchParams({
      key, q, category: 'nature', video_type: 'film', safesearch: 'true',
      per_page: '30', min_width: '1280', min_height: '720'
    });
    const response = await fetch('https://pixabay.com/api/videos/?' + params.toString(), { signal: AbortSignal.timeout(9000) });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || 'Pixabay API error ' + response.status);
    const candidates = (data.hits || [])
      .filter(item => !containsHumanTag(item.tags) && hasNatureTag(item.tags))
      .map(item => {
        const options = [item.videos?.large, item.videos?.medium, item.videos?.small]
          .filter(v => v && v.url && v.width >= 1280 && v.height >= 720)
          .sort((a,b) => (b.width*b.height)-(a.width*a.height));
        return { item, file: options[0] };
      })
      .filter(x => x.file);
    if (!candidates.length) return res.status(200).json({ videoUrl: null, query: q, reason: 'No suitable nature-only video found' });
    const selected = candidates[(Number.isInteger(sceneIndex) ? sceneIndex : 0) % candidates.length];
    return res.status(200).json({
      videoUrl: selected.file.url,
      width: selected.file.width,
      height: selected.file.height,
      sourceUrl: selected.item.pageURL,
      credit: 'Video by ' + selected.item.user + ' on Pixabay — ' + selected.item.pageURL,
      query: q,
      tags: selected.item.tags
    });
  } catch (error) {
    return res.status(500).json({ error: error.message || 'Nature video search failed' });
  }
}
