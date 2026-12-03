const $=id=>document.getElementById(id);let finalStory='';
function setStatus(t,p){$('status').textContent=t;if(p!==undefined)$('progressBar').style.width=Math.max(0,Math.min(100,p))+'%'}
function splitText(text,max=6500){const out=[];let rest=text.trim();while(rest.length>max){let cut=Math.max(rest.lastIndexOf('\n',max),rest.lastIndexOf('।',max),rest.lastIndexOf('.',max),rest.lastIndexOf(' ',max));if(cut<max*.55)cut=max;out.push(rest.slice(0,cut).trim());rest=rest.slice(cut).trim()}if(rest)out.push(rest);return out}
async function postJSON(url,body){let r;try{r=await fetch(url,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)})}catch(err){throw new Error('Network error calling '+url+': '+(err?.message||String(err)))}const raw=await r.text();let j={};try{j=raw?JSON.parse(raw):{}}catch(parseError){throw new Error(url+' returned non-JSON response (HTTP '+r.status+'): '+raw.slice(0,300))}if(!r.ok)throw new Error(j.error||j.message||('HTTP '+r.status+' from '+url));return j}
async function makeStory(source,lang,style){const parts=splitText(source);let all='',previous='';for(let i=0;i<parts.length;i++){setStatus(`Story তৈরি হচ্ছে: অংশ ${i+1}/${parts.length}`,5+25*i/parts.length);const r=await postJSON('/api/story',{text:parts[i],language:lang,style,part:i+1,total:parts.length,previousEnding:previous});all+=(all?'\n\n':'')+r.story;previous=r.story.slice(-1400)}return all}
function splitNarration(text,max=3000){return splitText(text,max)}
function b64ToBytes(b64){const bin=atob(b64),a=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)a[i]=bin.charCodeAt(i);return a}
function joinPCM(chunks){let len=chunks.reduce((n,a)=>n+a.length,0),out=new Uint8Array(len),off=0;for(const a of chunks){out.set(a,off);off+=a.length}return out}
function wavBlob(pcm,sampleRate=24000){const h=new ArrayBuffer(44),v=new DataView(h);const write=(o,s)=>{for(let i=0;i<s.length;i++)v.setUint8(o+i,s.charCodeAt(i))};write(0,'RIFF');v.setUint32(4,36+pcm.length,true);write(8,'WAVE');write(12,'fmt ');v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,1,true);v.setUint32(24,sampleRate,true);v.setUint32(28,sampleRate*2,true);v.setUint16(32,2,true);v.setUint16(34,16,true);write(36,'data');v.setUint32(40,pcm.length,true);return new Blob([h,pcm],{type:'audio/wav'})}
async function makeNarration(story,voice,language){const chunks=splitNarration(story);const audio=[];for(let i=0;i<chunks.length;i++){setStatus(`Voice তৈরি হচ্ছে: অংশ ${i+1}/${chunks.length}`,30+25*i/chunks.length);const r=await postJSON('/api/voice',{text:chunks[i],voice,language});audio.push(b64ToBytes(r.audio));}return wavBlob(joinPCM(audio),24000)}
function drawThumb(title){const c=$('thumb'),x=c.getContext('2d'),g=x.createLinearGradient(0,0,1280,720);g.addColorStop(0,'#20113f');g.addColorStop(.55,'#6540b8');g.addColorStop(1,'#e27b65');x.fillStyle=g;x.fillRect(0,0,1280,720);for(let i=0;i<22;i++){x.beginPath();x.arc((i*173)%1280,(i*97)%720,20+(i%5)*12,0,Math.PI*2);x.fillStyle='rgba(255,255,255,.09)';x.fill()}x.fillStyle='#fff';x.font='bold 68px Arial';x.textAlign='center';const words=(title||'একটি অসাধারণ গল্প').split(' ');let lines=[],line='';for(const w of words){let t=(line+' '+w).trim();if(x.measureText(t).width>1050){lines.push(line);line=w}else line=t}if(line)lines.push(line);lines.slice(0,3).forEach((l,i)=>x.fillText(l,640,300+i*90));x.font='30px Arial';x.fillText('AI STORY • বাংলা গল্প',640,610);$('thumbDownload').href=c.toDataURL('image/png')}
async function findSceneImages(story){
  const terms={'স্কুল':'school','পড়াশোনা':'student studying','পড়াশোনা':'student studying','ডাক্তার':'doctor','হাসপাতাল':'hospital','গ্রাম':'Indian village','শহর':'Indian city','নদী':'river','জঙ্গল':'forest','মা':'mother','বাবা':'father','শিশু':'child','ছেলে':'boy','মেয়ে':'girl','মেয়ে':'girl','কৃষক':'farmer','বৃষ্টি':'rain','রাত':'night','সূর্য':'sunrise','বাড়ি':'house','বাড়ি':'house','রাস্তা':'road','ট্রেন':'train','গাড়ি':'car','গাড়ি':'car','পুলিশ':'police officer','শিক্ষক':'teacher','বই':'book','বন্ধু':'friends','যুদ্ধ':'war','রাজা':'king','রানি':'queen','মন্দির':'temple','মসজিদ':'mosque','সমুদ্র':'sea','পাহাড়':'mountain','পাহাড়':'mountain','বন':'forest'};
  const sentences=story.split(/(?<=[।.!?])\s+/).filter(s=>s.trim().length>12);
  const scenes=[];
  const chosen=sentences.slice(0,12);
  for(let i=0;i<chosen.length;i++){
    const sentence=chosen[i].replace(/[“”\"']/g,' ').trim();
    const matches=Object.entries(terms).filter(([bn])=>sentence.includes(bn)).map(([,en])=>en);
    const searchTerms=matches.length?matches.slice(0,3).join(' '):sentence.slice(0,90);
    try{
      const url='https://commons.wikimedia.org/w/api.php?action=query&generator=search&gsrsearch='+encodeURIComponent('filetype:bitmap '+searchTerms)+'&gsrnamespace=6&gsrlimit=8&prop=imageinfo&iiprop=url&iiurlwidth=1600&format=json&origin=*';
      const response=await fetch(url);
      if(!response.ok)throw new Error('image search failed');
      const data=await response.json();
      const pages=Object.values(data.query?.pages||{});
      const usable=pages.filter(p=>p.imageinfo?.[0]?.thumburl);
      if(usable.length){
        const pick=usable[i%usable.length];
        const img=new Image();img.crossOrigin='anonymous';
        await new Promise((resolve,reject)=>{img.onload=resolve;img.onerror=reject;img.src=pick.imageinfo[0].thumburl});
        scenes.push({text:sentence,image:img});
      }else scenes.push({text:sentence,image:null});
    }catch(e){scenes.push({text:sentence,image:null})}
  }
  return scenes.length?scenes:[{text:story,image:null}];
}
function renderVideo(audioBlob,story,musicChoice='auto',storyStyle='inspiring'){
 return new Promise(async(resolve,reject)=>{
  let audioURL='';
  try{
   setStatus('গল্প অনুযায়ী বিনামূল্যের ছবি খোঁজা হচ্ছে...',62);
   const scenes=await findSceneImages(story);
   const canvas=document.createElement('canvas');canvas.width=1920;canvas.height=1080;
   const ctx=canvas.getContext('2d');
   const audio=new Audio();audioURL=URL.createObjectURL(audioBlob);audio.src=audioURL;audio.preload='auto';
   audio.onloadedmetadata=async()=>{
    try{
     const duration=audio.duration;
     if(!Number.isFinite(duration)||duration<=0)throw new Error('Narration audio duration পাওয়া যায়নি।');
     const stream=canvas.captureStream(30);
     const audioCtx=new AudioContext();
     const narrationSource=audioCtx.createMediaElementSource(audio);
     const mix=audioCtx.createMediaStreamDestination();
     narrationSource.connect(mix);narrationSource.connect(audioCtx.destination);
     // Locally synthesized, royalty-free ambient music: no music API or paid service.
     const musicMap={soft:[130.81,164.81,196,261.63],mystery:[73.42,110,146.83,174.61],inspiring:[110,164.81,220,261.63],calm:[98,146.83,196,220]};const selectedMusic=musicChoice==='auto'?(storyStyle==='mystery'?'mystery':storyStyle==='calm'?'calm':storyStyle==='educational'?'soft':'inspiring'):musicChoice;const notes=musicMap[selectedMusic]||musicMap.soft;
     const musicGain=audioCtx.createGain();musicGain.gain.value=selectedMusic==='none'?0:0.018;musicGain.connect(mix);
     const master=audioCtx.createGain();master.gain.value=0.55;master.connect(musicGain);

     const oscillators=notes.map((hz,i)=>{const o=audioCtx.createOscillator();const g=audioCtx.createGain();o.type=i===0?'sine':'triangle';o.frequency.value=hz;g.gain.value=i===0?0.42:0.16;o.connect(g);g.connect(master);o.start();return o});
     mix.stream.getAudioTracks().forEach(t=>stream.addTrack(t));
     const mime=MediaRecorder.isTypeSupported('video/webm;codecs=vp9,opus')?'video/webm;codecs=vp9,opus':'video/webm';
     const rec=new MediaRecorder(stream,{mimeType:mime,videoBitsPerSecond:5000000});
     const pieces=[];rec.ondataavailable=e=>{if(e.data.size)pieces.push(e.data)};
     rec.onerror=e=>reject(e.error||new Error('Video recording failed'));
     rec.onstop=()=>{stream.getTracks().forEach(t=>t.stop());oscillators.forEach(o=>{try{o.stop()}catch(e){}});audioCtx.close();URL.revokeObjectURL(audioURL);resolve(new Blob(pieces,{type:'video/webm'}))};
     let start=0,raf;
     function drawCover(img,progress){
      const w=canvas.width,h=canvas.height;
      if(!img){const g=ctx.createLinearGradient(0,0,w,h);g.addColorStop(0,'#20143e');g.addColorStop(1,'#7650a9');ctx.fillStyle=g;ctx.fillRect(0,0,w,h);return}
      const scale=Math.max(w/img.width,h/img.height)*(1+0.10*progress);
      const dw=img.width*scale,dh=img.height*scale;
      const dx=(w-dw)/2-(dw-w)*0.08*progress,dy=(h-dh)/2-(dh-h)*0.08*progress;
      ctx.drawImage(img,dx,dy,dw,dh);
      const shade=ctx.createLinearGradient(0,h*.48,0,h);shade.addColorStop(0,'rgba(0,0,0,0)');shade.addColorStop(1,'rgba(0,0,0,.78)');ctx.fillStyle=shade;ctx.fillRect(0,0,w,h);
     }
     function frame(now){
      if(!start)start=now;
      const elapsed=(now-start)/1000;
      const index=Math.min(scenes.length-1,Math.floor(elapsed/duration*scenes.length));
      const local=(elapsed/duration*scenes.length)-index;
      const scene=scenes[index];
      drawCover(scene.image,local);
      ctx.fillStyle='rgba(0,0,0,.24)';ctx.fillRect(0,0,canvas.width,canvas.height);
      ctx.fillStyle='#fff';ctx.textAlign='center';ctx.shadowColor='#000';ctx.shadowBlur=12;
      ctx.font='bold 48px Arial';
      const words=scene.text.split(/\s+/);let lines=[],line='';
      for(const word of words){const test=(line+' '+word).trim();if(ctx.measureText(test).width>1500){lines.push(line);line=word}else line=test}
      if(line)lines.push(line);
      lines.slice(0,3).forEach((l,i)=>ctx.fillText(l,960,820+i*70));
      ctx.shadowBlur=0;
      ctx.fillStyle='rgba(255,255,255,.85)';ctx.font='24px Arial';ctx.fillText('গল্পের দৃশ্য '+(index+1)+' / '+scenes.length,960,1010);
      if(elapsed<duration)raf=requestAnimationFrame(frame);else cancelAnimationFrame(raf);
     }
     rec.start(1000);requestAnimationFrame(frame);
     await audioCtx.resume();
     await audio.play();
     audio.onended=()=>setTimeout(()=>{if(rec.state!=='inactive')rec.stop()},500);
    }catch(err){URL.revokeObjectURL(audioURL);reject(err)}
   };
   audio.onerror=()=>{URL.revokeObjectURL(audioURL);reject(new Error('Narration WAV load করা যায়নি'))};
  }catch(err){if(audioURL)URL.revokeObjectURL(audioURL);reject(err)}
 });
}

async function createSEO(story,lang){setStatus('YouTube Title, Description ও Tags তৈরি হচ্ছে...',82);return postJSON('/api/youtube',{story:story.slice(0,18000),language:lang})}
$('generate').addEventListener('click',async()=>{const source=$('sourceText').value.trim();if(!source){setStatus('প্রথমে আপনার Text লিখুন।');return}const btn=$('generate');btn.disabled=true;$('videoPanel').classList.add('hidden');$('seoPanel').classList.add('hidden');$('storyPanel').classList.add('hidden');try{finalStory=await makeStory(source,$('language').value,$('style').value);$('storyText').textContent=finalStory;$('storyPanel').classList.remove('hidden');setStatus('Story তৈরি হয়েছে। Voice তৈরি হচ্ছে...',30);const wav=await makeNarration(finalStory,$('voice').value,$('language').value);const wavURL=URL.createObjectURL(wav);$('audioDownload').href=wavURL;setStatus('গল্পের ছবি ও Background Music-সহ ভিডিও তৈরি হচ্ছে। পেজ খোলা রাখুন...',60);let video=await renderVideo(wav,finalStory,$('musicStyle').value,$('style').value);const ext='webm';$('formatNote').textContent='WebM ভিডিও তৈরি হয়েছে। গল্পের সঙ্গে মেলা Wikimedia Commons-এর বিনামূল্যের ছবি, Zoom/Motion এবং browser-এ তৈরি Background Music ব্যবহার করা হয়েছে। কিছু দৃশ্যে ছবি না মিললে ব্যাকগ্রাউন্ড দেখাবে।';const videoURL=URL.createObjectURL(video);$('preview').src=videoURL;$('videoDownload').href=videoURL;$('videoDownload').download='ai-story-video.'+ext;$('videoDownload').textContent='⬇ Download Video ('+ext.toUpperCase()+')';$('videoPanel').classList.remove('hidden');const seo=await createSEO(finalStory,$('language').value);$('ytTitle').value=seo.title||'AI Story Video';$('ytDescription').value=seo.description||'';$('ytTags').value=(seo.tags||[]).join(', ');$('ytHashtags').value=(seo.hashtags||[]).join(' ');drawThumb(seo.thumbnailText||seo.title);$('seoPanel').classList.remove('hidden');setStatus('সম্পূর্ণ! Video, Narration, Thumbnail ও YouTube details তৈরি হয়েছে।',100)}catch(e){console.error('Story video generation error:',e);const detail=e?.message||e?.stack||String(e??'Unknown error (empty rejection)');setStatus('সমস্যা: '+detail+'\nআরও তথ্যের জন্য Browser Console (F12) দেখুন।')}finally{btn.disabled=false}});
$('storyDownload').onclick=()=>{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([finalStory],{type:'text/plain;charset=utf-8'}));a.download='ai-story.txt';a.click()};$('seoCopy').onclick=async()=>{const s=`TITLE\n${$('ytTitle').value}\n\nDESCRIPTION\n${$('ytDescription').value}\n\nTAGS\n${$('ytTags').value}\n\nHASHTAGS\n${$('ytHashtags').value}`;await navigator.clipboard.writeText(s);setStatus('YouTube details clipboard-এ copy হয়েছে।',100)};


/* Simple browser-based video + narration editor */
(function setupVoiceEditor(){
  const videoInput=$('editVideo'),audioInput=$('editAudio'),mergeBtn=$('mergeVoice');
  if(!videoInput||!audioInput||!mergeBtn)return;
  let outputURL='';
  const status=$('mergeStatus');
  mergeBtn.addEventListener('click',async()=>{
    const videoFile=videoInput.files&&videoInput.files[0];
    const audioFile=audioInput.files&&audioInput.files[0];
    if(!videoFile||!audioFile){status.textContent='প্রথমে Video এবং Narration Audio—দুটোই upload করুন।';return}
    if(videoFile.size+audioFile.size>500*1024*1024){status.textContent='দুটি file-এর মোট size 500 MB-এর বেশি। ছোট file ব্যবহার করুন।';return}
    if(!window.MediaRecorder||!HTMLMediaElement.prototype.captureStream){status.textContent='দুঃখিত, আপনার browser video recording support করছে না। Chrome বা Edge-এর latest version ব্যবহার করুন।';return}
    mergeBtn.disabled=true;
    let videoURL='',audioURL='',audioCtx=null,recorder=null;
    try{
      status.textContent='Video ও Audio প্রস্তুত হচ্ছে...';
      const video=$('mergedPreview');
      videoURL=URL.createObjectURL(videoFile);
      audioURL=URL.createObjectURL(audioFile);
      const narration=new Audio(audioURL);
      narration.preload='auto';
      video.src=videoURL;
      video.muted=false;
      video.loop=true;
      await Promise.all([
        new Promise((resolve,reject)=>{video.onloadedmetadata=resolve;video.onerror=()=>reject(new Error('Video file খোলা যাচ্ছে না।'))}),
        new Promise((resolve,reject)=>{narration.onloadedmetadata=resolve;narration.onerror=()=>reject(new Error('Audio file খোলা যাচ্ছে না।'))})
      ]);
      const videoStream=video.captureStream();
      audioCtx=new AudioContext();
      const videoAudio=audioCtx.createMediaElementSource(video);
      const voiceAudio=audioCtx.createMediaElementSource(narration);
      const mix=audioCtx.createMediaStreamDestination();
      videoAudio.connect(mix);
      voiceAudio.connect(mix);
      videoAudio.connect(audioCtx.destination);
      mix.stream.getAudioTracks().forEach(track=>videoStream.addTrack(track));
      const mime=['video/webm;codecs=vp9,opus','video/webm;codecs=vp8,opus','video/webm'].find(type=>MediaRecorder.isTypeSupported(type));
      if(!mime)throw new Error('এই browser WebM recording support করছে না।');
      recorder=new MediaRecorder(videoStream,{mimeType:mime});
      const chunks=[];
      recorder.ondataavailable=e=>{if(e.data&&e.data.size)chunks.push(e.data)};
      const finished=new Promise((resolve,reject)=>{
        recorder.onstop=()=>resolve(new Blob(chunks,{type:'video/webm'}));
        recorder.onerror=e=>reject(e.error||new Error('Video recording ব্যর্থ হয়েছে।'));
      });
      await audioCtx.resume();
      await video.play();
      await narration.play();
      status.textContent='Narration video-তে যোগ হচ্ছে... কাজ শেষ না হওয়া পর্যন্ত এই page বন্ধ করবেন না।';
      recorder.start(1000);
      await new Promise(resolve=>{narration.onended=resolve});
      if(recorder.state!=='inactive')recorder.stop();
      const result=await finished;
      if(!result.size)throw new Error('তৈরি হওয়া video ফাঁকা। আবার চেষ্টা করুন।');
      if(outputURL)URL.revokeObjectURL(outputURL);
      outputURL=URL.createObjectURL(result);
      video.pause();
      video.loop=false;
      video.src=outputURL;
      video.classList.remove('hidden');
      const link=$('mergedDownload');
      link.href=outputURL;
      link.download='video-with-narration.webm';
      link.textContent='⬇ Download WebM Video with Narration';
      link.classList.remove('hidden');
      status.textContent='সম্পূর্ণ! WebM video তৈরি হয়েছে। নিচের link-এ click করে download করুন।';
    }catch(err){
      if(recorder&&recorder.state!=='inactive')recorder.stop();
      status.textContent='Video তৈরি করা যায়নি: '+(err&&err.message?err.message:String(err))+'। Chrome/Edge-এ আবার চেষ্টা করুন।';
    }finally{
      if(audioCtx)try{await audioCtx.close()}catch(e){}
      if(videoURL)URL.revokeObjectURL(videoURL);
      if(audioURL)URL.revokeObjectURL(audioURL);
      mergeBtn.disabled=false;
    }
  });
})();
