# AI Story Video Maker (Gemini API + Vercel)

## ফাইলগুলো
- `index.html` — নতুন Story Video Maker UI
- `app.js` — Story/TTS chunking, browser audio assembly, 16:9 graphics video rendering, thumbnail ও download
- `api/story.js` — Gemini 2.5 Flash দিয়ে source text থেকে narration story
- `api/voice.js` — Gemini 2.5 Flash Preview TTS দিয়ে voice narration
- `api/youtube.js` — YouTube title, description, tags, hashtags
- `vercel.json` — Vercel function duration

## Deploy
1. পুরোনো Song Maker project-এর ফাইলের জায়গায় এই project-এর ফাইলগুলো বসাও। পুরোনো `login.html`, Supabase, Song API ও IndexedDB কোড আর লাগবে না।
2. GitHub repository-তে সব ফাইল upload/commit করো।
3. Vercel project একই GitHub repo থেকে deploy করো।
4. Vercel → Project → Settings → Environment Variables-এ `GEMINI_API_KEY` নামে আগের Gemini API key value বসাও (Production, Preview, Development যেগুলো দরকার সেগুলোতে)। Key কখনো `index.html` বা `app.js`-এ বসাবে না।
5. Redeploy করো।

## গুরুত্বপূর্ণ সীমাবদ্ধতা
- আগের Gemini API key একই রাখা যায়, কিন্তু পুরোনো `lyria-3.5` গান তৈরির model নয়; নতুন backend Gemini 2.5 Flash text model এবং Gemini 2.5 Flash Preview TTS model ব্যবহার করে। একই API key-তে ওই model access/billing/quota থাকতে হবে।
- Text বড় হলে frontend 6,500-character অংশে Story বানায়; Voice 3,000-character অংশে তৈরি হয়। “Unlimited” বলতে API quota/plan/সময়/ব্রাউজারের memory-এর বাইরে অসীম বোঝায় না।
- Video browser-এর Canvas + MediaRecorder দিয়ে 1920×1080 graphics animation-সহ প্রথমে WebM তৈরি করে, তারপর FFmpeg.wasm দিয়ে MP4 conversion চেষ্টা করে। FFmpeg engine CDN থেকে browser-এ download হয়; cross-origin worker/CSP/device memory সমস্যা হলে WebM fallback download হবে। Chrome-এ WebM-ও YouTube-এ upload করা যায়।
- Video তৈরির সময় tab খোলা রাখতে হবে; computer sleep হলে render থেমে যেতে পারে। খুব দীর্ঘ ভিডিও browser memory limit-এ ব্যর্থ হতে পারে।
- Audio sample rate এখানে 24kHz mono PCM ধরে WAV wrapper বানানো হয়েছে। Gemini response যদি অন্য sample rate জানায়, সেই অনুযায়ী `app.js`-এর `wavBlob(...,24000)` পরিবর্তন করতে হবে।
