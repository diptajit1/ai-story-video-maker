export const config = { maxDuration: 120 };

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' });
  try {
    const key = process.env.GEMINI_API_KEY;
    if (!key) throw new Error('GEMINI_API_KEY পাওয়া যায়নি।');
    const { story, language = 'Bengali' } = req.body || {};
    if (!story) return res.status(400).json({ error: 'Story প্রয়োজন।' });
    const prompt = `Create a YouTube upload package for this ${language} narrated story. Return ONLY valid JSON with keys: title (engaging, accurate, no misleading clickbait, max 100 chars), description (natural description with short summary and call to action), tags (array of 10-15 relevant search tags), hashtags (array of 3-5 hashtags), thumbnailText (short readable title max 6 words). Use ${language}. Story:\n${story}`;
    const r = await fetch('https://generativelanguage.googleapis.com/v1beta/interactions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
      body: JSON.stringify({ model: 'gemini-3.8-flash', input: prompt })
    });
    const j = await r.json();
    if (!r.ok) throw new Error(j.error?.message || `Gemini error ${r.status}`);
    let raw = (j.steps || []).filter(s => s.type === 'model_output').flatMap(s => s.content || []).filter(c => c.type === 'text').map(c => c.text || '').join('');
    raw = raw.replace(/^```(?:json)?\s*/i, '').replace(/```$/, '').trim();
    const data = JSON.parse(raw);
    return res.status(200).json(data);
  } catch (e) {
    return res.status(500).json({ error: e.message || 'YouTube details failed' });
  }
}
