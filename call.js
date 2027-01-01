/* DuoSpark — voice and video calls that stay on while you play, watch or do a date.
   One call bar sits above every screen, so changing screen or game never drops the call.
   Sound and video go directly between the two phones (WebRTC); only the set-up messages use the couple's channel. */
(function(){
'use strict';
var C=window.DSCall={on:false,joined:false,ring:null,mic:true,cam:false,big:false,status:'',pcam:false,pmic:true,sid:'',psid:'',seenRing:''};
var pc=null,stream=null,vsender=null,making=false,ignoring=false,iceQ=[],ringT=null,iceCache=null,iceAt=0,graceT=null,restarts=0;
function $(id){return document.getElementById(id);}
function me(){return curUser();}
function pal(){var u=me();return u?partnerOf(u):null;}
function pn(){var p=pal(),u=me();return he(p?p.name:(u&&u.partnerName)||'your partner');}
function polite(){var u=me(),p=pal();return !!(u&&p&&String(u.id)<String(p.id));}
function rid(){return Math.random().toString(36).slice(2,10);}
async function sig(type,data){
  var m=Object.assign({type:type,from:me().id,name:me().name,sid:C.sid,to:C.psid||''},data||{});
  if(DSP.testBus){DSP.testBus.postMessage({_sig:m,from:m.from});return true;}
  var ch=await setupVideoChannel();if(!ch)return false;
  try{return (await ch.send({type:'broadcast',event:'signal',payload:m}))==='ok';}catch(e){return false;}
}
var icePending=null;
function iceServers(){return icePending||(icePending=loadIce().finally(function(){icePending=null;}));}
async function loadIce(){
  var base=[{urls:['stun:stun.l.google.com:19302','stun:stun.cloudflare.com:3478']}];
  if(iceCache&&Date.now()-iceAt<4*36e5)return base.concat(iceCache);
  try{var r=await Promise.race([duoSparkApiFetch('/api/ice',{method:'POST'}),new Promise(function(_,x){setTimeout(x,4000,new Error('slow'));})]);
    if(r.ok){iceCache=(await r.json()).iceServers||[];iceAt=Date.now();}}catch(e){}
  return base.concat(iceCache||[]);
}
function mediaError(e){
  var n=e&&e.name;
  if(n==='NotAllowedError'||n==='SecurityError')return 'Please allow the microphone'+(C.cam?' and camera':'')+' for DuoSpark in your browser settings, then try again.';
  if(n==='NotFoundError')return 'No '+(C.cam?'camera or ':'')+'microphone was found on this device.';
  if(n==='NotReadableError')return 'Another app is using your '+(C.cam?'camera or ':'')+'microphone. Close it and try again.';
  return 'The call could not start. Please try again.';
}
async function getMedia(video){
  if(!navigator.mediaDevices||!navigator.mediaDevices.getUserMedia)throw new Error('unsupported');
  return navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true,autoGainControl:true},video:video?{facingMode:'user',width:{ideal:640},height:{ideal:480},frameRate:{max:24}}:false});
}
// video: true = video call, false = voice only
C.start=async function(video){
  var u=me();if(!u||!u.coupleId){showToast('Calls work once your partner has joined.');return;}
  if(C.on){if(video&&!C.cam)C.toggleCam();return;}
  if(C.busy)return;C.busy=true;
  C.cam=!!video;
  try{stream=await getMedia(C.cam);}
  catch(e){
    if(C.cam&&e&&(e.name==='NotFoundError'||e.name==='NotReadableError')){C.cam=false;try{stream=await getMedia(false);showToast('No camera available, so this is a voice call.');}catch(e2){e=e2;}}
    if(!stream){C.busy=false;showToast(mediaError(e));C.cam=false;return;}
  }
  C.busy=false;C.on=true;C.mic=true;C.sid=rid();C.joined=false;restarts=0;
  VIDEO.localStream=stream;VIDEO.started=true;
  var answering=!!C.ring;C.ring=null;hideRing();
  C.status=answering?'Connecting…':'Calling '+pn()+'…';
  paint();
  iceServers(); // warm up
  var ok=await sig(answering?'call-join':'call-ring',{video:C.cam});
  if(!ok&&!DSP.testBus)C.status='Live connection is down. Retrying…';
  if(!answering)DSP.persistLive('call',{sid:C.sid,video:C.cam});
  clearInterval(ringT);ringT=setInterval(function(){if(!C.on||C.joined){clearInterval(ringT);return;}sig(answering?'call-join':'call-ring',{video:C.cam});if(!answering&&LIVE.state==='on')C.status='Calling '+pn()+'…';paintStatus();},3000);
  paint();
};
C.accept=function(video){C.start(video);};
C.decline=function(){var r=C.ring;C.ring=null;hideRing();if(r){C.seenRing=r.sid;C.psid=r.sid;sig('call-decline');C.psid='';DSP.persistLive('call',null);}paint();};
C.end=function(send){
  if(send!==false&&C.on){sig('call-bye');DSP.persistLive('call',null);}
  clearInterval(ringT);clearTimeout(graceT);closePc();
  if(stream)stream.getTracks().forEach(function(t){t.stop();});stream=null;
  C.on=C.joined=C.cam=C.pcam=false;C.status='';C.psid='';C.ring=null;hideRing();VIDEO.localStream=null;VIDEO.started=false;
  ['remote-video','local-video'].forEach(function(i){var v=$(i);if(v)v.srcObject=null;});
  if(window.renderHostPanel)renderHostPanel();paint();
};
function closePc(){if(pc){pc.onicecandidate=pc.ontrack=pc.onnegotiationneeded=pc.onconnectionstatechange=null;try{pc.close();}catch(e){}}pc=null;VIDEO.pc=null;vsender=null;iceQ=[];making=false;ignoring=false;
  if(window.HOST){HOST.peerSender=null;HOST.origTrack=null;HOST.remoteSrc=null;}}
async function connect(){
  closePc();C.joined=true;clearInterval(ringT);
  C.status='Connecting…';paint();
  var mine=C.sid,cfg=await iceServers();
  if(!C.on||C.sid!==mine||pc)return;
  pc=VIDEO.pc=new RTCPeerConnection({iceServers:cfg});
  var my=pc;
  pc.onicecandidate=function(e){if(e.candidate)sig('call-ice',{data:e.candidate.toJSON()});};
  pc.ontrack=function(e){var v=$('remote-video');if(!v)return;if(v.srcObject!==e.streams[0])v.srcObject=e.streams[0];playRemote();};
  pc.onnegotiationneeded=async function(){try{making=true;await my.setLocalDescription();await sig('call-desc',{data:my.localDescription.toJSON()});}catch(e){console.warn('call offer',e);}finally{making=false;}};
  pc.onconnectionstatechange=function(){if(pc!==my)return;var st=my.connectionState;clearTimeout(graceT);
    if(st==='connected'){restarts=0;C.status='On call';sig('call-state',{mic:C.mic,cam:C.cam});setTimeout(function(){if(window.hostWireRemote){hostWireRemote();hostRoute();renderHostPanel();}},300);}
    else if(st==='disconnected'){C.status='Reconnecting…';graceT=setTimeout(retryIce,4000);}
    else if(st==='failed')retryIce();
    paint();};
  function retryIce(){if(pc!==my||my.connectionState==='connected')return;
    if(restarts++<3){C.status='Reconnecting…';try{my.restartIce();}catch(e){}graceT=setTimeout(function(){if(pc===my&&my.connectionState!=='connected')retryIce();},9000);}
    else C.status='Could not connect. One of you may be on a network that blocks calls. Try Wi-Fi.';
    paintStatus();}
  graceT=setTimeout(function(){if(pc===my&&my.connectionState!=='connected')retryIce();},15000);
  stream.getTracks().forEach(function(t){var s=my.addTrack(t,stream);if(t.kind==='video')vsender=s;});
  var q=iceQ;iceQ=[];q.forEach(function(m){C.onSignal(m);});
}
C.onSignal=async function(m){
  var u=me();if(!u||!m||m.from===u.id)return;
  if(m.to&&C.on&&m.to!==C.sid&&m.type!=='call-ring')return; // meant for an earlier call
  if(m.type==='call-ring'||m.type==='call-join'){
    if(C.on){ // both pressed call, or the partner came back after a refresh
      if(C.psid===m.sid&&C.joined){if(m.type==='call-ring')sig('call-join',{video:C.cam});return;}
      C.psid=m.sid;C.pcam=!!m.video;sig('call-join',{video:C.cam});await connect();return;
    }
    if(m.type==='call-ring')C.incoming(m);return;
  }
  if(m.type==='call-decline'){if(C.on&&!C.joined){C.end(false);showToast((m.name||'Your partner')+' can’t talk right now.');}return;}
  if(m.type==='call-bye'){if(C.ring&&C.ring.sid===m.sid){C.ring=null;hideRing();paint();return;}if(C.on&&(!C.psid||m.sid===C.psid)){C.end(false);showToast((m.name||'Your partner')+' left the call.');}return;}
  if(!C.on)return;
  if(m.type==='call-state'){C.pmic=!!m.mic;C.pcam=!!m.cam;paint();return;}
  if(!pc){if(iceQ.length<80)iceQ.push(m);return;}
  try{
    if(m.type==='call-desc'){
      var clash=m.data.type==='offer'&&(making||pc.signalingState!=='stable');
      ignoring=!polite()&&clash;if(ignoring)return;
      await pc.setRemoteDescription(m.data);
      if(m.data.type==='offer'){await pc.setLocalDescription();await sig('call-desc',{data:pc.localDescription.toJSON()});}
      var q=iceQ;iceQ=[];for(var i=0;i<q.length;i++)if(q[i].type==='call-ice')await pc.addIceCandidate(q[i].data);
    }else if(m.type==='call-ice'){if(!pc.remoteDescription){iceQ.push(m);return;}try{await pc.addIceCandidate(m.data);}catch(e){if(!ignoring)throw e;}}
  }catch(e){console.warn('call signal',m.type,e);}
};
C.incoming=function(m){
  if(C.on||C.seenRing===m.sid)return;
  var fresh=!C.ring||C.ring.sid!==m.sid;C.ring={sid:m.sid,video:!!m.video,name:m.name,at:Date.now()};
  if(fresh){showRing();try{if(navigator.vibrate)navigator.vibrate([200,120,200]);}catch(e){}}
  clearTimeout(C._rt);C._rt=setTimeout(function(){if(C.ring&&C.ring.sid===m.sid){C.ring=null;hideRing();paint();}},20000);
};
// The saved copy of a ring, for a partner who opens DuoSpark a few seconds later.
C.onShared=function(l){var u=me(),c=l&&l.call;if(!c){return;}if(c.by!==u.id&&!C.on&&Math.abs(Date.now()-c.at)<60000)C.incoming({sid:c.sid,video:c.video,name:c.name});};
function showRing(){hideRing();var d=document.createElement('div');d.id='dsRing';d.setAttribute('role','alertdialog');d.setAttribute('aria-label','Incoming call');
  d.innerHTML='<div class="dr-t"><i class="ti '+(C.ring.video?'ti-video':'ti-phone')+'"></i><span><b>'+he(C.ring.name||'Your partner')+'</b> is calling you</span></div><div class="dr-b"><button class="btn btn-coral" onclick="DSCall.accept(true)"><i class="ti ti-video"></i> Video</button><button class="btn btn-coral" onclick="DSCall.accept(false)"><i class="ti ti-microphone"></i> Voice</button><button class="btn btn-paper" onclick="DSCall.decline()">Not now</button></div>';
  document.body.appendChild(d);}
function hideRing(){var d=$('dsRing');if(d)d.remove();}
C.toggleMic=function(){if(!stream)return;C.mic=!C.mic;stream.getAudioTracks().forEach(function(t){t.enabled=C.mic;});sig('call-state',{mic:C.mic,cam:C.cam});paint();};
C.toggleCam=async function(){
  if(!stream||C.camBusy)return;
  if(C.cam){stream.getVideoTracks().forEach(function(t){t.stop();stream.removeTrack(t);});if(vsender)try{await vsender.replaceTrack(null);}catch(e){}C.cam=false;}
  else{C.camBusy=true;try{C.cam=true;var s=await navigator.mediaDevices.getUserMedia({video:{facingMode:'user',width:{ideal:640},height:{ideal:480},frameRate:{max:24}}}),t=s.getVideoTracks()[0];
      if(!C.on){t.stop();C.camBusy=false;return;}
      stream.addTrack(t);if(pc){if(vsender)await vsender.replaceTrack(t);else vsender=pc.addTrack(t,stream);}}
    catch(e){showToast(mediaError(e));C.cam=false;}C.camBusy=false;}
  sig('call-state',{mic:C.mic,cam:C.cam});paint();
};
C.toggleBig=function(){C.big=!C.big;paint();};
function playRemote(){var v=$('remote-video');if(!v||!v.srcObject)return;v.play().then(function(){C.blocked=false;paintStatus();}).catch(function(){C.blocked=true;paint();});}
C.unblock=playRemote;
function bar(){
  var b=$('dsCall');if(b)return b;var main=document.querySelector('.app-main');if(!main)return null;
  b=document.createElement('section');b.id='dsCall';b.setAttribute('aria-label','Call with your partner');
  b.innerHTML='<div class="dc-v"><div class="dc-t dc-r"><video id="remote-video" autoplay playsinline></video><span class="dc-n"></span></div><div class="dc-t dc-l"><video id="local-video" autoplay muted playsinline></video><span class="dc-n">You</span></div></div><div class="dc-i"><div class="dc-s" id="video-status" role="status"></div><div class="dc-b"></div></div><div class="dc-o"></div>';
  main.insertBefore(b,main.firstChild);$('local-video').muted=true;return b;
}
function screen(){var a=document.querySelector('.app-main .ascreen.active');return a?a.id.replace('asc-',''):'';}
function paintStatus(){var s=$('video-status');if(s)s.innerHTML=C.blocked?'<button class="dc-un" onclick="DSCall.unblock()">Tap to hear '+pn()+'</button>':(C.joined&&!C.pmic&&C.status==='On call'?pn()+' is muted':C.status);}
var TALK={play:'Talk while you play',watch:'Talk while you watch',room:'Talk during your date'};
function paint(){
  var b=bar(),u=me();if(!b)return;
  var sc=screen(),offer=!C.on&&u&&u.coupleId&&TALK[sc]&&!(window.DSWatch&&sc==='watch'&&DSWatch.together())&&!(sc==='play'&&DSP.playMode==='together');
  b.className=(C.on?'live':offer?'offer':'')+(C.big?' big':'')+(C.cam||C.pcam?'':' voice');
  if(C.on&&sc==='watch')b.className+=' flat';
  b.hidden=!C.on&&!offer;
  var o=b.querySelector('.dc-o');
  if(offer){var h='<span><b>'+TALK[sc]+'</b> with '+pn()+'</span><div><button onclick="DSCall.start(false)"><i class="ti ti-microphone"></i> Voice</button><button onclick="DSCall.start(true)"><i class="ti ti-video"></i> Video</button></div>';if(o.innerHTML!==h)o.innerHTML=h;}else o.innerHTML='';
  if(C.on){
    b.querySelector('.dc-r').classList.toggle('off',!C.pcam);b.querySelector('.dc-l').classList.toggle('off',!C.cam);
    var p=pal();b.querySelector('.dc-r .dc-n').textContent=p?p.name:'';b.querySelector('.dc-r').dataset.i=(p&&p.name||'?')[0];b.querySelector('.dc-l').dataset.i=(u&&u.name||'?')[0];
    var lv=$('local-video');if(stream&&lv.srcObject!==stream)lv.srcObject=stream;if(C.cam)lv.play().catch(function(){});
    paintStatus();
    b.querySelector('.dc-b').innerHTML='<button class="'+(C.mic?'':'no')+'" onclick="DSCall.toggleMic()" aria-label="'+(C.mic?'Mute':'Unmute')+'"><i class="ti ti-microphone'+(C.mic?'':'-off')+'"></i></button><button class="'+(C.cam?'':'no')+'" onclick="DSCall.toggleCam()" aria-label="'+(C.cam?'Turn camera off':'Turn camera on')+'"><i class="ti ti-video'+(C.cam?'':'-off')+'"></i></button>'+(C.cam||C.pcam?'<button onclick="DSCall.toggleBig()" aria-label="'+(C.big?'Smaller':'Bigger')+' video"><i class="ti ti-arrows-'+(C.big?'minimize':'maximize')+'"></i></button>':'')+'<button class="end" onclick="DSCall.end(true)" aria-label="End call"><i class="ti ti-phone-off"></i></button>';
  }
  var vp=$('video-panel');if(vp)vp.innerHTML='<p style="font-size:13px;color:var(--inks);margin:0">'+(C.on?'Your call is in the bar at the top. It stays on when you open a game or Watch Together.':'Start a voice or video call from the bar at the top. It stays on when you open a game or Watch Together.')+'</p>';
}
C.paint=paint;
document.addEventListener('ds-live',function(){if(C.on&&!C.joined)paintStatus();});
window.addEventListener('pagehide',function(){if(C.on)sig('call-bye');});
var st=document.createElement('style');st.textContent=`
#dsCall{position:sticky;top:0;z-index:40;margin:0 0 16px}#dsCall[hidden]{display:none}
@media(max-width:768px){#dsCall.live{top:54px}}
#dsCall.flat{position:static!important}#dsCall.offer .dc-v,#dsCall.offer .dc-i{display:none}#dsCall.offer{position:static}
.dc-o{display:flex;align-items:center;justify-content:space-between;gap:8px 12px;flex-wrap:wrap;background:var(--corals);border-radius:14px;padding:9px 12px;font-size:14px}.dc-o:empty{display:none}.dc-o div{display:flex;gap:8px}
.dc-o button{min-height:40px;border:1px solid var(--lm);background:#fff;border-radius:20px;padding:7px 15px;font:500 14px Geist,sans-serif;color:var(--ink);cursor:pointer;display:inline-flex;align-items:center;gap:6px}.dc-o button:hover{border-color:var(--coral);color:var(--corald)}
#dsCall.live{display:flex;align-items:center;gap:14px;background:#1F1611;color:#FAF6EC;border-radius:16px;padding:10px;box-shadow:0 10px 26px -12px rgba(0,0,0,.5)}
.dc-v{display:flex;gap:8px;flex:none}.dc-t{position:relative;width:128px;aspect-ratio:4/3;border-radius:10px;overflow:hidden;background:#3a2d24}.dc-t video{width:100%;height:100%;object-fit:cover;display:block}.dc-l video{transform:scaleX(-1)}
.dc-t.off video{opacity:0}.dc-t.off::after{content:attr(data-i);position:absolute;inset:0;display:grid;place-items:center;font:400 30px Fraunces,serif;color:#FAEAE0}
.dc-n{position:absolute;left:6px;bottom:4px;font-size:11px;text-shadow:0 1px 3px #000;z-index:1}
#dsCall.voice .dc-t{width:46px;aspect-ratio:1;border-radius:50%}#dsCall.voice .dc-n{display:none}#dsCall.voice .dc-t.off::after{font-size:20px}
.dc-i{flex:1;min-width:0;display:flex;align-items:center;justify-content:space-between;gap:8px 12px;flex-wrap:wrap}.dc-s{font-size:13px;min-width:0}.dc-b{display:flex;gap:8px}
.dc-b button{width:42px;height:42px;border-radius:50%;border:0;background:rgba(250,246,236,.16);color:#FAF6EC;font-size:19px;cursor:pointer;display:grid;place-items:center}.dc-b button.no{background:#FAF6EC;color:#1F1611}.dc-b button.end{background:#C93A2B;color:#fff}
.dc-un{border:0;border-radius:20px;background:var(--coral);color:#fff;padding:9px 14px;font:500 13px Geist,sans-serif;cursor:pointer}
#dsCall.big{flex-direction:column;align-items:stretch}#dsCall.big .dc-v{justify-content:center}#dsCall.big .dc-t{width:min(50%,340px)}
@media(max-width:600px){#dsCall.live{gap:10px;padding:8px}#dsCall:not(.voice):not(.big) .dc-t{width:74px}.dc-i{gap:4px 8px}.dc-b{gap:6px}.dc-b button{width:40px;height:40px}#dsCall:not(.voice):not(.big) .dc-n{display:none}.dc-s{font-size:12px}}
#dsRing{position:fixed;left:50%;top:max(14px,env(safe-area-inset-top));transform:translateX(-50%);z-index:10001;width:min(420px,calc(100vw - 24px));background:#1F1611;color:#FAF6EC;border-radius:18px;padding:14px;box-shadow:0 18px 44px -10px rgba(0,0,0,.5);font-size:15px}.dr-t{display:flex;align-items:center;gap:10px;margin-bottom:12px}.dr-t .ti{font-size:22px;color:#F2A98E}.dr-b{display:flex;gap:8px}.dr-b .btn{flex:1;justify-content:center;padding:11px 8px}
`;document.head.appendChild(st);
})();
