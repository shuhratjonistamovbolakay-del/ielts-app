// Shared by every page: Supabase client, Telegram object and sign-in.
const URL_='https://bxmqcuhbvqnxhbflhtln.supabase.co', KEY='sb_publishable_IsS96wJTQ4XgeQC2CuRZXQ_7SlvITjA';
const SB=supabase.createClient(URL_,KEY), tg=window.Telegram&&Telegram.WebApp, $=s=>document.querySelector(s);

// Inside Telegram: the server checks Telegram's signed data and returns a real session.
// In a normal browser (testing only): anonymous session, which cannot earn coins.
async function getSession(){
 let {data:{session}}=await SB.auth.getSession();
 const init=tg&&tg.initData;
 if(init){
  const u=tg.initDataUnsafe&&tg.initDataUnsafe.user;
  const same=session&&session.user.user_metadata&&u&&session.user.user_metadata.telegram_id===u.id;
  if(!same){
   const r=await fetch(URL_+'/functions/v1/telegram-auth',{method:'POST',headers:{'Content-Type':'application/json',apikey:KEY},body:JSON.stringify({initData:init})});
   const j=await r.json().catch(()=>({}));
   if(!r.ok||!j.access_token)throw new Error(j.error||'Telegram sign-in failed ('+r.status+')');
   const s=await SB.auth.setSession({access_token:j.access_token,refresh_token:j.refresh_token});
   if(s.error)throw s.error;
   session=s.data.session;
  }
 }else if(!session){
  const r=await SB.auth.signInAnonymously();
  if(r.error)throw r.error;
  session=r.data.session;
 }
 return session;
}

// Coin amounts live in the Supabase table coin_rules, so one change there updates every page.
let _rules=null;
async function getRules(){if(_rules)return _rules;_rules={};try{const {data}=await SB.from('coin_rules').select('kind,amount');(data||[]).forEach(r=>_rules[r.kind]=r.amount);}catch(e){}return _rules;}

// Shows any unexpected error on screen, so problems can be reported with the exact message.
function showErr(m){const d=document.createElement('div');d.style.cssText='position:fixed;left:8px;right:8px;top:8px;z-index:99;background:#b3261e;color:#fff;padding:8px 12px;border-radius:8px;font:13px sans-serif';d.textContent='Error: '+m;d.onclick=()=>d.remove();document.body.appendChild(d);}
addEventListener('error',e=>showErr(e.message));
addEventListener('unhandledrejection',e=>showErr(e.reason&&e.reason.message||e.reason));

// Click sounds with a "battleground" feel: a sword "shing" for normal taps, an arrow shot for main buttons.
// Made by the browser itself (no sound files). Silent while any audio/video is playing.
// Turn on/off with the speaker chip on the home page (the choice is remembered on the phone).
const Sound=(()=>{
 let ctx=null,on=true,nb=null;
 try{on=localStorage.getItem('sound')!=='off';}catch(e){}
 const ac=()=>{try{if(!ctx){const C=window.AudioContext||window.webkitAudioContext;if(!C)return null;ctx=new C();}if(ctx.state==='suspended')ctx.resume();return ctx;}catch(e){return null;}};
 const busy=()=>[...document.querySelectorAll('audio,video')].some(m=>!m.paused&&!m.ended);
 const noise=c=>{if(!nb){nb=c.createBuffer(1,Math.floor(c.sampleRate*.3),c.sampleRate);const d=nb.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;}return nb;};
 const ring=(c,t,f,g,len)=>{const o=c.createOscillator(),e=c.createGain();o.type='sine';o.frequency.value=f;
  e.gain.setValueAtTime(.0001,t);e.gain.exponentialRampToValueAtTime(g,t+.003);e.gain.exponentialRampToValueAtTime(.0001,t+len);
  o.connect(e);e.connect(c.destination);o.start(t);o.stop(t+len+.02);};
 function shing(c,t,vol){ // blade drawn from its sheath: a bright rising swish + a short metallic ring
  const n=c.createBufferSource(),f=c.createBiquadFilter(),e=c.createGain();n.buffer=noise(c);f.type='bandpass';f.Q.value=5;
  f.frequency.setValueAtTime(2500,t);f.frequency.exponentialRampToValueAtTime(7500,t+.15);
  e.gain.setValueAtTime(.0001,t);e.gain.exponentialRampToValueAtTime(2.5*vol,t+.03);e.gain.exponentialRampToValueAtTime(.0001,t+.2);
  n.connect(f);f.connect(e);e.connect(c.destination);n.start(t);n.stop(t+.22);
  ring(c,t+.05,4200,.3*vol,.22);ring(c,t+.05,6300,.2*vol,.16);}
 function arrow(c,t,vol){ // arrow leaving a bow: bowstring twang + a whoosh as the arrow flies away
  const tw=(f0,f1,g,len,type)=>{const o=c.createOscillator(),e=c.createGain();o.type=type;o.frequency.setValueAtTime(f0,t);o.frequency.exponentialRampToValueAtTime(f1,t+.08);
   e.gain.setValueAtTime(.0001,t);e.gain.exponentialRampToValueAtTime(g*vol,t+.002);e.gain.exponentialRampToValueAtTime(.0001,t+len);
   o.connect(e);e.connect(c.destination);o.start(t);o.stop(t+len+.02);};
  tw(330,200,.5,.3,'triangle');tw(660,400,.15,.2,'sine');
  const w=c.createBufferSource(),f=c.createBiquadFilter(),e=c.createGain();w.buffer=noise(c);f.type='bandpass';f.Q.value=3;
  f.frequency.setValueAtTime(3800,t+.04);f.frequency.exponentialRampToValueAtTime(800,t+.3);
  e.gain.setValueAtTime(.0001,t+.04);e.gain.exponentialRampToValueAtTime(1.2*vol,t+.1);e.gain.exponentialRampToValueAtTime(.0001,t+.32);
  w.connect(f);f.connect(e);e.connect(c.destination);w.start(t+.04);w.stop(t+.34);}
 function tick(strong){
  if(!on||busy())return;const c=ac();if(!c)return;const t=c.currentTime+.005;
  try{if(strong)arrow(c,t,.28);else shing(c,t,.14);}catch(e){}
 }
 const clickable=el=>el.matches&&el.matches('button,a[href],[onclick],[role=button],select,summary,label,input[type=checkbox],input[type=radio]');
 document.addEventListener('click',e=>{
  let el=e.target;
  for(let i=0;el&&el!==document.body&&i<6;i++,el=el.parentElement){
   if(el.disabled||(el.matches&&el.matches('textarea,input[type=text],input[type=search],input:not([type])')))return;
   let hit=clickable(el);
   if(!hit){try{hit=getComputedStyle(el).cursor==='pointer';}catch(x){}}
   if(hit){tick(el.classList&&el.classList.contains('pri'));return;}
  }
 },true);
 return{get on(){return on;},toggle(){on=!on;try{localStorage.setItem('sound',on?'on':'off');}catch(e){}if(on)tick(true);return on;},tick};
})();
