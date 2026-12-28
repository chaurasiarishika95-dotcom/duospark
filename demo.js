/* DuoSpark demo mode, for test links only.
 * Open a preview link with ?demo to use the app with a sample couple and no login.
 * Everything stays in this browser tab: nothing is read from or saved to the database.
 * index.html only loads this file on test links, and the check below blocks it on the live address too.
 */
(function(){
'use strict';
if(!dsIsTestSite())return;
var TYPES={'newly-dating':['Newly dating','Jaipur','Rajasthan','Jaipur','Rajasthan'],'long-distance':['Long-distance','Mumbai','Maharashtra','Bengaluru','Karnataka'],'engaged':['Engaged but apart','Delhi','Delhi','Hyderabad','Telangana'],'living-together':['Living together','Pune','Maharashtra','Pune','Maharashtra']};
var letters=[];
function clone(x){return JSON.parse(JSON.stringify(x));}
function offline(){
  window.saveRemoteUser=async function(u){APP_DATA.users[u.id]=clone(u);};
  window.persistCoupleLatest=async function(id,fn){var c=clone(APP_DATA.couples[id]);await fn(c);c.letters=letters;APP_DATA.couples[id]=c;return c;};
  window.startSharedPolling=function(){};window.syncSharedState=async function(){return false;};window.maybeRefreshAiDeck=async function(){};
  window.setupVideoChannel=async function(){return null;};
  window.duoSparkApiFetch=async function(){throw new Error('Gemini needs a real login, so it is off in the demo.');};
  window.signOut=function(){location.href=location.pathname;};
  window.requestAccountDeletion=function(){showToast('This is a demo, so there is no account to delete.');};
  window.DS_SUPABASE={auth:{getSession:async function(){return{data:{session:null}};},getUser:async function(){return{data:{user:null}};},signOut:async function(){return{};},onAuthStateChange:function(){}},
    rpc:async function(n,a){var u=curUser(),p=partnerOf(u);
      if(n==='send_my_letter'){letters.push({id:'l'+Date.now(),fromId:u.id,fromName:u.name,text:a.p_text,trigger:a.p_trigger,unlocked:a.p_trigger==='open-now',createdAt:new Date().toISOString(),get canUnlock(){return SESSION.currentUserId!==this.fromId;}});return{data:true};}
      if(n==='unlock_my_letter'){letters.forEach(function(l){if(l.id===a.p_letter_id)l.unlocked=true;});return{data:true};}
      if(n==='list_my_letters')return{data:letters};return{data:null};},
    channel:function(){var c={on:function(){return c;},subscribe:function(){return c;},send:function(){},track:function(){},unsubscribe:function(){}};return c;},removeChannel:function(){}};
  if(window.DSP)DSP.testBus={postMessage:function(){}};
}
function couple(type){
  var t=TYPES[type],sp={interests:['Cooking together','Movies & shows','Crafts & DIY','Deep conversations'],languages:['English','Hindi'],budget:'mid',diet:'veg',duration:'6m-2y',freeTime:'weekends',loveLang:'time',missing:'novelty'};
  letters=[];
  APP_DATA={users:{d1:{id:'d1',name:'Riya',email:'riya@demo.test',age:27,city:t[1],state:t[2],country:'India',mode:type,partnerId:'d2',partnerName:'Arjun',partnerCity:t[3],coupleId:'dc',phone:'',whatsapp:'',sparkProfile:sp},
    d2:{id:'d2',name:'Arjun',email:'arjun@demo.test',age:28,city:t[3],state:t[4],country:'India',mode:type,partnerId:'d1',partnerName:'Riya',partnerCity:t[1],coupleId:'dc',phone:'',whatsapp:'',sparkProfile:clone(sp)}},
    couples:{dc:{id:'dc',member1:'d1',member2:'d2',status:'connected',matchedDates:[],completedDates:[],savedDates:[],sparkAnswers:[],letters:letters,aiExtras:{},gameResults:[]}},invites:{}};
  SESSION.currentUserId='d1';
}
function bar(type){
  var el=document.createElement('div');el.id='ds-demo';
  el.innerHTML='<b>Demo</b><select aria-label="Couple type">'+Object.keys(TYPES).map(function(k){return '<option value="'+k+'" '+(k===type?'selected':'')+'>'+TYPES[k][0]+'</option>';}).join('')+'</select><button type="button">View as Arjun</button>';
  var st=document.createElement('style');st.textContent='#ds-demo{position:fixed;left:8px;right:8px;bottom:8px;margin:auto;width:max-content;max-width:calc(100vw - 16px);box-sizing:border-box;z-index:998;display:flex;align-items:center;gap:8px;background:#1F1611;color:#FAF6EC;border-radius:12px;padding:7px 9px 7px 12px;font:13px Geist,sans-serif;box-shadow:0 8px 24px rgba(0,0,0,.25)}#ds-demo select,#ds-demo button{font:inherit;color:#1F1611;background:#FAF6EC;border:0;border-radius:8px;padding:8px 9px;min-width:0}#ds-demo button{white-space:nowrap}.app-main{padding-bottom:84px!important}';
  document.head.appendChild(st);document.body.appendChild(el);
  var sel=el.querySelector('select'),b=el.querySelector('button');
  sel.onchange=function(){couple(sel.value);b.textContent='View as Arjun';enterApp();};
  b.onclick=function(){var first=SESSION.currentUserId==='d1',a=document.querySelector('.ascreen.active'),s=a?a.id.replace('asc-',''):'home';SESSION.currentUserId=first?'d2':'d1';b.textContent=first?'View as Riya':'View as Arjun';renderApp();if(['detail','complete','memdetail'].indexOf(s)<0)goScreen(s);};
}
window.DSDemo={start:function(){offline();couple('living-together');bar('living-together');enterApp();showToast('Demo couple loaded. Nothing you do here is saved.');}};
})();
