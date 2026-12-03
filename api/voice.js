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
  const style=language==='Bengali'
   ?'Natural Bengali story narration, slow and unhurried pace, warm expressive storyteller voice, clear Bengali pronunciation, gentle pauses at sentence endings. Speak the transcript verbatim and do not add anything.'
   :'Natural expressive storytelling, slow unhurried pace, clear pronunciation, gentle pauses at sentence endings. Speak the transcript verbatim and do not add anything.';
  const r=await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash-tts:generateContent?key=${key}`,{
   method:'POST',
   headers:{'Content-Type':'application/json'},
   body:JSON.stringify({
    contents:[{role:'user',parts:[{text,speechMetadata:{style}}]}],
    generationConfig:{responseModalities:['AUDIO'],speechConfig:{voiceConfig:{prebuiltVoiceConfig:{voiceName:v}}}}
   })
  });
  const j=await r.json();
  if(!r.ok)throw new Error(j.error?.message||`Gemini TTS error ${r.status}`);
  const part=j.candidates?.[0]?.content?.parts?.find(p=>p.inlineData?.data);
  if(!part)throw new Error('Gemini TTS audio ফেরত দেয়নি।');
  let bytes=Buffer.from(part.inlineData.data,'base64');
  // Gemini 3.8 unary TTS returns a complete WAV. The browser combines PCM chunks,
  // so remove the standard 44-byte WAV header before returning each chunk.
  if(bytes.length>44&&bytes.toString('ascii',0,4)==='RIFF'&&bytes.toString('ascii',8,12)==='WAVE')bytes=bytes.subarray(44);
  return res.status(200).json({audio:bytes.toString('base64'),mimeType:'audio/pcm;rate=24000'});
 }catch(e){return res.status(500).json({error:e.message||'Voice generation failed'})}
}
