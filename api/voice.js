export const config = { maxDuration: 300 };
const allowed=['Kore','Puck','Charon','Aoede','Fenrir','Zephyr','Leda','Orus'];
export default async function handler(req,res){
 if(req.method!=='POST')return res.status(405).json({error:'POST only'});
 try{
  const key=process.env.GEMINI_API_KEY;
  if(!key)throw new Error('GEMINI_API_KEY পাওয়া যায়নি।');
  const {text,voice='Kore',language='Bengali'}=req.body||{};
  if(!text||typeof text!=='string')return res.status(400).json({error:'Narration text দিন।'});
  if(text.length>3500)return res.status(413).json({error:'Voice অংশটি খুব বড়। 3500 characters-এর মধ্যে পাঠান।'});
  const v=allowed.includes(voice)?voice:'Kore';
  const instruction=language==='Bengali'
   ?'আপনি একজন বাংলা গল্পকথক। আপনার একমাত্র কাজ হলো contents-এ দেওয়া গল্পের লেখাটি হুবহু, স্বাভাবিক ও ধীর গতিতে পড়ে শোনানো। contents-এর বাইরে কোনো শব্দ বলবেন না। কোনো ভূমিকা, সম্বোধন, নির্দেশ, ব্যাখ্যা, শিরোনাম, শুরু বা শেষের ঘোষণা, ইংরেজি কথা, কিংবা অতিরিক্ত বাক্য বলবেন না। গল্পের প্রথম শব্দ থেকেই সরাসরি শুরু করবেন এবং শেষ শব্দের পর থামবেন। বাক্যের মাঝে স্বাভাবিক বিরতি দিন; আবেগ অনুযায়ী কোমল ও স্পষ্ট কণ্ঠ ব্যবহার করুন।'
   :'You are a story narrator. Read only the story text supplied in the user content, starting with its first word and stopping after its last word. Do not say any introduction, greeting, instruction, title, explanation, announcement, or extra words. Use a natural, unhurried, expressive voice with clear pronunciation and short pauses.';
  const r=await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash-tts:generateContent?key=${key}`,{
   method:'POST',
   headers:{'Content-Type':'application/json'},
   body:JSON.stringify({
    systemInstruction:{parts:[{text:instruction}]},
    contents:[{role:'user',parts:[{text}]}],
    generationConfig:{responseModalities:['AUDIO'],speechConfig:{voiceConfig:{prebuiltVoiceConfig:{voiceName:v}}}}
   })
  });
  const j=await r.json();
  if(!r.ok)throw new Error(j.error?.message||`Gemini TTS error ${r.status}`);
  const audio=j.candidates?.[0]?.content?.parts?.find(p=>p.inlineData?.data)?.inlineData?.data;
  if(!audio)throw new Error('Gemini TTS audio ফেরত দেয়নি।');
  return res.status(200).json({audio,mimeType:'audio/pcm;rate=24000'});
 }catch(e){return res.status(500).json({error:e.message||'Voice generation failed'})}
}
