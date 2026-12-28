/* DuoSpark — Together features (Our Room, Play Together, Watch Together).
   Added on top of the existing app: nothing here replaces existing screens.
   Live sync uses the couple's existing private Supabase Realtime channel
   (event "play"), so no new tables or policies are needed.
   Room decor and game results are saved into the couple's shared data. */
(function(){
'use strict';
var DSP = window.DSP = { testBus:null, game:null, lastPartnerPing:0, invite:null, starterIdx:-1 };
function me(){ return (typeof curUser==='function') ? curUser() : null; }
function partner(){ var u=me(); return u && typeof partnerOf==='function' ? partnerOf(u) : null; }
function pname(){ var p=partner(); var u=me(); return p ? p.name : (u && u.partnerName) || 'your partner'; }
function couple(){ var u=me(); return u && typeof coupleOf==='function' ? coupleOf(u) : null; }
function esc(s){ return typeof he==='function' ? he(s) : String(s==null?'':s); }
function toast(m){ if(typeof showToast==='function') showToast(m); }
function $(id){ return document.getElementById(id); }
function rid(){ return Date.now().toString(36)+Math.random().toString(36).slice(2,7); }
function shuffle(a){ a=a.slice(); for(var i=a.length-1;i>0;i--){var j=Math.floor(Math.random()*(i+1));var t=a[i];a[i]=a[j];a[j]=t;} return a; }
function gamesPlayed(){ var c=couple(); return (c&&c.gameResults||[]).length; }

/* ---------------- transport ---------------- */
DSP.send = async function(m){
  var u=me(); if(!u) return false;
  m.from=u.id; m.name=u.name; m.at=Date.now();
  if(DSP.testBus){ DSP.testBus.postMessage(m); return true; }
  if(!u.coupleId || typeof setupVideoChannel!=='function') return false;
  try{ var ch=await setupVideoChannel(); if(!ch) return false;
    await ch.send({type:'broadcast',event:'play',payload:m}); return true;
  }catch(e){ console.warn('DuoSpark send failed',e); return false; }
};
DSP.recv = function(m){
  var u=me(); if(!u || !m || m.from===u.id) return;
  if(m.t==='ping'){ DSP.lastPartnerPing=Date.now(); if(active('ourroom')) paintPresence(); if(m.ask) DSP.send({t:'ping'}); return; }
  if(m.t==='starter'){ DSP.starterIdx=m.i; if(active('ourroom')) showStarter(m.i,true); else toast(esc(m.name)+' picked a conversation starter in Our Room'); return; }
  if(m.t==='decor') return decorRecv(m);
  if(m.t && m.t.indexOf('g-')===0) return gameRecv(m);
  if(m.t && m.t.indexOf('w-')===0) return watchRecv(m);
};
DSP.init = function(){
  var u=me(); if(!u || !u.coupleId || DSP._inited) return;
  DSP._inited=true;
  if(!DSP.testBus && typeof setupVideoChannel==='function') setupVideoChannel().catch(function(){});
  setInterval(function(){ if(active('ourroom')||active('play')||active('watch')) DSP.send({t:'ping'}); }, 20000);
};
function active(s){ var el=$('asc-'+s); return !!(el && el.classList.contains('active')); }
function partnerHere(){ return Date.now()-DSP.lastPartnerPing < 50000; }

/* ---------------- screens + navigation (additive) ---------------- */
var MY_SCREENS={ourroom:function(){renderOurRoom();}, play:function(){renderPlay();}, watch:function(){renderWatch();}};
function addScaffold(){
  var main=document.querySelector('.app-main');
  if(main && !$('asc-ourroom')){
    ['ourroom','play','watch'].forEach(function(s){ var d=document.createElement('div'); d.className='ascreen'; d.id='asc-'+s; main.appendChild(d); });
  }
  var nav=document.querySelector('.sb-nav');
  if(nav && !nav.querySelector('[data-s="ourroom"]')){
    var after=nav.querySelector('[data-s="room"]');
    var links=[['ourroom','ti-armchair','Our Room'],['play','ti-device-gamepad-2','Play Together'],['watch','ti-device-tv','Watch Together']];
    links.reverse().forEach(function(l){
      var a=document.createElement('a'); a.className='sb-link'; a.dataset.s=l[0];
      a.innerHTML='<i class="ti '+l[1]+'"></i> '+l[2]+(l[0]==='ourroom'?' <span class="tg-new">NEW</span>':'');
      a.onclick=function(){ goScreen(l[0]); };
      if(after && after.nextSibling) nav.insertBefore(a, after.nextSibling); else nav.appendChild(a);
    });
  }
}
function wrapGlobals(){
  if(typeof window.goScreen==='function' && !window.goScreen._ds){
    var orig=window.goScreen;
    window.goScreen=function(s){
      addScaffold();
      if(MY_SCREENS[s]){
        document.querySelectorAll('.ascreen').forEach(function(e){e.classList.remove('active');});
        $('asc-'+s).classList.add('active');
        document.querySelectorAll('.sb-link').forEach(function(e){e.classList.toggle('active',e.dataset.s===s);});
        if(typeof closeMenu==='function') closeMenu();
        MY_SCREENS[s](); DSP.init(); DSP.send({t:'ping',ask:1});
        try{ window.scrollTo(0,0); }catch(e){}
        return;
      }
      if(DSP.game && DSP.game.stage!=='done' && s!=='play') leaveGame(true);
      orig(s);
      if(s==='room') decorateDateRoom();
    };
    window.goScreen._ds=true;
  }
  if(typeof window.renderApp==='function' && !window.renderApp._ds){
    var ra=window.renderApp;
    window.renderApp=function(){ addScaffold(); var r=ra.apply(this,arguments); DSP.init(); return r; };
    window.renderApp._ds=true;
  }
  if(typeof window.renderRoomActive==='function' && !window.renderRoomActive._ds){
    var rr=window.renderRoomActive;
    window.renderRoomActive=function(){ var r=rr.apply(this,arguments); decorateDateRoom(); return r; };
    window.renderRoomActive._ds=true;
  }
}
/* A small "together" strip inside the existing Date Room */
function decorateDateRoom(){
  var host=$('asc-room'); if(!host || host.querySelector('.tg-strip')) return;
  var d=document.createElement('div'); d.className='tg-strip';
  d.innerHTML='<span class="tg-strip-t"><i class="ti ti-sparkles"></i> Add to your date</span>'+
    '<button class="tg-chip" onclick="goScreen(\'watch\')"><i class="ti ti-device-tv"></i> Watch together</button>'+
    '<button class="tg-chip" onclick="goScreen(\'play\')"><i class="ti ti-device-gamepad-2"></i> Play a game</button>'+
    '<button class="tg-chip" onclick="DSP.openStarter()"><i class="ti ti-message-heart"></i> Conversation starter</button>';
  host.insertBefore(d, host.firstChild ? host.firstChild.nextSibling : null);
}

/* ---------------- Our Room: themes, characters, decor ---------------- */
var STARTERS=[
 'What is a small thing I do that makes your day better?','Which memory of us do you replay the most?','If we had a free Sunday with no phones, what would we do?',
 'What is one place you want us to see together, and why there?','What did you think of me the first time we talked?','What song reminds you of us?',
 'What is something you have never told me you are proud of?','Which food would you cook for me if you had to impress me?','What is one habit of mine you secretly love?',
 'If we wrote a book about us, what would chapter one be called?','What is a fear you would like me to help you with?','What does a perfect lazy evening look like to you?',
 'Which festival do you want us to celebrate together next?','What is the funniest misunderstanding we have had?','What would you like us to learn together this year?',
 'When did you first feel at home with me?','What is something small I can do this week to support you?','Which movie should we watch next and why?',
 'What is one thing you want us to do before the year ends?','What do you want our home to smell like?','If you could relive one day with me, which one?',
 'What is a compliment you have never said out loud?','What tradition do you want us to start?','What makes you feel most loved by me?'
];
var OBJECTS={
  tv:{label:'Watch together',go:function(){goScreen('watch');}},
  books:{label:'Play games',go:function(){goScreen('play');}},
  board:{label:'Discover',go:function(){goScreen('discover');}},
  sofa:{label:'Conversation starter',go:function(){DSP.openStarter();}},
  photos:{label:'Memory Wall',go:function(){goScreen('memory');}},
  calendar:{label:'Date Room',go:function(){goScreen('room');}},
  mail:{label:'Letter Locker',go:function(){goScreen('letters');}}
};
DSP.tap=function(k){ if(OBJECTS[k]) OBJECTS[k].go(); };

/* decor options: [id, label, gamesNeededToUnlock] */
var DECOR={
  theme:{label:'Theme',opts:[['night','Cozy night',0],['day','Sunny morning',0],['rain','Rainy day',0],['snow','Snowy evening',2]]},
  chars:{label:'Characters',opts:[['cats','Cats',0],['bears','Teddy bears',0],['bunnies','Bunnies',0]]},
  sofa:{label:'Sofa',opts:[['rose','Rose',0],['sage','Sage',0],['mustard','Mustard',0],['navy','Navy',1]]},
  rug:{label:'Rug',opts:[['oval','Pink oval',0],['round','Blue round',0],['stripes','Stripes',1],['none','No rug',0]]},
  lights:{label:'Wall lights',opts:[['fairy','Fairy lights',0],['bunting','Bunting',0],['lanterns','Paper lanterns',2],['none','None',0]]},
  corner:{label:'Corner',opts:[['plant','Plant',0],['lamp','Floor lamp',0],['guitar','Guitar',3],['cattree','Cat tree',5],['none','Empty',0]]},
  sill:{label:'Window sill',opts:[['none','Empty',0],['flowers','Flowers',0],['cactus','Cactus',0],['candle','Candle',1]]},
  shelf:{label:'Top of shelf',opts:[['none','Empty',0],['radio','Radio',0],['fishbowl','Fish bowl',4],['trophy','Game champs trophy',6]]}
};
var DEFAULT_DECOR={theme:'night',chars:'cats',sofa:'rose',rug:'oval',lights:'fairy',corner:'plant',sill:'flowers',shelf:'none'};
DSP.decorOptions=DECOR;
function decor(){ var c=couple(); var d=Object.assign({},DEFAULT_DECOR,(c&&c.roomDecor)||{}, DSP._localDecor||{}); return d; }
function optLabel(slot,id){ var o=DECOR[slot].opts.find(function(x){return x[0]===id;}); return o?o[1]:id; }
DSP.setDecor=function(slot,id){
  var o=DECOR[slot]&&DECOR[slot].opts.find(function(x){return x[0]===id;}); if(!o) return;
  if(gamesPlayed()<o[2]){ toast('Play '+o[2]+' game'+(o[2]>1?'s':'')+' together to unlock '+o[1]+'.'); return; }
  DSP._localDecor=Object.assign({},DSP._localDecor||{}); DSP._localDecor[slot]=id;
  var c=couple(); if(c){ c.roomDecor=Object.assign({},c.roomDecor||{}); c.roomDecor[slot]=id; }
  renderOurRoom(); DSP.send({t:'decor',slot:slot,id:id}); saveDecor(slot,id);
};
var _decorQ={},_decorT=null;
function saveDecor(slot,id){
  _decorQ[slot]=id; clearTimeout(_decorT);
  _decorT=setTimeout(async function(){
    var q=_decorQ; _decorQ={}; var u=me();
    if(DSP.testBus || !u || !u.coupleId || typeof persistCoupleLatest!=='function') return;
    try{ await persistCoupleLatest(u.coupleId,function(c){ c.roomDecor=Object.assign({},c.roomDecor||{},q); }); }catch(e){ console.warn('save decor failed',e); }
  },1500);
}
function decorRecv(m){
  if(!DECOR[m.slot]) return;
  DSP._localDecor=Object.assign({},DSP._localDecor||{}); DSP._localDecor[m.slot]=m.id;
  var c=couple(); if(c){ c.roomDecor=Object.assign({},c.roomDecor||{}); c.roomDecor[m.slot]=m.id; }
  if(active('ourroom')) renderOurRoom();
  toast(esc(m.name)+' changed the '+DECOR[m.slot].label.toLowerCase()+' to '+esc(optLabel(m.slot,m.id)));
}

var THEMES={
  night:{w1:'#F6E9D6',w2:'#EFDCC2',s1:'#2E2B52',s2:'#5B4B7A',f1:'#C9976A',f2:'#A97A50',glow:.55},
  day:{w1:'#FFF6E6',w2:'#FCE8C8',s1:'#8FCBF0',s2:'#D6EFFF',f1:'#D7A879',f2:'#BC8B5E',glow:0},
  rain:{w1:'#E8E6E1',w2:'#D8D5CE',s1:'#6E7B8B',s2:'#A2ADB9',f1:'#B9916C',f2:'#9C7A58',glow:.35},
  snow:{w1:'#EEF1F6',w2:'#DCE2EC',s1:'#34416B',s2:'#5A6B9C',f1:'#C4A07C',f2:'#A3815E',glow:.5}
};
var SOFAS={rose:['#C4555F','#B0434D','#D06470'],sage:['#7E9C6B','#6B8A59','#90AE7C'],mustard:['#D39B32','#BD8726','#E0AC48'],navy:['#3E4E78','#334166','#4D5E8A']};

function charSVG(style,cx,who,initial,away){
  var y=262, eyeL=cx-8, eyeR=cx+8;
  var pal = style==='cats' ? (who?{b:'#B9BEC6',d:'#9AA0A8',m:'#F2F2F2'}:{b:'#F0A868',d:'#D98A4A',m:'#FFE3C7'})
          : style==='bears' ? (who?{b:'#E6CFA6',d:'#CDB48A',m:'#F6E7CC'}:{b:'#B07A52',d:'#93613E',m:'#E2BE98'})
          : (who?{b:'#D9C2A8',d:'#C0A687',m:'#F2E6D6'}:{b:'#F4EEE6',d:'#DED3C4',m:'#FFFFFF'});
  var eyes = away ? '<path d="M'+(eyeL-3)+' '+(y)+' q3 2 6 0 M'+(eyeR-3)+' '+y+' q3 2 6 0" stroke="#2A1F18" stroke-width="1.6" fill="none" stroke-linecap="round"/>'
    : '<ellipse class="eye" cx="'+eyeL+'" cy="'+y+'" rx="2.7" ry="3.4" fill="#2A1F18"/><ellipse class="eye" cx="'+eyeR+'" cy="'+y+'" rx="2.7" ry="3.4" fill="#2A1F18"/><circle cx="'+(eyeL+1)+'" cy="'+(y-1.2)+'" r=".9" fill="#fff"/><circle cx="'+(eyeR+1)+'" cy="'+(y-1.2)+'" r=".9" fill="#fff"/>';
  var cheeks='<circle cx="'+(cx-14)+'" cy="'+(y+8)+'" r="4" fill="#F28C8C" opacity=".45"/><circle cx="'+(cx+14)+'" cy="'+(y+8)+'" r="4" fill="#F28C8C" opacity=".45"/>';
  var body='<ellipse cx="'+cx+'" cy="306" rx="22" ry="25" fill="'+pal.b+'"/><ellipse cx="'+cx+'" cy="311" rx="13" ry="15" fill="'+pal.m+'"/>'+
    '<g transform="translate('+cx+',310)"><path d="M0 4 c-6-8 -16-2 -10 6 l10 9 10-9 c6-8 -4-14 -10-6z" fill="'+(who?'#6B8E5A':'#D9512C')+'"/><text y="13" font-size="9" fill="#fff" text-anchor="middle" font-family="DM Mono,monospace">'+esc(initial)+'</text></g>'+
    '<ellipse cx="'+(cx-12)+'" cy="330" rx="8" ry="5" fill="'+pal.d+'"/><ellipse cx="'+(cx+12)+'" cy="330" rx="8" ry="5" fill="'+pal.d+'"/>';
  var head='', extra='';
  if(style==='cats'){
    var tx=who?cx+18:cx-18, dir=who?1:-1;
    extra='<path class="tail" style="transform-origin:'+tx+'px 322px" d="M'+tx+' 322 q'+(16*dir)+' -2 '+(18*dir)+' -22 q2 -12 '+(-4*dir)+' -14" stroke="'+pal.b+'" stroke-width="7" fill="none" stroke-linecap="round"/>';
    head='<path d="M'+(cx-20)+' '+(y-6)+' L'+(cx-15)+' '+(y-31)+' L'+(cx-3)+' '+(y-17)+'Z M'+(cx+20)+' '+(y-6)+' L'+(cx+15)+' '+(y-31)+' L'+(cx+3)+' '+(y-17)+'Z" fill="'+pal.b+'"/>'+
      '<path d="M'+(cx-16)+' '+(y-10)+' L'+(cx-14)+' '+(y-25)+' L'+(cx-7)+' '+(y-16)+'Z M'+(cx+16)+' '+(y-10)+' L'+(cx+14)+' '+(y-25)+' L'+(cx+7)+' '+(y-16)+'Z" fill="#F4B6B6"/>'+
      '<circle cx="'+cx+'" cy="'+y+'" r="22" fill="'+pal.b+'"/>'+
      (who?'<ellipse cx="'+cx+'" cy="'+(y+9)+'" rx="11" ry="8" fill="'+pal.m+'"/>':'<path d="M'+(cx-6)+' '+(y-21)+' q2 6 0 10 M'+cx+' '+(y-22)+' v10 M'+(cx+6)+' '+(y-21)+' q-2 6 0 10" stroke="'+pal.d+'" stroke-width="2.2" fill="none" stroke-linecap="round"/>')+
      eyes+'<path d="M'+(cx-2.6)+' '+(y+6)+' h5.2 l-2.6 3z" fill="#E77B8A"/><path d="M'+(cx-4.5)+' '+(y+11)+' q2.2 2.4 4.5 0 q2.2 2.4 4.5 0" stroke="#2A1F18" stroke-width="1.1" fill="none"/>'+
      '<g stroke="#6B5A4C" stroke-width=".8" opacity=".6"><line x1="'+(cx-9)+'" y1="'+(y+8)+'" x2="'+(cx-24)+'" y2="'+(y+5)+'"/><line x1="'+(cx-9)+'" y1="'+(y+10)+'" x2="'+(cx-24)+'" y2="'+(y+12)+'"/><line x1="'+(cx+9)+'" y1="'+(y+8)+'" x2="'+(cx+24)+'" y2="'+(y+5)+'"/><line x1="'+(cx+9)+'" y1="'+(y+10)+'" x2="'+(cx+24)+'" y2="'+(y+12)+'"/></g>'+cheeks;
  } else if(style==='bears'){
    head='<circle cx="'+(cx-17)+'" cy="'+(y-17)+'" r="9" fill="'+pal.b+'"/><circle cx="'+(cx+17)+'" cy="'+(y-17)+'" r="9" fill="'+pal.b+'"/><circle cx="'+(cx-17)+'" cy="'+(y-17)+'" r="5" fill="'+pal.m+'"/><circle cx="'+(cx+17)+'" cy="'+(y-17)+'" r="5" fill="'+pal.m+'"/>'+
      '<circle cx="'+cx+'" cy="'+y+'" r="23" fill="'+pal.b+'"/><ellipse cx="'+cx+'" cy="'+(y+9)+'" rx="11" ry="8" fill="'+pal.m+'"/>'+eyes+
      '<ellipse cx="'+cx+'" cy="'+(y+6)+'" rx="3.8" ry="2.7" fill="#2A1F18"/><path d="M'+(cx-4)+' '+(y+12)+' q4 3 8 0" stroke="#2A1F18" stroke-width="1.1" fill="none"/>'+cheeks+
      (who?'<path d="M'+(cx-16)+' 288 q16 8 32 0 l-2 6 q-14 6 -28 0z" fill="#6B8E5A"/>':'<g transform="translate('+(cx+15)+','+(y-22)+')"><path d="M0 0 l-9 -5 v10z M0 0 l9 -5 v10z" fill="#E77B8A"/><circle r="2.6" fill="#D9512C"/></g>');
  } else {
    head='<ellipse cx="'+(cx-8)+'" cy="'+(y-30)+'" rx="6.5" ry="19" fill="'+pal.b+'" transform="rotate(-10 '+(cx-8)+' '+(y-30)+')"/><ellipse cx="'+(cx+8)+'" cy="'+(y-30)+'" rx="6.5" ry="19" fill="'+pal.b+'" transform="rotate(12 '+(cx+8)+' '+(y-30)+')"/>'+
      '<ellipse cx="'+(cx-8)+'" cy="'+(y-29)+'" rx="3" ry="13" fill="#F4B6B6" transform="rotate(-10 '+(cx-8)+' '+(y-29)+')"/><ellipse cx="'+(cx+8)+'" cy="'+(y-29)+'" rx="3" ry="13" fill="#F4B6B6" transform="rotate(12 '+(cx+8)+' '+(y-29)+')"/>'+
      '<circle cx="'+cx+'" cy="'+y+'" r="21" fill="'+pal.b+'"/>'+eyes+'<ellipse cx="'+cx+'" cy="'+(y+6)+'" rx="2.8" ry="2" fill="#E77B8A"/><path d="M'+cx+' '+(y+8)+' v3 M'+(cx-4)+' '+(y+11)+' q4 3 8 0" stroke="#2A1F18" stroke-width="1.1" fill="none"/>'+
      '<rect x="'+(cx-3)+'" y="'+(y+11)+'" width="6" height="4" rx="1" fill="#fff"/>'+cheeks;
  }
  var zz = away ? '<text class="zz" x="'+(cx+20)+'" y="'+(y-26)+'" font-size="13" fill="#7A6856" font-family="Fraunces,serif">z z</text>' : '';
  return '<g class="av '+(who?'av-p':'av-me')+(away?' away':'')+'">'+extra+body+head+zz+'</g>';
}

function roomSVG(u,p,d){
  var T=THEMES[d.theme]||THEMES.night, S=SOFAS[d.sofa]||SOFAS.rose;
  var a=(u&&u.name?u.name[0]:'A').toUpperCase(), b=(p&&p.name?p.name[0]:'?').toUpperCase();
  function obj(k,inner,lx,ly){ return '<g class="ro" data-k="'+k+'" tabindex="0" role="button" aria-label="'+OBJECTS[k].label+'" onclick="DSP.tap(\''+k+'\')" onkeydown="if(event.key===\'Enter\')DSP.tap(\''+k+'\')">'+inner+
    '<g class="ro-tag" transform="translate('+lx+','+ly+')"><rect x="-66" y="-13" width="132" height="26" rx="13"/><text x="0" y="5" text-anchor="middle">'+OBJECTS[k].label+'</text></g>'+
    '<circle class="ro-dot" cx="'+lx+'" cy="'+(ly-24)+'" r="5"/></g>'; }
  /* lights */
  var lights='<path d="M20 30 Q400 70 780 30" stroke="#7A6856" stroke-width="1.5" fill="none"/>';
  if(d.lights==='fairy'){ for(var i=0;i<14;i++){ var x=40+i*55, yy=36+Math.sin(i*0.9)*6; lights+='<circle class="bulb" style="animation-delay:'+(i*0.23).toFixed(2)+'s" cx="'+x+'" cy="'+yy+'" r="5"/>'; } }
  else if(d.lights==='bunting'){ var cols=['#D9512C','#6B8E5A','#C8902E','#C4555F']; for(var j=0;j<15;j++){ var bx=30+j*50, by=31+((bx-400)*(bx-400))/-7220+20; lights+='<path class="flag" style="animation-delay:'+(j*.15)+'s;transform-origin:'+(bx+12)+'px '+by+'px" d="M'+bx+' '+by+' h24 l-12 22z" fill="'+cols[j%4]+'"/>'; } }
  else if(d.lights==='lanterns'){ [110,250,550,690].forEach(function(lx,k){ var ly=40+(k%2)*6; lights+='<line x1="'+lx+'" y1="'+(ly-8)+'" x2="'+lx+'" y2="'+ly+'" stroke="#7A6856"/><g class="lantern" style="animation-delay:'+(k*.4)+'s;transform-origin:'+lx+'px '+(ly-8)+'px"><ellipse cx="'+lx+'" cy="'+(ly+16)+'" rx="15" ry="18" fill="'+['#E77B5A','#F2C14E','#E77B5A','#F2C14E'][k]+'"/><ellipse cx="'+lx+'" cy="'+(ly+16)+'" rx="22" ry="24" fill="#FFD98A" opacity=".25"/><path d="M'+(lx-15)+' '+(ly+16)+' h30 M'+(lx-12)+' '+(ly+6)+' h24 M'+(lx-12)+' '+(ly+26)+' h24" stroke="#fff" stroke-opacity=".5"/></g>'; }); }
  else lights='';
  /* window scene by theme */
  var sky='<rect x="328" y="74" width="144" height="112" rx="6" fill="url(#sky)"/>';
  if(d.theme==='night') sky+='<circle cx="440" cy="102" r="14" fill="#FFF2C9"/><circle cx="446" cy="98" r="12" fill="'+T.s1+'"/><g fill="#FFF6DD"><circle class="star" cx="352" cy="94" r="1.8"/><circle class="star" style="animation-delay:.8s" cx="384" cy="120" r="1.4"/><circle class="star" style="animation-delay:1.6s" cx="410" cy="88" r="1.6"/><circle class="star" style="animation-delay:.4s" cx="362" cy="150" r="1.3"/></g>';
  if(d.theme==='day') sky+='<circle class="sun" cx="436" cy="104" r="15" fill="#FFD45C"/><g class="cloud" fill="#fff"><ellipse cx="362" cy="140" rx="20" ry="9"/><ellipse cx="376" cy="134" rx="14" ry="9"/></g><g class="cloud c2" fill="#fff" opacity=".9"><ellipse cx="412" cy="160" rx="16" ry="7"/><ellipse cx="422" cy="155" rx="10" ry="7"/></g>';
  if(d.theme==='rain'){ sky+='<g fill="#E9EDF2" opacity=".85"><ellipse cx="370" cy="96" rx="26" ry="11"/><ellipse cx="430" cy="92" rx="30" ry="12"/></g><g class="rain" stroke="#DDE6EF" stroke-width="1.4" stroke-linecap="round">'; for(var r=0;r<14;r++){ var rx=334+r*10; sky+='<line style="animation-delay:'+((r*37)%10/10)+'s" x1="'+rx+'" y1="106" x2="'+(rx-4)+'" y2="118"/>'; } sky+='</g>'; }
  if(d.theme==='snow'){ sky+='<circle cx="440" cy="100" r="11" fill="#F3F0E4" opacity=".9"/><g class="snow" fill="#fff">'; for(var sN=0;sN<16;sN++){ sky+='<circle style="animation-delay:'+((sN*53)%30/10)+'s" cx="'+(334+((sN*29)%136))+'" cy="80" r="'+(1.2+(sN%3)*.6)+'"/>'; } sky+='</g>'; }
  var win='<g><rect x="318" y="64" width="164" height="132" rx="10" fill="#F3E3CB"/><clipPath id="wclip"><rect x="328" y="74" width="144" height="112" rx="6"/></clipPath><g clip-path="url(#wclip)">'+sky+'</g>'+
    '<line x1="400" y1="74" x2="400" y2="186" stroke="#F3E3CB" stroke-width="6"/><line x1="328" y1="130" x2="472" y2="130" stroke="#F3E3CB" stroke-width="6"/>'+
    (d.theme==='snow'?'<path d="M318 196 q20 -8 40 -2 q22 -8 46 0 q24 -8 46 -1 q18 -6 32 3z" fill="#fff"/>':'')+
    '<path d="M306 58 Q330 130 318 210 L300 210 Q296 130 296 58Z" fill="#D9512C" opacity=".9"/><path d="M494 58 Q470 130 482 210 L500 210 Q504 130 504 58Z" fill="#D9512C" opacity=".9"/>'+
    '<rect x="290" y="52" width="220" height="8" rx="4" fill="#7A5A3E"/><rect x="312" y="194" width="176" height="8" rx="3" fill="#E3CBA9"/></g>';
  /* sill items */
  var sill='';
  if(d.sill==='flowers') sill='<g><path d="M356 194 l-4 -18 h16 l-4 18z" fill="#6E9BC0"/><line x1="360" y1="176" x2="354" y2="160" stroke="#4F7942" stroke-width="2"/><line x1="360" y1="176" x2="366" y2="158" stroke="#4F7942" stroke-width="2"/><circle cx="354" cy="158" r="5" fill="#F28C8C"/><circle cx="366" cy="156" r="5" fill="#F2C14E"/><circle cx="360" cy="164" r="4" fill="#C4555F"/></g>';
  if(d.sill==='cactus') sill='<g><path d="M434 194 l-3 -12 h18 l-3 12z" fill="#C8902E"/><rect x="434" y="158" width="10" height="26" rx="5" fill="#6B8E5A"/><path d="M434 172 h-5 v-8" stroke="#6B8E5A" stroke-width="5" fill="none" stroke-linecap="round"/><circle cx="439" cy="157" r="2.5" fill="#F28C8C"/></g>';
  if(d.sill==='candle') sill='<g><rect x="392" y="172" width="16" height="22" rx="3" fill="#FFF7E0"/><path class="flame" style="transform-origin:400px 170px" d="M400 158 q6 8 0 13 q-6 -5 0 -13z" fill="#F2A23C"/><circle cx="400" cy="166" r="14" fill="#FFD98A" opacity=".25"/></g>';
  /* rug */
  var rug='';
  if(d.rug==='oval') rug='<ellipse cx="420" cy="430" rx="230" ry="42" fill="#E9B9A4" opacity=".8"/><ellipse cx="420" cy="430" rx="190" ry="30" fill="none" stroke="#fff" stroke-opacity=".55" stroke-dasharray="6 7"/>';
  if(d.rug==='round') rug='<ellipse cx="420" cy="430" rx="210" ry="40" fill="#A9C6D8"/><ellipse cx="420" cy="430" rx="160" ry="28" fill="none" stroke="#fff" stroke-opacity=".6" stroke-width="3"/><ellipse cx="420" cy="430" rx="100" ry="16" fill="none" stroke="#fff" stroke-opacity=".5" stroke-width="3"/>';
  if(d.rug==='stripes') rug='<g><rect x="210" y="396" width="420" height="70" rx="10" fill="#F2E3C6"/><rect x="210" y="404" width="420" height="9" fill="#D9512C" opacity=".7"/><rect x="210" y="424" width="420" height="9" fill="#6B8E5A" opacity=".7"/><rect x="210" y="444" width="420" height="9" fill="#C8902E" opacity=".7"/></g>';
  /* corner */
  var corner='';
  if(d.corner==='plant') corner='<g><path d="M258 340 q-24 -40 -6 -80 q8 30 10 80z" fill="#6B8E5A"/><path d="M266 340 q10 -52 34 -70 q-6 40 -26 74z" fill="#4F7942"/><path d="M262 342 q-34 -24 -40 -54 q26 14 42 52z" fill="#7FA36B"/><path d="M244 340 h40 l-6 36 h-28z" fill="#D9512C"/></g>';
  if(d.corner==='lamp') corner='<g><circle cx="268" cy="236" r="60" fill="#FFD98A" opacity=".3"/><path d="M248 222 h40 l-8 -30 h-24z" fill="#F2D3A8"/><rect x="266" y="222" width="4" height="148" fill="#5E4430"/><ellipse cx="268" cy="372" rx="20" ry="5" fill="#5E4430"/></g>';
  if(d.corner==='guitar') corner='<g transform="rotate(-12 270 330)"><rect x="266" y="236" width="8" height="70" fill="#6B4A30"/><rect x="263" y="228" width="14" height="12" rx="2" fill="#4A3322"/><circle cx="270" cy="322" r="22" fill="#D39B5A"/><circle cx="270" cy="350" r="26" fill="#D39B5A"/><circle cx="270" cy="330" r="7" fill="#4A3322"/><g stroke="#F6E9D6" stroke-width=".7"><line x1="268" y1="236" x2="268" y2="362"/><line x1="272" y1="236" x2="272" y2="362"/></g></g>';
  if(d.corner==='cattree') corner='<g><rect x="262" y="250" width="12" height="122" fill="#C8A47E"/><rect x="236" y="244" width="64" height="12" rx="4" fill="#8C6343"/><rect x="242" y="306" width="54" height="10" rx="4" fill="#8C6343"/><rect x="240" y="364" width="58" height="10" rx="3" fill="#8C6343"/><line x1="290" y1="256" x2="290" y2="282" stroke="#7A6856"/><circle class="toy" style="transform-origin:290px 256px" cx="290" cy="286" r="5" fill="#D9512C"/></g>';
  /* shelf top */
  var shelf='';
  if(d.shelf==='radio') shelf='<g><rect x="660" y="140" width="56" height="30" rx="6" fill="#C4555F"/><circle cx="676" cy="155" r="8" fill="#F6E9D6"/><rect x="690" y="148" width="20" height="4" fill="#F6E9D6"/><line x1="708" y1="140" x2="716" y2="124" stroke="#4A3B2E" stroke-width="2"/><text class="note" x="724" y="132" font-size="14" fill="#7A6856">♪</text><text class="note n2" x="736" y="122" font-size="11" fill="#7A6856">♫</text></g>';
  if(d.shelf==='fishbowl') shelf='<g><circle cx="690" cy="148" r="22" fill="#CFE6F2" opacity=".9"/><path d="M670 152 a20 20 0 0 0 40 0z" fill="#8EC3DD"/><g class="fish"><path d="M684 154 q8 -6 14 0 q-6 6 -14 0z M698 154 l5 -4 v8z" fill="#F28C3C"/></g><circle class="bub" cx="694" cy="142" r="1.8" fill="#fff"/><rect x="676" y="126" width="28" height="4" rx="2" fill="#B9D7E6"/></g>';
  if(d.shelf==='trophy') shelf='<g><path d="M676 128 h28 v10 q0 16 -14 18 q-14 -2 -14 -18z" fill="#E0B33A"/><path d="M676 132 q-10 0 -8 8 q2 6 10 6 M704 132 q10 0 8 8 q-2 6 -10 6" stroke="#E0B33A" stroke-width="3" fill="none"/><rect x="686" y="156" width="8" height="8" fill="#C8902E"/><rect x="678" y="164" width="24" height="6" rx="2" fill="#8C6343"/><text x="690" y="145" font-size="8" text-anchor="middle" fill="#7A4E12" font-family="DM Mono,monospace">2♥</text></g>';
  var away=!partnerHere();
  return '<svg class="room-svg theme-'+d.theme+'" viewBox="0 0 800 500" xmlns="http://www.w3.org/2000/svg">'+
  '<defs><linearGradient id="rw" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="'+T.w1+'"/><stop offset="1" stop-color="'+T.w2+'"/></linearGradient>'+
  '<linearGradient id="rf" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="'+T.f1+'"/><stop offset="1" stop-color="'+T.f2+'"/></linearGradient>'+
  '<linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="'+T.s1+'"/><stop offset="1" stop-color="'+T.s2+'"/></linearGradient>'+
  '<radialGradient id="lamp" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#FFD98A" stop-opacity="'+T.glow+'"/><stop offset="1" stop-color="#FFD98A" stop-opacity="0"/></radialGradient></defs>'+
  '<rect width="800" height="500" fill="url(#rw)"/>'+(d.theme==='day'?'<path d="M318 196 L180 500 H620 L482 196Z" fill="#FFF3CF" opacity=".35"/>':'')+
  '<path d="M0 360 L800 360 L800 500 L0 500Z" fill="url(#rf)"/>'+
  '<g stroke="#000" stroke-opacity=".12" stroke-width="1.5"><line x1="0" y1="392" x2="800" y2="392"/><line x1="0" y1="430" x2="800" y2="430"/><line x1="0" y1="470" x2="800" y2="470"/></g>'+
  '<rect y="352" width="800" height="10" fill="#E3CBA9"/>'+lights+win+sill+
  '<circle cx="270" cy="250" r="120" fill="url(#lamp)"/>'+rug+
  obj('board','<rect x="62" y="70" width="150" height="104" rx="8" fill="#B98A5E"/><rect x="70" y="78" width="134" height="88" rx="5" fill="#D9B48A"/>'+
    '<rect x="82" y="88" width="46" height="36" fill="#FFF7E0" transform="rotate(-6 105 106)"/><rect x="140" y="92" width="50" height="34" fill="#FAEAE0" transform="rotate(5 165 109)"/>'+
    '<rect x="100" y="128" width="58" height="30" fill="#E8F0DD" transform="rotate(-2 129 143)"/><text x="104" y="112" font-size="16" fill="#D9512C" font-family="Fraunces,serif">?</text>'+
    '<circle cx="105" cy="90" r="3" fill="#C4555F"/><circle cx="165" cy="94" r="3" fill="#6B8E5A"/><circle cx="129" cy="130" r="3" fill="#C8902E"/>',137,196)+
  obj('calendar','<rect x="236" y="84" width="58" height="66" rx="6" fill="#FFFDF7" stroke="#E3CBA9"/><rect x="236" y="84" width="58" height="18" rx="6" fill="#D9512C"/>'+
    '<text x="265" y="97" font-size="9" fill="#fff" text-anchor="middle" font-family="DM Mono,monospace">SAT</text><text x="265" y="134" font-size="26" fill="#1F1611" text-anchor="middle" font-family="Fraunces,serif">9</text>'+
    '<path d="M281 140 l4 -4 4 4 -4 4z" fill="#C4555F"/>',265,172)+
  obj('photos','<g transform="rotate(-4 545 110)"><rect x="520" y="74" width="56" height="64" fill="#fff" stroke="#E3CBA9"/><rect x="526" y="80" width="44" height="40" fill="#F2C7B5"/><circle cx="548" cy="96" r="8" fill="#FFF2C9"/></g>'+
    '<g transform="rotate(5 612 100)"><rect x="590" y="70" width="48" height="56" fill="#fff" stroke="#E3CBA9"/><rect x="595" y="75" width="38" height="34" fill="#CFE0C3"/><path d="M596 108 l12 -12 10 8 8 -6 7 10z" fill="#6B8E5A"/></g>'+
    '<g transform="rotate(-2 575 160)"><rect x="552" y="140" width="50" height="44" fill="#fff" stroke="#E3CBA9"/><path d="M577 152 c-4-6 -14-2 -10 6 l10 10 10-10 c4-8 -6-12 -10-6z" fill="#C4555F"/></g>',580,206)+
  obj('books','<rect x="634" y="170" width="130" height="200" rx="6" fill="#8C6343"/><rect x="642" y="178" width="114" height="184" fill="#A77B55"/>'+
    '<rect x="642" y="236" width="114" height="6" fill="#8C6343"/><rect x="642" y="298" width="114" height="6" fill="#8C6343"/>'+
    '<g><rect x="648" y="190" width="12" height="46" fill="#D9512C"/><rect x="662" y="196" width="10" height="40" fill="#6B8E5A"/><rect x="674" y="186" width="14" height="50" fill="#C8902E"/><rect x="690" y="194" width="9" height="42" fill="#C4555F"/>'+
    '<g transform="translate(712 202)"><rect width="34" height="32" rx="5" fill="#FFF7E0"/><rect x="7" y="8" width="16" height="16" rx="3" fill="#fff" stroke="#D9512C" stroke-width="1.5"/><circle cx="11" cy="12" r="1.6" fill="#D9512C"/><circle cx="19" cy="20" r="1.6" fill="#D9512C"/><circle cx="15" cy="16" r="1.6" fill="#D9512C"/></g></g>'+
    '<g><g transform="translate(650 250)"><rect width="40" height="46" rx="4" fill="#FFF7E0"/><rect x="6" y="8" width="12" height="15" rx="2" fill="#D9512C"/><rect x="22" y="8" width="12" height="15" rx="2" fill="#6B8E5A"/><rect x="6" y="26" width="12" height="15" rx="2" fill="#6B8E5A"/><rect x="22" y="26" width="12" height="15" rx="2" fill="#D9512C"/></g><rect x="696" y="250" width="11" height="46" fill="#4F7942"/><rect x="709" y="256" width="13" height="40" fill="#D9512C"/><rect x="724" y="248" width="10" height="48" fill="#7A6856"/><rect x="736" y="258" width="12" height="38" fill="#C8902E"/></g>'+
    '<g><rect x="650" y="316" width="13" height="44" fill="#C4555F"/><rect x="665" y="312" width="10" height="48" fill="#C8902E"/><g transform="translate(688 318)"><rect width="60" height="40" rx="4" fill="#FAEAE0"/><path d="M10 30 q10 -22 20 -4 q8 -16 20 0" stroke="#D9512C" stroke-width="2.4" fill="none" stroke-linecap="round"/></g></g>'+shelf,699,392)+
  obj('tv','<rect x="40" y="318" width="190" height="44" rx="6" fill="#7A5A3E"/><rect x="52" y="362" width="10" height="20" fill="#5E4430"/><rect x="208" y="362" width="10" height="20" fill="#5E4430"/>'+
    '<rect x="56" y="214" width="158" height="100" rx="8" fill="#1F1611"/><rect x="64" y="222" width="142" height="84" rx="4" fill="#2E2B52" class="tv-screen"/>'+
    '<path d="M126 248 l26 16 -26 16z" fill="#FAEAE0"/><rect x="128" y="314" width="14" height="6" fill="#1F1611"/>',135,410)+
  corner+
  obj('sofa','<rect x="318" y="282" width="210" height="62" rx="22" fill="'+S[0]+'"/><rect x="300" y="300" width="40" height="78" rx="16" fill="'+S[1]+'"/><rect x="506" y="300" width="40" height="78" rx="16" fill="'+S[1]+'"/>'+
    '<rect x="330" y="330" width="186" height="44" rx="14" fill="'+S[2]+'"/><rect x="336" y="376" width="10" height="14" fill="#5E4430"/><rect x="500" y="376" width="10" height="14" fill="#5E4430"/>'+
    charSVG(d.chars,384,0,a,false)+charSVG(d.chars,462,1,b,away)+
    '<path class="heart-float" d="M423 232 c-4-6 -12-3 -9 4 l9 9 9-9 c3-7 -5-10 -9-4z" fill="#D9512C"/>',423,206)+
  obj('mail','<rect x="566" y="390" width="12" height="46" fill="#7A5A3E"/><rect x="546" y="356" width="52" height="38" rx="14" fill="#D9512C"/><rect x="552" y="366" width="34" height="5" rx="2" fill="#B23A1D"/>'+
    '<rect x="596" y="352" width="4" height="22" fill="#7A5A3E"/><rect x="600" y="352" width="14" height="10" fill="#C8902E"/>',572,462)+
  (d.theme==='rain'?'<rect width="800" height="500" fill="#5A6A80" opacity=".06" pointer-events="none"/>':'')+
  '</svg>';
}

/* ---------------- Painted room (art pack) ----------------
   Layers: background per theme, transparent decor stickers, couple sprites.
   Positions are % of the 1600x1000 room. Invisible buttons sit over furniture. */
var ART={base:'/media/room/',
  bg:{night:'room-night.webp'},
  stickers:{"rug":{"oval":{"f":"rug-oval.webp","l":25.94,"t":84.0,"w":50.0,"h":15.0},"round":{"f":"rug-round.webp","l":26.56,"t":83.2,"w":48.75,"h":16.0},"stripes":{"f":"rug-stripes.webp","l":27.19,"t":86.0,"w":47.5,"h":12.5}},"sofa":{"rose":{"f":"sofa-rose.webp","l":25.94,"t":51.14,"w":50.0},"sage":{"f":"sofa-sage.webp","l":25.94,"t":51.45,"w":50.0},"mustard":{"f":"sofa-mustard.webp","l":25.94,"t":51.12,"w":50.0},"navy":{"f":"sofa-navy.webp","l":25.94,"t":51.94,"w":50.0}},"corner":{"plant":{"f":"corner-plant.webp","l":14.76,"t":61.0,"w":18.6},"lamp":{"f":"corner-lamp.webp","l":17.31,"t":52.0,"w":13.5},"guitar":{"f":"corner-guitar.webp","l":18.87,"t":57.0,"w":10.38},"cattree":{"f":"corner-cattree.webp","l":15.89,"t":59.0,"w":16.34}},"sill":{"flowers":{"f":"sill-flowers.webp","l":37.19,"t":38.5,"w":5.62},"cactus":{"f":"sill-cactus.webp","l":37.52,"t":41.5,"w":4.96},"candle":{"f":"sill-candle.webp","l":38.82,"t":42.5,"w":3.61}},"shelf":{"radio":{"f":"shelf-radio.webp","l":87.54,"t":10.0,"w":6.8},"fishbowl":{"f":"shelf-fishbowl.webp","l":87.22,"t":8.5,"w":7.44},"trophy":{"f":"shelf-trophy.webp","l":87.57,"t":8.0,"w":6.73}},"lights":{"fairy":{"f":"lights-fairy.webp","places":[{"l":1.88,"t":0.3,"w":38.75},{"l":43.12,"t":0.3,"w":38.75}]},"bunting":{"f":"lights-bunting.webp","places":[{"l":1.88,"t":0.3,"w":38.75},{"l":43.12,"t":0.3,"w":38.75}]},"lanterns":{"f":"lights-lanterns.webp","places":[{"l":1.88,"t":0.3,"w":31.25},{"l":50.0,"t":0.3,"w":31.25}]}}},
  chars:{"cats":{"a":["cat-a-awake.webp","cat-a-sleep.webp"],"b":["cat-b-awake.webp","cat-b-sleep.webp"]},"bears":{"a":["bear-a-awake.webp","bear-a-sleep.webp"],"b":["bear-b-awake.webp","bear-b-sleep.webp"]},"bunnies":{"a":["bunny-a-awake.webp","bunny-a-sleep.webp"],"b":["bunny-b-awake.webp","bunny-b-sleep.webp"]}},
  seats:{a:{cx:43.1,by:77.5},b:{cx:58.8,by:77.5},awake:23,sleep:17},
  hot:{board:[1.1,15.8,18.3,23.2],calendar:[21.2,20.8,5.8,14.7],tv:[0,42,18.6,48],photos:[70,16.5,12.5,26.5],books:[83.4,18,16.6,64.5],mail:[74,52.5,8.2,30.5],sofa:[29.4,52.5,43,33.5]}
};
DSP.ART=ART;
function artOn(){ return !!(ART&&ART.bg&&Object.keys(ART.bg).length); }
function artOpts(slot){ if(!artOn()) return DECOR[slot].opts;
  if(slot==='theme') return DECOR.theme.opts.filter(function(o){ return ART.bg[o[0]]; });
  if(slot==='chars') return DECOR.chars.opts.filter(function(o){ return ART.chars[o[0]]; });
  var st=ART.stickers[slot]; if(!st) return null; return DECOR[slot].opts.filter(function(o){ return o[0]==='none'||st[o[0]]; }); }
function roomArt(u,p,d){
  var theme=ART.bg[d.theme]?d.theme:Object.keys(ART.bg)[0], away=!partnerHere(), B=ART.base;
  var h='<div class="art-room"><img class="art-bg" src="'+B+ART.bg[theme]+'" alt="Our room">';
  function put(slot,it,pl){ pl=pl||it; return '<img class="art-st st-'+slot+'" src="'+B+it.f+'" alt="" style="left:'+pl.l+'%;top:'+pl.t+'%;width:'+pl.w+'%;'+(pl.h?'height:'+pl.h+'%;':'')+'">'; }
  ['rug','sofa','corner','sill','shelf','lights'].forEach(function(slot){ var it=ART.stickers[slot]&&ART.stickers[slot][d[slot]]; if(!it) return;
    if(it.places) it.places.forEach(function(pl){ h+=put(slot,it,pl); }); else h+=put(slot,it); });
  var ch=ART.chars[d.chars]||ART.chars[Object.keys(ART.chars)[0]];
  if(ch){ var S=ART.seats;
    function sprite(cls,src,seat,sleep){ var hh=sleep?S.sleep:S.awake; return '<img class="art-ch '+cls+(sleep?' away':'')+'" src="'+B+src+'" alt="" style="left:'+seat.cx+'%;top:'+(seat.by-hh)+'%;height:'+hh+'%">'; }
    h+=sprite('me',ch.a[0],S.a,false); h+=sprite('partner',ch.b[away?1:0],S.b,away); }
  Object.keys(ART.hot).forEach(function(k){ var r=ART.hot[k];
    h+='<button class="hs" aria-label="'+OBJECTS[k].label+'" style="left:'+r[0]+'%;top:'+r[1]+'%;width:'+r[2]+'%;height:'+r[3]+'%" onclick="DSP.tap(\''+k+'\')"><span class="hs-tag">'+OBJECTS[k].label+'</span><i class="hs-dot"></i></button>'; });
  return h+'</div>'; }
DSP.decorOpen=false; DSP.decorTab='theme';
function renderOurRoom(){
  var u=me(), p=partner(), el=$('asc-ourroom'); if(!el) return; var d=decor(), n=gamesPlayed();
  var list=Object.keys(OBJECTS).map(function(k){ return '<button class="tg-chip" onclick="DSP.tap(\''+k+'\')">'+OBJECTS[k].label+'</button>'; }).join('');
  var panel='';
  if(DSP.decorOpen){
    var tab=DSP.decorTab; var okTabs=Object.keys(DECOR).filter(function(k){ var o=artOpts(k); return o&&o.length>1; }); if(okTabs.indexOf(tab)<0) tab=DSP.decorTab=okTabs[0];
    panel='<div class="tg-card decor"><div class="decor-head"><div><div class="tg-eyebrow">Decorate together · changes show on '+esc(pname())+'’s screen too</div></div><button class="btn btn-paper" onclick="DSP.toggleDecor()">Done</button></div>'+
      '<div class="decor-tabs">'+Object.keys(DECOR).filter(function(k){ var o=artOpts(k); return o&&o.length>1; }).map(function(k){ return '<button class="'+(k===tab?'on':'')+'" onclick="DSP.decorTab=\''+k+'\';renderOurRoomPublic()">'+DECOR[k].label+'</button>'; }).join('')+'</div>'+
      '<div class="decor-opts">'+(artOpts(tab)||DECOR[tab].opts).map(function(o){ var locked=n<o[2], on=d[tab]===o[0];
        return '<button class="decor-opt'+(on?' on':'')+(locked?' locked':'')+'" onclick="DSP.setDecor(\''+tab+'\',\''+o[0]+'\')">'+(locked?'<i class="ti ti-lock"></i> ':'')+esc(o[1])+(locked?'<small>Play '+o[2]+' game'+(o[2]>1?'s':'')+'</small>':'')+'</button>'; }).join('')+'</div>'+
      '<div class="tg-muted">Games played together: '+n+'. Playing unlocks new decorations.'+(artOn()?' More themes, characters and decorations arrive with the next art pack.':'')+'</div></div>';
  }
  el.innerHTML='<div class="room-top"><div><h1 class="pg-title">Our Room</h1><div class="pg-sub">Your little world, made for two. Tap anything in the room.</div></div>'+
    '<button class="btn '+(DSP.decorOpen?'btn-paper':'btn-coral')+'" onclick="DSP.toggleDecor()"><i class="ti ti-palette"></i> '+(DSP.decorOpen?'Close decorating':'Decorate')+'</button></div>'+
    '<div class="room-wrap">'+(artOn()?roomArt(u,p,d):roomSVG(u,p,d))+'<div class="room-presence" id="roomPresence"></div></div>'+panel+
    (DSP.decorOpen?'':'<div class="tg-chips">'+list+'</div>')+'<div id="starterBox"></div>';
  paintPresence();
  if(DSP.starterIdx>=0 && !DSP.decorOpen) showStarter(DSP.starterIdx,false);
}
window.renderOurRoomPublic=function(){ renderOurRoom(); };
DSP.toggleDecor=function(){ DSP.decorOpen=!DSP.decorOpen; renderOurRoom(); };
function paintPresence(){
  var el=$('roomPresence'); if(!el) return; var here=partnerHere();
  el.innerHTML='<span class="pdot '+(here?'on':'')+'"></span>'+(here?esc(pname())+' is here now':esc(pname())+' is away · napping');
  var av=document.querySelector('.av-p')||document.querySelector('.art-ch.partner'); if(av && av.classList.contains('away')===here && active('ourroom') && !DSP._pr){ DSP._pr=1; setTimeout(function(){DSP._pr=0; renderOurRoom();},0); }
}
DSP.openStarter=function(){
  if(!active('ourroom')){ goScreen('ourroom'); }
  var i=Math.floor(Math.random()*STARTERS.length); if(i===DSP.starterIdx) i=(i+1)%STARTERS.length;
  DSP.starterIdx=i; showStarter(i,false); DSP.send({t:'starter',i:i});
};
function showStarter(i,fromPartner){
  var box=$('starterBox'); if(!box) return;
  box.innerHTML='<div class="tg-card starter"><div class="tg-eyebrow">'+(fromPartner?esc(pname())+' picked this':'Conversation starter')+' · on both your screens</div>'+
    '<div class="starter-q">'+esc(STARTERS[i])+'</div><div class="tg-row"><button class="btn btn-coral" onclick="DSP.openStarter()">Another one <i class="ti ti-refresh"></i></button>'+
    '<button class="btn btn-paper" onclick="DSP.starterIdx=-1;document.getElementById(\'starterBox\').innerHTML=\'\'">Close</button></div></div>';
}

/* ---------------- Play Together: real two-player mini games ----------------
   Every game is a small shared state machine. Both phones apply the same
   moves in the same order, so both screens always show the same board. */
var COL=['#D9512C','#6B8E5A'];
function nm(G,i){ return i===G.myIdx?'You':esc(pname()); }
function turnLine(G,t){ if(G.stage==='done'||t===null||t===undefined) return ''; if(G.local) return '<span class="turn me">'+esc(G.names[t])+'’s turn</span>'; return t===G.myIdx?'<span class="turn me">Your turn</span>':'<span class="turn">'+esc(pname())+'’s turn…</span>'; }
function scoreBar(G,s){ var a=G.local?0:G.myIdx; return '<div class="sbar"><span style="--c:'+COL[a]+'"><i></i>'+NM(a)+' <b>'+s[a]+'</b></span><span style="--c:'+COL[1-a]+'"><i></i>'+NM(1-a)+' <b>'+s[1-a]+'</b></span></div>'; }
var PAIRS=['🍓','🌙','🐱','🎈','🌻','🍩','🎧','🦋'];
var WORDS=DSP.words=['sun','house','heart','fish','tree','cat','star','moon','cup','flower','car','umbrella','apple','boat','cloud','pizza','kite','balloon','bicycle','ice cream','rainbow','guitar','clock','key','book','glasses','mountain','snowman','butterfly','cake','rocket','lamp','chair','phone','camera','banana','dog','rose','tea','crown'];

var GAMES={
 memory:{name:'Memory Match',kind:'Take turns',time:'2 min',icon:'ti-cards',blurb:'Flip two cards. Find a pair and you go again. Most pairs wins.',
  init:function(o){ return {deck:shuffle(PAIRS.concat(PAIRS)),first:o.first}; },
  setup:function(i){ return {deck:i.deck,open:[],matched:{},turn:i.first,score:[0,0],reveal:null,revealAt:0}; },
  turn:function(S){ return S.turn; },
  apply:function(S,mv,by){ if(S.turn!==by||S.matched[mv.i]!==undefined||S.open.indexOf(mv.i)>=0) return false;
    S.reveal=null; S.open.push(mv.i);
    if(S.open.length===2){ var a=S.open[0],b=S.open[1]; S.open=[];
      if(S.deck[a]===S.deck[b]){ S.matched[a]=by; S.matched[b]=by; S.score[by]++; S.lastMatch=Date.now(); }
      else { S.reveal=[a,b]; S.revealAt=Date.now(); S.turn=1-by; setTimeout(function(){ if(DSP.game&&DSP.game.S===S) renderGame(); },1150); } }
    return true; },
  over:function(S){ return Object.keys(S.matched).length===16; },
  score:function(S){ return S.score; },
  render:function(G){ var S=G.S, mine=S.turn===G.myIdx, showRev=S.reveal&&Date.now()-S.revealAt<1100;
    return scoreBar(G,S.score)+'<div class="gline">'+turnLine(G,S.turn)+'</div><div class="mem-grid">'+S.deck.map(function(e,i){
      var up=S.matched[i]!==undefined||S.open.indexOf(i)>=0||(showRev&&S.reveal.indexOf(i)>=0), owner=S.matched[i];
      return '<button class="mem-card'+(up?' up':'')+(owner!==undefined?' got':'')+'" style="'+(owner!==undefined?'--c:'+COL[owner]:'')+'" '+(!mine||up?'disabled':'')+' onclick="DSP.move({i:'+i+'})"><span class="back">♥</span><span class="face">'+e+'</span></button>'; }).join('')+'</div>'; }
 },
 connect4:{name:'Connect Four',kind:'Take turns',time:'2 min',icon:'ti-circles',blurb:'Drop discs in turn. First to get four in a row, in any direction, wins.',
  init:function(o){ return {first:o.first}; },
  setup:function(i){ var g=[]; for(var r=0;r<6;r++){ g.push([null,null,null,null,null,null,null]); } return {g:g,turn:i.first,win:null,cells:[],last:null}; },
  turn:function(S){ return S.win===null?S.turn:null; },
  apply:function(S,mv,by){ if(S.win!==null||S.turn!==by||S.g[0][mv.c]!==null) return false;
    var r=5; while(S.g[r][mv.c]!==null) r--; S.g[r][mv.c]=by; S.last=[r,mv.c];
    var cells=c4win(S.g,r,mv.c,by); if(cells){ S.win=by; S.cells=cells; }
    else if(S.g[0].every(function(x){return x!==null;})) S.win='draw'; else S.turn=1-by; return true; },
  over:function(S){ return S.win!==null; },
  score:function(S){ return S.win==='draw'?[0,0]:(S.win===0?[1,0]:[0,1]); },
  render:function(G){ var S=G.S, mine=S.turn===G.myIdx&&S.win===null;
    var html='<div class="gline">'+(S.win===null?turnLine(G,S.turn):'')+(G.local?'':' <span class="tg-muted">You are <i class="disc-i" style="background:'+COL[G.myIdx]+'"></i></span>')+'</div><div class="c4">';
    for(var c=0;c<7;c++){ html+='<button class="c4-col" '+(mine&&S.g[0][c]===null?'':'disabled')+' onclick="DSP.move({c:'+c+'})">';
      for(var r=0;r<6;r++){ var v=S.g[r][c], isLast=S.last&&S.last[0]===r&&S.last[1]===c, win=S.cells.some(function(x){return x[0]===r&&x[1]===c;});
        html+='<span class="c4-cell">'+(v!==null?'<i class="disc'+(isLast?' drop':'')+(win?' win':'')+'" style="background:'+COL[v]+';--r:'+r+'"></i>':'')+'</span>'; }
      html+='</button>'; }
    return html+'</div>'; }
 },
 dots:{name:'Dots & Boxes',kind:'Take turns',time:'2 min',icon:'ti-grid-dots',blurb:'Draw one line at a time. Close a box to claim it and go again. Most boxes wins.',
  init:function(o){ return {first:o.first}; },
  setup:function(i){ function m(R,C,v){ var a=[]; for(var r=0;r<R;r++){ var row=[]; for(var c=0;c<C;c++) row.push(v); a.push(row);} return a; }
    return {h:m(5,4,false),v:m(4,5,false),box:m(4,4,null),turn:i.first,score:[0,0],last:null}; },
  turn:function(S){ return S.turn; },
  apply:function(S,mv,by){ if(S.turn!==by) return false; var L=mv.k==='h'?S.h:S.v; if(!L[mv.r]||L[mv.r][mv.c]!==false) return false;
    L[mv.r][mv.c]=true; S.last=mv; var got=0;
    function chk(r,c){ if(r<0||c<0||r>3||c>3||S.box[r][c]!==null) return; if(S.h[r][c]&&S.h[r+1][c]&&S.v[r][c]&&S.v[r][c+1]){ S.box[r][c]=by; S.score[by]++; got++; } }
    if(mv.k==='h'){ chk(mv.r-1,mv.c); chk(mv.r,mv.c); } else { chk(mv.r,mv.c-1); chk(mv.r,mv.c); }
    if(!got) S.turn=1-by; return true; },
  over:function(S){ return S.score[0]+S.score[1]===16; },
  score:function(S){ return S.score; },
  render:function(G){ var S=G.S, mine=S.turn===G.myIdx, sp=64, o=22, svg='<svg class="dots-svg" viewBox="0 0 300 300">';
    for(var r=0;r<4;r++) for(var c=0;c<4;c++){ var b=S.box[r][c]; if(b!==null) svg+='<rect class="dbox" x="'+(o+c*sp+4)+'" y="'+(o+r*sp+4)+'" width="'+(sp-8)+'" height="'+(sp-8)+'" rx="8" fill="'+COL[b]+'" opacity=".25"/><text x="'+(o+c*sp+sp/2)+'" y="'+(o+r*sp+sp/2+6)+'" text-anchor="middle" font-size="16" fill="'+COL[b]+'" font-family="Fraunces,serif">'+(G.local?esc(G.names[b][0]):(b===G.myIdx?'You':'♥'))+'</text>'; }
    function line(k,r,c,x1,y1,x2,y2){ var on=(k==='h'?S.h:S.v)[r][c], last=S.last&&S.last.k===k&&S.last.r===r&&S.last.c===c;
      return '<g class="dl'+(on?' on':'')+(mine&&!on?' can':'')+'"'+(mine&&!on?' onclick="DSP.move({k:\''+k+'\',r:'+r+',c:'+c+'})"':'')+'><line class="hit" x1="'+x1+'" y1="'+y1+'" x2="'+x2+'" y2="'+y2+'"/><line class="vis'+(last?' last':'')+'" x1="'+x1+'" y1="'+y1+'" x2="'+x2+'" y2="'+y2+'"/></g>'; }
    for(r=0;r<5;r++) for(c=0;c<4;c++) svg+=line('h',r,c,o+c*sp,o+r*sp,o+(c+1)*sp,o+r*sp);
    for(r=0;r<4;r++) for(c=0;c<5;c++) svg+=line('v',r,c,o+c*sp,o+r*sp,o+c*sp,o+(r+1)*sp);
    for(r=0;r<5;r++) for(c=0;c<5;c++) svg+='<circle cx="'+(o+c*sp)+'" cy="'+(o+r*sp)+'" r="5" fill="#1F1611"/>';
    return scoreBar(G,S.score)+'<div class="gline">'+turnLine(G,S.turn)+'</div>'+svg+'</svg>'; }
 },
 reflex:{name:'Reflex Duel',kind:'Real time',time:'1 min',icon:'ti-bolt',blurb:'Wait for green, then tap as fast as you can. Tap too early and you lose the round. Best of 5.',
  init:function(o){ var d=[]; for(var i=0;i<5;i++) d.push(1400+Math.round(Math.random()*2600)); return {delays:d,first:o.first}; },
  setup:function(i){ return {delays:i.delays,r:-1,rts:{},wins:[0,0],phase:'ready',done:false}; },
  turn:function(){ return null; },
  onStart:function(G){ if(G.host) setTimeout(function(){ if(DSP.game===G) DSP.move({type:'round',r:0}); },1300); },
  apply:function(S,mv,by){
    if(mv.type==='round'){ if(mv.r!==S.r+1) return false; S.r=mv.r; S.phase='wait'; S.goAt=0; var G=DSP.game;
      clearTimeout(S._t); S._t=setTimeout(function(){ if(DSP.game!==G||S.r!==mv.r||S.phase!=='wait') return; S.phase='go'; S.goAt=performance.now(); renderGame(); }, S.delays[mv.r]); return true; }
    if(mv.type==='rt'){ var R=S.rts[mv.r]=S.rts[mv.r]||{}; if(R[by]!==undefined) return false; R[by]=mv.ms;
      if(R[0]!==undefined&&R[1]!==undefined){ var w=R[0]===R[1]?null:(R[0]<R[1]?0:1); R.w=w; if(w!==null) S.wins[w]++; S.phase='result';
        var G2=DSP.game; if(mv.r>=4) S.done=true; else if(G2&&G2.host) setTimeout(function(){ if(DSP.game===G2) DSP.move({type:'round',r:mv.r+1}); },2000); }
      return true; }
    return false; },
  canMove:function(){ return true; },
  over:function(S){ return S.done; },
  score:function(S){ return S.wins; },
  tap:function(){ var G=DSP.game, S=G&&G.S; if(!S) return; var R=S.rts[S.r]||{}; if(R[G.myIdx]!==undefined) return;
    if(S.phase==='wait'){ clearTimeout(S._t); S.phase='early'; DSP.move({type:'rt',r:S.r,ms:9999}); }
    else if(S.phase==='go'){ var ms=Math.round(performance.now()-S.goAt); S.phase='tapped'; S.myMs=ms; DSP.move({type:'rt',r:S.r,ms:ms}); } },
  render:function(G){ var S=G.S, R=S.rts[S.r]||{}, me_=R[G.myIdx], th=R[1-G.myIdx];
    var cls='rx-pad', txt='';
    if(S.r<0) { cls+=' idle'; txt='Get ready…'; }
    else if(S.phase==='wait'){ cls+=' wait'; txt='Wait for green…'; }
    else if(S.phase==='go'){ cls+=' go'; txt='TAP!'; }
    else if(S.phase==='early'||(me_===9999&&S.phase!=='result')){ cls+=' early'; txt='Too early!'; }
    else if(S.phase==='tapped'){ cls+=' wait'; txt=me_+' ms · waiting for '+esc(pname())+'…'; }
    else if(S.phase==='result'){ var w=R.w; cls+=(w===G.myIdx?' won':' lost'); txt=(w===null?'Tie!':(w===G.myIdx?'You win this round':esc(pname())+' wins this round'))+
      '<small>You '+(me_===9999?'tapped early':me_+' ms')+' · '+esc(pname())+' '+(th===9999?'tapped early':th+' ms')+'</small>'; }
    return scoreBar(G,S.wins)+'<div class="gline tg-muted">Round '+Math.max(1,S.r+1)+' of 5</div><button class="'+cls+'" onpointerdown="DSP.gameTap()">'+txt+'</button>'; }
 },
 draw:{name:'Draw & Guess',kind:'Together',time:'4 min',icon:'ti-brush',blurb:'Take turns drawing a secret word while the other guesses. 4 rounds, 60 seconds each. Score as a team.',
  init:function(o){ var pick=(DSP.wordPicker||function(){ return shuffle(WORDS).slice(0,4); }); return {words:pick(o.first),first:o.first}; },
  setup:function(i){ return {words:i.words,first:i.first,r:0,phase:'draw',endAt:Date.now()+60000,results:[],strokes:[],guesses:[]}; },
  drawer:function(S){ return (S.first+S.r)%2; },
  turn:function(S){ return null; },
  apply:function(S,mv,by){
    if((mv.type==='solved'||mv.type==='timeup')&&mv.r===S.r&&S.phase==='draw'){ S.results[S.r]={ok:mv.type==='solved',secs:mv.secs||60}; S.phase='between'; var G=DSP.game;
      setTimeout(function(){ if(DSP.game!==G) return; S.r++; S.strokes=[]; S.guesses=[]; if(S.r>=4){ S.phase='end'; } else { S.phase='draw'; S.endAt=Date.now()+60000; } renderGame(); checkOver(); },2300); return true; }
    return false; },
  canMove:function(){ return true; },
  over:function(S){ return S.phase==='end'; },
  score:function(S){ var n=S.results.filter(function(x){return x&&x.ok;}).length; return [n,n]; },
  doneText:function(G){ var n=G.final[0]; return {eyebrow:'Team score',big:n+' / 4',line:n>=3?'Great team! You two are in sync.':n>=1?'Not bad. Rematch?':'Tough words! Try again.'}; },
  render:function(G){ var S=G.S, dr=GAMES.draw.drawer(S)===G.myIdx, solved=S.results.filter(function(x){return x&&x.ok;}).length;
    var top='<div class="sbar"><span style="--c:#C8902E"><i></i>Team score <b>'+solved+' / 4</b></span><span class="tg-muted">Round '+Math.min(S.r+1,4)+' of 4 · <b id="dgTime"></b></span></div>';
    if(S.phase==='between'){ var res=S.results[S.r]; return top+'<div class="tg-card wait"><div class="big-e">'+(res.ok?'🎉':'⏰')+'</div><div>'+(res.ok?'Got it in '+res.secs+'s!':'Time’s up!')+' The word was <b>'+esc(S.words[S.r])+'</b></div></div>'; }
    if(S.phase==='end') return top;
    return top+'<div class="gline">'+(dr?'<span class="turn me">You draw: <b class="word">'+esc(S.words[S.r])+'</b></span>':'<span class="turn">'+esc(pname())+' is drawing. Guess the word!</span>')+'</div>'+
      '<div class="dg-wrap"><canvas id="dgCanvas" width="600" height="440" class="'+(dr?'can-draw':'')+'"></canvas></div>'+
      (dr?'<div class="tg-row wrap dg-tools">'+['#1F1611','#D9512C','#6B8E5A','#3E6FB0'].map(function(c){ return '<button class="dg-col'+(DSP._dgColor===c?' on':'')+'" style="background:'+c+'" onclick="DSP._dgColor=\''+c+'\';document.querySelectorAll(\'.dg-col\').forEach(function(b){b.classList.toggle(\'on\',b.style.background===this.style.background)},this)"></button>'; }).join('')+'<button class="btn btn-paper" onclick="DSP.dgClear()"><i class="ti ti-eraser"></i> Clear</button></div>'
         :'<div class="tg-row"><input id="dgGuess" class="tg-input" placeholder="Type your guess…" autocomplete="off" onkeydown="if(event.key===\'Enter\')DSP.dgGuess()"><button class="btn btn-coral" onclick="DSP.dgGuess()">Guess</button></div>')+
      '<div class="dg-guesses" id="dgGuesses">'+S.guesses.map(function(g){return '<span>'+esc(g)+'</span>';}).join('')+'</div>'; },
  mount:function(G){ var S=G.S, cv=$('dgCanvas'); if(!cv) return; var ctx=cv.getContext('2d'); ctx.lineCap='round'; ctx.lineJoin='round';
    S.strokes.forEach(function(s){ drawStroke(ctx,s); });
    if(GAMES.draw.drawer(S)===G.myIdx){
      var cur=null, buf=[], last=0;
      function pt(e){ var r=cv.getBoundingClientRect(); return [Math.round((e.clientX-r.left)/r.width*1000)/1000, Math.round((e.clientY-r.top)/r.height*1000)/1000]; }
      function flush(end){ if(!cur) return; if(buf.length||end){ DSP.gsend({t:'g-x',sid:G.sid,kind:'stroke',id:cur.id,c:cur.c,pts:buf}); buf=[]; } }
      cv.onpointerdown=function(e){ e.preventDefault(); cv.setPointerCapture(e.pointerId); cur={id:rid(),c:DSP._dgColor||'#1F1611',pts:[pt(e)]}; buf=cur.pts.slice(); S.strokes.push(cur); drawStroke(ctx,cur); };
      cv.onpointermove=function(e){ if(!cur) return; var p=pt(e); cur.pts.push(p); buf.push(p); drawSeg(ctx,cur); if(performance.now()-last>50){ last=performance.now(); flush(); } };
      cv.onpointerup=cv.onpointercancel=function(){ flush(true); cur=null; };
    }
  },
  onX:function(G,m){ var S=G.S;
    if(m.kind==='stroke'){ var s=S.strokes.find(function(x){return x.id===m.id;}); if(!s){ s={id:m.id,c:m.c,pts:[]}; S.strokes.push(s); }
      var cv=$('dgCanvas'); var from=s.pts.length; s.pts=s.pts.concat(m.pts); if(cv){ var ctx=cv.getContext('2d'); ctx.lineCap='round'; ctx.lineJoin='round'; drawStroke(ctx,s,Math.max(0,from-1)); } }
    if(m.kind==='clear'){ S.strokes=[]; var c2=$('dgCanvas'); if(c2) c2.getContext('2d').clearRect(0,0,c2.width,c2.height); }
    if(m.kind==='guess' && m.r===S.r && S.phase==='draw'){ S.guesses.push(m.text); var gl=$('dgGuesses'); if(gl) gl.innerHTML+='<span>'+esc(m.text)+'</span>';
      if(GAMES.draw.drawer(S)===G.myIdx && sameWord(m.text,S.words[S.r])) DSP.move({type:'solved',r:S.r,secs:Math.max(1,Math.round(60-(S.endAt-Date.now())/1000))}); }
  }
 }
};
DSP.gameDefs=GAMES;
/* ---------------- 6 more games ---------------- */
function later(fn,ms){ var G=DSP.game; setTimeout(function(){ if(DSP.game===G) fn(G); },ms); }
var TTT_LINES=[[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]];
var SNAKES={27:9,21:12,17:4,29:19}, LADDERS={3:13,8:16,11:24,18:26};
var WR_WORDS=[['MANGO','Fruit'],['PIZZA','Food'],['GUITAR','Music'],['GOA','Place in India'],['RAINBOW','Weather'],['PILLOW','At home'],['TEDDY','Cute things'],['COFFEE','Drink'],['CRICKET','Sport'],['PARIS','City'],['SAMOSA','Snack'],['CANDLE','Date night'],['PENGUIN','Animal'],['BALLOON','Party'],['SUNSET','Sky'],['DIWALI','Festival'],['MOVIE','Fun'],['KITTEN','Animal'],['LADDOO','Sweet'],['MUMBAI','City']];
Object.assign(GAMES,{
 ttt:{name:'Tic-Tac-Toe',kind:'Take turns',time:'1 min',icon:'ti-hash',blurb:'The classic, best of 3. Get three in a row before your partner does.',
  init:function(o){ return {first:o.first}; },
  setup:function(i){ return {b:[null,null,null,null,null,null,null,null,null],turn:i.first,starter:i.first,round:0,wins:[0,0],line:null,rres:null,done:false}; },
  turn:function(S){ return S.rres===null?S.turn:null; },
  apply:function(S,mv,by){ if(S.rres!==null||S.turn!==by||S.b[mv.i]!==null) return false; S.b[mv.i]=by;
    var ln=TTT_LINES.find(function(l){ return l.every(function(k){ return S.b[k]===by; }); });
    if(ln){ S.line=ln; S.rres=by; S.wins[by]++; } else if(S.b.every(function(x){return x!==null;})) S.rres='draw'; else S.turn=1-by;
    if(S.rres!==null){ S.round++; if(S.wins[0]===2||S.wins[1]===2||S.round>=3) S.done=true;
      else later(function(){ S.b=[null,null,null,null,null,null,null,null,null]; S.starter=1-S.starter; S.turn=S.starter; S.line=null; S.rres=null; renderGame(); },1600); }
    return true; },
  over:function(S){ return S.done; }, score:function(S){ return S.wins; },
  render:function(G){ var S=G.S, mine=S.turn===G.myIdx&&S.rres===null;
    var msg=S.rres===null?turnLine(G,S.turn):'<span class="turn">'+(S.rres==='draw'?'Draw!':WINS(S.rres)+' the round')+'</span>';
    return scoreBar(G,S.wins)+'<div class="gline">'+msg+' <span class="tg-muted">Round '+Math.min(S.round+(S.rres===null?1:0),3)+' of 3</span></div><div class="ttt">'+S.b.map(function(v,i){
      var w=S.line&&S.line.indexOf(i)>=0; return '<button class="ttt-c'+(w?' win':'')+'" '+(mine&&v===null?'':'disabled')+' onclick="DSP.move({i:'+i+'})">'+(v===null?'':(v===0?'<span style="color:'+COL[0]+'">✕</span>':'<span style="color:'+COL[1]+'">◯</span>'))+'</button>'; }).join('')+'</div>'; }
 },
 sea:{name:'Sea Battle',kind:'Take turns',time:'3 min',icon:'ti-sailboat',blurb:'Your ships are hidden on a 6×6 sea. Take turns firing. Sink all 3 of your partner’s ships first.',
  makeShips:function(){ var cells={}, sizes=[3,2,2], ships=[];
    sizes.forEach(function(n){ for(var t=0;t<200;t++){ var h=Math.random()<.5, r=Math.floor(Math.random()*(h?6:7-n)), c=Math.floor(Math.random()*(h?7-n:6)), list=[];
      for(var k=0;k<n;k++) list.push((r+(h?0:k))*6+(c+(h?k:0)));
      if(list.every(function(i){return !cells[i];})){ list.forEach(function(i){cells[i]=ships.length+1;}); ships.push(list); break; } } });
    return {cells:cells,ships:ships}; },
  init:function(o){ return {first:o.first}; },
  setup:function(i){ var mine=GAMES.sea.makeShips(); var S={turn:i.first,my:mine,shots:[{},{}],hits:[0,0],pending:null,win:null,sunkMsg:''}; if(DSP.game&&DSP.game.local) S.ships=[mine,GAMES.sea.makeShips()]; return S; },
  onStart:function(G){ if(G.local){ passCover(G,G.S.turn,'Pass to '+esc(G.names[G.S.turn])+'. No peeking at the other sea!'); renderGame(); } },
  turn:function(S){ return S.win===null&&S.pending===null?S.turn:null; },
  apply:function(S,mv,by){ var G=DSP.game;
    if(mv.type==='shot'){ if(S.win!==null||S.turn!==by||S.pending!==null||S.shots[by][mv.i]) return false; S.pending={by:by,i:mv.i}; S.shots[by][mv.i]='pend';
      if(G&&G.local){ var fl=S.ships[1-by], lh=!!fl.cells[mv.i], ls=false; if(lh){ ls=fl.ships[fl.cells[mv.i]-1].every(function(k){ return k===mv.i||S.shots[by][k]==='hit'; }); } GAMES.sea.apply(S,{type:'res',i:mv.i,hit:lh,sunk:ls},by);
        if(S.win===null) setTimeout(function(){ if(DSP.game===G&&!G.cover&&G.stage==='play'){ passCover(G,S.turn,'Pass to '+esc(G.names[S.turn])+'. No peeking at the other sea!'); renderGame(); } },1400); return true; }
      if(G&&by!==G.myIdx){ var hit=!!S.my.cells[mv.i], sunk=false; if(hit){ var sh=S.my.ships[S.my.cells[mv.i]-1]; sunk=sh.every(function(k){ return k===mv.i||S.shots[by][k]==='hit'; }); }
        setTimeout(function(){ DSP.move({type:'res',i:mv.i,hit:hit,sunk:sunk}); },350); }
      return true; }
    if(mv.type==='res'){ if(!S.pending||S.pending.i!==mv.i) return false; var sh2=S.pending.by; S.pending=null; S.shots[sh2][mv.i]=mv.hit?'hit':'miss';
      if(mv.hit){ S.hits[sh2]++; } S.sunkMsg=mv.sunk?(sh2===G.myIdx?YO()+' sank a ship! 🚢💥':esc(pname())+' sank your ship!'):(mv.hit?(sh2===G.myIdx?(G.local?YO()+' hit!':'Hit!'):esc(pname())+' hit you'):(sh2===G.myIdx?(G.local?YO()+' missed':'Miss'):esc(pname())+' missed'));
      if(S.hits[sh2]>=7) S.win=sh2; else S.turn=1-sh2; return true; }
    return false; },
  over:function(S){ return S.win!==null; }, score:function(S){ return S.win===0?[1,0]:[0,1]; },
  render:function(G){ var S=G.S, me=G.myIdx, mine=S.turn===me&&S.pending===null&&S.win===null;
    function grid(own){ var h=''; for(var i=0;i<36;i++){
      if(own){ var sh=S.my.cells[i], s=S.shots[1-me][i]; h+='<span class="sea-c'+(sh?' ship':'')+(s==='hit'?' hit':s==='miss'?' miss':'')+'">'+(s==='hit'?'💥':s==='miss'?'•':'')+'</span>'; }
      else { var t=S.shots[me][i]; h+='<button class="sea-c'+(t==='hit'?' hit':t==='miss'?' miss':t==='pend'?' pend':'')+'" '+(mine&&!t?'':'disabled')+' onclick="DSP.move({type:\'shot\',i:'+i+'})">'+(t==='hit'?'💥':t==='miss'?'•':t==='pend'?'…':'')+'</button>'; } }
      return h; }
    return '<div class="sbar"><span style="--c:'+COL[me]+'"><i></i>'+YOUR()+' hits <b>'+S.hits[me]+'/7</b></span><span style="--c:'+COL[1-me]+'"><i></i>'+esc(pname())+' <b>'+S.hits[1-me]+'/7</b></span></div>'+
      '<div class="gline">'+(S.win===null?turnLine(G,S.pending?null:S.turn):'')+(S.sunkMsg?' <span class="tg-muted">'+S.sunkMsg+'</span>':'')+'</div>'+
      '<div class="sea-wrap"><div><div class="tg-eyebrow">'+TH()+'’s sea · tap to fire</div><div class="sea-grid">'+grid(false)+'</div></div><div><div class="tg-eyebrow">'+YOUR()+' sea</div><div class="sea-grid own">'+grid(true)+'</div></div></div>'; }
 },
 word:{name:'Word Rescue',kind:'Team',time:'3 min',icon:'ti-abc',blurb:'Take turns picking letters to solve the word before the balloon pops. 3 words, 6 lives each. Score as a team.',
  init:function(o){ return {words:shuffle(WR_WORDS).slice(0,3),first:o.first}; },
  setup:function(i){ return {words:i.words,w:0,turn:i.first,used:{},lives:6,solved:0,res:null,done:false}; },
  turn:function(S){ return S.res===null?S.turn:null; },
  apply:function(S,mv,by){ if(S.res!==null||S.turn!==by||S.used[mv.l]) return false; var W=S.words[S.w][0]; S.used[mv.l]=by;
    if(W.indexOf(mv.l)<0){ S.lives--; }
    var solved=W.split('').every(function(ch){ return S.used[ch]!==undefined; });
    if(solved){ S.res='won'; S.solved++; } else if(S.lives<=0) S.res='lost'; else S.turn=1-by;
    if(S.res){ if(S.w>=2) S.done=true; else later(function(){ S.w++; S.used={}; S.lives=6; S.res=null; S.turn=1-by; renderGame(); },2000); }
    return true; },
  over:function(S){ return S.done; }, score:function(S){ return [S.solved,S.solved]; },
  sum:function(G,s){ return 'Solved '+s[0]+' of 3 words'; },
  doneText:function(G){ var n=G.final[0]; return {eyebrow:'Team score',big:n+' / 3',line:n===3?'Perfect! Word wizards. ✨':n>=1?'Nice teamwork!':'Tough words! Try again.'}; },
  render:function(G){ var S=G.S, W=S.words[S.w][0], hint=S.words[S.w][1], mine=S.turn===G.myIdx&&S.res===null;
    var shown=W.split('').map(function(ch){ return '<span class="wr-l">'+((S.used[ch]!==undefined||S.res)?ch:'')+'</span>'; }).join('');
    var balloons=''; for(var k=0;k<6;k++) balloons+='<span class="wr-b'+(k<S.lives?'':' pop')+'">🎈</span>';
    var keys='ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('').map(function(l){ var u=S.used[l]; var cls=u===undefined?'':(W.indexOf(l)>=0?' ok':' no');
      return '<button class="wr-k'+cls+'" '+(mine&&u===undefined?'':'disabled')+' onclick="DSP.move({l:\''+l+'\'})">'+l+'</button>'; }).join('');
    return '<div class="sbar"><span style="--c:#C8902E"><i></i>Team <b>'+S.solved+' / 3</b></span><span class="tg-muted">Word '+(S.w+1)+' of 3 · hint: <b>'+esc(hint)+'</b></span></div>'+
      '<div class="gline">'+(S.res?'<span class="turn me">'+(S.res==='won'?'Solved! 🎉':'Pop! The word was '+W)+'</span>':turnLine(G,S.turn))+'</div>'+
      '<div class="wr-balloons">'+balloons+'</div><div class="wr-word">'+shown+'</div><div class="wr-keys">'+keys+'</div>'; }
 },
 tug:{name:'Tug of War',kind:'Real time',time:'1 min',icon:'ti-arrows-horizontal',blurb:'Tap as fast as you can to pull the rope to your side. Best of 3.',
  init:function(o){ return {first:o.first}; },
  setup:function(){ return {r:0,pos:0,live:false,wins:[0,0],cd:0,last:null,done:false}; },
  turn:function(){ return null; },
  onStart:function(G){ if(G.host) GAMES.tug.countdown(G,0,true); },
  countdown:function(G,r,host){ var S=G.S; S.r=r; S.cd=3; S.live=false; renderGame(); if(host) DSP.gsend({t:'g-x',sid:G.sid,kind:'cd',r:r});
    var n=3; var iv=setInterval(function(){ if(DSP.game!==G){ clearInterval(iv); return; } n--; S.cd=Math.max(0,n); if(n>0) renderGame(); if(n<=0){ clearInterval(iv); if(host) DSP.move({type:'go',r:r}); } },800); },
  apply:function(S,mv,by){ var G=DSP.game;
    if(mv.type==='go'){ if(mv.r!==S.r) return false; S.pos=0; S.live=true; S.cd=0; return true; }
    if(mv.type==='pull'){ if(!S.live||mv.r!==S.r) return false; S.pos+= (by===0?-1:1)*mv.n; S.pos=Math.max(-30,Math.min(30,S.pos));
      if(G&&G.host&&Math.abs(S.pos)>=30){ var w=S.pos<0?0:1; setTimeout(function(){ DSP.move({type:'win',r:S.r,w:w}); },0); } return true; }
    if(mv.type==='win'){ if(mv.r!==S.r||!S.live) return false; S.live=false; S.wins[mv.w]++; S.last=mv.w; S.pos=mv.w===0?-30:30;
      if(S.wins[0]===2||S.wins[1]===2) S.done=true; else if(G&&G.host){ later(function(G2){ GAMES.tug.countdown(G2,G2.S.r+1,true); },1800); }
      return true; }
    return false; },
  onX:function(G,m){ if(m.kind==='cd'){ GAMES.tug.countdown(G,m.r,false); } },
  over:function(S){ return S.done; }, score:function(S){ return S.wins; },
  tap:function(){ var G=DSP.game, S=G&&G.S; if(!S||!S.live) return; S._q=(S._q||0)+1; var me_=G.myIdx; S.pos+=(me_===0?-1:1); S.pos=Math.max(-30,Math.min(30,S.pos)); paintTug();
    if(!S._ft){ S._ft=setTimeout(function(){ var n=S._q; S._q=0; S._ft=null; if(n&&DSP.game===G){ DSP.gsend({t:'g-move',sid:G.sid,mv:{type:'pull',r:S.r,n:n},by:me_}); if(G.host&&Math.abs(S.pos)>=30) DSP.move({type:'win',r:S.r,w:S.pos<0?0:1}); } },140); } },
  render:function(G){ var S=G.S, me=G.myIdx, myPos=me===0?-S.pos:S.pos;
    var label=S.cd>0?'<span class="tug-cd">'+S.cd+'</span>':(S.live?'TAP TAP TAP!':(S.last!==null?(S.last===me?'You win the round! 💪':esc(pname())+' wins the round'):'Get ready…'));
    return scoreBar(G,S.wins)+'<div class="gline tg-muted">Round '+(S.r+1)+' · best of 3</div>'+
      '<div class="tug-field"><span class="tug-end me">You</span><div class="tug-track"><div class="tug-mid"></div><div class="tug-rope" id="tugRope" style="transform:translateX('+(-myPos/30*42)+'%)"><span class="knot">🎀</span></div></div><span class="tug-end">'+esc(pname())+'</span></div>'+
      '<button class="rx-pad '+(S.live?'go':'wait')+'" onpointerdown="DSP.tugTap()">'+label+'</button>'; }
 },
 snakes:{name:'Snakes & Ladders',kind:'Take turns',time:'3 min',icon:'ti-dice-5',blurb:'Roll the dice and race to 30. Ladders take you up, snakes bring you down. Roll a 6 to go again.',
  init:function(o){ return {first:o.first}; },
  setup:function(i){ return {pos:[1,1],turn:i.first,last:null,win:null,msg:''}; },
  turn:function(S){ return S.win===null?S.turn:null; },
  apply:function(S,mv,by){ if(S.win!==null||S.turn!==by) return false; var p=Math.min(30,S.pos[by]+mv.d), msg='';
    if(LADDERS[p]){ msg='Ladder! '+p+' → '+LADDERS[p]; p=LADDERS[p]; } else if(SNAKES[p]){ msg='Snake! '+p+' → '+SNAKES[p]; p=SNAKES[p]; }
    S.pos[by]=p; S.last={by:by,d:mv.d}; S.msg=msg; if(p>=30) S.win=by; else if(mv.d!==6) S.turn=1-by; return true; },
  over:function(S){ return S.win!==null; }, score:function(S){ return S.win===0?[1,0]:[0,1]; },
  roll:function(){ var G=DSP.game; if(!G) return; DSP.move({d:1+Math.floor(Math.random()*6)}); },
  render:function(G){ var S=G.S, me=G.myIdx, mine=S.turn===me&&S.win===null, cells='';
    for(var row=4;row>=0;row--){ for(var k=0;k<6;k++){ var col=row%2===0?k:5-k, n=row*6+col+1, tag=LADDERS[n]?'<i class="sl up">🪜'+LADDERS[n]+'</i>':SNAKES[n]?'<i class="sl dn">🐍'+SNAKES[n]+'</i>':'';
      var tok=(S.pos[0]===n?'<b class="tok" style="background:'+COL[0]+'"></b>':'')+(S.pos[1]===n?'<b class="tok t2" style="background:'+COL[1]+'"></b>':'');
      cells+='<div class="sl-c'+(n===30?' goal':'')+'"><span class="n">'+(n===30?'🏁':n)+'</span>'+tag+tok+'</div>'; } }
    var dice=['','⚀','⚁','⚂','⚃','⚄','⚅'];
    return '<div class="sbar"><span style="--c:'+COL[me]+'"><i></i>'+NM(me)+' at <b>'+S.pos[me]+'</b></span><span style="--c:'+COL[1-me]+'"><i></i>'+NM(1-me)+' at <b>'+S.pos[1-me]+'</b></span></div>'+
      '<div class="gline">'+turnLine(G,S.win===null?S.turn:null)+(S.last?' <span class="tg-muted">'+NM(S.last.by)+' rolled '+S.last.d+(S.msg?' · '+S.msg:'')+(S.last.d===6&&S.win===null?' · roll again!':'')+'</span>':'')+'</div>'+
      '<div class="sl-board">'+cells+'</div><div class="tg-row" style="justify-content:center"><button class="btn btn-coral dice-btn" '+(mine?'':'disabled')+' onclick="DSP.slRoll()"><span class="die">'+(S.last?dice[S.last.d]:'🎲')+'</span> Roll the dice</button></div>'; }
 }
});
function paintTug(){ var G=DSP.game, el=$('tugRope'); if(!G||!el) return; var myPos=G.myIdx===0?-G.S.pos:G.S.pos; el.style.transform='translateX('+(-myPos/30*42)+'%)'; }
DSP.tugTap=function(){ GAMES.tug.tap(); };
DSP.slRoll=function(){ GAMES.snakes.roll(); };
/* ---------------- labels that work for "apart" (You / partner) and "together" (two names) ---------------- */
function L(){ return !!(DSP.game&&DSP.game.local); }
function YO(){ var G=DSP.game; return L()?esc(G.names[G.myIdx]):'You'; }
function YOUR(){ var G=DSP.game; return L()?esc(G.names[G.myIdx])+'’s':'Your'; }
function TH(){ var G=DSP.game; return L()?esc(G.names[1-G.myIdx]):esc(pname()); }
function NM(i){ var G=DSP.game; if(!G) return esc(pname()); return L()?esc(G.names[i]):(i===G.myIdx?'You':esc(pname())); }
function WINS(i){ var G=DSP.game; return L()?esc(G.names[i])+' wins':(i===G.myIdx?'You win':esc(pname())+' wins'); }
DSP.gsend=function(m){ if(L()) return Promise.resolve(true); return DSP.send(m); };
function passCover(G,to,msg){ G.cover={to:to,msg:msg||''}; }
DSP.uncover=function(){ var G=DSP.game; if(!G||!G.cover) return; G.myIdx=G.cover.to; G.cover=null; renderGame(); };

var ANIMALS=[['🐶','Dog'],['🐱','Cat'],['🐭','Mouse'],['🐰','Rabbit'],['🦊','Fox'],['🐻','Bear'],['🐼','Panda'],['🐨','Koala'],['🐯','Tiger'],['🦁','Lion'],['🐮','Cow'],['🐷','Pig'],['🐸','Frog'],['🐵','Monkey'],['🐔','Hen'],['🐧','Penguin'],['🦉','Owl'],['🦄','Unicorn'],['🐝','Bee'],['🦋','Butterfly'],['🐢','Turtle'],['🐬','Dolphin'],['🐘','Elephant'],['🦒','Giraffe']];
var FOODS=[['🍕','Pizza'],['🍔','Burger'],['🍟','Fries'],['🌮','Taco'],['🍜','Noodles'],['🍣','Sushi'],['🍩','Donut'],['🍦','Ice cream'],['🍫','Chocolate'],['🍪','Cookie'],['🎂','Cake'],['🍎','Apple'],['🍌','Banana'],['🍉','Watermelon'],['🍓','Strawberry'],['🥭','Mango'],['🥥','Coconut'],['🌽','Corn'],['🥕','Carrot'],['🍿','Popcorn'],['🥟','Momos'],['🍛','Curry'],['🥞','Pancakes'],['☕','Chai']];
var CHARADES=[['Titanic','Hollywood movie'],['Frozen','Hollywood movie'],['The Lion King','Hollywood movie'],['Harry Potter','Hollywood movie'],['Jurassic Park','Hollywood movie'],['Finding Nemo','Hollywood movie'],['Spider-Man','Hollywood movie'],['Avatar','Hollywood movie'],
 ['Sholay','Bollywood movie'],['3 Idiots','Bollywood movie'],['Lagaan','Bollywood movie'],['Dangal','Bollywood movie'],['Taare Zameen Par','Bollywood movie'],['Jab We Met','Bollywood movie'],['Zindagi Na Milegi Dobara','Bollywood movie'],['Dilwale Dulhania Le Jayenge','Bollywood movie'],['Baahubali','Bollywood movie'],['Queen','Bollywood movie'],
 ['Beach holiday','Activity'],['Birthday party','Activity'],['Road trip','Activity'],['Cooking dinner','Activity'],['Rainy day','Activity'],['Late night snack','Activity'],['Wedding','Activity'],['Movie night','Activity'],['Camping','Activity'],['Gym workout','Activity']];
function normW(s){ return String(s||'').toLowerCase().replace(/[^a-z0-9\u0900-\u097f ]/g,'').replace(/\s+/g,' ').trim(); }
function emojiOnly(s){ return String(s||'').replace(/[A-Za-z0-9]/g,'').replace(/\s+/g,' ').trim().slice(0,60); }

Object.assign(GAMES,{
 meld:{name:'Mind Meld',kind:'Team',time:'2 min',icon:'ti-brain',blurb:'Both type any word at the same time. Then find a word that links your two words. Keep going until you both type the same word.',
  init:function(o){ return {first:o.first}; },
  setup:function(){ return {r:0,words:[{}],done:false,match:false}; },
  turn:function(){ return null; },
  onStart:function(G){ if(G.local){ passCover(G,0,'Type your first word. '+esc(G.names[1])+', look away!'); renderGame(); } },
  apply:function(S,mv,by){ var W=S.words[S.r]; if(mv.r!==S.r||W[by]!==undefined||S.done) return false; W[by]=String(mv.w||'').slice(0,30); var G=DSP.game;
    if(W[0]!==undefined&&W[1]!==undefined){ if(normW(W[0])===normW(W[1])){ S.match=true; S.done=true; } else if(S.r>=7){ S.done=true; } else { S.r++; S.words.push({}); }
      if(G&&G.local&&!S.done) passCover(G,0,'Next word. '+esc(G.names[1])+', look away!'); }
    else if(G&&G.local) passCover(G,1-by,'Your turn to type. '+esc(G.names[by])+', look away!');
    return true; },
  over:function(S){ return S.done; }, score:function(S){ return S.match?[S.r+1,S.r+1]:[0,0]; },
  sum:function(G){ return G.S.match?'Melded in '+(G.S.r+1)+' round'+(G.S.r?'s':''):'No meld in 8 rounds'; },
  doneText:function(G){ var S=G.S; return S.match?{eyebrow:'Mind meld!',big:'🧠✨',line:'You both said “'+esc(S.words[S.r][0])+'” in round '+(S.r+1)+'.'}:{eyebrow:'No meld this time',big:'8 rounds',line:'So close. Try again?'}; },
  render:function(G){ var S=G.S, W=S.words[S.r], mine=W[G.myIdx], th=W[1-G.myIdx];
    var hist=S.words.slice(0,S.r+(S.done?1:0)).map(function(w,i){ return '<div class="mm-row"><span class="tg-muted">'+(i+1)+'</span><b style="--c:'+COL[0]+'">'+esc(w[0])+'</b><span class="mm-x">'+(normW(w[0])===normW(w[1])?'=':'·')+'</span><b style="--c:'+COL[1]+'">'+esc(w[1])+'</b></div>'; }).join('');
    var last=S.r>0?S.words[S.r-1]:null;
    var prompt=S.r===0?'Type any word. Don’t think too hard!':'Find a word that links <b>“'+esc(last[0])+'”</b> and <b>“'+esc(last[1])+'”</b>';
    var heads='<div class="mm-heads"><span style="color:'+COL[0]+'">'+NM(0)+'</span><span style="color:'+COL[1]+'">'+NM(1)+'</span></div>';
    if(S.done) return heads+'<div class="mm-hist">'+hist+'</div>';
    return '<div class="gline tg-muted">Round '+(S.r+1)+' of 8</div><div class="mm-prompt">'+prompt+'</div>'+
      (mine===undefined?'<div class="tg-row mm-in"><input id="mmIn" class="tg-input" maxlength="30" placeholder="'+(L()?YO()+', type one word…':'One word…')+'" autocomplete="off" onkeydown="if(event.key===\'Enter\')DSP.mmSend()"><button class="btn btn-coral" onclick="DSP.mmSend()">Lock in</button></div>'
        :'<div class="status">Locked in: <b>'+esc(mine)+'</b> · '+(th!==undefined?'revealing…':'waiting for '+TH()+'…')+'</div>')+
      (!L()&&mine===undefined&&th!==undefined?'<div class="status"><span class="ok"><i class="ti ti-check"></i> '+TH()+' has locked in</span></div>':'')+
      (hist?heads+'<div class="mm-hist">'+hist+'</div>':''); }
 },
 emoji:{name:'Emoji Charades',kind:'Team',time:'4 min',icon:'ti-mood-smile',blurb:'One of you gets a movie or activity and can only use emojis. The other guesses. 4 rounds, 90 seconds each.',
  init:function(o){ return {prompts:shuffle(CHARADES).slice(0,4),first:o.first}; },
  setup:function(i){ return {prompts:i.prompts,first:i.first,r:0,phase:'draw',endAt:Date.now()+90000,results:[],clues:[],guesses:[],show:false}; },
  drawer:function(S){ return (S.first+S.r)%2; },
  turn:function(){ return null; },
  limit:90,
  onStart:function(G){ if(G.local){ var d=GAMES.emoji.drawer(G.S); passCover(G,d,'Only '+esc(G.names[d])+' looks at the screen now.'); renderGame(); } },
  apply:function(S,mv,by){ var G=DSP.game;
    if((mv.type==='solved'||mv.type==='timeup'||mv.type==='skip')&&mv.r===S.r&&S.phase==='draw'){ S.results[S.r]={ok:mv.type==='solved',secs:mv.secs||90}; S.phase='between';
      setTimeout(function(){ if(DSP.game!==G) return; S.r++; S.clues=[]; S.guesses=[]; S.show=false; if(S.r>=4) S.phase='end'; else { S.phase='draw'; S.endAt=Date.now()+90000; if(G.local){ var d=GAMES.emoji.drawer(S); passCover(G,d,'Only '+esc(G.names[d])+' looks at the screen now.'); } } renderGame(); checkOver(); },2300); return true; }
    if(mv.type==='clue'&&G&&G.local){ S.clues.push(mv.text); return true; }
    return false; },
  over:function(S){ return S.phase==='end'; }, score:function(S){ var n=S.results.filter(function(x){return x&&x.ok;}).length; return [n,n]; },
  sum:function(G,s){ return 'Guessed '+s[0]+' of 4 together'; },
  doneText:function(G){ var n=G.final[0]; return {eyebrow:'Team score',big:n+' / 4',line:n>=3?'Emoji masters! 🏆':n>=1?'Nice! Rematch?':'Tough ones. Try again!'}; },
  render:function(G){ var S=G.S, giver=GAMES.emoji.drawer(S), dr=giver===G.myIdx, solved=S.results.filter(function(x){return x&&x.ok;}).length, P=S.prompts[S.r]||['',''];
    var top='<div class="sbar"><span style="--c:#C8902E"><i></i>Team <b>'+solved+' / 4</b></span><span class="tg-muted">Round '+Math.min(S.r+1,4)+' of 4 · <b id="dgTime"></b></span></div>';
    if(S.phase==='between'){ var res=S.results[S.r]; return top+'<div class="tg-card wait"><div class="big-e">'+(res.ok?'🎉':'⏰')+'</div><div>'+(res.ok?'Got it in '+res.secs+'s!':'Not this time.')+' It was <b>'+esc(P[0])+'</b></div></div>'; }
    if(S.phase==='end') return top;
    var clues='<div class="ec-clues">'+(S.clues.length?S.clues.map(function(c){return '<div>'+esc(c)+'</div>';}).join(''):'<span class="tg-muted">No emojis yet…</span>')+'</div>';
    if(L()){
      var gname=esc(G.names[1-giver]);
      if(!S.show) return top+'<div class="gline"><span class="turn me">'+esc(G.names[giver])+', show this with emojis: <b class="word">'+esc(P[0])+'</b></span> <span class="tg-muted">('+esc(P[1])+')</span></div>'+clues+
        '<div class="tg-row"><input id="ecIn" class="tg-input" placeholder="Emojis only 🎬🚢💔" autocomplete="off" onkeydown="if(event.key===\'Enter\')DSP.ecClue()"><button class="btn btn-paper" onclick="DSP.ecClue()">Add</button></div>'+
        '<div class="tg-row" style="justify-content:center"><button class="btn btn-coral" onclick="DSP.game.S.show=true;renderPlayGame()">Show '+gname+' <i class="ti ti-eye"></i></button></div>';
      return top+'<div class="gline"><span class="turn">'+gname+', guess out loud! It’s a '+esc(P[1].toLowerCase())+'</span></div><div class="ec-big">'+(S.clues.join(' ')||'🤔')+'</div>'+
        '<div class="tg-row" style="justify-content:center;flex-wrap:wrap"><button class="btn btn-coral" onclick="DSP.move({type:\'solved\',r:'+S.r+',secs:'+'Math.round(90-(DSP.game.S.endAt-Date.now())/1000)'+'})">'+gname+' got it! ✓</button><button class="btn btn-paper" onclick="DSP.game.S.show=false;renderPlayGame()">Add more emojis</button><button class="btn btn-paper" onclick="DSP.move({type:\'skip\',r:'+S.r+'})">Give up</button></div>';
    }
    if(dr) return top+'<div class="gline"><span class="turn me">Show this with emojis: <b class="word">'+esc(P[0])+'</b></span> <span class="tg-muted">('+esc(P[1])+')</span></div>'+clues+
      '<div class="tg-row"><input id="ecIn" class="tg-input" placeholder="Emojis only 🎬🚢💔" autocomplete="off" onkeydown="if(event.key===\'Enter\')DSP.ecClue()"><button class="btn btn-coral" onclick="DSP.ecClue()">Send</button></div>'+
      '<div class="tg-eyebrow" style="margin-top:12px">'+TH()+'’s guesses · tap the right one</div><div class="ec-guesses" id="ecGuesses">'+S.guesses.map(function(g,i){ return '<button class="ec-g" onclick="DSP.ecRight('+i+')">'+esc(g)+' <span>✓</span></button>'; }).join('')+'</div>'+
      '<div class="tg-row" style="justify-content:center"><button class="btn btn-paper" onclick="DSP.move({type:\'skip\',r:'+S.r+'})">Skip this one</button></div>';
    return top+'<div class="gline"><span class="turn">'+TH()+' is sending emojis. It’s a '+esc(P[1].toLowerCase())+'</span></div>'+clues+
      '<div class="tg-row"><input id="ecGuess" class="tg-input" placeholder="Your guess…" autocomplete="off" onkeydown="if(event.key===\'Enter\')DSP.ecGuess()"><button class="btn btn-coral" onclick="DSP.ecGuess()">Guess</button></div>'+
      '<div class="dg-guesses">'+S.guesses.map(function(g){return '<span class="me">'+esc(g)+'</span>';}).join('')+'</div>'; },
  onX:function(G,m){ var S=G.S; if(m.r!==S.r||S.phase!=='draw') return;
    if(m.kind==='clue'){ S.clues.push(emojiOnly(m.text)); renderGame(); }
    if(m.kind==='guess'){ S.guesses.push(String(m.text).slice(0,40)); renderGame(); } }
 },
 guessmy:{name:'Guess My…',kind:'Take turns',time:'3 min',icon:'ti-help-hexagon',blurb:'One of you picks a secret animal, food or number. The other asks yes/no questions and guesses. Fewest guesses wins.',
  init:function(o){ return {first:o.first}; },
  setup:function(i){ return {first:i.first,r:0,phase:'pick',cat:null,guesses:[],qa:[],counts:[null,null],secret:null,last:null}; },
  setter:function(S){ return (S.first+S.r)%2; },
  turn:function(){ return null; },
  onStart:function(G){ if(G.local){ var s=GAMES.guessmy.setter(G.S); passCover(G,s,'Only '+esc(G.names[s])+' looks. Pick a secret!'); renderGame(); } },
  list:function(cat){ return cat==='animal'?ANIMALS:FOODS; },
  judge:function(S,v){ if(S.cat==='number'){ v=+v; return v===S.secret?'yes':(v<S.secret?'higher':'lower'); } return v===S.secret?'yes':'no'; },
  apply:function(S,mv,by){ var G=DSP.game, setter=GAMES.guessmy.setter(S);
    if(mv.type==='pick'&&S.phase==='pick'&&by===setter){ S.cat=mv.cat; S.phase='guess'; if(G&&G.local) passCover(G,1-setter,'Pass to '+esc(G.names[1-setter])+'. Ask yes/no questions out loud, then guess.'); return true; }
    if(mv.type==='guess'&&S.phase==='guess'&&by!==setter&&S.pendingGuess==null){
      if(G&&G.local){ var res=GAMES.guessmy.judge(S,mv.v); S.guesses.push({v:mv.v,res:res}); GAMES.guessmy.after(S,res,1-setter); return true; }
      S.pendingGuess=mv.v; if(G&&G.myIdx===setter){ var r2=GAMES.guessmy.judge(S,mv.v); setTimeout(function(){ DSP.move({type:'res',v:mv.v,res:r2}); },300); } return true; }
    if(mv.type==='res'&&S.pendingGuess!==undefined&&S.pendingGuess!==null&&mv.v===S.pendingGuess){ S.pendingGuess=null; S.guesses.push({v:mv.v,res:mv.res}); GAMES.guessmy.after(S,mv.res,1-setter); return true; }
    if(mv.type==='ask'&&S.phase==='guess'&&by!==setter){ S.qa.push({q:String(mv.q).slice(0,80),a:null}); return true; }
    if(mv.type==='ans'&&by===setter){ var open=S.qa.find(function(x){return x.a===null;}); if(!open) return false; open.a=mv.a; return true; }
    return false; },
  after:function(S,res,guesser){ var G=DSP.game; if(res==='yes'||S.guesses.length>=15){ S.counts[guesser]=res==='yes'?S.guesses.length:16; S.phase='between'; S.last={ok:res==='yes',n:S.guesses.length};
      setTimeout(function(){ if(DSP.game!==G) return; S.r++; if(S.r>=2) S.phase='end'; else { S.phase='pick'; S.cat=null; S.guesses=[]; S.qa=[]; S.secret=null; if(G.local){ var s=GAMES.guessmy.setter(S); passCover(G,s,'Only '+esc(G.names[s])+' looks. Pick a secret!'); } } renderGame(); checkOver(); },2600); } },
  over:function(S){ return S.phase==='end'; },
  score:function(S){ return [16-(S.counts[0]||16),16-(S.counts[1]||16)]; },
  sum:function(G){ var c=G.S.counts, u=me(), p=partner(), a=G.local?G.names[0]:(G.host?u.name:p&&p.name), b=G.local?G.names[1]:(G.host?(p&&p.name):u.name); function f(n){return n>=16?'–':n;} return a+' '+f(c[0])+' guesses · '+b+' '+f(c[1]); },
  doneText:function(G){ var c=G.S.counts, a=c[G.myIdx], b=c[1-G.myIdx]; function f(n){ return n>=16?'not found':n+' guess'+(n>1?'es':''); }
    var w=a===b?null:(a<b?G.myIdx:1-G.myIdx);
    return {eyebrow:'Fewest guesses wins',big:(a>=16?'–':a)+' : '+(b>=16?'–':b),line:(w===null?'It’s a tie!':WINS(w)+'! 🎉')+'<div class="tg-muted">'+NM(G.myIdx)+': '+f(a)+' · '+NM(1-G.myIdx)+': '+f(b)+'</div>'}; },
  pickSecret:function(cat,v){ var G=DSP.game; if(!G) return; var S=G.S; if(cat==='number'){ v=parseInt(v,10); if(!(v>=1&&v<=100)){ toast('Pick a number from 1 to 100'); return; } } S.secret=v; DSP.move({type:'pick',cat:cat}); },
  render:function(G){ var S=G.S, setter=GAMES.guessmy.setter(S), amSetter=setter===G.myIdx, cats={animal:'🐾 Animal',food:'🍕 Food',number:'🔢 Number'};
    var top='<div class="gline tg-muted">Round '+Math.min(S.r+1,2)+' of 2 · '+NM(setter)+' '+(L()?'picks':(amSetter?'pick':'picks'))+' the secret</div>';
    if(S.phase==='between') return top+'<div class="tg-card wait"><div class="big-e">'+(S.last.ok?'🎯':'🙈')+'</div><div>'+(S.last.ok?'Found in '+S.last.n+' guess'+(S.last.n>1?'es':'')+'!':'Out of guesses!')+'</div></div>';
    if(S.phase==='end') return '';
    if(S.phase==='pick'){
      if(!amSetter) return top+'<div class="tg-card wait"><div class="spin"></div><div>'+TH()+' is picking a secret…</div></div>';
      var tab=G._gmTab||'animal';
      return top+'<div class="gline"><span class="turn me">'+(L()?YO()+', pick':'Pick')+' a secret. '+(L()?TH()+' can’t see!':TH()+' can’t see it.')+'</span></div>'+
        '<div class="tg-tabs" style="justify-content:center">'+Object.keys(cats).map(function(k){ return '<button class="'+(k===tab?'on':'')+'" onclick="DSP.game._gmTab=\''+k+'\';renderPlayGame()">'+cats[k]+'</button>'; }).join('')+'</div>'+
        (tab==='number'?'<div class="tg-row" style="justify-content:center"><input id="gmNum" class="tg-input" type="number" min="1" max="100" placeholder="1 – 100" style="max-width:160px"><button class="btn btn-coral" onclick="DSP.gameDefs.guessmy.pickSecret(\'number\',document.getElementById(\'gmNum\').value)">Lock it</button></div>'
          :'<div class="gm-grid">'+GAMES.guessmy.list(tab).map(function(it,i){ return '<button class="gm-c" onclick="DSP.gameDefs.guessmy.pickSecret(\''+tab+'\','+i+')"><span>'+it[0]+'</span>'+esc(it[1])+'</button>'; }).join('')+'</div>'); }
    var label=S.cat==='number'?'a number from 1 to 100':(S.cat==='animal'?'an animal':'a food');
    var log=S.guesses.map(function(g){ var t=S.cat==='number'?g.v:GAMES.guessmy.list(S.cat)[g.v][0]; var r={yes:'✅',no:'❌',higher:'⬆️ higher',lower:'⬇️ lower'}[g.res]; return '<span class="gm-log">'+t+' '+r+'</span>'; }).join('');
    var qa=S.qa.map(function(x){ return '<div class="gm-qa"><span>'+esc(x.q)+'</span><b>'+(x.a?esc(x.a):'…')+'</b></div>'; }).join('');
    var openQ=S.qa.find(function(x){return x.a===null;});
    if(amSetter){
      var sec=S.cat==='number'?S.secret:(S.secret!==null&&GAMES.guessmy.list(S.cat)[S.secret]?GAMES.guessmy.list(S.cat)[S.secret].join(' '):'');
      return top+'<div class="gline"><span class="turn">Your secret: <b>'+esc(sec)+'</b> · '+TH()+' is guessing</span></div>'+
        (openQ?'<div class="tg-card"><div class="tg-eyebrow">'+TH()+' asks</div><div class="mm-prompt">'+esc(openQ.q)+'</div><div class="tg-row" style="justify-content:center">'+['Yes','No','Sort of'].map(function(a){ return '<button class="btn '+(a==='Yes'?'btn-coral':'btn-paper')+'" onclick="DSP.move({type:\'ans\',a:\''+a+'\'})">'+a+'</button>'; }).join('')+'</div></div>':'')+
        '<div class="gm-logs">'+log+'</div>'+(qa?'<div class="gm-qas">'+qa+'</div>':'');
    }
    var guessUI=S.cat==='number'?'<div class="tg-row" style="justify-content:center"><input id="gmG" class="tg-input" type="number" min="1" max="100" placeholder="Your guess" style="max-width:160px" onkeydown="if(event.key===\'Enter\')DSP.gmGuess()"><button class="btn btn-coral" onclick="DSP.gmGuess()">Guess</button></div>'
      :'<div class="gm-grid">'+GAMES.guessmy.list(S.cat).map(function(it,i){ var tried=S.guesses.some(function(g){return g.v===i;}); return '<button class="gm-c'+(tried?' no':'')+'" '+(tried||S.pendingGuess!=null?'disabled':'')+' onclick="DSP.move({type:\'guess\',v:'+i+'})"><span>'+it[0]+'</span>'+esc(it[1])+'</button>'; }).join('')+'</div>';
    return top+'<div class="gline"><span class="turn me">'+(L()?YO()+', guess':'Guess')+' '+NM(setter)+'’s '+label.replace(/^an? /,'')+'</span> <span class="tg-muted">'+S.guesses.length+' / 15 guesses</span></div>'+
      (L()?'<div class="tg-muted" style="text-align:center">Ask '+NM(setter)+' yes/no questions out loud, then tap your guess.</div>':
        '<div class="tg-row"><input id="gmQ" class="tg-input" placeholder="Ask a yes/no question… e.g. Does it fly?" '+(openQ?'disabled':'')+' onkeydown="if(event.key===\'Enter\')DSP.gmAsk()"><button class="btn btn-paper" '+(openQ?'disabled':'')+' onclick="DSP.gmAsk()">Ask</button></div>')+
      (qa?'<div class="gm-qas">'+qa+'</div>':'')+'<div class="gm-logs">'+log+'</div>'+guessUI; }
 }
});
delete GAMES.rps;
DSP.mmSend=function(){ var G=DSP.game, i=$('mmIn'); if(!G||!i) return; var w=i.value.trim().split(/\s+/)[0]; if(!w) return; DSP.move({r:G.S.r,w:w}); };
DSP.ecClue=function(){ var G=DSP.game, i=$('ecIn'); if(!G||!i) return; var t=emojiOnly(i.value); i.value=''; if(!t){ toast('Emojis only, no letters!'); return; }
  if(G.local){ DSP.move({type:'clue',text:t}); return; } G.S.clues.push(t); renderGame(); DSP.gsend({t:'g-x',sid:G.sid,kind:'clue',text:t,r:G.S.r}); };
DSP.ecGuess=function(){ var G=DSP.game, i=$('ecGuess'); if(!G||!i||!i.value.trim()) return; var t=i.value.trim().slice(0,40); i.value=''; G.S.guesses.push(t); renderGame(); DSP.gsend({t:'g-x',sid:G.sid,kind:'guess',text:t,r:G.S.r}); };
DSP.ecRight=function(i){ var G=DSP.game; if(!G) return; DSP.move({type:'solved',r:G.S.r,secs:Math.max(1,Math.round(90-(G.S.endAt-Date.now())/1000))}); };
DSP.gmGuess=function(){ var i=$('gmG'); if(!i) return; var v=parseInt(i.value,10); if(!(v>=1&&v<=100)){ toast('Guess a number from 1 to 100'); return; } i.value=''; DSP.move({type:'guess',v:v}); };
DSP.gmAsk=function(){ var i=$('gmQ'); if(!i||!i.value.trim()) return; var q=i.value.trim(); i.value=''; DSP.move({type:'ask',q:q}); };
window.renderPlayGame=function(){ renderGame(); };

/* ---------------- Together mode: split-screen versions of the real-time games ---------------- */
GAMES.reflex.localTap=function(by){ var G=DSP.game, S=G&&G.S; if(!S) return; var R=S.rts[S.r]||{}; if(R[by]!==undefined||S.r<0) return;
  if(S.phase==='wait') DSP.move({type:'rt',r:S.r,ms:9999},by); else if(S.phase==='go') DSP.move({type:'rt',r:S.r,ms:Math.round(performance.now()-S.goAt)},by); };
GAMES.reflex.localRender=function(G){ var S=G.S, R=S.rts[S.r]||{};
  function pad(i){ var v=R[i], cls='rx-pad half', txt;
    if(S.r<0){ cls+=' idle'; txt='Get ready…'; }
    else if(S.phase==='result'){ cls+=(R.w===i?' won':' lost'); txt=(R.w===null?'Tie!':(R.w===i?'You win! ':'')+(v===9999?'Too early':v+' ms')); }
    else if(v!==undefined){ cls+=(v===9999?' early':' wait'); txt=v===9999?'Too early!':v+' ms'; }
    else if(S.phase==='go'){ cls+=' go'; txt='TAP!'; } else { cls+=' wait'; txt='Wait for green…'; }
    return '<button class="'+cls+(i===1?' flip':'')+'" onpointerdown="DSP.gameDefs.reflex.localTap('+i+')"><small>'+esc(G.names[i])+' · '+S.wins[i]+'</small>'+txt+'</button>'; }
  return '<div class="gline tg-muted">Round '+Math.max(1,S.r+1)+' of 5 · lay the phone flat between you</div><div class="split">'+pad(1)+pad(0)+'</div>'; };
GAMES.tug.localRender=function(G){ var S=G.S;
  function pad(i){ var label=S.cd>0?'<span class="tug-cd">'+S.cd+'</span>':(S.live?'TAP!':(S.last!==null?(S.last===i?'Round won! 💪':'…'):'Get ready…'));
    return '<button class="rx-pad half '+(S.live?'go':'wait')+(i===1?' flip':'')+'" onpointerdown="DSP.move({type:\'pull\',r:DSP.game.S.r,n:1},'+i+')"><small>'+esc(G.names[i])+' · '+S.wins[i]+'</small>'+label+'</button>'; }
  return '<div class="split">'+pad(1)+'<div class="tug-field mid"><span class="tug-end me">'+esc(G.names[0])+'</span><div class="tug-track"><div class="tug-mid"></div><div class="tug-rope" id="tugRope" style="transform:translateX('+(S.pos/30*42)+'%)"><span class="knot">🎀</span></div></div><span class="tug-end">'+esc(G.names[1])+'</span></div>'+pad(0)+'</div>'; };
GAMES.draw.localRender=function(G){ var S=G.S, d=GAMES.draw.drawer(S), solved=S.results.filter(function(x){return x&&x.ok;}).length, other=esc(G.names[1-d]);
  var top='<div class="sbar"><span style="--c:#C8902E"><i></i>Team <b>'+solved+' / 4</b></span><span class="tg-muted">Round '+Math.min(S.r+1,4)+' of 4 · <b id="dgTime"></b></span></div>';
  if(S.phase==='between'){ var res=S.results[S.r]; return top+'<div class="tg-card wait"><div class="big-e">'+(res.ok?'🎉':'⏰')+'</div><div>'+(res.ok?'Got it in '+res.secs+'s!':'Time’s up!')+' The word was <b>'+esc(S.words[S.r])+'</b></div></div>'; }
  if(S.phase==='end') return top;
  return top+'<div class="gline"><span class="turn me">'+esc(G.names[d])+' draws: <b class="word">'+esc(S.words[S.r])+'</b></span> <span class="tg-muted">'+other+' guesses out loud</span></div>'+
    '<div class="dg-wrap"><canvas id="dgCanvas" width="600" height="440" class="can-draw"></canvas></div>'+
    '<div class="tg-row wrap dg-tools">'+['#1F1611','#D9512C','#6B8E5A','#3E6FB0'].map(function(c){ return '<button class="dg-col'+(DSP._dgColor===c?' on':'')+'" style="background:'+c+'" onclick="DSP._dgColor=\''+c+'\'"></button>'; }).join('')+
    '<button class="btn btn-paper" onclick="DSP.dgClear()"><i class="ti ti-eraser"></i> Clear</button><button class="btn btn-coral" onclick="DSP.move({type:\'solved\',r:'+S.r+',secs:Math.max(1,Math.round(60-(DSP.game.S.endAt-Date.now())/1000))})">'+other+' got it! ✓</button></div>'; };

/* Together mode: start a game on this phone */
DSP.playMode=(function(){ try{ return localStorage.getItem('ds_play_mode')||'apart'; }catch(e){ return 'apart'; } })();
DSP.setPlayMode=function(m){ DSP.playMode=m; try{ localStorage.setItem('ds_play_mode',m); }catch(e){} renderPlay(); };
DSP.startLocal=function(k,first){ var u=me(); if(!u) return; var init=GAMES[k].init({first:first||0});
  DSP.game={sid:rid(),game:k,host:true,local:true,myIdx:0,names:[u.name||'You',pname()],init:init,stage:'joining',S:null};
  goScreen('play'); startPlay(DSP.game); };
function c4win(g,r,c,p){ var dirs=[[0,1],[1,0],[1,1],[1,-1]];
  for(var d=0;d<4;d++){ var cells=[[r,c]];
    for(var s=-1;s<=1;s+=2){ var rr=r+dirs[d][0]*s, cc=c+dirs[d][1]*s; while(rr>=0&&rr<6&&cc>=0&&cc<7&&g[rr][cc]===p){ cells.push([rr,cc]); rr+=dirs[d][0]*s; cc+=dirs[d][1]*s; } }
    if(cells.length>=4) return cells; } return null; }
function sameWord(a,b){ a=String(a||'').toLowerCase().replace(/[^a-z ]/g,'').trim(); b=String(b||'').toLowerCase().trim(); return a===b||a===b+'s'||a.replace(/ /g,'')===b.replace(/ /g,''); }
function drawStroke(ctx,s,from){ var W=ctx.canvas.width,H=ctx.canvas.height; ctx.strokeStyle=s.c; ctx.lineWidth=6; ctx.beginPath(); var p=s.pts; from=from||0; if(!p.length) return;
  ctx.moveTo(p[from][0]*W,p[from][1]*H); if(p.length===1){ ctx.lineTo(p[0][0]*W+.1,p[0][1]*H); } for(var i=from+1;i<p.length;i++) ctx.lineTo(p[i][0]*W,p[i][1]*H); ctx.stroke(); }
function drawSeg(ctx,s){ var n=s.pts.length; if(n<2) return; drawStroke(ctx,s,n-2); }
DSP.dgClear=function(){ var G=DSP.game; if(!G) return; G.S.strokes=[]; var cv=$('dgCanvas'); if(cv) cv.getContext('2d').clearRect(0,0,cv.width,cv.height); DSP.gsend({t:'g-x',sid:G.sid,kind:'clear'}); };
DSP.dgGuess=function(){ var G=DSP.game, i=$('dgGuess'); if(!G||!i||!i.value.trim()) return; var t=i.value.trim().slice(0,40); i.value=''; G.S.guesses.push(t);
  var gl=$('dgGuesses'); if(gl) gl.innerHTML+='<span class="me">'+esc(t)+'</span>'; DSP.gsend({t:'g-x',sid:G.sid,kind:'guess',text:t,r:G.S.r}); };
DSP.gameTap=function(){ GAMES.reflex.tap(); };

/* timer for Draw & Guess (drawer is the clock) */
setInterval(function(){ var G=DSP.game; if(!G||!GAMES[G.game]||!GAMES[G.game].drawer||G.stage!=='play'||G.cover) return; var S=G.S, el=$('dgTime'), LIM=(GAMES[G.game].limit||60);
  var left=Math.max(0,Math.ceil((S.endAt-Date.now())/1000)); if(el) el.textContent=S.phase==='draw'?left+'s':'';
  if(S.phase==='draw'&&left<=0&&(G.local||GAMES[G.game].drawer(S)===G.myIdx)&&!S._tu){ S._tu=S.r; DSP.move({type:'timeup',r:S.r}); }
  if(S._tu!==undefined&&S._tu!==S.r) S._tu=undefined; },400);

function renderPlay(){
  var el=$('asc-play'); if(!el) return;
  if(DSP.game){ renderGame(); return; }
  var c=couple(); var res=(c&&c.gameResults)||[]; var inv=DSP.invite;
  el.innerHTML='<h1 class="pg-title">Play Together</h1><div class="pg-sub">Quick games for two, 1–4 minutes each. Apart: each on your own phone, live. Together: one phone, side by side.</div>'+
    (inv?'<div class="tg-card invite"><div><b>'+esc(inv.name)+'</b> invited you to <b>'+esc(GAMES[inv.game].name)+'</b></div><div class="tg-row"><button class="btn btn-coral" onclick="DSP.acceptInvite()">Join game</button><button class="btn btn-paper" onclick="DSP.declineInvite()">Not now</button></div></div>':'')+
    '<div class="mode-sw"><button class="'+(DSP.playMode==='apart'?'on':'')+'" onclick="DSP.setPlayMode(\'apart\')"><i class="ti ti-world"></i> Apart <small>each on your own phone</small></button><button class="'+(DSP.playMode==='together'?'on':'')+'" onclick="DSP.setPlayMode(\'together\')"><i class="ti ti-heart-handshake"></i> Together <small>one phone, side by side</small></button></div>'+
    '<div class="game-grid">'+Object.keys(GAMES).map(function(k){ var g=GAMES[k];
      return '<div class="game-card"><div class="game-ic"><i class="ti '+g.icon+'"></i></div><div class="tg-eyebrow">'+g.kind+' · '+g.time+'</div><h3>'+g.name+'</h3><p>'+g.blurb+'</p>'+
      (DSP.playMode==='together'?'<button class="btn btn-coral" onclick="DSP.startLocal(\''+k+'\')">Play on this phone <i class="ti ti-device-mobile"></i></button>':'<button class="btn btn-coral" onclick="DSP.startGame(\''+k+'\')">Invite '+esc(pname())+' <i class="ti ti-send"></i></button>')+'</div>'; }).join('')+'</div>'+
    (res.length?'<h3 class="tg-h3">Recent games</h3><div class="res-list">'+res.slice(-6).reverse().map(function(r){ return '<div class="res-row"><span>'+esc((GAMES[r.game]||{}).name||r.game)+'</span><span>'+esc(r.summary||'')+'</span><span class="tg-muted">'+esc(r.date||'')+'</span></div>'; }).join('')+'</div>':'')+
    '<div class="tg-muted" style="margin-top:14px">Every game you finish counts toward unlocking new decorations in Our Room.</div>';
}
DSP.startGame=async function(k,first){
  var u=me(); if(!u) return; if(!u.coupleId){ toast('Games unlock once your partner joins.'); return; }
  var init=GAMES[k].init({first:first||0});
  DSP.game={sid:rid(),game:k,host:true,myIdx:0,init:init,stage:'waiting',S:null};
  goScreen('play'); renderGame();
  var ok=await DSP.send({t:'g-invite',sid:DSP.game.sid,game:k,init:init});
  if(!ok) toast('Could not reach '+pname()+'. Check your connection.');
};
DSP.move=function(mv,by){
  var G=DSP.game; if(!G||G.stage!=='play') return; var def=GAMES[G.game]; if(by==null||!G.local) by=G.myIdx;
  if(!def.apply(G.S,mv,by)) return;
  if(!G.local) DSP.send({t:'g-move',sid:G.sid,mv:mv,by:by});
  if(G.game==='tug'&&mv.type==='pull'){ paintTug(); return; }
  renderGame(); checkOver();
};
function startPlay(G){ G.stage='play'; G.S=GAMES[G.game].setup(G.init); renderGame(); if(GAMES[G.game].onStart) GAMES[G.game].onStart(G); }
function gameRecv(m){
  var G=DSP.game;
  if(m.t==='g-invite'){
    DSP.invite={sid:m.sid,game:m.game,init:m.init,name:m.name,from:m.from};
    if(active('play')) renderGame(), (!G&&renderPlay()); else showInviteBanner();
    if(active('play')&&G&&G.stage==='done') renderGame();
    return;
  }
  if(m.t==='g-cancel'){ if(DSP.invite&&DSP.invite.sid===m.sid){ DSP.invite=null; hideInviteBanner(); if(active('play')&&!G) renderPlay(); } if(G&&G.sid===m.sid&&G.stage!=='done'){ G.stage='left'; renderGame(); } return; }
  if(!G || m.sid!==G.sid) return;
  if(m.t==='g-decline' && G.host){ G.stage='declined'; renderGame(); return; }
  if(m.t==='g-join' && G.host && G.stage==='waiting'){ DSP.send({t:'g-start',sid:G.sid}); startPlay(G); return; }
  if(m.t==='g-start' && !G.host && G.stage==='joining'){ startPlay(G); return; }
  if(m.t==='g-move' && G.stage==='play'){ var okm=GAMES[G.game].apply(G.S,m.mv,m.by); if(G.game==='tug'&&m.mv.type==='pull'){ paintTug(); return; } renderGame(); checkOver(); return; }
  if(m.t==='g-x' && G.stage==='play' && GAMES[G.game].onX){ GAMES[G.game].onX(G,m); return; }
}
function checkOver(){
  var G=DSP.game; if(!G||G.stage!=='play') return; var def=GAMES[G.game]; if(!def.over(G.S)) return;
  G.stage='done'; var s=def.score(G.S); G.final=s; renderGame();
  var u=me(), p=partner();
  var summary = G.game==='draw' ? ('Guessed '+s[0]+' of 4 together') : (s[0]===s[1]?'Tie '+s[0]+'–'+s[1]:((s[0]>s[1]?(G.host?u.name:p&&p.name):(G.host?(p&&p.name):u.name))+' won '+Math.max(s[0],s[1])+'–'+Math.min(s[0],s[1])));
  if(def.sum) summary=def.sum(G,s);
  G.summary=summary;
  var row={game:G.game,summary:summary,date:new Date().toLocaleDateString('en-IN',{day:'numeric',month:'short'}),at:Date.now()};
  var c=couple(); if(c){ c.gameResults=(c.gameResults||[]).concat([row]); }
  if(G.host && !DSP.testBus && typeof persistCoupleLatest==='function'){ persistCoupleLatest(u.coupleId,function(cc){ cc.gameResults=(cc.gameResults||[]).slice(-49); cc.gameResults.push(row); }).catch(function(e){ console.warn('save game failed',e); }); }
}
function showInviteBanner(){
  var inv=DSP.invite; if(!inv) return; hideInviteBanner();
  var b=document.createElement('div'); b.id='tgInvite'; b.className='tg-banner';
  b.innerHTML='<span><b>'+esc(inv.name)+'</b> wants to play <b>'+esc(GAMES[inv.game].name)+'</b></span><button class="btn btn-coral" onclick="DSP.acceptInvite()">Join</button><button class="btn btn-paper" onclick="DSP.declineInvite()">Not now</button>';
  document.body.appendChild(b);
}
function hideInviteBanner(){ var b=$('tgInvite'); if(b) b.remove(); }
DSP.acceptInvite=function(){
  var inv=DSP.invite; if(!inv) return; hideInviteBanner(); DSP.invite=null;
  DSP.game={sid:inv.sid,game:inv.game,host:false,myIdx:1,init:inv.init,stage:'joining',S:null};
  goScreen('play'); renderGame(); DSP.send({t:'g-join',sid:inv.sid});
};
DSP.declineInvite=function(){ var inv=DSP.invite; if(!inv) return; DSP.send({t:'g-decline',sid:inv.sid}); DSP.invite=null; hideInviteBanner(); if(active('play')) renderPlay(); };
function leaveGame(silent){ var G=DSP.game; if(!G) return; if(G.stage!=='done') DSP.gsend({t:'g-cancel',sid:G.sid}); DSP.game=null; if(!silent&&active('play')) renderPlay(); }
DSP.leaveGame=function(){ leaveGame(false); };
DSP.backToGames=function(){ DSP.game=null; renderPlay(); };
DSP.replay=function(){ var G=DSP.game; if(!G) return; var k=G.game, first=G.init&&G.init.first===0?1:0, loc=G.local; DSP.game=null; if(loc) DSP.startLocal(k,first); else DSP.startGame(k,first); };
function renderGame(){
  var el=$('asc-play'); var G=DSP.game; if(!el||!G) return; var g=GAMES[G.game], P=esc(pname());
  var head='<div class="game-head"><div><div class="tg-eyebrow">'+g.kind+' · '+g.time+'</div><h1 class="pg-title">'+g.name+'</h1></div><button class="btn btn-paper" onclick="'+(G.stage==='done'?'DSP.backToGames()':'DSP.leaveGame()')+'">'+(G.stage==='done'?'Back to games':'Leave')+'</button></div>';
  var body='';
  if(G.stage==='waiting') body='<div class="tg-card wait"><div class="spin"></div><div>Waiting for <b>'+P+'</b> to join…</div><div class="tg-muted">They’ll see an invite if DuoSpark is open on their phone.</div></div>';
  else if(G.stage==='joining') body='<div class="tg-card wait"><div class="spin"></div><div>Joining…</div></div>';
  else if(G.stage==='declined') body='<div class="tg-card wait"><div><b>'+P+'</b> can’t play right now.</div><button class="btn btn-coral" onclick="DSP.backToGames()">Back to games</button></div>';
  else if(G.stage==='left') body='<div class="tg-card wait"><div><b>'+P+'</b> left the game.</div><button class="btn btn-coral" onclick="DSP.backToGames()">Back to games</button></div>';
  else if(G.cover && G.stage==='play'){ body='<div class="tg-card cover"><div class="big-e">📱</div><div class="cover-t">Pass the phone to <b>'+esc(G.names[G.cover.to])+'</b></div><div class="tg-muted">'+G.cover.msg+'</div><button class="btn btn-coral" onclick="DSP.uncover()">I’m '+esc(G.names[G.cover.to])+', show me</button></div>'; }
  else if(G.stage==='done'){
    var s=G.final, line, big, ey; if(G.local) G.myIdx=0; var mine=s[G.myIdx], theirs=s[1-G.myIdx];
    if(g.doneText){ var dt=g.doneText(G); big=dt.big; line=dt.line; ey=dt.eyebrow; }
    else if(G.local){ big=s[0]+' : '+s[1]; line=s[0]===s[1]?'It’s a tie!':WINS(s[0]>s[1]?0:1)+'! 🎉'; ey='Final score · '+esc(G.names[0])+' : '+esc(G.names[1]); }
    else { big=mine+' : '+theirs; line=mine>theirs?'You win! 🎉':mine<theirs?P+' wins this time.':'It’s a tie!'; }
    var inv=DSP.invite&&!G.host?'<div class="tg-card invite"><div><b>'+esc(DSP.invite.name)+'</b> wants a rematch</div><button class="btn btn-coral" onclick="DSP.acceptInvite()">Play again</button></div>':'';
    body=(G.S&&!(G.local&&g.localRender)&&G.game!=='sea'&&!g.doneText?g.render(G):(G.S&&g.doneText&&G.game==='meld'?g.render(G):''))+'<div class="tg-card result"><div class="tg-eyebrow">'+(ey||'Final score · You : '+P)+'</div><div class="big">'+big+'</div><div>'+line+'</div>'+
      '<div class="tg-row">'+(G.host||G.local?'<button class="btn btn-coral" onclick="DSP.replay()">Play again <i class="ti ti-refresh"></i></button>':'<span class="tg-muted">'+P+' can start a rematch.</span>')+'<button class="btn btn-paper" onclick="DSP.backToGames()">Back to games</button></div>'+
      '<div class="tg-muted">Saved to your recent games · counts toward room unlocks.</div></div>'+inv;
  } else { if(G.local){ var tt=g.turn?g.turn(G.S):null; if(typeof tt==='number'&&G.game!=='sea') G.myIdx=tt; if(G.game==='draw') G.myIdx=GAMES.draw.drawer(G.S); if(G.game==='emoji') G.myIdx=GAMES.emoji.drawer(G.S); if(G.game==='sea') G.S.my=G.S.ships[G.myIdx]; }
    body=(G.local&&g.localRender)?g.localRender(G):g.render(G); }
  el.innerHTML=head+'<div class="game-body g-'+G.game+'">'+body+'</div>';
  if(G.stage==='play'&&!G.cover&&g.mount) g.mount(G);
}
window.renderPlayPublic=function(){ renderPlay(); };
/* ---------------- Watch Together ---------------- */
function ytId(url){ url=String(url||'').trim(); var m=url.match(/(?:youtu\.be\/|v=|\/embed\/|\/shorts\/|\/live\/)([A-Za-z0-9_-]{11})/); if(m) return m[1]; return /^[A-Za-z0-9_-]{11}$/.test(url)?url:null; }
DSP.watch={mode:'yt',vid:null,player:null,applying:0,chat:[],np:null,_lastPollTime:null,_ytSyncTimer:null};
function renderWatch(){
  var el=$('asc-watch'); if(!el) return; var W=DSP.watch, P=esc(pname());
  var tabs='<div class="tg-tabs"><button class="'+(W.mode==='yt'?'on':'')+'" onclick="DSP.watchMode(\'yt\')"><i class="ti ti-brand-youtube"></i> YouTube · synced</button><button class="'+(W.mode==='sing'?'on':'')+'" onclick="DSP.watchMode(\'sing\')"><i class="ti ti-microphone-2"></i> Sing together</button><button class="'+(W.mode==='np'?'on':'')+'" onclick="DSP.watchMode(\'np\')"><i class="ti ti-movie"></i> Netflix / Prime night</button></div>';
  var body='';
  if(W.mode==='yt'||W.mode==='sing'){
    var hint = W.mode==='sing' ? '<div class="tg-muted">Find a karaoke or lyrics video, paste its link, and sing along on a call. <a href="https://www.youtube.com/results?search_query=karaoke+with+lyrics" target="_blank" rel="noopener">Search karaoke on YouTube ↗</a></div>' : '<div class="tg-muted">Paste any YouTube link. It plays right here for both of you, and play, pause and skipping stay in sync.</div>';
    body='<div class="tg-card"><div class="tg-row wrap"><input id="ytUrl" class="tg-input" placeholder="https://www.youtube.com/watch?v=..." value="'+(W.vid?'https://youtu.be/'+W.vid:'')+'"><button class="btn btn-coral" onclick="DSP.startWatch()">'+(W.vid?'Change video':'Start watch party')+'</button></div>'+hint+'</div>'+
      (W.invite&&!W.vid?'<div class="tg-card invite"><div><b>'+esc(W.invite.name)+'</b> started a watch party</div><button class="btn btn-coral" onclick="DSP.joinWatch()">Join</button></div>':'')+
      '<div class="yt-shell" id="ytShell" '+(W.vid?'':'hidden')+'><div id="ytPlayer"></div><div class="react-layer" id="reactLayer"></div></div>'+
      (W.vid?reactBar()+chatBox():'');
  } else {
    var np=W.np;
    var ext=window.CoupleLife&&CoupleLife.netSupported&&CoupleLife.netSupported();
    body='<div class="tg-card"><div class="tg-muted">Each of you plays the title on your own Netflix or Prime Video account. DuoSpark counts you both in so you press play together, keeps a shared timer, and gives you reactions and chat.</div>'+
      '<div class="tg-row wrap"><input id="npTitle" class="tg-input" placeholder="What are you watching?" value="'+esc(np?np.title:'')+'"><button class="btn btn-coral" onclick="DSP.npStart()">'+(np?'Restart countdown':'Start countdown for both')+'</button></div>'+
      (ext?'<details class="cl-net"><summary>Netflix sync for Chrome (beta)</summary><div class="tg-muted">On a computer, our Chrome extension can keep Netflix play, pause and skipping in sync. You both need Chrome, the extension and your own Netflix account.</div><div class="tg-row wrap"><button class="btn btn-paper" onclick="CoupleLife.netConnect()"><i class="ti ti-plug-connected"></i> Connect extension</button><a href="/netflix-sync.html" target="_blank" rel="noopener">How to install ↗</a></div><div class="tg-muted" id="ds-net-status">Not connected yet.</div></details>':'')+'</div>'+
      (np?'<div class="tg-card np"><div class="tg-eyebrow">Watching</div><h3>'+esc(np.title||'Movie night')+'</h3><div class="np-big" id="npBig"></div><div class="tg-row">'+
        (np.paused?'<button class="btn btn-coral" onclick="DSP.npResume()">Resume for both</button>':'<button class="btn btn-paper" onclick="DSP.npPause()">Pause for both</button>')+'</div></div>'+reactBar()+chatBox():'');
  }
  el.innerHTML='<h1 class="pg-title">Watch Together</h1><div class="pg-sub">Watch with '+P+', wherever you both are.</div>'+tabs+body;
  if((W.mode==='yt'||W.mode==='sing') && W.vid) mountYT(); else W.player=null;
  if(W.mode==='np' && W.np) tickNP();
  paintChat();
}
function reactBar(){ return '<div class="react-bar">'+['❤️','😂','😮','😭','🔥','👏'].map(function(e){return '<button onclick="DSP.react(\''+e+'\')">'+e+'</button>';}).join('')+'</div>'; }
function chatBox(){ return '<div class="tg-card chat"><div class="chat-list" id="chatList"></div><div class="tg-row"><input id="chatIn" class="tg-input" placeholder="Say something…" onkeydown="if(event.key===\'Enter\')DSP.chat()"><button class="btn btn-coral" onclick="DSP.chat()"><i class="ti ti-send"></i></button></div></div>'; }
DSP.watchMode=function(m){ DSP.watch.mode=m; renderWatch(); };
DSP.startWatch=function(){
  var id=ytId(($('ytUrl')||{}).value); if(!id){ toast('That doesn’t look like a YouTube link.'); return; }
  DSP.watch.vid=id; DSP.watch.invite=null; renderWatch(); DSP.send({t:'w-load',vid:id,mode:DSP.watch.mode});
};
DSP.joinWatch=function(){ var W=DSP.watch; if(!W.invite) return; W.vid=W.invite.vid; W.mode=W.invite.mode==='sing'?'sing':'yt'; W.invite=null; renderWatch(); DSP.send({t:'w-sync?'}); };
function loadYTApi(cb){
  if(window.YT && window.YT.Player) return cb();
  (DSP._ytq=DSP._ytq||[]).push(cb);
  if(DSP._ytLoading) return; DSP._ytLoading=true;
  var prev=window.onYouTubeIframeAPIReady; window.onYouTubeIframeAPIReady=function(){ if(prev) try{prev();}catch(e){} (DSP._ytq||[]).forEach(function(f){f();}); DSP._ytq=[]; };
  var s=document.createElement('script'); s.src='https://www.youtube.com/iframe_api'; document.head.appendChild(s);
}
function mountYT(){
  var W=DSP.watch;
  loadYTApi(function(){
    if(!$('ytPlayer')) return;
    W.player=new YT.Player('ytPlayer',{videoId:W.vid,playerVars:{playsinline:1,rel:0,modestbranding:1},events:{
      onReady:function(){ W._lastPollTime=W.player.getCurrentTime(); if(W.pending){ applyState(W.pending); W.pending=null; } if(W._ytSyncTimer)clearInterval(W._ytSyncTimer); W._ytSyncTimer=setInterval(function(){
          if(!W.player||!W.player.getCurrentTime||Date.now()<W.applying)return;
          try{var now=W.player.getCurrentTime(),prev=W._lastPollTime,playing=W.player.getPlayerState()===1;
            if(prev!==null&&Math.abs((now-prev)-(playing?1.5:0))>2.8){DSP.send({t:'w-state',playing:playing,time:now,action:'seek'});}
            W._lastPollTime=now;
          }catch(e){}
        },1500); },
      onStateChange:function(e){ if(Date.now()<W.applying) return;
        if(e.data===1||e.data===2){ var t=W.player.getCurrentTime();W._lastPollTime=t;DSP.send({t:'w-state',playing:e.data===1,time:t}); } },
      onError:function(e){ toast((e.data===101||e.data===150)?'This video’s owner doesn’t allow it to play inside other apps. Try another link.':'The video could not load.'); }
    }});
  });
}
function applyState(s){
  var W=DSP.watch, pl=W.player; if(!pl||!pl.seekTo){ W.pending=s; return; }
  W.applying=Date.now()+1200;
  try{ var cur=pl.getCurrentTime?pl.getCurrentTime():0; var t=s.time+(s.playing?Math.max(0,(Date.now()-s.at)/1000):0);
    if(Math.abs(cur-t)>1.5) pl.seekTo(t,true); if(s.playbackRate&&pl.setPlaybackRate)pl.setPlaybackRate(s.playbackRate); if(s.playing) pl.playVideo(); else pl.pauseVideo(); W._lastPollTime=t; }catch(e){}
}
function watchRecv(m){
  var W=DSP.watch;
  if(m.t==='w-load'){ if(W.vid){ W.vid=m.vid; if(active('watch')) renderWatch(); toast(esc(m.name)+' changed the video'); }
    else { W.invite={vid:m.vid,name:m.name,mode:m.mode}; if(active('watch')) renderWatch(); else toast(esc(m.name)+' started a watch party · open Watch Together to join'); } return; }
  if(m.t==='w-state'){ if(W.vid) applyState(m); return; }
  if(m.t==='w-sync?'){ if(W.player&&W.player.getCurrentTime){ DSP.send({t:'w-state',playing:W.player.getPlayerState()===1,time:W.player.getCurrentTime(),playbackRate:W.player.getPlaybackRate?W.player.getPlaybackRate():1}); } return; }
  if(m.t==='w-react'){ floatReact(m.e); return; }
  if(m.t==='w-chat'){ W.chat.push({who:m.name,text:m.text}); paintChat(); if(!active('watch')) toast(esc(m.name)+': '+esc(m.text)); return; }
  if(m.t==='w-np'){ W.mode='np'; W.np={title:m.title,startAt:Date.now()+3500-(Date.now()-m.at>0&&Date.now()-m.at<3000?Date.now()-m.at:0),elapsed:m.elapsed||0,paused:false}; if(active('watch')) renderWatch(); else toast(esc(m.name)+' started a movie night countdown · open Watch Together'); return; }
  if(m.t==='w-np-pause'){ if(W.np){ W.np.paused=true; W.np.elapsed=m.elapsed; if(active('watch')) renderWatch(); toast(esc(m.name)+' paused · pause your player too'); } return; }
}
DSP.react=function(e){ floatReact(e); DSP.send({t:'w-react',e:e}); };
function floatReact(e){ var L=$('reactLayer')||document.querySelector('.np'); if(!L) return; var s=document.createElement('span'); s.className='float-e'; s.textContent=e; s.style.left=(10+Math.random()*75)+'%'; L.appendChild(s); setTimeout(function(){s.remove();},2600); }
DSP.chat=function(){ var i=$('chatIn'); if(!i||!i.value.trim()) return; var t=i.value.trim().slice(0,300); i.value=''; DSP.watch.chat.push({who:'You',text:t}); paintChat(); DSP.send({t:'w-chat',text:t}); };
function paintChat(){ var l=$('chatList'); if(!l) return; var c=DSP.watch.chat.slice(-40); l.innerHTML=c.length?c.map(function(x){return '<div class="msg'+(x.who==='You'?' me':'')+'"><b>'+esc(x.who)+'</b> '+esc(x.text)+'</div>';}).join(''):'<div class="tg-muted">Messages stay for this session only.</div>'; l.scrollTop=l.scrollHeight; }
DSP.npStart=function(){ var t=(($('npTitle')||{}).value||'').trim().slice(0,80); DSP.watch.np={title:t,startAt:Date.now()+3500,elapsed:0,paused:false}; renderWatch(); DSP.send({t:'w-np',title:t,elapsed:0}); };
DSP.npPause=function(){ var np=DSP.watch.np; if(!np) return; np.elapsed=npElapsed(); np.paused=true; renderWatch(); DSP.send({t:'w-np-pause',elapsed:np.elapsed}); };
DSP.npResume=function(){ var np=DSP.watch.np; if(!np) return; np.paused=false; np.startAt=Date.now()+3500; renderWatch(); DSP.send({t:'w-np',title:np.title,elapsed:np.elapsed}); };
function npElapsed(){ var np=DSP.watch.np; if(!np) return 0; if(np.paused) return np.elapsed; return np.elapsed+Math.max(0,(Date.now()-np.startAt)/1000); }
function fmtT(s){ s=Math.floor(s); var h=Math.floor(s/3600),m=Math.floor(s%3600/60),x=s%60; return (h?h+':':'')+String(m).padStart(2,'0')+':'+String(x).padStart(2,'0'); }
function tickNP(){
  clearInterval(DSP._npT);
  DSP._npT=setInterval(function(){ var b=$('npBig'), np=DSP.watch.np; if(!b||!np){ clearInterval(DSP._npT); return; }
    if(np.paused){ b.innerHTML='<span class="tg-muted">Paused at</span> '+fmtT(np.elapsed); return; }
    var left=(np.startAt-Date.now())/1000;
    b.innerHTML = left>0 ? '<span class="count">'+Math.ceil(left)+'</span><div class="tg-muted">Press play when it hits 0'+(np.elapsed?' · start from '+fmtT(np.elapsed):'')+'</div>' : (left>-1.2?'<span class="count">▶ Play</span>':fmtT(npElapsed()));
  },200);
}


/* ---------------- styles ---------------- */
var css=`
.tg-new{font:600 8px 'DM Mono',monospace;background:var(--coral);color:#fff;border-radius:6px;padding:2px 5px;margin-left:4px;vertical-align:2px}
.room-wrap{position:relative;border-radius:18px;overflow:hidden;border:1px solid var(--ls);background:#F6E9D6;box-shadow:0 18px 40px -24px rgba(42,31,24,.45)}
.room-svg{display:block;width:100%;height:auto}
.ro{cursor:pointer;outline:none}.ro>*:not(.ro-tag):not(.ro-dot){transition:transform .25s ease,filter .25s ease}
.ro:hover>*:not(.ro-tag):not(.ro-dot),.ro:focus>*:not(.ro-tag):not(.ro-dot){transform:translateY(-3px);filter:drop-shadow(0 6px 8px rgba(217,81,44,.35))}
.ro-tag{opacity:0;transition:opacity .2s;pointer-events:none}.ro-tag rect{fill:#1F1611;opacity:.88}.ro-tag text{fill:#fff;font:500 12px 'DM Mono',monospace}
.ro:hover .ro-tag,.ro:focus .ro-tag{opacity:1}
.ro-dot{fill:var(--coral);opacity:.9;animation:roPulse 2.2s ease-in-out infinite;transform-box:fill-box;transform-origin:center}
@keyframes roPulse{0%,100%{transform:scale(.8);opacity:.5}50%{transform:scale(1.25);opacity:1}}
.bulb{fill:#FFD98A;animation:bulb 2.4s ease-in-out infinite}@keyframes bulb{0%,100%{opacity:.45}50%{opacity:1}}
.star{animation:bulb 3s ease-in-out infinite}
.av{animation:bob 3.4s ease-in-out infinite;transform-box:fill-box}.av-p{animation-delay:.6s}
@keyframes bob{0%,100%{transform:translateY(0)}50%{transform:translateY(-3px)}}
.heart-float{animation:hf 3s ease-in-out infinite;transform-box:fill-box;transform-origin:center}@keyframes hf{0%,100%{transform:translateY(0) scale(1);opacity:.9}50%{transform:translateY(-8px) scale(1.15);opacity:1}}
.tv-screen{animation:tvg 4s ease-in-out infinite}@keyframes tvg{0%,100%{fill:#2E2B52}50%{fill:#3D3868}}
.room-presence{position:absolute;left:12px;top:12px;background:rgba(255,253,247,.92);border-radius:20px;padding:6px 12px;font:500 11px 'DM Mono',monospace;color:var(--inks);display:flex;align-items:center;gap:7px}
.pdot{width:8px;height:8px;border-radius:50%;background:#bbb}.pdot.on{background:var(--ok);box-shadow:0 0 0 4px rgba(79,121,66,.18)}
.tg-chips,.tg-strip{display:flex;flex-wrap:wrap;gap:8px;margin:14px 0}
.tg-chip{border:1px solid var(--lm);background:var(--paper);border-radius:20px;padding:8px 13px;font:500 12px inherit;color:var(--inks);cursor:pointer;display:inline-flex;align-items:center;gap:6px}
.tg-chip:hover{border-color:var(--coral);color:var(--coral)}
.tg-strip{align-items:center;background:var(--corals);border-radius:14px;padding:10px 12px}.tg-strip-t{font:500 11px 'DM Mono',monospace;color:var(--corald);margin-right:4px}
.tg-card{background:var(--paper);border:1px solid var(--ls);border-radius:16px;padding:18px;margin:14px 0}
.tg-card.invite{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;background:var(--corals);border-color:rgba(217,81,44,.3)}
.tg-eyebrow{font:500 10px 'DM Mono',monospace;letter-spacing:.08em;text-transform:uppercase;color:var(--inkm);margin-bottom:6px}
.tg-row{display:flex;gap:10px;align-items:center;margin-top:12px}.tg-row.wrap{flex-wrap:wrap}.tg-muted{font-size:12px;color:var(--inkm);margin-top:6px}
.tg-muted a{color:var(--coral)}
.tg-input{flex:1;min-width:200px;border:1px solid var(--lm);border-radius:12px;padding:11px 13px;font:inherit;background:#fff}
.starter-q{font-family:'Fraunces',serif;font-size:clamp(20px,3.4vw,26px);line-height:1.3;color:var(--ink)}
.game-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:14px}
.game-card{background:var(--paper);border:1px solid var(--ls);border-radius:18px;padding:20px;display:flex;flex-direction:column;gap:6px}
.game-card h3{font-family:'Fraunces',serif;font-weight:400;font-size:22px}.game-card p{font-size:13px;color:var(--inks);line-height:1.55;flex:1;margin-bottom:8px}
.game-ic{width:44px;height:44px;border-radius:12px;background:var(--corals);color:var(--coral);display:flex;align-items:center;justify-content:center;font-size:22px;margin-bottom:6px}
.tg-h3{font-family:'Fraunces',serif;font-weight:400;font-size:20px;margin:22px 0 8px}
.res-list{border:1px solid var(--ls);border-radius:14px;overflow:hidden}.res-row{display:grid;grid-template-columns:1.2fr 1.4fr .6fr;gap:10px;padding:10px 14px;font-size:13px;border-bottom:1px solid var(--ls);background:var(--paper)}.res-row:last-child{border-bottom:0}
.game-head{display:flex;justify-content:space-between;align-items:flex-start;gap:12px;margin-bottom:8px}
.tg-card.wait,.tg-card.result{text-align:center;display:flex;flex-direction:column;align-items:center;gap:8px;padding:34px 18px}
.tg-card.result .big{font-family:'Fraunces',serif;font-size:56px;color:var(--coral);line-height:1}
.spin{width:30px;height:30px;border:3px solid var(--corals);border-top-color:var(--coral);border-radius:50%;animation:sp 1s linear infinite}@keyframes sp{to{transform:rotate(360deg)}}
.prog{height:6px;background:var(--cdp);border-radius:4px;overflow:hidden;margin:8px 0 2px}.prog span{display:block;height:100%;background:var(--coral);transition:width .4s}
.status{text-align:center;font-size:13px;color:var(--inkm);margin-top:6px}.status .ok{color:var(--ok)}
.tg-banner{position:fixed;left:50%;bottom:20px;transform:translateX(-50%);z-index:9999;background:#1F1611;color:#fff;border-radius:16px;padding:12px 14px;display:flex;gap:10px;align-items:center;box-shadow:0 18px 40px -10px rgba(0,0,0,.45);font-size:13px;max-width:calc(100% - 24px);flex-wrap:wrap}
.tg-tabs{display:flex;gap:8px;flex-wrap:wrap;margin-bottom:4px}.tg-tabs button{border:1px solid var(--lm);background:var(--paper);border-radius:20px;padding:9px 14px;font:inherit;font-size:13px;cursor:pointer;display:inline-flex;gap:6px;align-items:center}
.tg-tabs button.on{background:#1F1611;color:#fff;border-color:#1F1611}
.yt-shell{position:relative;aspect-ratio:16/9;border-radius:16px;overflow:hidden;background:#000;margin:14px 0}.yt-shell iframe,#ytPlayer{position:absolute;inset:0;width:100%;height:100%}
.react-layer{position:absolute;inset:0;pointer-events:none;overflow:hidden}
.np{position:relative;overflow:hidden;text-align:center}.np h3{font-family:'Fraunces',serif;font-weight:400;font-size:24px}
.np-big{font-family:'Fraunces',serif;font-size:44px;margin:10px 0}.np-big .count{font-size:64px;color:var(--coral)}
.np .tg-row{justify-content:center}
.float-e{position:absolute;bottom:8px;font-size:30px;animation:fe 2.6s ease-out forwards}@keyframes fe{to{transform:translateY(-220px) scale(1.4);opacity:0}}
.react-bar{display:flex;gap:8px;justify-content:center;margin:6px 0}.react-bar button{font-size:22px;border:1px solid var(--ls);background:var(--paper);border-radius:50%;width:44px;height:44px;cursor:pointer}
.chat-list{max-height:190px;overflow:auto;display:flex;flex-direction:column;gap:6px;font-size:13px}.msg{background:var(--cdp);border-radius:10px;padding:7px 10px;align-self:flex-start;max-width:85%}.msg.me{background:var(--corals);align-self:flex-end}
@media(max-width:600px){.ro-tag text{font-size:14px}.res-row{grid-template-columns:1fr 1fr;}.res-row .tg-muted{display:none}}
.app-main{min-width:0}#asc-ourroom,#asc-play,#asc-watch{min-width:0;max-width:100%}.decor-tabs{max-width:100%}

.art-room{position:relative;width:100%;aspect-ratio:16/10;overflow:hidden;background:#3a2a20}
.art-room img{position:absolute;display:block;user-select:none;pointer-events:none;-webkit-user-drag:none}
.art-bg{inset:0;width:100%;height:100%;object-fit:cover}
.art-st{height:auto}.st-rug{object-fit:fill}
.st-lights{animation:twinkle 3s ease-in-out infinite}@keyframes twinkle{0%,100%{filter:brightness(1)}50%{filter:brightness(1.18) drop-shadow(0 0 6px rgba(255,210,120,.6))}}
.st-corner{transform-origin:50% 100%;animation:sway 6s ease-in-out infinite}@keyframes sway{0%,100%{transform:rotate(-1deg)}50%{transform:rotate(1deg)}}
.art-ch{width:auto;margin-left:0;translate:-50% 0;transform-origin:50% 100%;animation:bobart 3.4s ease-in-out infinite;filter:drop-shadow(0 6px 6px rgba(60,30,20,.25))}.art-ch.partner{animation-delay:.7s}.art-ch.away{animation:breathe 4s ease-in-out infinite}
@keyframes bobart{0%,100%{transform:translateY(0)}50%{transform:translateY(-1.5%)}}@keyframes breathe{0%,100%{transform:scale(1,1)}50%{transform:scale(1.015,.985)}}
.hs{position:absolute;background:transparent;border:0;border-radius:14px;cursor:pointer;padding:0;transition:background .2s,box-shadow .2s}
.hs:hover,.hs:focus-visible{background:rgba(255,236,200,.12);box-shadow:inset 0 0 0 2px rgba(255,240,215,.7);outline:none}
.hs-tag{position:absolute;left:50%;bottom:6px;transform:translateX(-50%);white-space:nowrap;background:rgba(31,22,17,.85);color:#fff;font:500 11px 'DM Mono',monospace;padding:5px 9px;border-radius:12px;opacity:0;transition:opacity .2s;pointer-events:none}
.hs:hover .hs-tag,.hs:focus-visible .hs-tag{opacity:1}
.hs-dot{position:absolute;right:10%;top:10%;width:10px;height:10px;border-radius:50%;background:#FFD98A;box-shadow:0 0 0 4px rgba(255,217,138,.3);animation:roPulse 2.2s ease-in-out infinite}
@media(hover:none){.hs-tag{opacity:.92;font-size:9px;padding:3px 6px;bottom:4px}}
.room-top{display:flex;justify-content:space-between;align-items:flex-end;gap:12px;flex-wrap:wrap;margin-bottom:6px}
.eye{animation:blink 4.5s infinite;transform-box:fill-box;transform-origin:center}@keyframes blink{0%,93%,100%{transform:scaleY(1)}95%{transform:scaleY(.1)}}
.av-p .eye{animation-delay:1.3s}
.tail{transform-box:view-box;animation:swish 2.6s ease-in-out infinite}@keyframes swish{0%,100%{transform:rotate(0)}50%{transform:rotate(14deg)}}
.av-p .tail{animation-delay:.8s;animation-direction:reverse}
.zz{animation:zz 2.4s ease-in-out infinite}@keyframes zz{0%{opacity:0;transform:translateY(4px)}50%{opacity:1}100%{opacity:0;transform:translateY(-8px)}}
.av.away{opacity:.75}
.flag{transform-box:view-box;animation:flag 3s ease-in-out infinite}@keyframes flag{0%,100%{transform:rotate(-3deg)}50%{transform:rotate(3deg)}}
.lantern{transform-box:view-box;animation:flag 4s ease-in-out infinite}
.sun{animation:bulb 4s ease-in-out infinite}.cloud{animation:cloud 9s ease-in-out infinite}.cloud.c2{animation-duration:12s}@keyframes cloud{0%,100%{transform:translateX(0)}50%{transform:translateX(18px)}}
.rain line{animation:rain .9s linear infinite}@keyframes rain{0%{transform:translateY(-30px);opacity:0}20%{opacity:1}100%{transform:translateY(70px);opacity:0}}
.snow circle{animation:snow 4s linear infinite}@keyframes snow{0%{transform:translateY(-10px)}100%{transform:translateY(115px)}}
.flame{transform-box:view-box;animation:flame .9s ease-in-out infinite alternate}@keyframes flame{from{transform:scale(1,1)}to{transform:scale(.85,1.12)}}
.fish{animation:fish 3s ease-in-out infinite}@keyframes fish{0%,100%{transform:translateX(-6px)}50%{transform:translateX(6px)}}
.bub{animation:rain 2.4s linear infinite}
.note{animation:zz 2.2s ease-in-out infinite}.note.n2{animation-delay:1.1s}
.toy{transform-box:view-box;animation:flag 2s ease-in-out infinite}
.tg-card.decor{margin-top:12px}.decor-head{display:flex;justify-content:space-between;align-items:center;gap:10px}
.decor-tabs{display:flex;gap:6px;overflow-x:auto;padding:10px 0 4px;scrollbar-width:none}.decor-tabs button{flex:none;border:1px solid var(--lm);background:#fff;border-radius:18px;padding:7px 12px;font:inherit;font-size:13px;cursor:pointer}
.decor-tabs button.on{background:#1F1611;color:#fff;border-color:#1F1611}
.decor-opts{display:grid;grid-template-columns:repeat(auto-fill,minmax(130px,1fr));gap:8px;margin:10px 0 4px}
.decor-opt{border:1.5px solid var(--ls);background:#fff;border-radius:12px;padding:12px 10px;font:inherit;font-size:13px;cursor:pointer;text-align:left;display:flex;flex-direction:column;gap:2px}
.decor-opt.on{border-color:var(--coral);background:var(--corals)}.decor-opt.locked{opacity:.6}.decor-opt small{font-size:10px;color:var(--inkm);font-family:'DM Mono',monospace}
.sbar{display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin:6px 0 10px}.sbar>span{display:inline-flex;align-items:center;gap:7px;font-size:14px}
.sbar i{width:12px;height:12px;border-radius:50%;background:var(--c);display:inline-block}.sbar b{font-family:'Fraunces',serif;font-weight:400;font-size:22px}
.gline{text-align:center;margin:4px 0 12px;font-size:14px}.turn{display:inline-block;padding:6px 14px;border-radius:20px;background:var(--cdp)}.turn.me{background:var(--coral);color:#fff;animation:pulse 1.8s ease-in-out infinite}
@keyframes pulse{0%,100%{box-shadow:0 0 0 0 rgba(217,81,44,.35)}50%{box-shadow:0 0 0 8px rgba(217,81,44,0)}}
.disc-i{display:inline-block;width:12px;height:12px;border-radius:50%;vertical-align:-1px}
.mem-grid{display:grid;grid-template-columns:repeat(4,1fr);gap:10px;max-width:440px;margin:0 auto}
.mem-card{aspect-ratio:1;border:0;border-radius:14px;position:relative;cursor:pointer;perspective:600px;background:transparent;padding:0}
.mem-card span{position:absolute;inset:0;border-radius:14px;display:flex;align-items:center;justify-content:center;backface-visibility:hidden;transition:transform .35s}
.mem-card .back{background:var(--coral);color:#fff;font-size:22px;box-shadow:inset 0 0 0 4px rgba(255,255,255,.25)}
.mem-card .face{background:#fff;font-size:clamp(26px,7vw,40px);transform:rotateY(180deg);border:2px solid var(--ls)}
.mem-card.up .back{transform:rotateY(180deg)}.mem-card.up .face{transform:rotateY(0)}
.mem-card.got .face{border-color:var(--c);box-shadow:inset 0 0 0 3px var(--c)}.mem-card[disabled]{cursor:default}
.mem-card:not([disabled]):hover .back{filter:brightness(1.08)}
.c4{display:grid;grid-template-columns:repeat(7,1fr);gap:4px;max-width:460px;margin:0 auto;background:#3E4E78;padding:8px;border-radius:16px}
.c4-col{border:0;background:transparent;display:grid;grid-template-rows:repeat(6,1fr);gap:4px;padding:0;cursor:pointer;border-radius:10px}
.c4-col:not([disabled]):hover{background:rgba(255,255,255,.12)}.c4-col[disabled]{cursor:default}
.c4-cell{aspect-ratio:1;border-radius:50%;background:#F8F1E4;position:relative;overflow:hidden}
.disc{position:absolute;inset:3px;border-radius:50%;box-shadow:inset 0 -3px 0 rgba(0,0,0,.18)}.disc.drop{animation:drop .35s cubic-bezier(.5,0,.75,1)}
@keyframes drop{from{transform:translateY(calc(-110% * (var(--r) + 1) - 20px))}to{transform:translateY(0)}}
.disc.win{animation:winp 1s ease-in-out infinite}@keyframes winp{50%{transform:scale(.8)}}
.dots-svg{display:block;width:100%;max-width:400px;margin:0 auto;touch-action:manipulation}
.dl .hit{stroke:transparent;stroke-width:22}.dl .vis{stroke:#E3D6C2;stroke-width:5;stroke-linecap:round}.dl.on .vis{stroke:#1F1611}.dl .vis.last{stroke:var(--coral)}
.dl.can{cursor:pointer}.dl.can:hover .vis{stroke:var(--coral);opacity:.6}
.rx-pad{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8px;width:100%;min-height:260px;border:0;border-radius:22px;font-family:'Fraunces',serif;font-size:clamp(26px,6vw,40px);color:#fff;cursor:pointer;user-select:none;touch-action:manipulation;transition:background .1s}
.rx-pad small{font:500 13px 'DM Mono',monospace;opacity:.9}.rx-pad.idle{background:#7A6856}.rx-pad.wait{background:#C8902E}.rx-pad.go{background:#3F9A4B}.rx-pad.early{background:#B23A1D}.rx-pad.won{background:#D9512C}.rx-pad.lost{background:#4A3B2E}
.dg-wrap{background:#fff;border:1.5px solid var(--ls);border-radius:16px;overflow:hidden;max-width:600px;margin:0 auto}
#dgCanvas{display:block;width:100%;height:auto;aspect-ratio:600/440;touch-action:none}#dgCanvas.can-draw{cursor:crosshair}
.dg-tools{justify-content:center}.dg-col{width:30px;height:30px;border-radius:50%;border:3px solid #fff;box-shadow:0 0 0 1px var(--lm);cursor:pointer}.dg-col.on{box-shadow:0 0 0 3px var(--coral)}
.word{font-family:'Fraunces',serif;font-size:18px;text-transform:capitalize}
.dg-guesses{display:flex;flex-wrap:wrap;gap:6px;justify-content:center;margin-top:10px}.dg-guesses span{background:var(--cdp);border-radius:12px;padding:5px 10px;font-size:13px}.dg-guesses span.me{background:var(--corals)}
.big-e{font-size:46px}

.ttt{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;max-width:330px;margin:0 auto}
.ttt-c{aspect-ratio:1;border:0;border-radius:16px;background:var(--paper);box-shadow:inset 0 0 0 1.5px var(--ls);font-size:clamp(40px,12vw,64px);cursor:pointer;line-height:1}
.ttt-c:not([disabled]):hover{box-shadow:inset 0 0 0 2px var(--coral)}.ttt-c[disabled]{cursor:default}.ttt-c.win{background:var(--corals);animation:winp 1s ease-in-out infinite}
.rps-row{display:grid;grid-template-columns:repeat(3,1fr);gap:10px;max-width:460px;margin:10px auto}
.rps-b{border:1.5px solid var(--ls);background:var(--paper);border-radius:18px;padding:16px 8px;font:inherit;font-size:13px;text-transform:capitalize;cursor:pointer;display:flex;flex-direction:column;align-items:center;gap:6px}
.rps-b span{font-size:44px}.rps-b.on{border-color:var(--coral);background:var(--corals)}.rps-b:not([disabled]):hover{border-color:var(--coral);transform:translateY(-2px)}
.rps-rev{display:flex;justify-content:center;align-items:center;gap:26px;text-align:center;margin:14px 0}.rps-big{font-size:72px;display:inline-block;animation:pop .4s ease}.vs{font-family:'Fraunces',serif;color:var(--inkm)}
@keyframes pop{from{transform:scale(.3)}to{transform:scale(1)}}
.sea-wrap{display:grid;grid-template-columns:1fr 1fr;gap:16px}.sea-grid{display:grid;grid-template-columns:repeat(6,1fr);gap:4px;background:#BFDCEB;padding:6px;border-radius:14px}
.sea-grid.own{background:#D7E8F0}.sea-c{aspect-ratio:1;border:0;border-radius:7px;background:#E8F4FA;display:flex;align-items:center;justify-content:center;font-size:clamp(12px,3.4vw,18px);padding:0;cursor:pointer}
.sea-c[disabled],span.sea-c{cursor:default}button.sea-c:not([disabled]):hover{background:#fff;box-shadow:inset 0 0 0 2px var(--coral)}
.sea-c.ship{background:#8D97A6}.sea-c.hit{background:#F6C9B8}.sea-c.ship.hit{background:#D9512C}.sea-c.miss{color:#5B7A90}.sea-c.pend{background:#FFF2C9}
.wr-balloons{text-align:center;font-size:26px;letter-spacing:2px}.wr-b{display:inline-block;animation:bob 2.4s ease-in-out infinite}.wr-b.pop{opacity:.15;filter:grayscale(1);animation:none}
.wr-word{display:flex;justify-content:center;gap:8px;margin:16px 0;flex-wrap:wrap}.wr-l{width:clamp(30px,8vw,42px);height:clamp(40px,10vw,52px);border-bottom:3px solid var(--ink);font-family:'Fraunces',serif;font-size:clamp(24px,6vw,32px);display:flex;align-items:flex-end;justify-content:center}
.wr-keys{display:grid;grid-template-columns:repeat(9,1fr);gap:5px;max-width:520px;margin:0 auto}.wr-k{border:1px solid var(--lm);background:#fff;border-radius:9px;padding:10px 0;font:600 14px inherit;cursor:pointer}
.wr-k.ok{background:var(--oks);border-color:var(--sage);color:var(--ok)}.wr-k.no{background:var(--cdp);color:var(--inkm);text-decoration:line-through}.wr-k[disabled]{cursor:default}
.tug-field{display:flex;align-items:center;gap:10px;margin:14px 0 16px}.tug-end{font:500 12px 'DM Mono',monospace;color:var(--inkm);width:56px;text-align:center}.tug-end.me{color:var(--coral)}
.tug-track{flex:1;height:46px;position:relative;background:linear-gradient(90deg,var(--corals),#fff 50%,var(--oks));border-radius:24px;overflow:hidden}
.tug-mid{position:absolute;left:50%;top:0;bottom:0;width:2px;background:var(--lm)}
.tug-rope{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;transition:transform .12s ease-out}.tug-rope:before{content:'';position:absolute;left:-60%;right:-60%;top:50%;height:6px;margin-top:-3px;background:repeating-linear-gradient(90deg,#B98A5E 0 10px,#8C6343 10px 20px);border-radius:3px}
.knot{position:relative;font-size:24px}.tug-cd{font-size:64px}
.sl-board{display:grid;grid-template-columns:repeat(6,1fr);gap:4px;max-width:480px;margin:0 auto 12px}
.sl-c{position:relative;aspect-ratio:1;border-radius:10px;background:var(--paper);border:1px solid var(--ls);padding:4px;font-size:11px}
.sl-c:nth-child(odd){background:#F3E7D3}.sl-c.goal{background:var(--corals)}.sl-c .n{color:var(--inkm);font:500 10px 'DM Mono',monospace}
.sl-c .sl{position:absolute;right:3px;bottom:3px;font-style:normal;font-size:10px}.sl-c .sl.up{color:var(--ok)}.sl-c .sl.dn{color:var(--corald)}
.tok{position:absolute;left:50%;top:50%;width:42%;height:42%;margin:-21% 0 0 -30%;border-radius:50%;box-shadow:0 2px 0 rgba(0,0,0,.2),0 0 0 2px #fff;transition:all .3s}.tok.t2{margin-left:-8%}
.dice-btn .die{font-size:26px;line-height:1}
@media(max-width:600px){.sea-wrap{grid-template-columns:1fr}.wr-keys{grid-template-columns:repeat(7,1fr)}}

.mode-sw{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin:0 0 16px;background:var(--cdp);padding:5px;border-radius:16px;max-width:520px}
.mode-sw button{border:0;background:transparent;border-radius:12px;padding:10px;font:inherit;font-size:14px;cursor:pointer;display:flex;flex-direction:column;align-items:center;gap:2px;color:var(--inks)}
.mode-sw button small{font-size:11px;color:var(--inkm)}.mode-sw button.on{background:#fff;color:var(--ink);box-shadow:0 2px 8px rgba(42,31,24,.12)}
.tg-card.cover{text-align:center;display:flex;flex-direction:column;align-items:center;gap:10px;padding:40px 18px}.cover-t{font-family:'Fraunces',serif;font-size:24px}
.split{display:flex;flex-direction:column;gap:10px}.rx-pad.half{min-height:200px}.rx-pad.flip{transform:rotate(180deg)}.tug-field.mid{margin:4px 0}
.mm-prompt{text-align:center;font-family:'Fraunces',serif;font-size:clamp(18px,3.4vw,24px);margin:8px 0 12px}.mm-in{max-width:460px;margin:0 auto}
.mm-heads{display:grid;grid-template-columns:28px 1fr 24px 1fr;max-width:460px;margin:16px auto 4px;font:500 11px 'DM Mono',monospace;text-transform:uppercase}.mm-heads span:first-child{grid-column:2}.mm-heads span:last-child{grid-column:4}
.mm-hist{max-width:460px;margin:0 auto;display:flex;flex-direction:column;gap:6px}.mm-row{display:grid;grid-template-columns:28px 1fr 24px 1fr;align-items:center;background:var(--paper);border:1px solid var(--ls);border-radius:12px;padding:8px 10px}
.mm-row b{font-family:'Fraunces',serif;font-weight:400;font-size:18px;color:var(--c)}.mm-x{text-align:center;color:var(--inkm)}
.ec-clues{display:flex;flex-direction:column;gap:6px;align-items:center;min-height:70px;background:var(--paper);border:1px solid var(--ls);border-radius:16px;padding:14px;margin:8px 0;font-size:34px}
.ec-big{text-align:center;font-size:clamp(40px,10vw,64px);background:var(--paper);border-radius:18px;padding:24px;margin:10px 0}
.ec-guesses{display:flex;flex-wrap:wrap;gap:6px}.ec-g{border:1px solid var(--lm);background:#fff;border-radius:12px;padding:7px 11px;font:inherit;font-size:13px;cursor:pointer}.ec-g span{color:var(--ok);margin-left:4px}.ec-g:hover{border-color:var(--ok);background:var(--oks)}
.gm-grid{display:grid;grid-template-columns:repeat(6,1fr);gap:6px;max-width:560px;margin:10px auto}
.gm-c{border:1px solid var(--ls);background:#fff;border-radius:12px;padding:8px 2px;font:inherit;font-size:10px;cursor:pointer;display:flex;flex-direction:column;align-items:center;gap:2px;color:var(--inks)}
.gm-c span{font-size:26px}.gm-c:not([disabled]):hover{border-color:var(--coral)}.gm-c.no{opacity:.3}.gm-c[disabled]{cursor:default}
.gm-logs{display:flex;flex-wrap:wrap;gap:6px;justify-content:center;margin:8px 0}.gm-log{background:var(--cdp);border-radius:10px;padding:5px 9px;font-size:13px}
.gm-qas{display:flex;flex-direction:column;gap:5px;max-width:520px;margin:8px auto}.gm-qa{display:flex;justify-content:space-between;gap:10px;background:var(--paper);border:1px solid var(--ls);border-radius:10px;padding:7px 11px;font-size:13px}.gm-qa b{color:var(--coral)}
@media(max-width:600px){.gm-grid{grid-template-columns:repeat(4,1fr)}.rx-pad.half{min-height:170px}}
@media(max-width:600px){.mem-grid{gap:7px}.rx-pad{min-height:220px}.game-head .btn{padding:8px 12px}}
`;
var st=document.createElement('style'); st.id='together-css'; st.textContent=css; document.head.appendChild(st);

/* ---------------- boot ---------------- */
function boot(){ addScaffold(); wrapGlobals(); if(me()) DSP.init(); }
if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',boot); else boot();
})();
