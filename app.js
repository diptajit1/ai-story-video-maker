const $=id=>document.getElementById(id);let finalStory='';
function setStatus(t,p){$('status').textContent=t;if(p!==undefined)$('progressBar').style.width=Math.max(0,Math.min(100,p))+'%'}
function splitText(text,max=6500){const out=[];let rest=text.trim();while(rest.length>max){let cut=Math.max(rest.lastIndexOf('\n',max),rest.lastIndexOf('।',max),rest.lastIndexOf('.',max),rest.lastIndexOf(' ',max));if(cut<max*.55)cut=max;out.push(rest.slice(0,cut).trim());rest=rest.slice(cut).trim()}if(rest)out.push(rest);return out}
async function postJSON(url,body){let r;try{r=await fetch(url,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)})}catch(err){throw new Error('Network error calling '+url+': '+(err?.message||String(err)))}const raw=await r.text();let j={};try{j=raw?JSON.parse(raw):{}}catch(parseError){throw new Error(url+' returned non-JSON response (HTTP '+r.status+'): '+raw.slice(0,300))}if(!r.ok)throw new Error(j.error||j.message||('HTTP '+r.status+' from '+url));return j}
async function makeStory(source,lang,style){const parts=splitText(source);let all='',previous='';for(let i=0;i<parts.length;i++){setStatus(`Story তৈরি হচ্ছে: অংশ ${i+1}/${parts.length}`,5+25*i/parts.length);const r=await postJSON('/api/story',{text:parts[i],language:lang,style,part:i+1,total:parts.length,previousEnding:previous});all+=(all?'\n\n':'')+r.story;previous=r.story.slice(-1400)}return all}
function splitNarration(text,max=3000){return splitText(text,max)}
function b64ToBytes(b64){const bin=atob(b64),a=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)a[i]=bin.charCodeAt(i);return a}
function joinPCM(chunks){let len=chunks.reduce((n,a)=>n+a.length,0),out=new Uint8Array(len),off=0;for(const a of chunks){out.set(a,off);off+=a.length}return out}
function wavBlob(pcm,sampleRate=24000){const h=new ArrayBuffer(44),v=new DataView(h);const write=(o,s)=>{for(let i=0;i<s.length;i++)v.setUint8(o+i,s.charCodeAt(i))};write(0,'RIFF');v.setUint32(4,36+pcm.length,true);write(8,'WAVE');write(12,'fmt ');v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,1,true);v.setUint32(24,sampleRate,true);v.setUint32(28,sampleRate*2,true);v.setUint16(32,2,true);v.setUint16(34,16,true);write(36,'data');v.setUint32(40,pcm.length,true);return new Blob([h,pcm],{type:'audio/wav'})}
async function makeNarration(story,voice){const chunks=splitNarration(story);const audio=[];for(let i=0;i<chunks.length;i++){setStatus(`Voice তৈরি হচ্ছে: অংশ ${i+1}/${chunks.length}`,30+25*i/chunks.length);const r=await postJSON('/api/voice',{text:chunks[i],voice});audio.push(b64ToBytes(r.audio));}return wavBlob(joinPCM(audio),24000)}
function drawThumb(title){const c=$('thumb'),x=c.getContext('2d'),g=x.createLinearGradient(0,0,1280,720);g.addColorStop(0,'#20113f');g.addColorStop(.55,'#6540b8');g.addColorStop(1,'#e27b65');x.fillStyle=g;x.fillRect(0,0,1280,720);for(let i=0;i<22;i++){x.beginPath();x.arc((i*173)%1280,(i*97)%720,20+(i%5)*12,0,Math.PI*2);x.fillStyle='rgba(255,255,255,.09)';x.fill()}x.fillStyle='#fff';x.font='bold 68px Arial';x.textAlign='center';const words=(title||'একটি অসাধারণ গল্প').split(' ');let lines=[],line='';for(const w of words){let t=(line+' '+w).trim();if(x.measureText(t).width>1050){lines.push(line);line=w}else line=t}if(line)lines.push(line);lines.slice(0,3).forEach((l,i)=>x.fillText(l,640,300+i*90));x.font='30px Arial';x.fillText('AI STORY • বাংলা গল্প',640,610);$('thumbDownload').href=c.toDataURL('image/png')}
function renderVideo(audioBlob,story){return new Promise((resolve,reject)=>{const canvas=document.createElement('canvas');canvas.width=1920;canvas.height=1080;const ctx=canvas.getContext('2d');const audio=new Audio();const audioURL=URL.createObjectURL(audioBlob);audio.src=audioURL;audio.preload='auto';audio.onloadedmetadata=()=>{const duration=audio.duration;if(!Number.isFinite(duration)||duration<=0){reject(new Error('Narration audio duration পাওয়া যায়নি।'));return}const stream=canvas.captureStream(30);let audioCtx,source,dest;try{audioCtx=new AudioContext();source=audioCtx.createMediaElementSource(audio);dest=audioCtx.createMediaStreamDestination();source.connect(dest);source.connect(audioCtx.destination);dest.stream.getAudioTracks().forEach(t=>stream.addTrack(t))}catch(e){reject(new Error('Audio capture চালু করা যায়নি: '+e.message));return}const mime=MediaRecorder.isTypeSupported('video/webm;codecs=vp9,opus')?'video/webm;codecs=vp9,opus':'video/webm';const rec=new MediaRecorder(stream,{mimeType:mime,videoBitsPerSecond:5000000});const pieces=[];rec.ondataavailable=e=>{if(e.data.size)pieces.push(e.data)};rec.onerror=e=>reject(e.error||new Error('Video recording failed'));rec.onstop=()=>{stream.getTracks().forEach(t=>t.stop());audioCtx.close();URL.revokeObjectURL(audioURL);resolve(new Blob(pieces,{type:'video/webm'}))};let start=0,raf;const phrases=story.split(/(?<=[।.!?])\s+/).filter(Boolean);function frame(now){if(!start)start=now;const elapsed=(now-start)/1000;const t=elapsed;const grad=ctx.createLinearGradient(0,0,1920,1080);grad.addColorStop(0,'#17102e');grad.addColorStop(.55,'#39246e');grad.addColorStop(1,'#9d526a');ctx.fillStyle=grad;ctx.fillRect(0,0,1920,1080);for(let i=0;i<35;i++){const xx=(i*211+t*(12+i%4)*((i%2)?1:-1)+2200)%1920,yy=(i*137+Math.sin(t*.5+i)*50+1080)%1080;ctx.beginPath();ctx.arc(xx,yy,12+(i%5)*8,0,Math.PI*2);ctx.fillStyle='rgba(255,255,255,.10)';ctx.fill()}ctx.strokeStyle='rgba(255,255,255,.18)';ctx.lineWidth=5;ctx.beginPath();ctx.arc(960,440,210+Math.sin(t*1.4)*18,0,Math.PI*2);ctx.stroke();ctx.fillStyle='rgba(255,255,255,.10)';ctx.beginPath();ctx.arc(960,440,155,0,Math.PI*2);ctx.fill();ctx.fillStyle='#fff';ctx.textAlign='center';ctx.font='bold 58px Arial';ctx.fillText('AI STORY',960,180);let idx=Math.min(phrases.length-1,Math.floor(elapsed/Math.max(4,duration/Math.max(1,phrases.length))));let text=phrases[idx]||'';ctx.font='bold 48px Arial';const max=1450;let lines=[],line='';for(const w of text.split(' ')){const test=(line+' '+w).trim();if(ctx.measureText(test).width>max){lines.push(line);line=w}else line=test}if(line)lines.push(line);lines.slice(0,3).forEach((l,i)=>ctx.fillText(l,960,790+i*68));ctx.font='30px Arial';ctx.fillStyle='rgba(255,255,255,.8)';ctx.fillText('একটি গল্প • একটি অনুভূতি',960,1000);if(elapsed<duration)raf=requestAnimationFrame(frame);else cancelAnimationFrame(raf)}rec.start(1000);requestAnimationFrame(frame);audio.play().catch(e=>{rec.stop();reject(new Error('Narration playback শুরু হয়নি: '+e.message))});audio.onended=()=>setTimeout(()=>{if(rec.state!=='inactive')rec.stop()},500)};audio.onerror=()=>reject(new Error('Narration WAV load করা যায়নি'))})}

let ffmpegEnginePromise=null;
async function convertWebMToMP4(webmBlob,onStatus=setStatus){
  onStatus('MP4 converter চালু হচ্ছে... প্রথমবার প্রায় ৩০ MB download হতে পারে।',92);
  if(!ffmpegEnginePromise){
    ffmpegEnginePromise=(async()=>{
      const ffmpegBase='https://cdn.jsdelivr.net/npm/@ffmpeg/ffmpeg@0.12.15/dist/esm';
      const coreBase='https://cdn.jsdelivr.net/npm/@ffmpeg/core@0.12.10/dist/umd';
      const [{FFmpeg},{toBlobURL}]=await Promise.all([
        import('https://cdn.jsdelivr.net/npm/@ffmpeg/ffmpeg@0.12.15/dist/esm/index.js'),
        import('https://cdn.jsdelivr.net/npm/@ffmpeg/util@0.12.2/dist/esm/index.js')
      ]);
      const workerResponse=await fetch(ffmpegBase+'/worker.js');
      if(!workerResponse.ok)throw new Error('FFmpeg worker download হয়নি ('+workerResponse.status+').');
      let workerSource=await workerResponse.text();
      workerSource=workerSource
        .replaceAll('"./const.js"','"'+ffmpegBase+'/const.js"')
        .replaceAll("'./const.js'","'"+ffmpegBase+"/const.js'")
        .replaceAll('"./errors.js"','"'+ffmpegBase+'/errors.js"')
        .replaceAll("'./errors.js'","'"+ffmpegBase+"/errors.js'");
      const classWorkerURL=URL.createObjectURL(new Blob([workerSource],{type:'text/javascript'}));
      const ffmpeg=new FFmpeg();
      try{
        const [coreURL,wasmURL]=await Promise.all([
          toBlobURL(coreBase+'/ffmpeg-core.js','text/javascript'),
          toBlobURL(coreBase+'/ffmpeg-core.wasm','application/wasm')
        ]);
        await ffmpeg.load({classWorkerURL,coreURL,wasmURL});
        return {ffmpeg,classWorkerURL};
      }catch(error){
        URL.revokeObjectURL(classWorkerURL);
        ffmpeg.terminate();
        throw error;
      }
    })().catch(error=>{ffmpegEnginePromise=null;throw error});
  }
  const engine=await ffmpegEnginePromise;
  const ffmpeg=engine.ffmpeg;
  const inputName='input-'+Date.now()+'.webm';
  const outputName='output-'+Date.now()+'.mp4';
  try{
    onStatus('ভিডিও MP4-এ convert হচ্ছে। Video বড় হলে কয়েক মিনিট লাগতে পারে...',96);
    await ffmpeg.writeFile(inputName,new Uint8Array(await webmBlob.arrayBuffer()));
    const code=await ffmpeg.exec([
      '-i',inputName,'-map','0:v:0','-map','0:a:0?','-c:v','libx264',
      '-preset','ultrafast','-crf','23','-pix_fmt','yuv420p',
      '-c:a','aac','-b:a','128k','-movflags','+faststart','-threads','2',outputName
    ]);
    if(code!==0)throw new Error('FFmpeg conversion failed. Video codec/format support নাও থাকতে পারে।');
    const data=await ffmpeg.readFile(outputName);
    if(!data||!data.length)throw new Error('MP4 file তৈরি হয়নি।');
    return new Blob([data],{type:'video/mp4'});
  }finally{
    try{await ffmpeg.deleteFile(inputName)}catch(e){}
    try{await ffmpeg.deleteFile(outputName)}catch(e){}
  }
}

async function createSEO(story,lang){setStatus('YouTube Title, Description ও Tags তৈরি হচ্ছে...',82);return postJSON('/api/youtube',{story:story.slice(0,18000),language:lang})}
$('generate').addEventListener('click',async()=>{const source=$('sourceText').value.trim();if(!source){setStatus('প্রথমে আপনার Text লিখুন।');return}const btn=$('generate');btn.disabled=true;$('videoPanel').classList.add('hidden');$('seoPanel').classList.add('hidden');$('storyPanel').classList.add('hidden');try{finalStory=await makeStory(source,$('language').value,$('style').value);$('storyText').textContent=finalStory;$('storyPanel').classList.remove('hidden');setStatus('Story তৈরি হয়েছে। Voice তৈরি হচ্ছে...',30);const wav=await makeNarration(finalStory,$('voice').value);const wavURL=URL.createObjectURL(wav);$('audioDownload').href=wavURL;setStatus('Graphics Video render হচ্ছে। এই সময় পেজ খোলা রাখুন...',60);let video=await renderVideo(wav,finalStory);video=await convertWebMToMP4(video);const ext='mp4';$('formatNote').textContent='MP4 (H.264 video + AAC audio) তৈরি হয়েছে। YouTube, mobile এবং editing software-এ ব্যবহার করতে পারবেন।';const videoURL=URL.createObjectURL(video);$('preview').src=videoURL;$('videoDownload').href=videoURL;$('videoDownload').download='ai-story-video.'+ext;$('videoDownload').textContent='⬇ Download Video ('+ext.toUpperCase()+')';$('videoPanel').classList.remove('hidden');const seo=await createSEO(finalStory,$('language').value);$('ytTitle').value=seo.title||'AI Story Video';$('ytDescription').value=seo.description||'';$('ytTags').value=(seo.tags||[]).join(', ');$('ytHashtags').value=(seo.hashtags||[]).join(' ');drawThumb(seo.thumbnailText||seo.title);$('seoPanel').classList.remove('hidden');setStatus('সম্পূর্ণ! Video, Narration, Thumbnail ও YouTube details তৈরি হয়েছে।',100)}catch(e){console.error('Story video generation error:',e);const detail=e?.message||e?.stack||String(e??'Unknown error (empty rejection)');setStatus('সমস্যা: '+detail+'\nআরও তথ্যের জন্য Browser Console (F12) দেখুন।')}finally{btn.disabled=false}});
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
      const mp4=await convertWebMToMP4(result,message=>{status.textContent=message});
      if(outputURL)URL.revokeObjectURL(outputURL);
      outputURL=URL.createObjectURL(mp4);
      video.pause();
      video.loop=false;
      video.src=outputURL;
      video.classList.remove('hidden');
      const link=$('mergedDownload');
      link.href=outputURL;
      link.download='video-with-narration.mp4';
      link.textContent='⬇ Download MP4 Video with Narration';
      link.classList.remove('hidden');
      status.textContent='সম্পূর্ণ! MP4 video তৈরি হয়েছে। নিচের link-এ click করে download করুন।';
    }catch(err){
      if(recorder&&recorder.state!=='inactive')recorder.stop();
      status.textContent='MP4 তৈরি করা যায়নি: '+(err&&err.message?err.message:String(err))+'। Chrome/Edge-এ আবার চেষ্টা করুন; WebM download দেখানো হবে না।';
    }finally{
      if(audioCtx)try{await audioCtx.close()}catch(e){}
      if(videoURL)URL.revokeObjectURL(videoURL);
      if(audioURL)URL.revokeObjectURL(audioURL);
      mergeBtn.disabled=false;
    }
  });
})();
