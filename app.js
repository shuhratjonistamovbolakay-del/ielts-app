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
