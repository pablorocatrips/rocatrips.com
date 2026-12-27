// The page at admin.rocatrips.com: people interested in each trip. Everything people typed is
// added with textContent, never as HTML.
export const adminPage = (nonce: string) => `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex"><title>Trip leads | Rocatrips</title>
<style nonce="${nonce}">
*{box-sizing:border-box}body{margin:0;font:16px/1.45 system-ui,sans-serif;background:#f5f3ef;color:#1b1d21}
header{display:flex;justify-content:space-between;align-items:center;gap:16px;padding:16px;background:#1b1d21;color:#fff}h1{margin:0;font-size:20px}main{max-width:1000px;margin:auto;padding:16px}
section{background:#fff;border-top:4px solid #0a7d46;padding:16px;margin:0 0 20px}h2{margin:0;font-size:19px}
.meta{margin:4px 0 12px;color:#5c5f66}.state{font-weight:700;color:#1b1d21}.confirmed{color:#1d6b3a}.full{color:#a02c1c}
.lead{display:grid;gap:10px;padding:14px 0;border-top:1px solid #dedad2}.name{font-weight:700}.who{overflow-wrap:anywhere}
.who a{display:inline-block;margin-right:14px;padding:4px 0;color:#00592d}.small{font-size:14px;color:#5c5f66}
label{display:grid;gap:4px;font-size:14px}label.tick{display:flex;align-items:center;gap:8px}input[type=checkbox]{width:22px;height:22px}
select,textarea{width:100%;padding:10px;font:inherit;border:1px solid #aaa69d;background:#fff}
button{padding:9px 14px;font:inherit;font-weight:700;border:1px solid #fff;background:none;color:#fff;cursor:pointer}summary{padding:12px 0;font-weight:700;cursor:pointer}#log{margin:0;padding:0;list-style:none;font-size:14px}#log li{padding:6px 0;border-top:1px solid #dedad2;overflow-wrap:anywhere}#msg{margin:0 0 16px;padding:10px 12px;background:#fbe4dc}#msg[hidden]{display:none}
@media(min-width:760px){.lead{grid-template-columns:1.4fr 1fr 1.4fr;align-items:start}}
</style></head><body><header><h1>Trip leads</h1><button id="out" type="button">Sign out</button></header><main><p id="msg" role="alert" hidden></p><div id="trips">Loading…</div><details><summary>Recent activity</summary><ul id="log"></ul></details></main>
<script nonce="${nonce}">
const LABELS={new:'New',details_sent:'Details sent',potential:'Potential client',joined:'Joined',not_interested:'Not interested'};
const $=(t,p={},...k)=>{const e=Object.assign(document.createElement(t),p);e.append(...k);return e};
const msg=document.getElementById('msg'),fail=t=>{msg.textContent=t;msg.hidden=!t};
const date=s=>new Date(s).toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'});
const text=p=>p.state==='full'?'Full: '+p.joined+' joined':p.state==='confirmed'?'Confirmed: '+p.joined+' joined, '+p.placesLeft+' places left':p.joined+' of '+(p.joined+p.toConfirm)+' joined, '+p.toConfirm+' more to confirm';
async function save(id,body){
  fail('');
  try{const r=await fetch('/api/admin/leads/'+id,{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});if(r.status===401)return location.reload();if(!r.ok)throw 0}
  catch{fail('That change was not saved. Check your connection and try again.')}
  await load();
}
function row(l){
  const status=$('select',{onchange:e=>save(l.id,{status:e.target.value})},...Object.entries(LABELS).map(([v,t])=>$('option',{value:v,textContent:t,selected:v===l.status})));
  const sent=$('input',{type:'checkbox',checked:!!l.details_sent_at,onchange:e=>save(l.id,{detailsSent:e.target.checked})});
  const notes=$('textarea',{rows:2,value:l.notes,maxLength:2000,onchange:e=>save(l.id,{notes:e.target.value})});
  return $('div',{className:'lead'},
    $('div',{className:'who'},$('div',{className:'name',textContent:l.name||l.email}),
      ...(l.phone?[$('a',{href:'https://wa.me/'+l.phone.replace(/\\D/g,''),target:'_blank',rel:'noopener',textContent:'WhatsApp '+l.phone})]:[]),
      $('a',{href:'mailto:'+encodeURIComponent(l.email),textContent:l.email}),
      $('div',{className:'small',textContent:l.lang.toUpperCase()+' · signed up '+date(l.created_at)})),
    $('div',{},$('label',{},'Status',status),$('label',{className:'tick'},sent,l.details_sent_at?'Details sent '+date(l.details_sent_at):'Details sent')),
    $('label',{},'Notes',notes));
}
async function load(){
  try{
    const r=await fetch('/api/admin/leads');if(r.status===401)return location.reload();if(!r.ok)throw 0;const d=await r.json();
    document.getElementById('trips').replaceChildren(...d.departures.map(t=>$('section',{},
      $('h2',{textContent:t.name}),
      $('p',{className:'meta'},...(t.other?[$('span',{className:'state',textContent:t.leads.length+' interested, but not in the published dates'})]:[(t.start?date(t.start)+' to '+date(t.end)+' · decide by '+date(t.decideBy)+' · ':'No longer on the site · '),$('span',{className:'state '+t.progress.state,textContent:text(t.progress)})])),
      ...(t.leads.length?t.leads.map(row):[$('p',{className:'small',textContent:'Nobody yet.'})]))));
  }catch{fail('The list could not be loaded. Reload the page to try again.')}
}
document.querySelector('details').ontoggle=async e=>{
  if(!e.target.open)return;
  try{const r=await fetch('/api/admin/log');if(!r.ok)throw 0;const d=await r.json();
    document.getElementById('log').replaceChildren(...d.log.map(a=>$('li',{textContent:new Date(a.at).toLocaleString('en-GB',{dateStyle:'medium',timeStyle:'short'})+' · '+(a.user==='?'?'Unknown':a.user)+' '+a.action+(a.email?' ('+a.email+')':'')+(a.ip?' · '+a.ip:'')})));
  }catch{fail('The activity could not be loaded.')}
};
document.getElementById('out').onclick=async()=>{await fetch('/api/admin/logout',{method:'POST'}).catch(()=>{});location.reload()};
load();
</script></body></html>`;

/** Shown to anyone who isn't signed in. */
export const loginPage = (nonce: string) => `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex"><title>Sign in | Rocatrips</title>
<style nonce="${nonce}">
*{box-sizing:border-box}body{margin:0;padding:24px 16px;font:16px/1.45 system-ui,sans-serif;background:#f5f3ef;color:#1b1d21}
form{display:grid;gap:16px;max-width:380px;margin:8vh auto 0;padding:24px;background:#fff;border-top:4px solid #0a7d46}h1{margin:0;font-size:22px}
label{display:grid;gap:6px;font-weight:700}input{width:100%;padding:12px;font:inherit;border:1px solid #aaa69d}
button{padding:13px;font:inherit;font-weight:700;border:0;background:#0a7d46;color:#fff;cursor:pointer}button:disabled{opacity:.6}
p{margin:0;padding:10px 12px;background:#fbe4dc}p[hidden]{display:none}
</style></head><body><form method="post"><h1>Rocatrips admin</h1>
<label>Username<input name="user" autocomplete="username" autocapitalize="none" spellcheck="false" required></label>
<label>Password<input name="password" type="password" autocomplete="current-password" required></label>
<p role="alert" hidden></p><button>Sign in</button></form>
<script nonce="${nonce}">
const f=document.querySelector('form'),m=f.querySelector('p'),b=f.querySelector('button');
f.addEventListener('submit',async e=>{
  e.preventDefault();m.hidden=true;b.disabled=true;
  let s=0;
  try{s=(await fetch('/api/admin/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({user:f.user.value,password:f.password.value})})).status}catch{}
  if(s===200)return location.reload();
  m.textContent=s===401?'Wrong username or password.':s===429?'Too many tries. Wait a minute and try again.':'Could not sign in. Check your connection and try again.';
  m.hidden=false;b.disabled=false;
});
</script></body></html>`;
