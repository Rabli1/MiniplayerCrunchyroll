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

  // Use only navigation exposed by Crunchyroll; never guess episode identifiers.
  function nextEpisode(report){
    const selectors=[
      'a[data-testid="next-episode-btn"][href]',
      'a[data-testid*="next-episode"][href]',
      'a[aria-label*="Next Episode" i][href]',
      'a[aria-label*="Épisode suivant" i][href]',
      'a[rel="next"][href]'
    ];
    let next=null;
    for(const selector of selectors){
      next=[...document.querySelectorAll(selector)].find(a=>{
        try{const u=new URL(a.href,location.href);return u.origin===location.origin&&u.pathname!==location.pathname&&u.pathname.includes('/watch/');}
        catch{return false;}
      });
      if(next)break;
    }
    if(!next){
      next=[...document.querySelectorAll('a[href*="/watch/"]')].find(a=>
        a.href!==location.href&&/^(next episode|watch next|épisode suivant|prochain épisode)$/i.test((a.getAttribute('aria-label')||a.textContent||'').trim()));
    }
    const button= !next&&[...document.querySelectorAll('button')].find(b=>
      /^(next episode|watch next|épisode suivant|prochain épisode)$/i.test((b.getAttribute('aria-label')||b.title||b.textContent||'').trim()));
    if(!next&&!button){report('Next episode unavailable');return;}
    closePlayer();
    if(next)location.assign(next.href);else button.click();
  }
  const icons={
    back:'<path d="M4 12h16M10 6l-6 6 6 6"/>',
    play:'<path d="m8 5 11 7-11 7z" fill="currentColor" stroke="none"/>',
    pause:'<rect x="6" y="5" width="4" height="14" fill="currentColor" stroke="none"/><rect x="14" y="5" width="4" height="14" fill="currentColor" stroke="none"/>',
    forward:'<path d="M20 12H4m10-6 6 6-6 6"/>',
    next:'<path d="m5 5 10 7-10 7z" fill="currentColor" stroke="none"/><path d="M19 5v14"/>',
    volume:'<path d="M11 5 6 9H3v6h3l5 4z"/><path d="M15 9a5 5 0 0 1 0 6M18 6a9 9 0 0 1 0 12"/>',
    cc:'<rect x="2.5" y="5" width="19" height="14" rx="3"/><path d="M10 10a3 3 0 1 0 0 4M18 10a3 3 0 1 0 0 4"/>',
    restore:'<path d="M10 4H5v5M5 4l7 7"/><path d="M12 5h7v14H5v-7"/>'
  };
  function makeButton(doc,icon,title,fn){
    const button=doc.createElement('button');button.type='button';button.className='icon';
    button.title=title;button.setAttribute('aria-label',title);
    button.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">'+icons[icon]+'</svg>';
    button.addEventListener('click',fn);return button;
  }
  function makeUI(doc,video){
    const style=doc.createElement('style');
    style.textContent='*{box-sizing:border-box}html,body{margin:0;width:100%;height:100%;overflow:hidden;background:#000;color:white;font:12px system-ui}#root{position:relative;width:100%;height:100%;background:#000}#stage{position:absolute;inset:0;display:flex;align-items:center;justify-content:center}video{width:100%;height:100%;object-fit:contain}#subs{position:absolute;bottom:17%;left:4%;width:92%;text-align:center;white-space:pre-line;font-size:clamp(13px,3vw,21px);font-weight:650;text-shadow:0 1px 5px #000,0 0 8px #000;pointer-events:none}#controls{position:absolute;left:0;right:0;bottom:0;display:flex;align-items:center;gap:3px;padding:24px 8px 7px;background:linear-gradient(transparent,rgba(0,0,0,.85));opacity:0;transition:opacity .18s}#root:hover #controls,#root:focus-within #controls{opacity:1}.icon{width:30px;height:30px;flex:0 0 30px;display:grid;place-items:center;padding:6px;color:white;border:0;border-radius:7px;cursor:pointer;background:transparent}.icon:hover,.icon:focus-visible{background:rgba(255,255,255,.2)}.icon svg{width:19px;height:19px}.icon.active{color:#ff9730}input[type=range]{height:3px;min-width:0;accent-color:#ff9730;cursor:pointer}#seek{flex:1}#volume{width:43px;flex:0 1 43px}#speed{background:transparent;border:0;color:white;width:43px;font:600 11px system-ui}#speed option{background:#181818}#alert{position:absolute;top:10px;left:50%;transform:translateX(-50%);background:rgba(0,0,0,.82);border-radius:6px;padding:8px 12px;display:none;white-space:nowrap}#alert.visible{display:block}@media(max-width:400px){#volume,#volume-icon,#speed{display:none}.icon{width:28px;flex-basis:28px}}';
    doc.head.appendChild(style);
    const root=doc.createElement('div');root.id='root';
    const stage=doc.createElement('div');stage.id='stage';stage.appendChild(video);
    const subs=doc.createElement('div');subs.id='subs';stage.appendChild(subs);root.appendChild(stage);
    const alert=doc.createElement('div');alert.id='alert';alert.setAttribute('role','status');root.appendChild(alert);
    const report=message=>{alert.textContent=message;alert.classList.add('visible');};
    const controls=doc.createElement('div');controls.id='controls';
    const back=makeButton(doc,'back','Back 10 seconds',()=>{video.currentTime=Math.max(0,video.currentTime-10)});
    const play=makeButton(doc,'pause','Play / pause',()=>{if(video.paused)video.play().catch(()=>{});else video.pause()});
    const forward=makeButton(doc,'forward','Forward 10 seconds',()=>{video.currentTime=Math.min(Number.isFinite(video.duration)?video.duration:Infinity,video.currentTime+10)});
    const episode=makeButton(doc,'next','Next episode',()=>nextEpisode(report));
    const seek=doc.createElement('input');seek.id='seek';seek.type='range';seek.min='0';seek.max='1000';seek.value='0';seek.title='Seek';seek.setAttribute('aria-label','Seek');
    seek.addEventListener('input',()=>{if(Number.isFinite(video.duration)&&video.duration>0)video.currentTime=video.duration*Number(seek.value)/1000});
    const volumeIcon=makeButton(doc,'volume','Mute / unmute',()=>{video.muted=!video.muted});volumeIcon.id='volume-icon';
    const volume=doc.createElement('input');volume.id='volume';volume.type='range';volume.min='0';volume.max='1';volume.step='0.05';volume.value=String(video.volume);volume.title='Volume';volume.setAttribute('aria-label','Volume');volume.addEventListener('input',()=>{video.volume=Number(volume.value);video.muted=false});
    const speed=doc.createElement('select');speed.id='speed';speed.title='Playback speed';speed.setAttribute('aria-label','Playback speed');
    for(const n of [0.5,0.75,1,1.25,1.5,1.75,2]){const option=doc.createElement('option');option.value=String(n);option.textContent=n+'×';speed.appendChild(option)}
    speed.value=String(video.playbackRate);speed.addEventListener('change',()=>{video.playbackRate=Number(speed.value)});
    const captions=makeButton(doc,'cc','Subtitles',()=>{prefs.subs=!prefs.subs;chrome.storage.sync.set({subs:prefs.subs}).catch(()=>{})});
    const restore=makeButton(doc,'restore','Return to Crunchyroll',()=>{closePlayer();window.focus()});
    controls.append(back,play,forward,episode,seek,volumeIcon,volume,speed,captions,restore);root.appendChild(controls);doc.body.appendChild(root);
    const update=()=>{
      if(!doc.defaultView||doc.defaultView.closed)return;
      play.querySelector('svg').innerHTML=video.paused?icons.play:icons.pause;
      if(Number.isFinite(video.duration)&&video.duration>0)seek.value=String(Math.round(video.currentTime/video.duration*1000));
      volume.value=String(video.muted?0:video.volume);speed.value=String(video.playbackRate);
      subs.textContent=prefs.subs?getCaptions(video):'';captions.classList.toggle('active',Boolean(prefs.subs));
    };
    const timer=setInterval(update,350);update();return ()=>clearInterval(timer);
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
