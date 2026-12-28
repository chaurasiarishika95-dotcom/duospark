/* DuoSpark shared savings goals ("Goa trip, ₹50,000").
 * Couples note what they have put aside. DuoSpark never holds, moves or connects to money.
 * Data: couple_data.experienceHub.savings[] {id,name,icon,cur,target,date,base,log[{id,uid,amt,at}],doneAt}
 */
(function(){
'use strict';
var SV=window.DSSavings={form:false,openId:null,edit:null};
var IDEAS=[['Trip','ti-plane',50000],['Wedding','ti-diamond',300000],['Our home','ti-home',100000],['Next visit','ti-train',10000],['Special gift','ti-gift',5000],['Rainy day','ti-umbrella',25000]];
var CUR=[['INR','₹ Rupee'],['USD','$ US dollar'],['GBP','£ Pound'],['EUR','€ Euro'],['AED','AED Dirham'],['SGD','S$ Singapore'],['CAD','C$ Canadian'],['AUD','A$ Australian']];
var HOME={'India':'INR','United States':'USD','United Kingdom':'GBP','United Arab Emirates':'AED','Singapore':'SGD','Canada':'CAD','Australia':'AUD','Germany':'EUR','France':'EUR'};
function $(i){return document.getElementById(i);}
function sid(x){return String(x).replace(/\W/g,'');}
function nid(){return 's'+Date.now().toString(36)+Math.random().toString(36).slice(2,6);}
function me(){return curUser();}
function list(){var c=me()&&coupleOf(me()),l=c&&c.experienceHub&&c.experienceHub.savings;return Array.isArray(l)?l:[];}
function save(fn,msg){return CoupleLife.write(function(x){x.savings=Array.isArray(x.savings)?x.savings:[];fn(x.savings,x);},true).then(function(ok){if(ok){CoupleLife.refresh();if(msg)showToast(typeof msg==='function'?msg():msg);}return ok;});}
function find(l,id){return l.find(function(g){return sid(g.id)===id;});}
function total(g){return Math.max(0,Math.round(((g.base||0)+(g.log||[]).reduce(function(a,x){return a+Number(x.amt||0);},0))*100)/100);}
function money(n,c){try{return new Intl.NumberFormat(c==='INR'?'en-IN':'en',{style:'currency',currency:c||'INR',maximumFractionDigits:n%1?2:0,minimumFractionDigits:0}).format(n);}catch(e){return (c||'')+' '+n;}}
function num(v){var n=parseFloat(String(v||'').replace(/[,\s₹$£€]/g,''));return isFinite(n)?Math.round(n*100)/100:NaN;}
function icon(g){return /^ti-[a-z-]+$/.test(g.icon||'')?g.icon:'ti-pig-money';}
function who(uid){var u=me(),p=partnerOf(u);return uid===u.id?'You':p&&p.id===uid?p.name:'';}
function btn(t,js,c){return '<button class="btn '+(c||'btn-paper')+'" onclick="'+js+'">'+t+'</button>';}
function quick(g){var t=g.target,s=g.cur==='INR'?[100,500,1000,2000,5000,10000]:[5,10,20,50,100,200,500],l=s.filter(function(x){return x<=Math.max(t/4,s[0]);});return l.slice(-3);}
function pace(g){
  var rem=g.target-total(g);if(rem<=0||!g.date)return '';
  var d=Math.ceil((new Date(g.date+'T23:59:59')-Date.now())/86400000),on=new Date(g.date+'T00:00:00').toLocaleDateString('en-IN',{day:'numeric',month:'short',year:'numeric'});
  if(d<=0)return 'Your date was '+on+'. Move it whenever you like.';
  if(d<=31)return money(rem,g.cur)+' to go in '+d+(d===1?' day':' days');
  var m=Math.ceil(rem/(d/30.44)),r=g.cur==='INR'?10:1;m=Math.ceil(m/r)*r;
  return 'About '+money(m,g.cur)+' a month between you gets you there by '+on;
}
function steps(a,b,t){return [25,50,75].filter(function(x){return a<t*x/100&&b>=t*x/100;}).pop();}
SV.add=function(id,amount,out){
  var i=$('sv-'+id),n=amount||num(i&&i.value);if(!(n>0))return showToast('Enter an amount');if(n>1e9)return showToast('That amount looks too large');
  var msg='';if(i)i.value='';
  return save(function(l){var g=find(l,id);if(!g)return;var a=total(g);if(out)n=Math.min(n,a);if(!n)return;g.log=g.log||[];g.log.push({id:nid(),uid:me().id,amt:out?-n:n,at:new Date().toISOString()});while(g.log.length>200)g.base=(g.base||0)+Number(g.log.shift().amt||0);
    var b=total(g),s=steps(a,b,g.target);if(b>=g.target&&a<g.target){g.doneAt=new Date().toISOString();msg='You did it! '+money(g.target,g.cur)+' saved for '+g.name+'.';}else{if(b<g.target)delete g.doneAt;msg=out?money(n,g.cur)+' taken out':s?s+'% of the way to '+g.name+'!':money(n,g.cur)+' added';}
  },function(){return msg;});
};
SV.undo=function(id,eid){save(function(l){var g=find(l,id);if(g)g.log=(g.log||[]).filter(function(x){return sid(x.id)!==eid;});if(g&&total(g)<g.target)delete g.doneAt;},'Entry removed');};
SV.toggle=function(id){SV.openId=SV.openId===id?null:id;CoupleLife.refresh();};
SV.drop=function(id){var g=find(list(),id);if(!g||!confirm('Delete "'+g.name+'" and its history?'))return;save(function(l){l.splice(l.indexOf(find(l,id)),1);},'Goal deleted');};
SV.start=function(n){var i=IDEAS[n]||['','ti-pig-money',''];SV.form={name:n===0?'':i[0],icon:i[1],target:'',cur:HOME[me().country||me().phoneCountry]||'INR',hint:i[2],date:''};CoupleLife.refresh();var e=$('sv-name');if(e)e.focus();};
SV.change=function(id){var g=find(list(),id);if(!g)return;SV.form={id:id,name:g.name,icon:icon(g),target:g.target,cur:g.cur,date:g.date||''};CoupleLife.refresh();};
SV.cancel=function(){SV.form=false;CoupleLife.refresh();};
SV.saveGoal=function(){
  var f=SV.form,name=$('sv-name').value.trim().slice(0,60),t=num($('sv-target').value),d=$('sv-date').value,cur=$('sv-cur').value;
  if(!name)return showToast('What are you saving for?');if(!(t>0)||t>1e10)return showToast('Enter how much you need');
  save(function(l){var g=f.id&&find(l,f.id);if(!g){g={id:nid(),log:[],base:0,by:me().id,createdAt:new Date().toISOString(),icon:f.icon};l.push(g);}g.name=name;g.target=t;g.cur=cur;g.date=d||'';if(total(g)>=t)g.doneAt=g.doneAt||new Date().toISOString();else delete g.doneAt;SV.form=false;},f.id?'Goal updated':'Goal added. You can both add to it.');
};
SV.toBucket=function(id){var g=find(list(),id);if(!g)return;save(function(l,x){x.bucketList=x.bucketList||[];if(!x.bucketList.some(function(b){return b.title===g.name;}))x.bucketList.push({id:nid(),title:g.name,category:/trip|visit/i.test(g.name)||g.icon==='ti-plane'?'Travel':'Other',done:false,addedBy:me().id,createdAt:new Date().toISOString()});},'On your bucket list');};
function form(){
  var f=SV.form;return '<section class="cl-card"><h2>'+(f.id?'Change goal':'New savings goal')+'</h2><div class="pe-grid"><label class="pe-f"><span>What for?</span><input id="sv-name" maxlength="60" value="'+he(f.name)+'" placeholder="Goa trip"></label><label class="pe-f"><span>How much?</span><input id="sv-target" inputmode="decimal" value="'+he(f.target)+'" placeholder="'+he(f.hint?Number(f.hint).toLocaleString('en-IN'):'50,000')+'"></label><label class="pe-f"><span>Currency</span><select id="sv-cur">'+CUR.map(function(c){return '<option value="'+c[0]+'" '+(c[0]===f.cur?'selected':'')+'>'+c[1]+'</option>';}).join('')+'</select></label><label class="pe-f"><span>By when? (optional)</span><input id="sv-date" type="date" value="'+he(f.date)+'"></label></div><div class="ev-acts">'+btn(f.id?'Save':'Start saving','DSSavings.saveGoal()','btn-coral')+btn('Cancel','DSSavings.cancel()')+'</div></section>';
}
function goal(g){
  var id=sid(g.id),t=total(g),pc=Math.min(100,Math.floor(t/g.target*100)),hit=t>=g.target,open=SV.openId===id,p=pace(g),log=(g.log||[]).slice().reverse();
  return '<section class="cl-card sv-goal '+(hit?'hit':'')+'"><div class="sv-top"><i class="ti '+icon(g)+'"></i><div><h2>'+he(g.name)+'</h2><p><b>'+money(t,g.cur)+'</b> of '+money(g.target,g.cur)+'</p></div><strong>'+pc+'%</strong></div><div class="sv-bar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="'+pc+'" aria-label="'+he(g.name)+'"><span style="width:'+pc+'%"></span></div>'+
  (hit?'<p>You saved it together. Time to enjoy it.</p><div class="ev-acts">'+btn('Put it on our bucket list','DSSavings.toBucket(\''+id+'\')','btn-coral')+'</div>':(p?'<p>'+p+'</p>':'')+'<div class="sv-add"><input id="sv-'+id+'" inputmode="decimal" placeholder="Amount" aria-label="Amount to add to '+he(g.name)+'" onkeydown="if(event.key===\'Enter\')DSSavings.add(\''+id+'\')">'+btn('Add','DSSavings.add(\''+id+'\')','btn-coral')+'</div><div class="ev-chips">'+quick(g).map(function(q){return '<button class="chip" onclick="DSSavings.add(\''+id+'\','+q+')">+ '+money(q,g.cur)+'</button>';}).join('')+'</div>')+
  '<button class="sv-more" aria-expanded="'+open+'" onclick="DSSavings.toggle(\''+id+'\')">'+(open?'Hide details':'History and options')+'</button>'+
  (open?'<div class="sv-log">'+(log.length?log.slice(0,20).map(function(x){return '<div><span>'+he(who(x.uid))+(x.amt<0?' took out ':' added ')+'<b>'+money(Math.abs(x.amt),g.cur)+'</b></span><small>'+new Date(x.at).toLocaleDateString('en-IN',{day:'numeric',month:'short'})+'</small><button aria-label="Remove this entry" onclick="DSSavings.undo(\''+id+'\',\''+sid(x.id)+'\')">×</button></div>';}).join(''):'<p>Nothing added yet.</p>')+'<div class="ev-acts">'+(hit?'':btn('Take out this amount','DSSavings.add(\''+id+'\',0,true)'))+btn('Change goal','DSSavings.change(\''+id+'\')')+btn('Delete','DSSavings.drop(\''+id+'\')')+'</div></div>':'')+'</section>';
}
SV.render=function(){
  var l=list();if(SV.form)return form();
  var start='<section class="cl-card"><h2>'+(l.length?'Save for something else':'What are you two saving for?')+'</h2><p>Set an amount, then note what each of you puts aside. You both see it grow.</p><div class="ev-vibes">'+IDEAS.map(function(i,n){return '<button onclick="DSSavings.start('+n+')"><i class="ti '+i[1]+'"></i><b>'+i[0]+'</b></button>';}).join('')+'</div><div class="ev-acts">'+btn('Something else','DSSavings.start(-1)')+'</div></section>';
  return l.map(goal).join('')+start+'<small class="cl-privacy-note">This is a shared tracker. DuoSpark never holds your money or connects to your bank, so keep the real savings wherever you like.</small>';
};
SV.first=function(){return list().find(function(g){return total(g)<g.target;});};
var home=window.renderHome;
window.renderHome=function(){home.apply(this,arguments);var g=me()&&SV.first(),row=document.querySelector('#asc-home .stats-row');if(!g||!row)return;var box=document.querySelector('#asc-home .ev-home');if(!box){box=document.createElement('div');box.className='ev-home';row.insertAdjacentElement('afterend',box);}box.insertAdjacentHTML('beforeend','<button onclick="CoupleLife.tab=\'savings\';goScreen(\'life\')"><i class="ti '+icon(g)+'"></i><span><b>'+he(g.name)+'</b><small>'+money(total(g),g.cur)+' of '+money(g.target,g.cur)+'</small></span></button>');};
var st=document.createElement('style');st.textContent='.sv-top{display:flex;gap:13px;align-items:center}.sv-top>i{font-size:28px;color:var(--coral)}.sv-top>div{flex:1;min-width:0}.sv-top h2{margin:0!important}.sv-top p{margin:2px 0 0;font-size:14.5px;color:var(--inks)}.sv-top strong{font:500 23px Fraunces,serif}.sv-bar{height:12px;border-radius:99px;background:var(--cream);overflow:hidden;margin:14px 0 10px}.sv-bar span{display:block;height:100%;border-radius:99px;background:var(--coral);transition:width .4s}.sv-goal.hit .sv-bar span{background:var(--ok)}.sv-goal.hit .sv-top>i,.sv-goal.hit strong{color:var(--ok)}.sv-goal>p{font-size:14px;color:var(--inks);margin:0 0 10px}.sv-add{display:flex;gap:9px}.sv-add input{flex:1;min-width:0;font:16px Geist,sans-serif;border:1.5px solid var(--ls);border-radius:99px;padding:10px 16px;background:var(--paper);color:var(--ink)}.sv-more{border:0;background:none;padding:9px 0;font:13.5px Geist,sans-serif;color:var(--inkm);text-decoration:underline;cursor:pointer}.sv-log>div:not(.ev-acts){display:flex;align-items:center;gap:10px;border-top:1px solid var(--ls);padding:5px 0;font-size:14.5px}.sv-log>div>span{flex:1}.sv-log small{color:var(--inkm)}.sv-log>div>button:not(.btn){border:0;background:none;font-size:19px;color:var(--inkm);min-width:34px;min-height:34px;cursor:pointer}';document.head.appendChild(st);
})();
