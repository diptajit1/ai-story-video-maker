export const config = { maxDuration: 300 };

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' });
  try {
    const key = process.env.GEMINI_API_KEY;
    if (!key) throw new Error('Vercel Environment Variables-এ GEMINI_API_KEY সেট করা নেই।');
    const { text, language = 'Bengali', style = 'inspiring', part = 1, total = 1, previousEnding = '' } = req.body || {};
    if (!text || typeof text !== 'string') return res.status(400).json({ error: 'Text দিন।' });
    if (text.length > 8000) return res.status(413).json({ error: 'একটি অংশে সর্বোচ্চ 8000 characters দিন। Frontend নিজে ভাগ করে পাঠায়।' });
    const targetWords = Math.ceil(1700 / Math.max(1, Number(total) || 1));
    const prompt = `তুমি একজন দক্ষ ${language} গল্পকার ও YouTube narration writer। নিচের source text-এর মূল ঘটনা, তথ্য ও উদ্দেশ্য অক্ষুণ্ণ রেখে প্রায় ৮ থেকে ১২ মিনিটের, স্বাভাবিক, আকর্ষণীয়, শ্রুতিমধুর এবং ধারাবাহিক গল্প/ন্যারেশন তৈরি করো। পুরো গল্পের লক্ষ্য ১৫০০ থেকে ২০০০টি শব্দ (লক্ষ্য প্রায় ১৭০০ শব্দ); এটি ${total}টি অংশে তৈরি হচ্ছে, তাই এই অংশে আনুমানিক ${targetWords}টি শব্দ লেখো। শুধু ছোট সারাংশ লিখবে না; গল্পকে সংক্ষিপ্ত কিন্তু পূর্ণাঙ্গ রাখবে। চরিত্র, পরিবেশ, ঘটনা, সংলাপ, আবেগ, কারণ-ফল এবং স্বাভাবিক বিস্তারিত বর্ণনা দিয়ে কাহিনি বিস্তৃত করো; অযথা একই কথা বারবার লিখবে না। ভাষা: ${language}। Style: ${style}। এটি অংশ ${part}/${total}। ${part > 1 ? 'আগের অংশের শেষাংশ: ' + previousEnding + '। পরের অংশে সেখান থেকেই ধারাবাহিকতা রাখবে, পুনরাবৃত্তি করবে না।' : ''} অপ্রয়োজনীয় ভূমিকা, Markdown heading, bullet, stage direction বা narrator label দেবে না। Voice-এ পড়ার উপযোগী পরিষ্কার বাক্য লিখবে। Source text-এর বাইরে ভিত্তিহীন তথ্য যোগ করবে না; source-এ তথ্য কম থাকলে কল্পকাহিনি হিসেবে স্বাভাবিকভাবে বিস্তৃত করো, বাস্তব তথ্য বানিয়ে দেবে না।\n\nSOURCE TEXT:\n${text}`;
    const r = await fetch('https://generativelanguage.googleapis.com/v1beta/interactions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
      body: JSON.stringify({ model: 'gemini-3.8-flash', input: prompt })
    });
    const j = await r.json();
    if (!r.ok) throw new Error(j.error?.message || `Gemini error ${r.status}`);
    const story = (j.steps || []).filter(s => s.type === 'model_output').flatMap(s => s.content || []).filter(c => c.type === 'text').map(c => c.text || '').join('').trim();
    if (!story) throw new Error('Gemini কোনো Story ফেরত দেয়নি।');
    return res.status(200).json({ story });
  } catch (e) {
    return res.status(500).json({ error: e.message || 'Story generation failed' });
  }
}
