/* Bapper Local. Load a one-use challenge only when someone opens the form.
 * Page path and optional, visible context are the only page data sent.
 * No Analytics, saved links, precise locations, cookies or account headers. */
(() => {
  'use strict';
  const base = 'https://bapper-local-feedback.dudemanski.chatgpt.site/api/';
  const page = location.pathname.replace(/index\.html$/, '');
  if (!/^\/(?:local|tonight-in-grand-rapids(?:\/places)?|things-to-do(?:\/[a-z0-9-]{1,52})?)\/$/.test(page)) return;
  const head = document.querySelector('.bl-head .bl-in');
  if (!head || head.querySelector('[data-bl-note]') || !window.HTMLDialogElement) return;
  const icon = '<svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path stroke-linecap="round" stroke-linejoin="round" d="M7.5 18.5 3 21l.9-5.3a8.6 8.6 0 0 1-1.5-4.9C2.4 5.9 6.7 2.5 12 2.5s9.6 3.4 9.6 8.3S17.3 19 12 19a13 13 0 0 1-4.5-.5Z"/><path d="M7.2 10.9h.1m4.6 0h.1m4.6 0h.1" stroke-width="2.5" stroke-linecap="round"/></svg>';
  const launch = '<button type="button" class="bl-note-start" aria-label="Feedback" aria-haspopup="dialog" data-bl-note title="Feedback">'+icon+'<span>Feedback</span></button>';
  head.insertAdjacentHTML('beforeend', launch);
  const footer = document.querySelector('body > footer');
  if (footer) footer.insertAdjacentHTML('beforebegin','<aside class="bl-note-end" aria-label="Help improve Bapper Local"><span>Know a spot we missed?</span>'+launch+'</aside>');
  const wait = ms => new Promise(done=>setTimeout(done,ms));
  const storage='bapper.local.comment.v1';
  let device, deviceAt=0, dialog, form, trigger, challenge, context='', busy=false, lastTime=0, receipt, sentAt=0;
  const receiptsKey=storage+'.undo';
  let recent=[];
  try{
    const saved=JSON.parse(sessionStorage.getItem(receiptsKey));
    if(Array.isArray(saved))recent=saved.slice(-3).filter(r=>r && Number.isFinite(r.at) &&
      /^[a-f0-9]{32}\.[a-f0-9]{64}$/.test(r.token) && /^[a-f0-9]{32}$/.test(r.device));
  }catch{}
  function trimReceipts(){
    recent=recent.filter(r=>Date.now()>=r.at && Date.now()-r.at<600000);
    try{
      if(recent.length)sessionStorage.setItem(receiptsKey,JSON.stringify(recent));
      else sessionStorage.removeItem(receiptsKey);
    }catch{}
  }
  trimReceipts();
  const $ = id => dialog.querySelector('#bl-note-'+id);
  function identity() {
    const now=Date.now();
    if(device && now>=deviceAt && now-deviceAt<86400000)return device;
    try {
      const known=JSON.parse(localStorage.getItem(storage));
      if (known && /^[0-9a-f]{32}$/.test(known.id) && now>=known.at && now-known.at<86400000) {
        device=known.id;deviceAt=known.at;
        return device;
      }
    } catch {}
    deviceAt=now;
    device=Array.from(crypto.getRandomValues(new Uint8Array(16)),b=>b.toString(16).padStart(2,'0')).join('');
    try {localStorage.setItem(storage,JSON.stringify({id:device,at:now}));}catch{}
    return device;
  }
  async function post(action,body,browserCode=identity()) {
    const abort=new AbortController(),timeout=setTimeout(()=>abort.abort(),11000);
    try {
      const result=await fetch(base+action,{
        method:'POST',mode:'cors',credentials:'omit',cache:'no-store',
        referrerPolicy:'no-referrer',redirect:'error',signal:abort.signal,
        headers:{'Content-Type':'text/plain;charset=utf-8'},
        body:JSON.stringify({...body,device:browserCode})
      });
      if(!result.ok)throw Object.assign(new Error('Send failed'),{code:result.status});
      const data=await result.json();
      if(!data.ok)throw new Error('Send failed');
      return data;
    } finally {clearTimeout(timeout);}
  }
  async function prepare(){
    const browserCode=identity();
    const {ticket,wait:delay,expires}=await post('ticket',{},browserCode);
    const start=Date.now();
    const encode=new TextEncoder();
    for(let n=0;n<65536;n+=32){
      const digests=await Promise.all(Array.from({length:32},(_,i)=>crypto.subtle.digest('SHA-256',encode.encode(ticket+'|'+(n+i)))));
      const i=digests.findIndex(bytes=>{const a=new Uint8Array(bytes);return a[0]===0&&a[1]<128;});
      if(i>=0)return {ticket,browserCode,proof:n+i,ready:start+delay+80,expires:start+expires-30000};
    }
    throw new Error('Try again');
  }
  function start(){
    challenge=prepare().catch(()=>null);
    return challenge;
  }
  function count(){
    $('count').textContent=$('text').value.length+' / 500';
    $('text').removeAttribute('aria-invalid');
    $('error').textContent='';
  }
  const hints={
    wrong:'Which place? Tell us what changed, like new hours or a price.',
    missing:'What’s the name, town and your favorite thing about it?',
    route:'What did you want to do? What happened instead?',
    idea:'What would make planning easier?',
    praise:'What worked for you? A favorite stop or combination?'
  };
  function hint(){
    $('text').placeholder=trigger?.hasAttribute('data-price-tip') && form.elements.kind.value==='wrong' ?
      'Which bar, drink and size? What price did you see and when?' : hints[form.elements.kind.value];
  }
  function mount(){
    dialog=document.createElement('dialog');
    dialog.id='bl-note';
    dialog.setAttribute('aria-labelledby','bl-note-title');
    dialog.innerHTML='<div class="bl-note-body">'+
      '<button type="button" id="bl-note-close" aria-label="Close feedback" autofocus>×</button>'+
      '<div class="bl-note-brand">'+icon+' Bapper Local</div>'+
      '<h2 id="bl-note-title">What’s on your mind?</h2>'+
      '<form method="dialog" autocomplete="off" novalidate>'+
      '<fieldset><legend>Choose a topic</legend>'+
      [['missing','Missing spot'],['wrong','Wrong info'],['route','Plan issue'],['idea','Idea'],['praise','Loved it']].map(([id,label],i)=>'<label><input type="radio" name="kind" value="'+id+'" '+(i===0?'checked':'')+'><span>'+label+'</span></label>').join('')+
      '</fieldset>'+
      '<div class="bl-note-label"><label for="bl-note-text">Your comment</label><span id="bl-note-count"></span></div>'+
      '<textarea id="bl-note-text" maxlength="500" required rows="4" aria-describedby="bl-note-hint bl-note-error" autocapitalize="sentences"></textarea>'+
      '<p id="bl-note-hint">No email needed. Leave out links and personal details.</p>'+
      '<label id="bl-note-option" hidden><input type="checkbox" id="bl-note-check"><span></span></label>'+
      '<label hidden aria-hidden="true">Website<input name="website" autocomplete="off" tabindex="-1"></label>'+
      '<div id="bl-note-error" role="alert"></div>'+
      '<button type="submit" class="bl-note-primary" id="bl-note-send">Send feedback</button>'+
      '<p class="bl-note-privacy">Sent privately with this page’s name. <a href="/privacy.html#local-feedback" target="_blank" rel="noopener noreferrer">How feedback works</a></p>'+
      '<div id="bl-note-recent" hidden></div>'+
      '</form>'+
      '<div id="bl-note-done" hidden><p id="bl-note-status" role="status"></p><div class="bl-note-buttons"><button type="button" id="bl-note-finish" class="bl-note-primary">Done</button><button type="button" id="bl-note-undo">Undo</button></div></div></div>';
    document.body.append(dialog);
    form=dialog.querySelector('form');
    $('text').addEventListener('input',count);
    form.querySelector('fieldset').addEventListener('change',hint);
    $('close').onclick=$('finish').onclick=()=>{if(!busy)dialog.close()};
    dialog.addEventListener('click',e=>{if(e.target===dialog&&!busy)dialog.close()});
    dialog.addEventListener('cancel',e=>{if(busy)e.preventDefault()});
    dialog.addEventListener('close',()=>{
      document.documentElement.classList.remove('bl-note-lock');
      if(trigger?.isConnected)trigger.focus({preventScroll:true});
    });
    form.onsubmit=send;
    $('undo').onclick=()=>undo(recent.find(r=>r.token===receipt));
  }
  function previous(){
    trimReceipts();
    const list=$('recent');
    list.replaceChildren();
    list.hidden=!recent.length;
    for(const record of recent){
      const b=document.createElement('button');
      b.type='button';
      b.textContent='Undo comment from '+new Date(record.at).toLocaleTimeString([],{hour:'numeric',minute:'2-digit'});
      b.onclick=()=>{if(!busy)undo(record,true)};
      list.append(b);
    }
  }
  function open(button){
    if(!dialog)mount();
    if(dialog.open)return;
    trigger=button;
    const visibleReceipt=receipt && Date.now()-sentAt<60000;
    if(!visibleReceipt){
      form.hidden=false;
      $('done').hidden=true;
      $('title').textContent='What’s on your mind?';
      const picker=document.querySelector('select[name=area]'),plan=document.querySelector('select[name=mood]');
      const fields=[picker,plan].filter(f=>f&&/^[a-z0-9-]{1,40}$/.test(f.value)&&f.selectedOptions.length);
      context=fields.map(f=>f.value).join('/');
      const label=fields.map(f=>f.selectedOptions[0].textContent.trim()).join(' · ');
      $('option').hidden=!context;
      $('option').querySelector('span').textContent='Include “'+label+'”';
      $('check').checked=false;
      if(!$('text').value)form.elements.kind.value=button.dataset.blNote||'missing';
      hint();count();previous();
      if(!challenge)start();
    }
    document.documentElement.classList.add('bl-note-lock');
    dialog.showModal();
    dialog.scrollTop=0;
  }
  function sending(value){
    busy=value;
    $('send').disabled=$('undo').disabled=$('finish').disabled=$('close').disabled=value;
    $('send').textContent=value?'Sending…':'Send feedback';
    $('text').readOnly=value;
    form.querySelector('fieldset').disabled=value;
    $('check').disabled=value;
    for(const b of $('recent').children)b.disabled=value;
  }
  function done(title,text,canUndo){
    form.hidden=true;
    $('title').textContent=title;
    $('done').hidden=false;
    $('status').textContent=text;
    $('undo').hidden=!canUndo;
    $('finish').focus();
  }
  async function send(e){
    e.preventDefault();
    if(busy)return;
    const message=$('text').value.trim();
    if(message.length<4 || !/\p{L}/u.test(message)){
      $('error').textContent='Give us a little more detail so we can help.';
      $('text').setAttribute('aria-invalid','true');$('text').focus();return;
    }
    if(lastTime && Date.now()-lastTime<60000){
      $('error').textContent='Please wait a minute before sending another note.';return;
    }
    const note={message,topic:form.elements.kind.value,page,
      details:$('check').checked?context:'',website:form.elements.website.value};
    $('error').textContent='';
    sending(true);
    try {
      let ready=await (challenge||start());
      if(!ready||Date.now()>ready.expires)ready=await start();
      if(!ready)throw new Error('Offline');
      await wait(Math.max(0,ready.ready-Date.now()));
      const {receipt:token}=await post('comment',{...note,ticket:ready.ticket,proof:ready.proof},ready.browserCode);
      lastTime=sentAt=Date.now();receipt=token;
      recent.push({at:sentAt,token,device:ready.browserCode});trimReceipts();
      form.reset();sending(false);
      done('Thanks for the tip!', 'Your comment went to Bapper Local. You can undo it in this tab for 10 minutes.', true);
    } catch (err) {
      sending(false);
      $('error').textContent=err.code===429?'That note may already be in. Please wait before sending another.':
        err.code===422||err.code===400?'Check your comment for links, contact details or repeated text.':
        'We couldn’t confirm delivery. Your draft is still here. Try again in a moment.';
    } finally {challenge=null;}
  }
  async function undo(record,fromForm=false){
    if(!record||busy)return;
    sending(true);
    const forget=()=>{
      recent=recent.filter(x=>x.token!==record.token);
      if(receipt===record.token)receipt=null;
      trimReceipts();
    };
    try{
      await post('undo',{receipt:record.token},record.device);
      forget();sending(false);
      done('Comment removed','We removed the text from the inbox.',false);
    }catch(e){
      sending(false);
      if(e.code===410){forget();done('Undo expired','The 10-minute window has closed.',false);}
      else if(fromForm)$('error').textContent='We couldn’t confirm removal. Try Undo again.';
      else $('status').textContent='We couldn’t confirm removal. Try Undo again.';
    }
  }
  document.addEventListener('click',e=>{
    const button=e.target.closest('[data-bl-note]');
    if(button){e.preventDefault();open(button)}
  });
})();
