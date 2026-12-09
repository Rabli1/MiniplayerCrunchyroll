(() => {
  if (window.__crMiniInstalled) return;
  window.__crMiniInstalled = true;
  const defaults = {auto:false, subs:true, mode:'custom'};
  let prefs = {...defaults}, pipWindow = null, currentVideo = null, ui = null, opening = false, lastAutoAttempt = 0;
  chrome.storage.sync.get(defaults).then(p => {prefs=p;}).catch(()=>{});
  chrome.storage.onChanged.addListener((changes,area)=>{
    if(area==='sync') for(const [key,change] of Object.entries(changes)) prefs[key]=change.newValue;
  });
  const findVideo = () => [...document.querySelectorAll('video')].filter(v => v.readyState > 0 || v.currentSrc).sort((a,b)=> (b.videoWidth*b.videoHeight)-(a.videoWidth*a.videoHeight))[0] || document.querySelector('video');
  const format = n => Number.isFinite(n) ? `${Math.floor(n/60)}:${String(Math.floor(n%60)).padStart(2,'0')}` : '--:--';
  const isOpen = () => Boolean(pipWindow && !pipWindow.closed) || Boolean(currentVideo && document.pictureInPictureElement === currentVideo);
  function closePlayer(){
    if(pipWindow && !pipWindow.closed) pipWindow.close();
    else if(document.pictureInPictureElement) document.exitPictureInPicture().catch(()=>{});
  }
  async function toggle(){
    if(isOpen()){closePlayer();return 'Mini-player closed.';}
    const video=findVideo();
    if(!video) throw Error('No video found. Start an episode first.');
    if(prefs.mode==='native') await openNative(video);
    else await openCustom(video);
    return 'Mini-player opened.';
  }
  async function openNative(video){
    if(!document.pictureInPictureEnabled || !video.requestPictureInPicture) {
      throw Error('Native Picture-in-Picture is unavailable for this video.');
    }
    // Some players set this advisory HTML attribute. Removing it does not bypass DRM
    // or Chrome's browser-level PiP restrictions.
    const originalAttribute = video.getAttribute('disablepictureinpicture');
    const originallyDisabled = video.disablePictureInPicture;
    video.disablePictureInPicture = false;
    video.removeAttribute('disablepictureinpicture');
    const restoreSetting = () => {
      video.removeEventListener('leavepictureinpicture', restoreSetting);
      if (originalAttribute !== null) video.setAttribute('disablepictureinpicture', originalAttribute);
      else video.removeAttribute('disablepictureinpicture');
      video.disablePictureInPicture = originallyDisabled;
    };
    try {
      currentVideo=video;
      await video.requestPictureInPicture();
      video.addEventListener('leavepictureinpicture', restoreSetting, {once:true});
    } catch (err) {
      restoreSetting();
      if (err?.name === 'NotAllowedError') {
        throw Error('Chrome blocked Picture-in-Picture. Start playback and click the extension again. DRM or player restrictions may still apply.');
      }
      throw err;
    }
  }
  function makeButton(doc,label,title,fn){
    const button=doc.createElement('button');button.textContent=label;button.title=title;button.type='button';button.addEventListener('click',fn);return button;
  }
  function makeUI(doc,video){
    const style=doc.createElement('style');
    style.textContent=`*{box-sizing:border-box}html,body{margin:0;width:100%;height:100%;overflow:hidden;background:#0b0d12;color:#f5f5f5;font:12px system-ui}#root{height:100%;display:flex;flex-direction:column}#stage{position:relative;flex:1;min-height:0;background:#000;display:flex;align-items:center;justify-content:center}video{display:block;width:100%;height:100%;object-fit:contain}#subs{position:absolute;bottom:8%;width:94%;left:3%;text-align:center;color:white;font-size:clamp(13px,3vw,22px);font-weight:700;text-shadow:0 2px 4px black,0 0 8px black;pointer-events:none;white-space:pre-line}#controls{background:#161b25;padding:6px 9px;display:flex;align-items:center;gap:6px;flex-wrap:wrap}button,select{background:#292f3c;color:white;border:0;border-radius:5px;padding:5px 7px;cursor:pointer}button:hover{background:#ff9632;color:black}input[type=range]{accent-color:#ff9632}#seek{flex:1;min-width:55px}#volume{width:65px}#time{white-space:nowrap;font-variant-numeric:tabular-nums}#note{color:#ffb468;font-size:10px;padding:2px 8px;background:#161b25}`;
    doc.head.appendChild(style);
    const root=doc.createElement('div');root.id='root';
    const stage=doc.createElement('div');stage.id='stage';stage.appendChild(video);
    const subs=doc.createElement('div');subs.id='subs';stage.appendChild(subs);root.appendChild(stage);
    const controls=doc.createElement('div');controls.id='controls';
    const back=makeButton(doc,'↶ 10','Back 10 seconds',()=>{video.currentTime=Math.max(0,video.currentTime-10)});
    const play=makeButton(doc,'⏸','Play / pause',()=>{if(video.paused)video.play().catch(()=>{});else video.pause()});
    const forward=makeButton(doc,'10 ↷','Forward 10 seconds',()=>{video.currentTime=Math.min(Number.isFinite(video.duration)?video.duration:Infinity,video.currentTime+10)});
    const seek=doc.createElement('input');seek.id='seek';seek.type='range';seek.min='0';seek.max='1000';seek.value='0';seek.title='Seek';
    seek.addEventListener('input',()=>{if(Number.isFinite(video.duration)&&video.duration>0)video.currentTime=video.duration*Number(seek.value)/1000});
    const time=doc.createElement('span');time.id='time';
    const volume=doc.createElement('input');volume.id='volume';volume.type='range';volume.min='0';volume.max='1';volume.step='0.05';volume.value=String(video.volume);volume.title='Volume';volume.addEventListener('input',()=>{video.volume=Number(volume.value);video.muted=false});
    const speed=doc.createElement('select');speed.title='Playback speed';for(const n of [0.5,0.75,1,1.25,1.5,1.75,2]){const option=doc.createElement('option');option.value=String(n);option.textContent=`${n}×`;speed.appendChild(option)}speed.value=String(video.playbackRate);speed.addEventListener('change',()=>{video.playbackRate=Number(speed.value)});
    const captions=makeButton(doc,'CC','Toggle subtitle attempt',()=>{prefs.subs=!prefs.subs;chrome.storage.sync.set({subs:prefs.subs}).catch(()=>{})});
    const restore=makeButton(doc,'↗','Return to Crunchyroll',()=>{closePlayer();window.focus()});
    controls.append(back,play,forward,seek,time,volume,speed,captions,restore);root.appendChild(controls);
    const note=doc.createElement('div');note.id='note';note.textContent='Subtitles: best effort; DRM/player overlays may not work.';root.appendChild(note);doc.body.appendChild(root);
    const update=()=>{
      if(!doc.defaultView || doc.defaultView.closed) return;
      play.textContent=video.paused?'▶':'⏸';time.textContent=`${format(video.currentTime)} / ${format(video.duration)}`;
      if(Number.isFinite(video.duration)&&video.duration>0)seek.value=String(Math.round(video.currentTime/video.duration*1000));
      volume.value=String(video.volume);speed.value=String(video.playbackRate);
      subs.textContent=prefs.subs?getCaptions(video):'';
      captions.style.color=prefs.subs?'#ff9632':'#ddd';
    };
    const timer=setInterval(update,300);update();
    return ()=>clearInterval(timer);
  }
  function getCaptions(video){
    // Only browser-exposed active TextTracks; Crunchyroll may render subtitles separately.
    try {for(const track of video.textTracks){if(track.mode==='showing' && track.activeCues?.length){return [...track.activeCues].map(c=>c.text||'').join('\n').replace(/<[^>]*>/g,'');}}}catch{}
    return '';
  }
  async function openCustom(video){
    if(!('documentPictureInPicture' in window)) throw Error('Custom window requires Chrome 116+; select Native mode in settings.');
    if(opening) return;
    opening=true;
    try{
      const win=await window.documentPictureInPicture.requestWindow({width:520,height:340});
      pipWindow=win;currentVideo=video;
      const originalParent=video.parentNode;
      const originalNext=video.nextSibling;
      const originalStyle=video.getAttribute('style');
      let cleanup=()=>{};
      const restore=()=>{
        cleanup();
        if(originalParent?.isConnected){
          if(originalNext?.parentNode===originalParent)originalParent.insertBefore(video,originalNext);
          else originalParent.appendChild(video);
        } else document.body.appendChild(video);
        if(originalStyle===null)video.removeAttribute('style');else video.setAttribute('style',originalStyle);
        if(pipWindow===win)pipWindow=null;
      };
      try {cleanup=makeUI(win.document,video);win.addEventListener('pagehide',restore,{once:true});}
      catch(err){restore();win.close();throw err;}
    }finally{opening=false;}
  }
  chrome.runtime.onMessage.addListener((msg,sender,sendResponse)=>{
    if(msg.type==='TOGGLE') {toggle().then(message=>sendResponse({message})).catch(err=>sendResponse({message:err.message}));return true;}
    if(msg.type==='PREFS')return false;
  });
  document.addEventListener('visibilitychange',async()=>{
    if(!document.hidden || !prefs.auto || isOpen() || opening) return;
    if(Date.now()-lastAutoAttempt<4000)return;
    const video=findVideo();if(!video || video.paused || video.ended)return;
    lastAutoAttempt=Date.now();
    // Automatic custom PiP may be rejected without user activation. Native may also be blocked.
    try{if(prefs.mode==='native')await openNative(video);else await openCustom(video);}catch{}
  });
})();
