export const config = { maxDuration: 30 };

// Match each stock clip to the actual narration. Human scenes are allowed.
function chooseQuery(text, index) {
  const t = String(text || '').toLowerCase();
  const rules = [
    [/ডাকপিয়ন|ডাকপিয়ন|ডাকঘর|পোস্টম্যান|চিঠি|খাম|পোস্ট অফিস|postman|mailman|letter|envelope|post office/, 'postman delivering letter in rural village'],
    [/অপেক্ষা|ফিরে এল|ফিরে আস|ফিরে গেল|দরজায়|দরজায়|বারান্দা|বাড়ির সামনে|বাড়ির সামনে|waiting|returning home|front door|porch/, 'elderly woman waiting at village house doorway'],
    [/রাত|অন্ধকার|মধ্যরাত|ঝড়|ঝড়|বিদ্যুৎ চমক|night|darkness|midnight|storm|lightning/, 'rainy night village street cinematic'],
    [/স্কুল|শিক্ষক|ছাত্র|ছাত্রী|পড়াশোনা|পড়াশোনা|বিদ্যালয়|বিদ্যালয়|school|teacher|student|classroom/, 'school classroom teacher students'],
    [/হাসপাতাল|ডাক্তার|রোগী|নার্স|চিকিৎসা|hospital|doctor|nurse|patient/, 'doctor nurse hospital patient'],
    [/কৃষক|চাষ|ধানক্ষেত|ফসল|জমি|farmer|farming|harvest|rice field/, 'farmer working farm field harvest'],
    [/বাবা|মা|পরিবার|ছেলে|মেয়ে|মেয়ে|শিশু|বাচ্চা|father|mother|family|child|children|son|daughter/, 'mother and adult son emotional family reunion at home'],
    [/বৃদ্ধ|বৃদ্ধা|বয়স্ক|বয়স্ক|দাদু|দিদা|grandfather|grandmother|elderly|old man|old woman/, 'elderly person walking sitting'],
    [/বন্ধু|বন্ধুত্ব|বন্ধুরা|friend|friends/, 'friends talking walking together'],
    [/বিয়ে|বিবাহ|বিবাহিত|wedding|marriage/, 'wedding ceremony people'],
    [/বাজার|দোকান|ব্যবসা|ক্রেতা|বিক্রেতা|market|shop|business|customer/, 'busy market shop people'],
    [/বাস|ট্রেন|গাড়ি|গাড়ি|যানবাহন|রাস্তা|সড়ক|সড়ক|bus|train|car|vehicle|road|street/, 'people traffic city street vehicles'],
    [/মন্দির|মসজিদ|গির্জা|প্রার্থনা|temple|mosque|church|prayer/, 'temple mosque church exterior people'],
    [/নদী|জল|পানি|river|water/, 'river flowing landscape boat'],
    [/পাহাড়|পাহাড়|পর্বত|mountain|hill/, 'mountain landscape valley'],
    [/সমুদ্র|সাগর|ঢেউ|sea|ocean|beach/, 'ocean waves beach coastline'],
    [/বন|জঙ্গল|গাছ|বৃক্ষ|forest|tree/, 'green forest trees'],
    [/বৃষ্টি|বর্ষা|rain/, 'rain falling street nature'],
    [/সূর্যোদয়|সূর্যোদয়|ভোর|সকাল|sunrise|morning/, 'sunrise sky morning landscape'],
    [/সূর্যাস্ত|সন্ধ্যা|গোধূলি|sunset|evening/, 'sunset evening landscape'],
    [/হ্রদ|lake/, 'lake mountain landscape'],
    [/ফুল|বাগান|flower|garden/, 'flowers garden meadow'],
    [/মাঠ|ঘাস|ফসল|field|grass|meadow/, 'green meadow field landscape'],
    [/বরফ|তুষার|snow/, 'snow mountain landscape'],
    [/মরুভূমি|desert/, 'desert landscape'],
    [/বাড়ি|বাড়ি|ঘর|ঘরে|house|home|room/, 'house home interior exterior']
  ];
  const found = rules.find(([pattern]) => pattern.test(t));
  if (found) return found[1];
  const fallback = ['people walking in a village','person working daily life','cinematic countryside landscape','city street daily life','forest river landscape','family at home'];
  return fallback[index % fallback.length];
}

function hasUsefulVideo(item) {
  return ['large','medium','small'].some(size => {
    const v = item.videos?.[size];
    return v && v.url && v.width >= 1280 && v.height >= 720;
  });
}

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' });
  try {
    const key = process.env.PIXABAY_API_KEY;
    if (!key) return res.status(503).json({ videoUrl: null, reason: 'PIXABAY_API_KEY is not configured' });
    const { text = '', sceneIndex = 0 } = req.body || {};
    const index = Number.isInteger(sceneIndex) && sceneIndex >= 0 ? sceneIndex : 0;
    const q = chooseQuery(text, index);
    const params = new URLSearchParams({ key, q, video_type: 'film', safesearch: 'true', per_page: '50', page: String(index + 1), min_width: '1280', min_height: '720' });
    const response = await fetch('https://pixabay.com/api/videos/?' + params.toString(), { signal: AbortSignal.timeout(9000) });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || 'Pixabay API error ' + response.status);
    const candidates = (data.hits || []).filter(hasUsefulVideo).map(item => {
      const options = [item.videos?.large,item.videos?.medium,item.videos?.small]
        .filter(v => v && v.url && v.width >= 1280 && v.height >= 720)
        .sort((a,b) => (b.width*b.height)-(a.width*a.height));
      return { item, file: options[0] };
    }).filter(x => x.file);
    if (!candidates.length) return res.status(200).json({ videoUrl: null, query: q, reason: 'No matching HD video found' });
    const selected = candidates[0];
    return res.status(200).json({
      videoUrl: selected.file.url, width: selected.file.width, height: selected.file.height,
      sourceUrl: selected.item.pageURL,
      credit: 'Video by ' + selected.item.user + ' on Pixabay — ' + selected.item.pageURL,
      query: q, tags: selected.item.tags
    });
  } catch (error) {
    return res.status(500).json({ error: error.message || 'Pixabay scene video search failed' });
  }
}