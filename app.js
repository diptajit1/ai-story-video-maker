const $=id=>document.getElementById(id);let finalStory='';
function setStatus(t,p){$('status').textContent=t;if(p!==undefined)$('progressBar').style.width=Math.max(0,Math.min(100,p))+'%'}
function splitText(text,max=6500){const out=[];let rest=text.trim();while(rest.length>max){let cut=Math.max(rest.lastIndexOf('\n',max),rest.lastIndexOf('।',max),rest.lastIndexOf('.',max),rest.lastIndexOf(' ',max));if(cut<max*.55)cut=max;out.push(rest.slice(0,cut).trim());rest=rest.slice(cut).trim()}if(rest)out.push(rest);return out}
async function postJSON(url,body){let r;const timeout=url.includes('/api/story')?180000:url.includes('/api/voice')?120000:url.includes('/api/youtube')?90000:url.includes('/api/nature')?25000:15000;try{r=await fetch(url,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),signal:AbortSignal.timeout(timeout)})}catch(err){if(err?.name==='TimeoutError'||err?.name==='AbortError')throw new Error(url+' response timeout ('+Math.round(timeout/1000)+' seconds). Gemini/API সাড়া দিতে দেরি করছে; আবার চেষ্টা করুন।');throw new Error('Network error calling '+url+': '+(err?.message||String(err)))}const raw=await r.text();let j={};try{j=raw?JSON.parse(raw):{}}catch(parseError){throw new Error(url+' returned non-JSON response (HTTP '+r.status+'): '+raw.slice(0,300))}if(!r.ok)throw new Error(j.error||j.message||('HTTP '+r.status+' from '+url));return j}
async function makeStory(source,lang,style){const parts=splitText(source);let all='',previous='';for(let i=0;i<parts.length;i++){setStatus(`Story তৈরি হচ্ছে: অংশ ${i+1}/${parts.length}`,5+25*i/parts.length);const r=await postJSON('/api/story',{text:parts[i],language:lang,style,part:i+1,total:parts.length,previousEnding:previous});all+=(all?'\n\n':'')+r.story;previous=r.story.slice(-1400)}return all}
function splitNarration(text,max=3000){return splitText(text,max)}
function b64ToBytes(b64){const bin=atob(b64),a=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)a[i]=bin.charCodeAt(i);return a}
function joinPCM(chunks){let len=chunks.reduce((n,a)=>n+a.length,0),out=new Uint8Array(len),off=0;for(const a of chunks){out.set(a,off);off+=a.length}return out}
function wavBlob(pcm,sampleRate=24000){const h=new ArrayBuffer(44),v=new DataView(h);const write=(o,s)=>{for(let i=0;i<s.length;i++)v.setUint8(o+i,s.charCodeAt(i))};write(0,'RIFF');v.setUint32(4,36+pcm.length,true);write(8,'WAVE');write(12,'fmt ');v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,1,true);v.setUint32(24,sampleRate,true);v.setUint32(28,sampleRate*2,true);v.setUint16(32,2,true);v.setUint16(34,16,true);write(36,'data');v.setUint32(40,pcm.length,true);return new Blob([h,pcm],{type:'audio/wav'})}
async function makeNarration(story,voice,language){const chunks=splitNarration(story);const audio=[];for(let i=0;i<chunks.length;i++){setStatus(`Voice তৈরি হচ্ছে: অংশ ${i+1}/${chunks.length}`,30+25*i/chunks.length);const r=await postJSON('/api/voice',{text:chunks[i],voice,language});audio.push(b64ToBytes(r.audio));}return wavBlob(joinPCM(audio),24000)}
function drawThumb(title){
 const c=$('thumb'),x=c.getContext('2d'),w=1280,h=720;
 const text=String(title||finalStory.slice(0,100)||'একটি অসাধারণ গল্প');
 let seed=0;const seedText=text+' '+String(finalStory||'');for(let i=0;i<seedText.length;i++)seed=(seed*31+seedText.charCodeAt(i))>>>0;
 const rnd=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296};
 const palettes=[
  ['#173d75','#56a8cf','#f6d78b','#276b65','#183f42'],
  ['#542d80','#d66e91','#ffd17c','#4f9b75','#254b54'],
  ['#174e65','#72c4ad','#ffe19a','#55956a','#244d46'],
  ['#3c397d','#8d82c8','#ffbd85','#477e9b','#243b5b'],
  ['#6b3c55','#e79b72','#ffe0a2','#668d68','#354d48']
 ];
 const p=palettes[Math.floor(rnd()*palettes.length)];
 const sky=x.createLinearGradient(0,0,0,h);sky.addColorStop(0,p[0]);sky.addColorStop(.68,p[1]);sky.addColorStop(1,p[2]);x.fillStyle=sky;x.fillRect(0,0,w,h);
 // glowing moon / sun
 const cx=180+rnd()*920,cy=105+rnd()*125,r=48+rnd()*34;
 const glow=x.createRadialGradient(cx,cy,4,cx,cy,r*2.8);glow.addColorStop(0,'rgba(255,239,177,.95)');glow.addColorStop(1,'rgba(255,225,150,0)');
 x.fillStyle=glow;x.fillRect(cx-r*3,cy-r*3,r*6,r*6);x.beginPath();x.arc(cx,cy,r,0,Math.PI*2);x.fillStyle='#ffe7a6';x.fill();
 // distant mountains
 for(let layer=0;layer<3;layer++){const base=400+layer*70;x.beginPath();x.moveTo(0,h);for(let xx=0;xx<=w+40;xx+=40){const yy=base-70-rnd()*130;x.lineTo(xx,yy)}x.lineTo(w,h);x.closePath();x.fillStyle=['#526e91','#365f70',p[3]][layer];x.fill()}
 // forest silhouettes
 for(let i=0;i<42;i++){const tx=i*34-10,th=80+rnd()*150;x.fillStyle=i%2?p[4]:'#204d49';x.beginPath();x.moveTo(tx,590-th);x.lineTo(tx-28,590-th*.35);x.lineTo(tx-12,590-th*.35);x.lineTo(tx-37,590);x.lineTo(tx+37,590);x.lineTo(tx+12,590-th*.35);x.lineTo(tx+28,590-th*.35);x.closePath();x.fill()}
 // winding river/path
 x.beginPath();x.moveTo(420,720);x.bezierCurveTo(520,600,690,620,720,520);x.bezierCurveTo(780,430,930,480,1000,390);x.lineTo(1110,430);x.bezierCurveTo(1010,560,830,540,810,650);x.bezierCurveTo(760,690,650,710,610,720);x.closePath();x.fillStyle='rgba(109,205,220,.82)';x.fill();
 // story cottage, varying placement
 const hx=250+rnd()*650,hy=420+rnd()*35;x.fillStyle='#654333';x.fillRect(hx,hy,190,125);x.fillStyle='#f4bd70';x.beginPath();x.moveTo(hx-22,hy+8);x.lineTo(hx+95,hy-82);x.lineTo(hx+212,hy+8);x.closePath();x.fill();x.fillStyle='#ffd77d';x.fillRect(hx+28,hy+40,34,48);x.fillRect(hx+126,hy+40,34,48);x.fillStyle='#51352c';x.fillRect(hx+82,hy+65,35,60);
 // foreground flowers and glowing fireflies
 for(let i=0;i<75;i++){const fx=rnd()*w,fy=570+rnd()*150;x.beginPath();x.arc(fx,fy,2+rnd()*3,0,Math.PI*2);x.fillStyle=['#ffe59a','#ff9bb1','#e7f5c0'][i%3];x.fill()}
 for(let i=0;i<25;i++){const fx=rnd()*w,fy=250+rnd()*300;x.beginPath();x.arc(fx,fy,2+rnd()*2,0,Math.PI*2);x.fillStyle='rgba(255,239,164,.8)';x.fill()}
 // readable title panel
 const shade=x.createLinearGradient(0,430,0,720);shade.addColorStop(0,'rgba(8,18,35,0)');shade.addColorStop(1,'rgba(8,18,35,.88)');x.fillStyle=shade;x.fillRect(0,410,w,310);
 x.textAlign='center';x.textBaseline='middle';x.shadowColor='#111';x.shadowBlur=12;
 let words=text.replace(/\s+/g,' ').trim().split(' '),lines=[],line='';
 for(const word of words){const next=(line+' '+word).trim();x.font='bold 64px Arial';if(x.measureText(next).width>1120&&line){lines.push(line);line=word}else line=next}
 if(line)lines.push(line);const shown=lines.slice(0,2);x.fillStyle='#fff';x.font='bold 64px Arial';shown.forEach((v,i)=>x.fillText(v,640,565+i*76));
 x.shadowBlur=0;x.font='bold 24px Arial';x.fillStyle='#ffe6a4';x.fillText('একটি নতুন গল্প',640,680);
 $('thumbDownload').href=c.toDataURL('image/png');
}
async function findSceneImages(story){
 const sentences=story.split(/(?<=[।.!?])\s+/).filter(s=>s.trim().length>12);
 const totalScenes=40,chosen=[];
 for(let i=0;i<totalScenes;i++){
  const from=Math.floor(i*sentences.length/totalScenes);
  const to=Math.max(from+1,Math.floor((i+1)*sentences.length/totalScenes));
  const part=sentences.slice(from,to).join(' ').trim();
  chosen.push(part||sentences[i%Math.max(1,sentences.length)]||story.slice(0,500));
 }
 const scenes=new Array(chosen.length);
 let next=0,done=0;
 async function worker(){
  while(true){
   const i=next++;if(i>=chosen.length)return;
   const sentence=chosen[i].trim();let media=null;
   try{
    const result=await postJSON('/api/nature',{text:sentence,sceneIndex:i});
    if(result.videoUrl){
     const video=document.createElement('video');video.crossOrigin='anonymous';video.muted=true;video.playsInline=true;video.loop=true;video.preload='metadata';
     await new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(new Error('Pixabay video metadata timeout')),7000);video.onloadedmetadata=()=>{clearTimeout(timer);resolve()};video.onerror=()=>{clearTimeout(timer);reject(new Error('Pixabay video cannot be loaded by browser'))};video.src=result.videoUrl;video.load()});
     if(video.videoWidth>=1280&&video.videoHeight>=720){
      media={video,credit:result.credit,sourceUrl:result.sourceUrl};
     }else{video.removeAttribute('src');video.load()}
    }
   }catch(error){console.warn('Matching stock clip unavailable for scene '+(i+1),error)}
   scenes[i]={text:sentence,...(media||{})};done++;
   setStatus('গল্পের সঙ্গে মিলিয়ে ভিডিও খোঁজা হচ্ছে: '+done+'/'+chosen.length,62+5*done/chosen.length);
  }
 }
 const workers=Promise.all(Array.from({length:6},()=>worker()));
 await Promise.race([workers,new Promise(resolve=>setTimeout(resolve,240000))]);
 for(let i=0;i<chosen.length;i++)if(!scenes[i])scenes[i]={text:chosen[i].trim()};
 setStatus('৪০/৪০টি গল্পভিত্তিক দৃশ্যের খোঁজ শেষ। এখন narration audio প্রস্তুত করা হচ্ছে...',68);
 return scenes;
}
function renderVideo(audioBlob,story,musicChoice='auto',storyStyle='inspiring'){
 return new Promise(async(resolve,reject)=>{
  let audioURL='';
  try{
   setStatus('Pixabay থেকে গল্পের সঙ্গে মেলা HD ভিডিও খোঁজা হচ্ছে (মানুষের দৃশ্যসহ)...',62);
   const scenes=await findSceneImages(story);setStatus('গল্পভিত্তিক দৃশ্য প্রস্তুত। এখন narration audio লোড করে ভিডিও তৈরি হচ্ছে...',68);const canvas=document.createElement('canvas');canvas.width=1920;canvas.height=1080;
   const ctx=canvas.getContext('2d'),audioCtx=new AudioContext();audioURL=URL.createObjectURL(audioBlob);
   setStatus('Narration WAV পরীক্ষা ও Decode হচ্ছে... ফাইলের আকার: '+(audioBlob.size/1024/1024).toFixed(1)+' MB',70);
   let audioBuffer,decodeTimer;
   try{
    const decodePromise=audioBlob.arrayBuffer().then(data=>audioCtx.decodeAudioData(data));
    audioBuffer=await Promise.race([decodePromise,new Promise((_,reject)=>{decodeTimer=setTimeout(()=>reject(new Error('Narration WAV Decode 60 সেকেন্ডেও শেষ হয়নি।')),60000)})]);
    clearTimeout(decodeTimer);
   }catch(decodeError){clearTimeout(decodeTimer);await audioCtx.close();throw new Error('Narration WAV decode করা যায়নি: '+(decodeError?.message||String(decodeError)))}
   setStatus('Narration Audio প্রস্তুত। এখন ভিডিও রেকর্ডিং শুরু হচ্ছে...',72);
   const duration=audioBuffer.duration;
   if(!Number.isFinite(duration)||duration<=0){await audioCtx.close();throw new Error('Narration audio duration পাওয়া যায়নি।')}
   const sceneWeights=scenes.map(s=>Math.max(1,(s.text||'').replace(/\s/g,'' ).length));
   const totalWeight=sceneWeights.reduce((a,b)=>a+b,0);let runningTime=0;
   const sceneTimeline=scenes.map((s,i)=>{const start=runningTime;runningTime+=duration*sceneWeights[i]/totalWeight;return {start,end:runningTime}});
   try{
     const stream=canvas.captureStream(30),narrationSource=audioCtx.createBufferSource(),mix=audioCtx.createMediaStreamDestination();
     narrationSource.buffer=audioBuffer;
     narrationSource.connect(mix);narrationSource.connect(audioCtx.destination);
     const musicMap={soft:[130.81,164.81,196,261.63],mystery:[73.42,110,146.83,174.61],inspiring:[110,164.81,220,261.63],calm:[98,146.83,196,220]},selectedMusic=musicChoice==='auto'?(storyStyle==='mystery'?'mystery':storyStyle==='calm'?'calm':storyStyle==='educational'?'soft':'inspiring'):musicChoice,notes=musicMap[selectedMusic]||musicMap.soft;
     const musicGain=audioCtx.createGain();musicGain.gain.value=selectedMusic==='none'?0:0.12;musicGain.connect(mix);
     const master=audioCtx.createGain();master.gain.value=0.75;master.connect(musicGain);
     const oscillators=notes.map((hz,i)=>{const o=audioCtx.createOscillator(),g=audioCtx.createGain();o.type=i===0?'sine':'triangle';o.frequency.value=hz;g.gain.value=i===0?0.42:0.16;o.connect(g);g.connect(master);o.start();return o});
     mix.stream.getAudioTracks().forEach(t=>stream.addTrack(t));
     const mime=MediaRecorder.isTypeSupported('video/webm;codecs=vp9,opus')?'video/webm;codecs=vp9,opus':'video/webm',rec=new MediaRecorder(stream,{mimeType:mime,videoBitsPerSecond:8000000}),pieces=[];
     rec.ondataavailable=e=>{if(e.data.size)pieces.push(e.data)};rec.onerror=e=>reject(e.error||new Error('Video recording failed'));
     rec.onstop=()=>{stream.getTracks().forEach(t=>t.stop());oscillators.forEach(o=>{try{o.stop()}catch(e){}});scenes.forEach(s=>{if(s.video){s.video.pause();s.video.removeAttribute('src');s.video.load()}});audioCtx.close();URL.revokeObjectURL(audioURL);const result=new Blob(pieces,{type:'video/webm'});result.sceneCredits=[...new Set(scenes.map(s=>s.credit).filter(Boolean))];resolve(result)};
     let playbackStartedAt=0,raf;
     function naturalFallback(){
      const w=canvas.width,h=canvas.height;const sky=ctx.createLinearGradient(0,0,0,h);sky.addColorStop(0,'#a8d8ee');sky.addColorStop(.62,'#e7e4c5');sky.addColorStop(1,'#b6c98c');ctx.fillStyle=sky;ctx.fillRect(0,0,w,h);
      ctx.fillStyle='#91ad78';ctx.beginPath();ctx.moveTo(0,690);ctx.quadraticCurveTo(430,300,850,690);ctx.quadraticCurveTo(1320,330,1920,650);ctx.lineTo(1920,1080);ctx.lineTo(0,1080);ctx.fill();
      ctx.fillStyle='#6f9a68';ctx.beginPath();ctx.moveTo(0,830);ctx.quadraticCurveTo(600,530,1120,850);ctx.quadraticCurveTo(1530,650,1920,820);ctx.lineTo(1920,1080);ctx.lineTo(0,1080);ctx.fill();
      ctx.fillStyle='rgba(255,255,255,.35)';ctx.beginPath();ctx.arc(1570,210,82,0,Math.PI*2);ctx.fill();
     }
     function drawCover(media,progress){
      const w=canvas.width,h=canvas.height,source=media.video||media.image;
      if(!source){naturalFallback();return}
      const iw=media.video?source.videoWidth:source.width,ih=media.video?source.videoHeight:source.height;if(!iw||!ih){naturalFallback();return}
      const scale=Math.max(w/iw,h/ih)*(1+0.06*progress),dw=iw*scale,dh=ih*scale,dx=(w-dw)/2-(dw-w)*0.05*progress,dy=(h-dh)/2-(dh-h)*0.05*progress;
      try{ctx.drawImage(source,dx,dy,dw,dh)}catch(e){naturalFallback();return}
      const shade=ctx.createLinearGradient(0,h*.48,0,h);shade.addColorStop(0,'rgba(0,0,0,0)');shade.addColorStop(1,'rgba(0,0,0,.72)');ctx.fillStyle=shade;ctx.fillRect(0,0,w,h);
     }
     function frame(){
      if(!playbackStartedAt)playbackStartedAt=audioCtx.currentTime;const elapsed=Math.min(duration,Math.max(0,audioCtx.currentTime-playbackStartedAt));let index=sceneTimeline.findIndex(t=>elapsed>=t.start&&elapsed<t.end);if(index<0)index=scenes.length-1;const scene=scenes[index],timeline=sceneTimeline[index],local=Math.max(0,Math.min(1,(elapsed-timeline.start)/Math.max(.01,timeline.end-timeline.start)));
      if(scene.video&&scene.video!==activeSceneVideo){if(activeSceneVideo)activeSceneVideo.pause();activeSceneVideo=scene.video;activeSceneVideo.play().catch(()=>{})}else if(!scene.video&&activeSceneVideo){activeSceneVideo.pause();activeSceneVideo=null}drawCover(scene,local);ctx.fillStyle='rgba(0,0,0,.12)';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.textAlign='center';ctx.textBaseline='middle';const words=scene.text.split(/\s+/);let lines=[],line='';ctx.font='bold 52px Arial';for(const word of words){const test=(line+' '+word).trim();if(ctx.measureText(test).width>1450&&line){lines.push(line);line=word}else line=test}if(line)lines.push(line);const visibleLines=lines.slice(0,4),lineHeight=68,blockHeight=visibleLines.length*lineHeight+54,boxY=(canvas.height-blockHeight)/2;ctx.fillStyle='rgba(8,12,24,.48)';ctx.beginPath();ctx.roundRect(130,boxY,1660,blockHeight,26);ctx.fill();ctx.shadowColor='#000';ctx.shadowBlur=10;ctx.fillStyle='#fff';ctx.font='bold 52px Arial';visibleLines.forEach((l,i)=>ctx.fillText(l,960,boxY+36+i*lineHeight+lineHeight/2));ctx.shadowBlur=0;ctx.fillStyle='rgba(255,255,255,.85)';ctx.font='24px Arial';ctx.fillText('গল্পের দৃশ্য '+(index+1)+' / '+scenes.length,960,1010);
      if(elapsed<duration)raf=requestAnimationFrame(frame);else cancelAnimationFrame(raf)
     }
     let activeSceneVideo=null;
     setStatus('Canvas ও MediaRecorder চালু করা হচ্ছে...',74);await Promise.race([audioCtx.resume(),new Promise((_,reject)=>setTimeout(()=>reject(new Error('AudioContext resume 10 সেকেন্ডেও শেষ হয়নি। Generate button-এর click permission হারিয়ে যেতে পারে।')),10000))]);setStatus('MediaRecorder শুরু হচ্ছে...',76);rec.start(1000);requestAnimationFrame(frame);setStatus('ভিডিও রেকর্ডিং চলছে। Narration যোগ হচ্ছে...',78);narrationSource.onended=()=>{setStatus('Narration শেষ। ভিডিও ফাইল তৈরি হচ্ছে...',96);setTimeout(()=>{if(rec.state!=='inactive')rec.stop()},500)};narrationSource.start();playbackStartedAt=audioCtx.currentTime;
    }catch(err){try{await audioCtx.close()}catch(closeError){}if(audioURL)URL.revokeObjectURL(audioURL);reject(err)}
  }catch(err){if(audioURL)URL.revokeObjectURL(audioURL);reject(err)}
 });
}
async function createSEO(story,lang){setStatus('YouTube Title, Description ও Tags তৈরি হচ্ছে...',82);return postJSON('/api/youtube',{story:story.slice(0,18000),language:lang})}
$('generate').addEventListener('click',async()=>{const source=$('sourceText').value.trim();if(!source){setStatus('প্রথমে আপনার Text লিখুন।');return}const btn=$('generate');btn.disabled=true;$('videoPanel').classList.add('hidden');$('seoPanel').classList.add('hidden');$('storyPanel').classList.add('hidden');try{finalStory=await makeStory(source,$('language').value,$('style').value);$('storyText').textContent=finalStory;$('storyPanel').classList.remove('hidden');const videoScript=finalStory+'\n\nভিডিওটি ভালো লাগলে লাইক দিন, আপনার মতামত কমেন্টে জানান, বন্ধুদের সঙ্গে শেয়ার করুন, আর এমন আরও গল্প পেতে চ্যানেলটি সাবস্ক্রাইব করুন। ধন্যবাদ।';setStatus('Story তৈরি হয়েছে। Voice তৈরি হচ্ছে...',30);const wav=await makeNarration(videoScript,$('voice').value,$('language').value),wavURL=URL.createObjectURL(wav);$('audioDownload').href=wavURL;setStatus('গল্পের সঙ্গে মেলা ভিডিও ও Background Music তৈরি হচ্ছে। পেজ খোলা রাখুন...',60);const video=await renderVideo(wav,videoScript,$('musicStyle').value,$('style').value),ext='webm';$('formatNote').textContent='WebM ভিডিও তৈরি হয়েছে। গল্পের বিষয় অনুযায়ী Pixabay-এর HD ভিডিও ক্লিপ (মানুষের দৃশ্যসহ) পাওয়া গেলে ব্যবহার করা হয়েছে; সঙ্গে Zoom/Motion ও Background Music রয়েছে। উপযুক্ত ক্লিপ না পেলে প্রকৃতির আঁকা ল্যান্ডস্কেপ fallback হিসেবে থাকবে।'+(video.sceneCredits?.length?'\n\nব্যবহৃত Pixabay ক্লিপের উৎস/ক্রেডিট: '+video.sceneCredits.join('\n'):'');const videoURL=URL.createObjectURL(video);$('preview').src=videoURL;$('videoDownload').href=videoURL;$('videoDownload').download='ai-story-video.'+ext;$('videoDownload').textContent='⬇ Download Video ('+ext.toUpperCase()+')';$('videoPanel').classList.remove('hidden');const seo=await createSEO(finalStory,$('language').value);$('ytTitle').value=seo.title||'AI Story Video';$('ytDescription').value=seo.description||'';$('ytTags').value=(seo.tags||[]).join(', ');$('ytHashtags').value=(seo.hashtags||[]).join(' ');drawThumb(seo.thumbnailText||seo.title);$('seoPanel').classList.remove('hidden');setStatus('সম্পূর্ণ! Video, Narration, Thumbnail ও YouTube details তৈরি হয়েছে।',100)}catch(e){console.error('Story video generation error:',e);const detail=e?.message||e?.stack||String(e??'Unknown error (empty rejection)');setStatus('সমস্যা: '+detail+'\nআরও তথ্যের জন্য Browser Console (F12) দেখুন।')}finally{btn.disabled=false}});
$('storyDownload').onclick=()=>{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([finalStory],{type:'text/plain;charset=utf-8'}));a.download='ai-story.txt';a.click()};$('seoCopy').onclick=async()=>{const s=`TITLE\n${$('ytTitle').value}\n\nDESCRIPTION\n${$('ytDescription').value}\n\nTAGS\n${$('ytTags').value}\n\nHASHTAGS\n${$('ytHashtags').value}`;await navigator.clipboard.writeText(s);setStatus('YouTube details clipboard-এ copy হয়েছে।',100)};
(function setupVoiceEditor(){const videoInput=$('editVideo'),audioInput=$('editAudio'),mergeBtn=$('mergeVoice');if(!videoInput||!audioInput||!mergeBtn)return;let outputURL='';const status=$('mergeStatus');mergeBtn.addEventListener('click',async()=>{const videoFile=videoInput.files&&videoInput.files[0],audioFile=audioInput.files&&audioInput.files[0];if(!videoFile||!audioFile){status.textContent='প্রথমে Video এবং Narration Audio—দুটোই upload করুন।';return}if(videoFile.size+audioFile.size>500*1024*1024){status.textContent='দুটি file-এর মোট size 500 MB-এর বেশি। ছোট file ব্যবহার করুন।';return}if(!window.MediaRecorder||!HTMLMediaElement.prototype.captureStream){status.textContent='দুঃখিত, আপনার browser video recording support করছে না। Chrome বা Edge-এর latest version ব্যবহার করুন।';return}mergeBtn.disabled=true;let videoURL='',audioURL='',audioCtx=null,recorder=null;try{status.textContent='Video ও Audio প্রস্তুত হচ্ছে...';const video=$('mergedPreview');videoURL=URL.createObjectURL(videoFile);audioURL=URL.createObjectURL(audioFile);const narration=new Audio(audioURL);narration.preload='auto';video.src=videoURL;video.muted=false;video.loop=true;await Promise.all([new Promise((resolve,reject)=>{video.onloadedmetadata=resolve;video.onerror=()=>reject(new Error('Video file খোলা যাচ্ছে না।'))}),new Promise((resolve,reject)=>{narration.onloadedmetadata=resolve;narration.onerror=()=>reject(new Error('Audio file খোলা যাচ্ছে না।'))})]);const videoStream=video.captureStream();audioCtx=new AudioContext();const videoAudio=audioCtx.createMediaElementSource(video),voiceAudio=audioCtx.createMediaElementSource(narration),mix=audioCtx.createMediaStreamDestination();videoAudio.connect(mix);voiceAudio.connect(mix);videoAudio.connect(audioCtx.destination);mix.stream.getAudioTracks().forEach(track=>videoStream.addTrack(track));const mime=['video/webm;codecs=vp9,opus','video/webm;codecs=vp8,opus','video/webm'].find(type=>MediaRecorder.isTypeSupported(type));if(!mime)throw new Error('এই browser WebM recording support করছে না।');recorder=new MediaRecorder(videoStream,{mimeType:mime});const chunks=[];recorder.ondataavailable=e=>{if(e.data&&e.data.size)chunks.push(e.data)};const finished=new Promise((resolve,reject)=>{recorder.onstop=()=>resolve(new Blob(chunks,{type:'video/webm'}));recorder.onerror=e=>reject(e.error||new Error('Video recording ব্যর্থ হয়েছে।'))});await audioCtx.resume();await video.play();await narration.play();status.textContent='Narration video-তে যোগ হচ্ছে... কাজ শেষ না হওয়া পর্যন্ত এই page বন্ধ করবেন না।';recorder.start(1000);await new Promise(resolve=>{narration.onended=resolve});if(recorder.state!=='inactive')recorder.stop();const result=await finished;if(!result.size)throw new Error('তৈরি হওয়া video ফাঁকা। আবার চেষ্টা করুন।');if(outputURL)URL.revokeObjectURL(outputURL);outputURL=URL.createObjectURL(result);video.pause();video.loop=false;video.src=outputURL;video.classList.remove('hidden');const link=$('mergedDownload');link.href=outputURL;link.download='video-with-narration.webm';link.textContent='⬇ Download WebM Video with Narration';link.classList.remove('hidden');status.textContent='সম্পূর্ণ! WebM video তৈরি হয়েছে। নিচের link-এ click করে download করুন।'}catch(err){if(recorder&&recorder.state!=='inactive')recorder.stop();status.textContent='Video তৈরি করা যায়নি: '+(err&&err.message?err.message:String(err))+'। Chrome/Edge-এ আবার চেষ্টা করুন।'}finally{if(audioCtx)try{await audioCtx.close()}catch(e){}if(videoURL)URL.revokeObjectURL(videoURL);if(audioURL)URL.revokeObjectURL(audioURL);mergeBtn.disabled=false}})})();
