/* DuoSpark — Watch Together.
   YouTube is played by YouTube's own player on each screen; DuoSpark keeps the two players on the same second.
   - One shared clock: whoever last pressed play, pause or skipped leads, and repeats the exact position every 3 seconds.
   - The other player checks itself twice a second and corrects when it drifts.
   - If one side hits an advert or buffers, the other side pauses and waits.
   Same place: one screen plays, and the other phone becomes the remote. */
(function(){
'use strict';
var h=DSP.h,$=h.$,esc=h.esc,toast=h.toast;
var DRIFT=0.7,HOLD_MAX=45000;
var W=DSP.watch=window.DSWatch={mode:'yt',cat:'all'};
function fresh(){Object.assign(W,{vid:null,st:null,seq:0,lead:null,holds:{},player:null,ready:false,played:false,guard:0,last:null,stall:0,off:0,lastFix:0,needTap:false,chat:[],np:null,invite:null,idea:null,isAway:false,remote:false,role:null,pal:{at:0},talk:null,paused:null,ended:false,dismissed:W.dismissed||{},rateOpen:false});}
fresh();
function uid(){var u=h.me();return u?u.id:null;}
function P(){return esc(h.pname());}
function near(){return palWatching();}
function palWatching(){return Date.now()-W.pal.at<12000&&!W.pal.away;}
W.together=function(){if(!W.place){var u=h.me();W.place=u&&(typeof dsSituation==='function'?dsSituation(u).status==='together':u.mode==='living-together')?'one':'apart';}return W.place==='one';};

/* ---------- ideas: these are also real dates in the deck ---------- */
var A=['long-distance','engaged','newly-dating'],ALL=['long-distance','engaged','newly-dating','living-together'],H=['living-together','newly-dating'];
var IDEAS={
 'yt-cook-along':{t:'One video, one dinner',i:'ti-chef-hat',c:'Do it along',m:'living-together',f:ALL,time:'60 min',cost:'~₹300',b:'low',tags:['Cooking'],mi:['effort','play'],q:'easy dinner recipe cook along for two',how:'Cook the same recipe while the video runs. Pause for both whenever one of you falls behind.',s:['Pick one recipe video under 20 minutes','Lay out the ingredients before you press play','Cook along. Whoever falls behind pauses it for both','Plate up, take a photo and eat together'],talk:['Which step nearly went wrong?','What should we cook from a video next?','Whose plate looks better, honestly?']},
 'yt-dance':{t:'Learn eight counts',i:'ti-music',c:'Do it along',m:'living-together',f:ALL,time:'40 min',cost:'Free',b:'free',e:'medium',tags:['Music','Dance'],mi:['play','novelty'],q:'easy couple dance tutorial beginners step by step',how:'Follow one beginner lesson and learn just the first eight counts, then perform them with no video.',s:['Pick a beginner tutorial and clear some floor','Learn the first eight counts at slow speed','Switch the music on and do it without the video','Record one take, good or bad'],talk:['Which song should we learn for the next wedding?','Who picked it up faster?','What was your most embarrassing dance moment?']},
 'yt-draw':{t:'Same lesson, two drawings',i:'ti-pencil',c:'Do it along',m:'long-distance',f:ALL,time:'45 min',cost:'Free',b:'free',tags:['Crafts','Art'],mi:['play','time'],q:'easy drawing tutorial for beginners step by step',how:'Follow one drawing lesson together and keep your page hidden until the end.',s:['Get paper and any pen','Pick a beginner lesson of about 15 minutes','Draw along. No showing until the end','Reveal together and title each other’s drawing'],talk:['What would you call my drawing?','What did you love making as a child?','Which wall deserves this?']},
 'yt-trick':{t:'Learn a trick, fool each other',i:'ti-cards',c:'Do it along',m:'newly-dating',f:ALL,time:'40 min',cost:'Free',b:'free',tags:['Games','Fun'],mi:['play','novelty'],q:'easy magic trick tutorial at home',how:'Each of you learns one small magic trick from a video, then performs it live.',s:['Each pick one short trick video','Ten minutes alone to practise','Perform. The other tries to catch it','Teach each other how it works'],talk:['What is a secret skill you have?','Who would be the better con artist?']},
 'yt-stretch':{t:'Slow stretch for two',i:'ti-yoga',c:'Do it along',m:'living-together',f:ALL,time:'30 min',cost:'Free',b:'free',tags:['Working','Wellness'],mi:['time','effort'],q:'20 minute couples stretch beginner',how:'Do a gentle beginner stretch video together before bed, with the phones out of reach.',s:['Dim the lights and roll out mats or towels','Pick a gentle beginner video of about 20 minutes','Follow it together and skip anything that hurts','Two quiet minutes at the end'],talk:['Where do you carry stress?','What would make tomorrow easier for you?']},
 'yt-mystery':{t:'Armchair detectives',i:'ti-zoom-question',c:'Curious',m:'long-distance',f:ALL,time:'60 min',cost:'Free',b:'free',tags:['Movies','Mystery'],mi:['novelty','play'],q:'unsolved historical mystery documentary',how:'Watch one unsolved-mystery documentary, pause before the theories, and each give your own answer.',s:['Pick one mystery neither of you knows','Pause halfway. Each write down a theory','Watch the rest and compare','Loser picks the next case'],talk:['What is your theory, right now?','Which clue matters most?','What is a small mystery from your own family?']},
 'yt-city-walk':{t:'A walk in a city we’ve never seen',i:'ti-walk',c:'Travel',m:'engaged',f:ALL,time:'45 min',cost:'Free',b:'free',tags:['Travel','Walks'],mi:['romance','novelty'],q:'4k city walking tour evening',how:'Put on a walking tour of a city neither of you has visited and plan one imaginary day there.',s:['Each name a city, then flip for it','Walk for 20 minutes. Call out places you’d stop','Choose breakfast, one sight and dinner','Save the city if you’d really go'],talk:['Where would we have breakfast here?','Could you live here for a year?','Which trip of ours would you repeat?']},
 'yt-honeymoon':{t:'Honeymoon scouting',i:'ti-plane',c:'Travel',m:'engaged',f:['engaged','newly-dating'],time:'60 min',cost:'Free',b:'free',tags:['Travel','Planning'],mi:['romance','depth'],q:'honeymoon destinations travel guide budget',how:'Watch one travel guide each and make the case for your pick.',s:['Each pick one place and one video','Watch both with no interruptions','Two minutes each to argue your case','Agree on one thing you both want from the trip'],talk:['Beach, hills or city?','What would make it feel like us?','What should we not waste money on?']},
 'yt-street-food':{t:'Street food, same order',i:'ti-soup',c:'Travel',m:'long-distance',f:ALL,time:'45 min',cost:'~₹300 each',b:'low',tags:['Food','Restaurants'],mi:['play','time'],q:'street food tour india',how:'Watch a street food video and order the closest thing you can both find nearby.',s:['Pick a city’s street food video','Pause at the first thing you both want','Order the nearest version in each of your areas','Rate it against the video'],talk:['What is the best thing you ate as a student?','Which stall would you take me to first?']},
 'yt-karaoke':{t:'Karaoke duel',i:'ti-microphone-2',c:'Music',sing:1,m:'living-together',f:ALL,time:'45 min',cost:'Free',b:'free',e:'medium',tags:['Music'],mi:['play','romance'],q:'karaoke with lyrics duet',how:'Three rounds of karaoke: a duet, a song you love, and a song the other one picks for you.',s:['Round 1: one duet together','Round 2: each sing a song you love','Round 3: your partner picks yours','Score each other out of 10'],talk:['Which song is ours?','What did you sing in the shower at 15?']},
 'yt-time-machine':{t:'Songs from every year of you',i:'ti-disc',c:'Music',m:'newly-dating',f:ALL,time:'50 min',cost:'Free',b:'free',tags:['Music','Conversations'],mi:['depth','romance'],q:'top hindi songs by year',how:'Take turns playing one song from a year of your life and telling the story behind it.',s:['Start at age ten and take turns','One song each, one story each','Stop at the year you met','End with the song you’d pick for this year'],talk:['Who were you when this came out?','What did you think love was back then?','Which song would you ban?']},
 'yt-childhood':{t:'Our childhood on TV',i:'ti-device-tv-old',c:'Laugh',m:'newly-dating',f:ALL,time:'40 min',cost:'Free',b:'free',tags:['Movies','Nostalgia'],mi:['play','depth'],q:'old indian tv ads 90s 2000s nostalgia',how:'Old ads, cartoon songs and serial title tracks. Guess each one before the name appears.',s:['Take turns picking an old ad, cartoon or serial song','Pause after five seconds and guess','One point for each right guess','Loser makes the next cup of chai'],talk:['What did your family watch at dinner?','What did you beg your parents to buy?']},
 'yt-no-laugh':{t:'Don’t laugh first',i:'ti-mood-crazy-happy',c:'Laugh',m:'long-distance',f:ALL,time:'30 min',cost:'Free',b:'free',tags:['Comedy','Games'],mi:['play'],q:'funniest animal videos try not to laugh',how:'Cameras on, straight faces. The first to laugh loses the round.',s:['Turn your cameras on','Take turns picking a funny video','First to smile loses the round','Best of five. Loser owes a favour'],talk:['What makes you laugh every single time?','What is the worst time you ever laughed?']},
 'yt-short-films':{t:'Our tiny film festival',i:'ti-movie',c:'Curious',m:'living-together',f:ALL,time:'60 min',cost:'Free',b:'free',tags:['Movies'],mi:['depth','time'],q:'award winning short film',how:'Watch three short films, then hand out your own awards.',s:['Each pick one short film. Choose the third together','No phones while it plays','Two minutes of talk after each','Give awards: best story, best ending, best us'],talk:['Who did you side with?','How would you end it?','What did it remind you of?']},
 'yt-deep-sea':{t:'Lights off, deep sea',i:'ti-fish',c:'Curious',m:'living-together',f:ALL,time:'45 min',cost:'Free',b:'free',tags:['Nature','Movies'],mi:['time','romance'],q:'deep sea documentary 4k',how:'Turn every light off and watch an ocean or space documentary under one blanket, or two.',s:['Lights off, snacks ready, phones away','Pick an ocean or space film neither has seen','Pause to ask one “how is that real?” each','Sit in the dark for two minutes after'],talk:['Deep sea or outer space: where would you go?','What makes you feel small in a good way?']},
 'yt-small-home':{t:'Steal ideas for our home',i:'ti-home-heart',c:'Our life',m:'living-together',f:['living-together','engaged'],time:'45 min',cost:'Free',b:'free',tags:['Crafts','Home'],mi:['effort','novelty'],q:'small apartment makeover india budget',how:'Watch a small-home makeover and choose one thing you’ll really do this month.',s:['Pick a home about the size of yours','Each note three ideas while watching','Compare lists and circle the matches','Choose one for this month and set a budget'],talk:['Which corner of home is yours?','What would you throw out today?','What should guests feel when they walk in?']},
 'yt-my-thing':{t:'Teach me your thing',i:'ti-bulb',c:'Our life',m:'newly-dating',f:ALL,time:'50 min',cost:'Free',b:'free',tags:['Conversations','Learning'],mi:['depth','effort'],q:'explained for beginners',how:'Each picks a video about something only you are obsessed with. The other has to ask three real questions.',s:['Each pick one video on your niche interest','Watch the first. The listener asks three questions','Swap','Each say one thing you’d now try'],talk:['How did you get into this?','What do people get wrong about it?','What would you teach a class on?']}
};
var CATS=['all','Do it along','Travel','Music','Laugh','Curious','Our life'];
var ART={'Do it along':'coral','Travel':'sage','Music':'gold','Laugh':'rose','Curious':'sage','Our life':'gold'};
var TALK=['Pause there. What do you think happens next?','Which one of us is that?','What does this remind you of?','What would you have done?','Who would you show this to first?','What is the best thing you’ve seen so far?','Rate it so far, out of 10. Say it at the same time.'];
function ytSearch(q){return 'https://www.youtube.com/results?search_query='+encodeURIComponent(q);}
Object.keys(IDEAS).forEach(function(k){var d=IDEAS[k];if(DATES[k])return;
  DATES[k]={title:d.t,mode:d.m,icon:d.i,artClass:ART[d.c]||'coral',desc:d.how,time:d.time,cost:d.cost,vibe:d.c+' · YouTube',tags:d.tags,suitableFor:d.f,setting:'at-home',budgetBracket:d.b,energy:d.e||'low',dayFit:'either',weather:'indoor',city:['any'],festival:null,diet:'any',bestFor:'both',missing:d.mi,
    shopping:[],video:{title:'Search YouTube: '+d.q,source:'Pick any one you both like',url:ytSearch(d.q)},preflight:['Choose the video before you start','Headphones in if you are on a call'],
    steps:d.s.map(function(x){return{text:x+'.',time:'—'};}),watch:{how:d.how}};});

/* ---------- shared position ---------- */
function now(){return Date.now();}
function other(){var p=h.partner();return p?p.id:null;}
function holdOn(id){var x=W.holds[id];return !!(x&&now()-x<HOLD_MAX);}
function palHold(){var o=other();return !!o&&holdOn(o)&&(W.pal.at>now()-20000);}
function anyHold(){return palHold()||holdOn(uid());}
function expected(){var s=W.st;if(!s)return 0;return s.playing&&!anyHold()&&!s.frozen?s.time+(now()-s.at)/1000*(s.rate||1):s.time;}
function freeze(){if(W.st&&!W.st.frozen){W.st.time=expected();W.st.at=now();W.st.frozen=true;}}
function thaw(t){if(W.st){if(t!=null)W.st.time=t;W.st.at=now();W.st.frozen=false;}}
function setState(playing,time,rate){W.st={playing:playing,time:Math.max(0,time||0),at:now(),rate:rate||W.st&&W.st.rate||1,frozen:false};W.lead=uid();W.seq++;announce();saveSoon();paint();}
function announce(){if(!W.vid||W.isAway)return;DSP.send({t:'w-on',vid:W.vid,mode:W.mode,place:W.place,idea:W.idea,seq:W.seq,lead:W.lead,playing:!!(W.st&&W.st.playing),time:expected(),rate:W.st&&W.st.rate||1,off:Math.round(W.off*10)/10,role:W.remote?'remote':'screen'});}
var saveT=null;
function saveSoon(){clearTimeout(saveT);saveT=setTimeout(function(){if(W.vid&&W.lead===uid())DSP.persistLive('watch',{vid:W.vid,mode:W.mode,place:W.place,idea:W.idea,playing:!!(W.st&&W.st.playing),time:expected(),seq:W.seq});},1500);}

/* ---------- player ---------- */
function loadApi(cb){
  if(window.YT&&window.YT.Player)return cb();
  (W._q=W._q||[]).push(cb);if(W._loading)return;W._loading=true;
  var prev=window.onYouTubeIframeAPIReady;window.onYouTubeIframeAPIReady=function(){if(prev)try{prev();}catch(e){}var q=W._q;W._q=[];q.forEach(function(f){f();});};
  var s=document.createElement('script');s.src='https://www.youtube.com/iframe_api';s.onerror=function(){W._loading=false;s.remove();toast('YouTube could not load. Check your connection.');};document.head.appendChild(s);
}
function destroy(){if(W.player){try{W.player.destroy();}catch(e){}}W.player=null;W.ready=false;W.last=null;W.stall=0;W.needTap=false;}
function mount(){
  destroy();W.played=false;var vid=W.vid;
  loadApi(function(){
    if(!$('ytPlayer')||W.vid!==vid||W.player||W.remote)return;
    var pl=W.player=new YT.Player('ytPlayer',{videoId:vid,playerVars:{playsinline:1,rel:0,start:Math.floor(expected())||0,origin:location.origin},events:{
      onReady:function(){if(W.player!==pl)return;W.ready=true;W.last=null;tick();},
      onStateChange:function(e){if(W.player!==pl)return;if(e.data===0)ended();if(e.data===1)W.ended=false;setTimeout(tick,60);},
      onPlaybackRateChange:function(e){if(W.player!==pl||!W.st||now()<W.guard||W.st.rate===e.data)return;setState(W.st.playing,pl.getCurrentTime(),e.data);},
      onError:function(e){var m=e.data===101||e.data===150?'This video can’t be played outside YouTube. Try another link.':'This video could not load. Try another link.';toast(m);W.err=m;paint();}
    }});
  });
}
function cmd(fn,ms){W.guard=now()+(ms||1100);W.last=null;try{fn(W.player);}catch(e){}}
function ended(){if(W.ended)return;W.ended=true;if(W.lead===uid()||!palWatching()){W.st={playing:false,time:W.st?expected():0,at:now(),rate:1};W.seq++;announce();}W.rateOpen=true;paint();}
/* Runs twice a second: reads the real player, compares it with the shared position, and acts once. */
function tick(){
  var pl=W.player;if(!pl||!W.ready||!W.st||W.isAway)return;
  var s,t;try{s=pl.getPlayerState();t=pl.getCurrentTime()||0;}catch(e){return;}
  var n=now(),last=W.last,dt=last?(n-last.n)/1000:0,moved=last?t-last.t:0;
  if(dt&&dt<0.15)return;
  W.last={n:n,t:t,s:s};
  var advancing=s===1&&last&&moved>0.15*dt,mine=uid(),should=W.st.playing&&!palHold();
  if(advancing)W.played=true;
  if(W.ended&&s===0)return;
  if(!should){
    W.stall=0;
    if(s===1&&n>W.guard){
      if(W.st.playing&&palHold()){cmd(function(p){p.pauseVideo();});} // waiting for the partner's advert
      else if(advancing){W.needTap=false;if(!W.st.playing)setState(true,t);}          // pressed play here
      return;}
    if(s===2&&n>W.guard&&!W.st.playing&&Math.abs(t-W.st.time)>1.2)setState(false,t);          // skipped while paused
    else if((s===2||s===5||s===-1)&&n>W.guard&&W.played&&W.st.playing===false&&Math.abs(t-W.st.time)>1.2)cmd(function(p){p.seekTo(W.st.time,true);});
    return paint();
  }
  /* it should be playing */
  if(advancing){
    W.stall=0;W.needTap=false;
    if(W.holds[mine]){var open=holdOn(mine);delete W.holds[mine];
      if(open){thaw(t);W.lead=mine;W.seq++;W.off=0;DSP.send({t:'w-ready',time:t,seq:W.seq});if(palHold()){freeze();cmd(function(p){p.pauseVideo();});}paint();return;}}
    var exp=expected(),drift=t-exp;
    /* Skipped on this screen: we were on the shared second a moment ago, nobody changed it since, and now we are far off */
    var local=Math.abs(drift)>1.8&&(W.lead===mine||(W.synced&&W.synced.seq===W.seq&&n-W.synced.n<4000&&(W.synced.soft?drift>1.8:Math.abs(t-W.synced.t-(n-W.synced.n)/1000*(W.st.rate||1))>1.8)));
    if(Math.abs(drift)<1)W.synced={n:n,t:t,seq:W.seq};
    if(local&&!(W.cmdT!==undefined&&n<W.guard&&Math.abs(t-W.cmdT)<2)){W.synced=null;setState(true,t);return;}
    if(n<W.guard)return;
    W.off=drift;
    if(W.lead===mine||!palWatching()){W.st.time=t;W.st.at=n;W.off=0;}
    else if(Math.abs(drift)>DRIFT&&n-W.lastFix>3500){W.lastFix=n;W.cmdT=expected();cmd(function(p){p.seekTo(W.cmdT+0.12,true);},1400);}
    return paint();
  }
  if(s===2&&W.played&&n>W.guard){ // paused on this screen
    if(!last||last.s!==2)return;   // look twice, because skipping also pauses for a moment
    if(document.hidden)return W.away();
    setState(false,t);return;}
  if(n<W.guard&&W.played)return;
  /* not moving: advert, buffering, or the browser wants a tap first */
  if(!W.stall){W.stall=n;if(W.synced&&n-W.synced.n>1500)W.synced=null;if(!W.played||s===2||s===5||s===-1)cmd(function(p){if(!W.played&&Math.abs(t-expected())>1.5)p.seekTo(expected(),true);p.playVideo();},700);return;}
  if(n-W.stall>1600){
    if(!W.played&&s!==3&&s!==1)W.needTap=true;
    if(!W.holds[mine]){freeze();W.holds[mine]=n;DSP.send({t:'w-hold',seq:W.seq,tap:W.needTap});}
    else if(!holdOn(mine)&&W.st.frozen&&!palHold())thaw();
    paint();
  }
}
W._tick=tick;
setInterval(function(){tick();if(W.st&&W.st.frozen&&!anyHold()&&!(W.holds[uid()])){thaw();paint();}},500);
setInterval(function(){if(!W.vid||W.isAway||!h.active('watch'))return;if(W.lead===uid())announce();else DSP.send({t:'w-here',vid:W.vid,off:Math.round(W.off*10)/10,hold:holdOn(uid())});paint();},3000);

/* ---------- what each side can do ---------- */
function ytId(url){url=String(url||'').trim();var m=url.match(/(?:youtu\.be\/|[?&]v=|\/embed\/|\/shorts\/|\/live\/)([A-Za-z0-9_-]{11})/);if(m)return m[1];return /^[A-Za-z0-9_-]{11}$/.test(url)?url:null;}
W.load=function(raw){
  var id=ytId(raw!==undefined?raw:($('ytUrl')||{}).value);if(!id){toast('That doesn’t look like a YouTube link.');return;}
  W.together();W.vid=id;W.invite=null;W.remote=false;W.holds={};W.err='';W.ended=false;W.rateOpen=false;W.talk=null;W.isAway=false;W.st={playing:false,time:0,at:now(),rate:1};W.lead=uid();W.seq++;
  render();DSP.send({t:'w-load',vid:id});announce();saveSoon();DSP.syncClock();
};
W.paste=function(){if(!navigator.clipboard||!navigator.clipboard.readText){var i=$('ytUrl');if(i)i.focus();toast('Press and hold the box to paste.');return;}
  navigator.clipboard.readText().then(function(t){var i=$('ytUrl');if(i)i.value=t.trim();if(ytId(t))W.load(t);else toast('Copy a YouTube link first, then press Paste.');}).catch(function(){toast('Press and hold the box to paste.');});};
W.join=function(asScreen){
  var v=W.invite;if(!v)return;W.invite=null;W.vid=v.vid;W.mode=v.mode==='sing'?'sing':'yt';W.place=v.place||'apart';W.idea=v.idea||null;W.isAway=false;W.holds={};W.err='';W.ended=false;
  W.remote=W.place==='one'&&!asScreen;W.st={playing:!!v.playing&&v.live,time:v.time||0,at:v.at||now(),rate:v.rate||1};W.seq=v.seq||0;W.lead=v.by;W.pal.at=v.live?now():0;
  render();DSP.syncClock();DSP.send({t:'w-sync?'});
  if(!v.live)setTimeout(function(){if(!palWatching()&&W.st&&W.lead===v.by){W.lead=uid();paint();}},4000);
};
W.notNow=function(){if(W.invite)W.dismissed[W.invite.by+W.invite.vid]=now();W.invite=null;render();};
W.leave=function(){var l=W.lead;DSP.send({t:'w-bye'});destroy();clearTimeout(saveT);if(l===uid()||!palWatching())DSP.persistLive('watch',null);var c=W.chat,d=W.dismissed,m=W.mode,p=W.place;fresh();W.chat=c;W.dismissed=d;W.mode=m;W.place=p;render();};
W.reset=function(){destroy();fresh();W.place=null;};
W.away=function(){if(!W.vid||W.isAway)return;if(W.st){W.st.time=expected();W.st.at=now();}if(W.player&&W.ready)cmd(function(p){p.pauseVideo();});
  W._awayPlaying=W.st&&W.st.playing;DSP.send({t:'w-away',time:W.st?W.st.time:0,seq:W.seq});W.isAway=true;delete W.holds[uid()];
  setTimeout(function(){if(W.isAway&&W.st&&!palWatching())W.st.playing=false;},500);};
function back(){if(!W.isAway)return;W.isAway=false;W.last=null;W.stall=0;if(!palWatching()&&W.st){W.st.playing=false;W.st.at=now();W.lead=uid();}DSP.send({t:'w-sync?'});if(W.st&&W.st.playing)apply();}
document.addEventListener('visibilitychange',function(){if(!document.hidden&&h.active('watch'))back();});
W.syncNow=function(){DSP.syncClock();if(W.remote||W.lead===uid()){announce();if(W.player&&W.ready&&W.st.playing)cmd(function(p){p.playVideo();},500);toast('Sent your position to '+h.pname()+'.');}
  else{DSP.send({t:'w-sync?'});W.lastFix=0;setTimeout(function(){if(W.player&&W.ready)cmd(function(p){p.seekTo(expected(),true);if(W.st.playing)p.playVideo();});},450);}};
W.tapPlay=function(){W.needTap=false;W.stall=0;if(W.player&&W.ready)cmd(function(p){p.seekTo(expected(),true);p.playVideo();},600);paint();};
W.goOn=function(){DSP.send({t:'w-nowait'});W.holds={};thaw();W.lead=uid();W.seq++;announce();paint();};
W.toggle=function(){if(W.remote){DSP.send({t:'w-cmd',a:W.st&&W.st.playing?'pause':'play'});return;}if(!W.st)return;var p=!W.st.playing,t=expected();W.holds={};setState(p,t);if(W.player&&W.ready)cmd(function(x){p?x.playVideo():x.pauseVideo();});};
W.skip=function(d){if(W.remote){DSP.send({t:'w-cmd',a:'skip',d:d});return;}if(!W.st)return;var t=Math.max(0,expected()+d);setState(W.st.playing,t);if(W.player&&W.ready)cmd(function(x){x.seekTo(t,true);});};
W.setMode=function(m){if(m==='np'&&W.player)W.away();W.mode=m;if(m!=='np'&&W.vid)W.isAway=false;render();};
W.setPlace=function(p){if(W.place===p)return;W.place=p;if(W.vid){W.remote=false;W.seq++;announce();}render();if(window.DSCall)DSCall.paint();};
W.makeScreen=function(){W.remote=false;W.ended=false;render();};
W.talkCard=function(){
  var l=(W.idea&&IDEAS[W.idea]?IDEAS[W.idea].talk:[]).concat(TALK),i=W._ti=((W._ti===undefined?-1:W._ti)+1)%l.length;
  var was=W.st&&W.st.playing;W.talk={q:l[i],by:h.me().name,resume:was||(W.talk&&W.talk.resume)};
  DSP.send({t:'w-talk',q:l[i],resume:W.talk.resume});if(was&&!W.remote)W.toggle();else if(was)DSP.send({t:'w-cmd',a:'pause'});paint();};
W.talkDone=function(){var r=W.talk&&W.talk.resume;W.talk=null;DSP.send({t:'w-talk',q:null});if(r&&W.st&&!W.st.playing)W.toggle();paint();};
W.react=function(e){floatE(e);DSP.send({t:'w-react',e:e});};
function floatE(e){var L=$('reactLayer')||document.querySelector('#asc-watch .np');if(!L)return;var s=document.createElement('span');s.className='float-e';s.textContent=e;s.style.left=(10+Math.random()*75)+'%';L.appendChild(s);setTimeout(function(){s.remove();},2600);}
W.say=function(){var i=$('chatIn');if(!i||!i.value.trim())return;var t=i.value.trim().slice(0,300);i.value='';W.chat.push({who:'You',text:t,me:1});paintChat();DSP.send({t:'w-chat',text:t});};

/* ---------- messages ---------- */
W.recv=function(m){
  if(m.t==='w-load')return; // kept for the history feature; w-on carries everything
  var o=m.from,live=!W.isAway;
  if(['w-on','w-here','w-hold','w-ready','w-sync?'].indexOf(m.t)>=0){W.pal.at=now();W.pal.away=false;if(m.off!==undefined)W.pal.off=m.off;if(m.role)W.pal.role=m.role;}
  if(m.t==='w-on'){
    var at=DSP.fromPartner(m.at),v={vid:m.vid,mode:m.mode,place:m.place,idea:m.idea,playing:m.playing,time:m.time,rate:m.rate,at:at,seq:m.seq,by:o,name:m.name,live:true};
    if(!W.vid){var d=W.dismissed[o+m.vid];if(d&&now()-d<30*60000)return;var isNew=!W.invite||W.invite.vid!==v.vid;W.invite=v;if(isNew)announceInvite();return;}
    if(m.vid!==W.vid){if(m.seq<W.seq||(m.seq===W.seq&&String(o)>String(uid())))return;W.vid=m.vid;W.idea=m.idea;W.mode=m.mode==='sing'?'sing':'yt';W.holds={};W.err='';W.ended=false;W.rateOpen=false;W.st={playing:m.playing,time:m.time,at:at,rate:m.rate};W.seq=m.seq;W.lead=o;if(h.active('watch'))render();toast(esc(m.name)+' changed the video');return;}
    if(m.place!==W.place&&m.seq>=W.seq){W.place=m.place;if(m.place==='one'&&W.pal.role!=='remote'){W.remote=true;destroy();}else W.remote=false;if(live&&h.active('watch'))render();}
    if(m.idea!==W.idea&&m.seq>=W.seq){W.idea=m.idea;if(live&&h.active('watch'))render();}
    var newer=m.seq>W.seq||(m.seq===W.seq&&(m.lead!==uid()||String(o)<String(uid())));if(!newer)return;
    var flip=W.st&&W.st.playing!==m.playing,jump=m.seq>W.seq&&Math.abs(m.time-expected())>1;
    W.seq=m.seq;W.lead=o;W.st={playing:m.playing,time:m.time,at:at,rate:m.rate||1,frozen:!!anyHold()};if(m.playing)W.ended=false;
    if(live&&W.player&&W.ready&&(flip||jump))apply();
    paint();return;}
  if(!W.vid){if(m.t==='w-bye'&&W.invite){W.invite=null;if(h.active('watch'))render();}
    else if(m.t==='w-np'||m.t==='w-np-pause'||m.t==='w-chat'||m.t==='w-react'||m.t==='w-talk'){}else return;}
  if(m.t==='w-sync?'){if(live&&W.lead===uid())announce();else if(live&&W.st&&!palHold()){W.lead=uid();W.seq++;announce();}return;}
  if(m.t==='w-here'){if(!m.hold&&W.holds[o]){delete W.holds[o];if(!anyHold()&&W.st)thaw();resume();}paint();return;}
  if(m.t==='w-hold'){if(W.isAway||W.remote)return;freeze();W.holds[o]=now();W.pal.tap=!!m.tap;if(W.player&&W.ready&&W.st.playing)cmd(function(p){p.pauseVideo();});paint();return;}
  if(m.t==='w-ready'){delete W.holds[o];W.seq=Math.max(W.seq,m.seq);W.lead=o;if(W.st){W.st.time=m.time;W.st.at=DSP.fromPartner(m.at);W.st.frozen=anyHold();}resume();paint();return;}
  if(m.t==='w-nowait'){W.holds={};thaw();paint();return;}
  if(m.t==='w-away'||m.t==='w-bye'){W.pal.away=true;W.pal.at=0;delete W.holds[o];if(W.st&&W.st.frozen&&!anyHold())thaw();if(W.lead===o){W.lead=uid();W.seq++;}resume();paint();if(h.active('watch')&&W.vid)toast(esc(m.name)+(m.t==='w-bye'?' left the watch party':' stepped away'));return;}
  if(m.t==='w-cmd'){if(W.remote||W.isAway)return;if(m.a==='skip')W.skip(m.d);else if(W.st&&W.st.playing!==(m.a==='play'))W.toggle();if(W.needTap||(m.a==='play'&&!W.played))toast('Tap play once on this screen to start.');return;}
  if(m.t==='w-talk'){W.talk=m.q?{q:m.q,by:m.name,resume:m.resume}:null;paint();return;}
  if(m.t==='w-react'){floatE(m.e);return;}
  if(m.t==='w-chat'){W.chat.push({who:m.name,text:m.text});paintChat();if(!h.active('watch'))toast(m.name+': '+m.text);return;}
  if(m.t==='w-np'){W.mode='np';var late=now()-DSP.fromPartner(m.at);W.np={title:m.title,startAt:now()+3500-(late>0&&late<3000?late:0),elapsed:m.elapsed||0,paused:false};if(h.active('watch'))render();else toast(m.name+' started a movie night countdown. Open Watch Together.');return;}
  if(m.t==='w-np-pause'&&W.np){W.np.paused=true;W.np.elapsed=m.elapsed;if(h.active('watch'))render();toast(m.name+' paused. Pause your player too.');return;}
};
function apply(){if(!W.player||!W.ready||!W.st)return;var t=expected(),pl=W.st.playing&&!anyHold();W.synced={n:now(),t:t,seq:W.seq,soft:true};cmd(function(p){if(Math.abs((p.getCurrentTime()||0)-t)>0.5)p.seekTo(t,true);if(p.getPlaybackRate&&W.st.rate&&p.getPlaybackRate()!==W.st.rate)p.setPlaybackRate(W.st.rate);if(pl)p.playVideo();else p.pauseVideo();});}
function resume(){if(W.player&&W.ready&&W.st&&!W.isAway&&W.played)apply();}
function announceInvite(){if(h.active('watch')){if(!W.vid)render();}else toast(W.invite.name+' started a watch party. Open Watch Together to join.');dot();}
function dot(){var a=document.querySelector('.sb-link[data-s="watch"]');if(!a)return;var d=a.querySelector('.tg-dot');if(W.invite&&!d){d=document.createElement('span');d.className='tg-dot';d.textContent='Live';a.appendChild(d);}else if(!W.invite&&d)d.remove();}
/* The saved copy: someone who opens the app later, or whose live link is down */
W.onShared=function(l){var w=l&&l.watch;if(!w){if(W.invite&&!W.invite.live){W.invite=null;dot();if(h.active('watch')&&!W.vid)render();}return;}
  if(w.by===uid()||now()-w.at>3*36e5)return;
  if(!W.vid){var d=W.dismissed[w.by+w.vid];if((d&&d>w.at)||(W.invite&&W.invite.live))return;if(!W.invite||W.invite.vid!==w.vid||W.invite.seq!==w.seq){var n=!W.invite||W.invite.vid!==w.vid;W.invite=Object.assign({},w,{live:false});if(n)announceInvite();}return;}
  if(w.vid===W.vid&&w.seq>W.seq&&!palWatching()&&!DSP.testBus&&LIVE.state!=='on'){W.seq=w.seq;W.lead=w.by;W.st={playing:w.playing,time:w.time,at:w.at,rate:1};apply();paint();}
};

/* ---------- ideas, list and ratings ---------- */
W.openIdea=function(k){if(IDEAS[k]){W.idea=k;W.mode=IDEAS[k].sing?'sing':'yt';}goScreen('watch');if(W.vid){W.seq++;announce();}render();var b=$('ideaCard');if(b)b.scrollIntoView({behavior:'smooth',block:'center'});};
W.openFromRoom=function(){var k=window.ROOM&&ROOM.dateKey;if(IDEAS[k]&&W.idea!==k)W.openIdea(k);else goScreen('watch');};
W.dropIdea=function(){W.idea=null;if(W.vid){W.seq++;announce();}render();};
W.setCat=function(c){W.cat=c;var g=$('wIdeas');if(g)g.innerHTML=ideasHtml();};
W.saveDate=function(k){if(!h.couple()){toast('Your date deck opens once your partner joins.');return;}
  persistCoupleLatest(h.me().coupleId,function(c){c.savedDates=c.savedDates||[];if(!c.savedDates.some(function(x){return x.dateKey===k;}))c.savedDates.push({dateKey:k,savedBy:h.me().id,savedAt:new Date().toISOString()});}).then(function(){toast('In your date deck. Swipe right together to schedule it.');var g=$('wIdeas');if(g)g.innerHTML=ideasHtml();}).catch(function(){toast('Could not save that. Please try again.');});};
function rows(){var c=h.couple();return (c&&c.watchLog)||[];}
function rowFor(vid){return rows().filter(function(r){return r.vid===vid;})[0];}
W.stars=0;
W.setStars=function(n){W.stars=n;paint();};
W.saveRating=function(){var i=$('wNote'),name=($('wName')||{}).value,me=uid();if(!W.stars){toast('Choose a score first.');return;}var vid=W.vid,idea=W.idea,title=String(name||autoTitle()||'YouTube video').trim().slice(0,90),note=i?i.value.trim().slice(0,140):'',st=W.stars;
  persistCoupleLatest(h.me().coupleId,function(c){c.watchLog=c.watchLog||[];var r=c.watchLog.filter(function(x){return x.vid===vid;})[0];if(!r){r={vid:vid,title:title,idea:idea||null,at:now(),r:{}};c.watchLog.push(r);c.watchLog=c.watchLog.slice(-60);}r.r=r.r||{};r.r[me]={s:st,n:note};if(name)r.title=title;}).then(function(){W.stars=0;W.rateOpen=false;toast('Saved to your watch list.');DSP.send({t:'cl-refresh'});render();}).catch(function(){toast('Could not save that. Please try again.');});};
W.openRate=function(){W.rateOpen=!W.rateOpen;paint();};
W.again=function(v){W.load(v);};
function autoTitle(){try{return W.player&&W.player.getVideoData&&W.player.getVideoData().title||'';}catch(e){return '';}}
/* ---------- Netflix / Prime countdown ---------- */
W.npStart=function(){var t=(($('npTitle')||{}).value||'').trim().slice(0,80);W.np={title:t,startAt:now()+3500,elapsed:0,paused:false};render();DSP.send({t:'w-np',title:t,elapsed:0});};
W.npPause=function(){var np=W.np;if(!np)return;np.elapsed=npE();np.paused=true;render();DSP.send({t:'w-np-pause',elapsed:np.elapsed});};
W.npResume=function(){var np=W.np;if(!np)return;np.paused=false;np.startAt=now()+3500;render();DSP.send({t:'w-np',title:np.title,elapsed:np.elapsed});};
function npE(){var np=W.np;if(!np)return 0;return np.paused?np.elapsed:np.elapsed+Math.max(0,(now()-np.startAt)/1000);}
function clock(s){s=Math.floor(s);var a=Math.floor(s/3600),m=Math.floor(s%3600/60),x=s%60;return (a?a+':':'')+String(m).padStart(a?2:1,'0')+':'+String(x).padStart(2,'0');}
setInterval(function(){var b=$('npBig'),np=W.np;if(b&&np){if(np.paused)b.innerHTML='<span class="tg-muted">Paused at</span> '+clock(np.elapsed);else{var left=(np.startAt-now())/1000;b.innerHTML=left>0?'<span class="count">'+Math.ceil(left)+'</span><div class="tg-muted">Press play when it hits 0'+(np.elapsed?' · start from '+clock(np.elapsed):'')+'</div>':left>-1.2?'<span class="count">▶ Play</span>':clock(npE());}}
  var r=$('wTime');if(r&&W.st)r.textContent=clock(expected());},250);

/* ---------- screen ---------- */
function btn(t,fn,ic,coral){return '<button class="btn '+(coral?'btn-coral':'btn-paper')+'" onclick="'+fn+'">'+(ic?'<i class="ti '+ic+'"></i> ':'')+t+'</button>';}
function ideaCard(){var d=IDEAS[W.idea];if(!d)return '';
  return '<div class="tg-card w-idea" id="ideaCard"><div class="w-ih"><div><div class="tg-eyebrow">Tonight’s idea · '+d.time+'</div><h3>'+esc(d.t)+'</h3></div><button class="w-x" onclick="DSWatch.dropIdea()" aria-label="Remove this idea"><i class="ti ti-x"></i></button></div><p>'+esc(d.how)+'</p><ol>'+d.s.map(function(x){return '<li>'+esc(x)+'</li>';}).join('')+'</ol>'+(W.vid?'':'<a class="btn btn-coral" href="'+esc(ytSearch(d.q))+'" target="_blank" rel="noopener"><i class="ti ti-brand-youtube"></i> Find a video</a><div class="tg-muted">Copy the link on YouTube, come back here and press Paste.</div>')+'</div>';}
function ideasHtml(){var u=h.me(),c=h.couple(),saved=(c&&c.savedDates||[]).map(function(x){return x.dateKey;});
  var list=Object.keys(IDEAS).filter(function(k){var d=IDEAS[k];return (W.cat==='all'||d.c===W.cat)&&(!u||d.f.indexOf(u.mode)>=0);});
  return '<div class="w-cats">'+CATS.map(function(x){return '<button class="'+(W.cat===x?'on':'')+'" onclick="DSWatch.setCat(\''+x+'\')">'+(x==='all'?'All ideas':x)+'</button>';}).join('')+'</div><div class="w-grid">'+list.map(function(k){var d=IDEAS[k],s=saved.indexOf(k)>=0;
    return '<article class="w-card"><i class="ti '+d.i+' '+(ART[d.c]||'')+'"></i><div><h4>'+esc(d.t)+'</h4><p>'+esc(d.how)+'</p><div class="w-ca"><button onclick="DSWatch.openIdea(\''+k+'\')">Use tonight</button><button onclick="DSWatch.saveDate(\''+k+'\')" '+(s?'disabled':'')+'>'+(s?'In your deck':'Save for a date')+'</button><span>'+d.time+'</span></div></div></article>';}).join('')+'</div>';}
function logHtml(){var l=rows().slice().reverse(),me=uid(),o=other();if(!l.length)return '';
  function st(r,id){var x=r.r&&r.r[id];return x?'<b>'+x.s+'</b>/5':'–';}
  return '<h3 class="tg-h3">What we’ve watched</h3><div class="w-log">'+l.slice(0,12).map(function(r){var n=[[me,'You'],[o,h.pname()]].filter(function(x){return r.r&&r.r[x[0]]&&r.r[x[0]].n;}).map(function(x){return esc(x[1])+': “'+esc(r.r[x[0]].n)+'”';}).join(' · ');return '<div><div><strong>'+esc(r.title)+'</strong><small>You '+st(r,me)+' · '+P()+' '+st(r,o)+(n?' · '+n:'')+'</small></div><button onclick="DSWatch.again(\''+esc(r.vid)+'\')">Watch again</button></div>';}).join('')+'</div>';}
function reactBar(){return '<div class="react-bar">'+['❤️','😂','😮','😭','🔥','👏'].map(function(e){return '<button onclick="DSWatch.react(\''+e+'\')" aria-label="Send '+e+'">'+e+'</button>';}).join('')+'</div>';}
function chatBox(){return '<div class="tg-card chat"><div class="chat-list" id="chatList"></div><div class="tg-row"><input id="chatIn" class="tg-input" placeholder="Message '+P()+'" maxlength="300" onkeydown="if(event.key===\'Enter\')DSWatch.say()"><button class="btn btn-coral" onclick="DSWatch.say()" aria-label="Send"><i class="ti ti-send"></i></button></div></div>';}
function inviteCard(){var v=W.invite;if(!v||W.vid)return '';var one=v.place==='one';
  return '<div class="tg-card invite"><div><b>'+esc(v.name)+'</b> '+(v.live?'is watching on YouTube now':'started a watch party')+'</div><div class="tg-row wrap">'+(one?btn('Use my phone as the remote','DSWatch.join()','ti-device-remote',1)+btn('Watch here too','DSWatch.joinApart()','ti-device-mobile'):btn('Join','DSWatch.join()','ti-player-play',1))+btn('Not now','DSWatch.notNow()')+'</div></div>';}
W.joinApart=function(){if(W.invite)W.invite.place='apart';W.join();W.seq++;announce();};
function render(){
  var el=$('asc-watch');if(!el)return;dot();var one=W.together(),yt=W.mode!=='np',typed=($('chatIn')||{}).value||'';
  destroy();
  var head='<h1 class="pg-title">Watch Together</h1><div class="pg-sub">'+(one?'One screen, two people. The other phone is the remote.':'The same second on both phones, wherever you are.')+'</div>'+DSP.linkNote(),
    choose='<div class="mode-sw"><button class="'+(one?'':'on')+'" onclick="DSWatch.setPlace(\'apart\')"><i class="ti ti-world"></i> Apart <small>each on your own phone</small></button><button class="'+(one?'on':'')+'" onclick="DSWatch.setPlace(\'one\')"><i class="ti ti-sofa"></i> Same place <small>one screen, one remote</small></button></div>'+
    '<div class="tg-tabs">'+[['yt','ti-brand-youtube','YouTube'],['sing','ti-microphone-2','Sing together'],['np','ti-movie','Netflix / Prime']].map(function(x){return '<button class="'+(W.mode===x[0]?'on':'')+'" onclick="DSWatch.setMode(\''+x[0]+'\')"><i class="ti '+x[1]+'"></i> '+x[2]+'</button>';}).join('')+'</div>';
  var body='';
  if(yt){
    var sing=W.mode==='sing';
    var link='<div class="tg-card"><div class="tg-row wrap" style="margin-top:0"><input id="ytUrl" class="tg-input" aria-label="YouTube link" placeholder="Paste a YouTube link" onkeydown="if(event.key===\'Enter\')DSWatch.load()">'+btn('Paste','DSWatch.paste()','ti-clipboard')+btn(W.vid?'Change video':'Start','DSWatch.load()','',1)+'</div>'+(W.vid?'':'<div class="tg-muted"><a href="'+ytSearch(sing?'karaoke with lyrics':'')+'" target="_blank" rel="noopener">'+(sing?'Find karaoke on YouTube':'Open YouTube')+' ↗</a>, copy a link, then press Paste.</div>')+'</div>';
    body=inviteCard()+(W.vid?'':ideaCard()+link);
    if(W.vid)body+=(W.remote?
        '<div class="tg-card w-remote"><div class="tg-eyebrow">Remote · playing on '+P()+'’s screen</div><div class="w-rt" id="wTime">0:00</div><div class="w-rb"><button onclick="DSWatch.skip(-10)" aria-label="Back 10 seconds"><i class="ti ti-rewind-backward-10"></i></button><button class="pp" id="wPP" onclick="DSWatch.toggle()" aria-label="Play or pause"><i class="ti ti-player-play-filled"></i></button><button onclick="DSWatch.skip(10)" aria-label="Forward 10 seconds"><i class="ti ti-rewind-forward-10"></i></button></div><button class="w-link" onclick="DSWatch.makeScreen()">Play on this phone instead</button></div>'
        :'<div class="yt-shell" id="ytShell"><div id="ytPlayer"></div><div class="react-layer" id="reactLayer"></div></div>')+
      '<div class="w-sync" id="wSync" role="status"></div><div id="wTalk"></div>'+reactBar()+
      '<div class="w-acts">'+btn('Pause and talk','DSWatch.talkCard()','ti-message-question')+btn('Rate it','DSWatch.openRate()','ti-star')+btn('Leave','DSWatch.leave()','ti-logout')+'</div><div id="wRate"></div>'+ideaCard()+chatBox()+link;
    body+='<h3 class="tg-h3">'+(W.vid?'Next time':'Not just watching')+'</h3><div class="tg-muted" style="margin:0 0 10px">Small dates built around one YouTube video.</div><div id="wIdeas">'+ideasHtml()+'</div>'+logHtml();
  }else{
    var np=W.np,ext=window.CoupleLife&&CoupleLife.netSupported&&CoupleLife.netSupported();
    body='<div class="tg-card"><div class="tg-muted">'+(one?'Put it on your own screen. Use this for a shared timer, reactions and “pause and talk”.':'Each of you plays the title on your own Netflix or Prime Video account. DuoSpark counts you both in so you press play together, keeps a shared timer, and gives you reactions and chat.')+'</div>'+
      '<div class="tg-row wrap"><input id="npTitle" class="tg-input" placeholder="What are you watching?" value="'+esc(np?np.title:'')+'">'+btn(np?'Restart countdown':'Start countdown for both','DSWatch.npStart()','',1)+'</div>'+
      (ext&&!one?'<details class="cl-net"><summary>Netflix sync for Chrome (beta)</summary><div class="tg-muted">On a computer, our Chrome extension can keep Netflix play, pause and skipping in sync. You both need Chrome, the extension and your own Netflix account.</div><div class="tg-row wrap"><button class="btn btn-paper" onclick="CoupleLife.netConnect()"><i class="ti ti-plug-connected"></i> Connect extension</button><a href="/netflix-sync.html" target="_blank" rel="noopener">How to install ↗</a></div><div class="tg-muted" id="ds-net-status">Not connected yet.</div></details>':'')+'</div>'+
      (np?'<div class="tg-card np"><div class="tg-eyebrow">Watching</div><h3>'+esc(np.title||'Movie night')+'</h3><div class="np-big" id="npBig"></div><div class="tg-row">'+(np.paused?btn('Resume for both','DSWatch.npResume()','',1):btn('Pause for both','DSWatch.npPause()'))+'</div></div><div id="wTalk"></div>'+reactBar()+'<div class="w-acts">'+btn('Talk card','DSWatch.talkCard()','ti-message-question')+'</div>'+chatBox():'');
  }
  if(W.vid&&yt)head='<h1 class="pg-title">Watch Together</h1>'+DSP.linkNote(),body+='<h3 class="tg-h3">How you’re watching</h3>'+choose;else head+=choose;
  el.innerHTML=head+body;if($('chatIn'))$('chatIn').value=typed;
  if(yt&&W.vid&&!W.remote)mount();
  paintChat();paint();if(window.DSCall)DSCall.paint();
}
/* Coming back to this screen keeps the player that is already there. */
W.render=function(){if(W.vid&&W.mode!=='np'&&(W.remote?$('wPP'):(W.player&&$('ytShell')&&!$('ytShell').hidden))){back();paint();return;}back();render();};
function paintChat(){var l=$('chatList');if(!l)return;l.innerHTML=W.chat.length?W.chat.slice(-40).map(function(x){return '<div class="msg'+(x.me?' me':'')+'"><b>'+esc(x.who)+'</b> '+esc(x.text)+'</div>';}).join(''):'<div class="tg-muted">Messages disappear when you close DuoSpark.</div>';l.scrollTop=l.scrollHeight;}
function put(id,html){var e=$(id);if(e&&e._h!==html){e._h=html;e.innerHTML=html;}}
function paint(){
  var s=$('wSync');
  if(s){var t,c='',b='<button onclick="DSWatch.syncNow()">Sync now</button>';
    if(W.err){t=esc(W.err);c='bad';b='';}
    else if(W.needTap){t='Your browser needs one tap to start.';c='wait';b='<button class="go" onclick="DSWatch.tapPlay()">Start watching</button>';}
    else if(W.remote){t=palWatching()?'Connected to '+P()+'’s screen':'Looking for '+P()+'’s screen…';c=palWatching()?'ok':'';b='';}
    else if(W.place==='one'){t=palWatching()?P()+'’s phone is the remote':P()+' can open Watch Together to use their phone as the remote';c=palWatching()?'ok':'';b='';}
    else if(!palWatching()){t='Waiting for '+P()+' to join. You can start without them.';b='<a href="'+esc(DSP.shareLink('watch','I started a watch party on DuoSpark. Tap to join:'))+'" target="_blank" rel="noopener">Nudge</a>';}
    else if(palHold()&&W.st&&W.st.playing){t=W.pal.tap?'Waiting for '+P()+' to tap play':P()+' has an ad or is loading. Waiting for them.';c='wait';b='<button onclick="DSWatch.goOn()">Don’t wait</button>';}
    else if(holdOn(uid())){t='Ad or loading on your side. '+P()+' is waiting for you.';c='wait';b='';}
    else{var d=Math.abs(W.lead===uid()?(W.pal.off||0):W.off);t=W.st&&!W.st.playing?'Paused for both':d<=1?'In sync with '+P():'Catching up · '+d.toFixed(1)+' s apart';c=d<=1?'ok':'wait';}
    put('wSync','<span class="'+c+'">'+t+'</span>'+b);}
  put('wTalk',W.talk?'<div class="tg-card w-talk"><div class="tg-eyebrow">Pause and talk</div><p>'+esc(W.talk.q)+'</p><div class="tg-row wrap">'+btn(W.talk.resume?'Keep watching':'Done','DSWatch.talkDone()','',1)+btn('Another question','DSWatch.talkCard()')+'</div></div>':'');
  var old=$('wRate'),n=old&&$('wNote')?$('wNote').value:'',nm=old&&$('wName')?$('wName').value:null,f=document.activeElement&&document.activeElement.id,open=W.rateOpen&&!!h.couple()&&!!W.vid;
  if(old&&old._s!==open+'|'+W.stars){old._s=open+'|'+W.stars;var r=rowFor(W.vid);old.innerHTML=open?'<div class="tg-card"><div class="tg-eyebrow">How was it?</div><div class="w-stars" role="group" aria-label="Score out of 5">'+[1,2,3,4,5].map(function(i){return '<button class="'+(i<=W.stars?'on':'')+'" onclick="DSWatch.setStars('+i+')" aria-label="'+i+' out of 5"><i class="ti ti-star'+(i<=W.stars?'-filled':'')+'"></i></button>';}).join('')+'</div><div class="tg-row wrap"><input id="wName" class="tg-input" maxlength="90" placeholder="Name of the video" value="'+esc(nm!==null?nm:(r&&r.title)||autoTitle())+'"><input id="wNote" class="tg-input" maxlength="140" placeholder="One line about it (optional)" value="'+esc(n)+'">'+btn('Save','DSWatch.saveRating()','',1)+'</div><div class="tg-muted">'+P()+' will see your score and can add theirs.</div></div>':'';if(f==='wNote'||f==='wName'){var x=$(f);if(x)x.focus();}}
  var pp=$('wPP');if(pp)put('wPP','<i class="ti ti-player-'+(W.st&&W.st.playing?'pause':'play')+'-filled"></i>');
}
var css=document.createElement('style');css.textContent=`
.tg-row.wrap{max-width:none;margin-left:0;margin-right:0;padding:0}
@media(max-width:600px){.w-acts{flex-wrap:nowrap}.w-acts .btn{flex:1;justify-content:center;padding:10px 8px;font-size:13px;white-space:nowrap}.react-bar{gap:6px}}
.w-sync{display:flex;align-items:center;justify-content:space-between;gap:10px;margin:-4px 0 10px;font-size:14px;min-height:40px}.w-sync span::before{content:'';display:inline-block;width:8px;height:8px;border-radius:50%;background:var(--inkm);margin-right:8px;vertical-align:1px}.w-sync .ok::before{background:var(--ok)}.w-sync .wait::before{background:var(--gold)}.w-sync .bad::before{background:var(--rose)}
.w-sync button,.w-sync a,.w-ca button,.w-log button{flex:none;border:1px solid var(--lm);background:#fff;border-radius:18px;padding:7px 13px;min-height:38px;font:500 13px Geist,sans-serif;color:var(--ink);cursor:pointer;text-decoration:none;display:inline-flex;align-items:center}.w-sync .go{background:var(--coral);border-color:var(--coral);color:#fff}
.w-acts{display:flex;gap:8px;flex-wrap:wrap;justify-content:center;margin:12px 0}
.w-talk{background:var(--corals);border-color:transparent}.w-talk p{font:400 23px/1.35 Fraunces,serif;margin:2px 0 4px;text-wrap:balance}
.w-idea p{font-size:14px;color:var(--inks)}.w-idea h3{font:400 23px/1.25 Fraunces,serif}.w-ih{display:flex;justify-content:space-between;gap:12px;margin-bottom:6px}.w-idea ol{margin:10px 0 14px 20px;font-size:14px}.w-idea li{padding:3px 0}.w-x{border:0;background:none;width:40px;height:40px;font-size:18px;color:var(--inkm);cursor:pointer;flex:none}
.w-cats{display:flex;gap:6px;overflow-x:auto;padding-bottom:10px;scrollbar-width:none}.w-cats button{flex:none;border:1px solid var(--ls);background:transparent;border-radius:18px;padding:8px 13px;font:500 13px Geist,sans-serif;color:var(--inks);cursor:pointer}.w-cats .on{background:#1F1611;color:#fff;border-color:#1F1611}
.w-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(290px,1fr));gap:12px}.w-card{display:flex;gap:13px;background:var(--paper);border:1px solid var(--ls);border-radius:16px;padding:15px}.w-card>.ti{flex:none;width:44px;height:44px;border-radius:12px;display:grid;place-items:center;font-size:22px;background:var(--corals);color:var(--corald)}.w-card>.sage{background:rgba(107,142,90,.14);color:#4C6B3C}.w-card>.gold{background:rgba(200,144,46,.14);color:#8A5F14}.w-card>.rose{background:rgba(196,85,95,.12);color:#9C3642}.w-card>div{flex:1;min-width:0;display:flex;flex-direction:column}.w-card h4{font:400 18px/1.3 Fraunces,serif}.w-card p{font-size:13px;line-height:1.5;color:var(--inks);margin:4px 0 11px;flex:1}.w-ca{display:flex;gap:7px;align-items:center;flex-wrap:wrap}.w-ca button{padding:6px 11px}.w-ca button:disabled{opacity:.6;cursor:default}.w-ca span{font-size:12px;color:var(--inkm);margin-left:auto}
.w-log>div{display:flex;justify-content:space-between;align-items:center;gap:12px;padding:12px 0;border-top:1px solid var(--ls)}.w-log strong{display:block;font-weight:500;font-size:15px}.w-log small{font-size:13px;color:var(--inkm)}
.w-stars{display:flex;gap:4px}.w-stars button{border:0;background:none;font-size:30px;line-height:1;width:46px;height:46px;color:var(--inkm);cursor:pointer}.w-stars .on{color:var(--gold)}
.w-remote{text-align:center;padding:24px 18px}.w-rt{font:400 46px/1.1 Fraunces,serif;font-variant-numeric:tabular-nums;margin:6px 0 16px}.w-rb{display:flex;justify-content:center;align-items:center;gap:20px}.w-rb button{width:66px;height:66px;border-radius:50%;border:1px solid var(--lm);background:#fff;font-size:28px;color:var(--ink);cursor:pointer;display:grid;place-items:center}.w-rb .pp{width:88px;height:88px;background:var(--coral);border-color:var(--coral);color:#fff;font-size:36px}.w-link{border:0;background:none;text-decoration:underline;font:400 13px Geist,sans-serif;color:var(--inkm);margin-top:16px;padding:10px;cursor:pointer}
`;document.head.appendChild(css);
})();
