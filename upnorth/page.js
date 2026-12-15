(() => {
  "use strict";
  const $=id=>document.getElementById(id);
  const get=id=>JSON.parse($(id).textContent);
  const w=get("words"),mi=get("mi");
  const L=UpNorthLogic(mi,w),map=UpNorthMap(mi,w,L),store=window.UpNorthStore;
  const {T}=L,ui=w.instructions,W=w.location,R=w.results;
  const show=(id,visible)=>{$(id).hidden=!visible};
  const text=(id,s)=>{if($(id).textContent!==s)$(id).textContent=s};
  function el(tag,content){const a=document.createElement(tag);a.textContent=content;return a}
  const click=(id,fn)=>$(id).addEventListener("click",fn);
  const seen=new Set();
  function count(name){
    if(seen.has(name))return;
    seen.add(name);
    try { window.bapperMeasure?.("upnorth_"+name); } catch {}
  }
  let startLink,badLink,friend;
  function readInvite(){
    startLink=L.decode(location.hash);
    badLink=!startLink && /^#u1/.test(location.hash);
    friend=startLink?.line ?? null;
  }
  readInvite();
  const storageKey="upnorth:1",keyName="upnorth:number";
  let step="start",line=null,county=null,answer=null,fixing=false,replacing=false,
    pin=null,district=null,hint="",
    slip=false,award=null,example=null,busy=false,sending=false,manual=false,
    motionStart,order=0,canSave=false,key="",timer,lastMessage="";
  const validCounty=c=>c==null || c==="away" || map.lookup.has(c);
  const isKey=s=>typeof s==="string" && /^[a-f0-9]{32}$/.test(s);
  const saved=()=>{
    try {
      const a=JSON.parse(localStorage.getItem(storageKey));
      if(a && L.isAnswer(a.line) && validCounty(a.county) && Number.isSafeInteger(a.hand) &&
         a.hand>=0 && a.hand<=2147483647 && typeof a.fixed==="boolean" && isKey(a.key))return a;
    } catch {}
    return null;
  };
  const newKey=()=>Array.from(crypto.getRandomValues(new Uint8Array(16)),v=>v.toString(16).padStart(2,"0")).join("");
  function identity(){
    const a=saved();
    try {
      key=a?.key || localStorage.getItem(keyName);
      if(!isKey(key)){
        key=newKey();
        localStorage.setItem(keyName,key);
      }
      canSave=localStorage.getItem(keyName)===key;
    } catch {canSave=false}
    if(a)key=a.key;
    return a;
  }
  function restore(a){
    answer=a;line=a.line;county=a.county;slip=a.fixed;
    step="result";pin=null;district=null;hint="";fixing=false;replacing=false;award=null;example=null;
    manual=false;map.clear();paint();sync();
  }
  function placeLabel(){
    return T(ui.picked,{name:L.nameOf(line)});
  }
  function signal(lead,sub="",announce=false){
    text("lead",lead);text("sub",sub);show("sub",!!sub);
    if(announce) {
      const content=[lead,sub].join(" ");
      if(content!==lastMessage){
        clearTimeout(timer);
        timer=setTimeout(()=>{text("announce",content);lastMessage=content},150);
      }
    }
  }
  function guide(announce=false) {
    if(step==="start")signal(ui.tap,fixing?ui.fixed:badLink?ui.broken:friend==="mind"?ui.waitingMind:friend?ui.waiting:"",announce);
    else if(step==="line"){
      if(line==="mind")signal(ui.stand,hint,announce);
      else if(pin)signal(ui.second,hint||(L.pickLats.includes(line[0])?T(ui.levelTown,{name:L.nameOf(line)}):ui.level),announce);
      else signal(placeLabel(),hint||ui.adjust,announce);
    }
    else if (friend) {
      const both=L.isLine(line) && L.isLine(friend);
      const secondary=both?T(W.pairNames,{a:L.nameOf(line),b:L.nameOf(friend)}):
        L.isLine(line) ? placeLabel() : L.isLine(friend)?ui.stand:"";
      signal(L.headToHead(line,friend),secondary,announce);
    } else signal(line==="mind"?ui.stand:placeLabel(),slip?R.edited:"",announce);
  }
  function draw() {
    map.layer({step,line,friend,district,pin,median:award?.median,example});
    const chart=$("chart");
    if (step==="result") {
      const description=[L.isLine(line)?placeLabel():ui.stand];
      if(L.isLine(friend)) description.push(T(W.theirPick,{name:L.nameOf(friend)}));
      if(award?.median) description.push(T(R.middleLabel,{name:L.nameOf(award.median)}));
      if(example)description.push(example[0]);
      chart.setAttribute("role","img");
      chart.setAttribute("aria-label",description.join(" "));
    } else {
      chart.removeAttribute("role");chart.removeAttribute("aria-label");
    }
  }
  function legend() {
    const key=$("legend");
    key.replaceChildren();
    const marks=document.createElement("div");
    marks.className="marks";
    const labels=[];
    if (L.isLine(line)) labels.push(["you",R.you]);
    if (L.isLine(friend)) labels.push(["friend",R.friend]);
    if (award?.median) labels.push(["middle",R.middle]);
    if (example) labels.push(["example",w.notes.label]);
    labels.forEach(([cls,label])=>{
      const item=el("span",label),mark=document.createElement("i");
      mark.className=cls;item.prepend(mark);marks.append(item);
    });
    if(labels.length)key.append(marks);
    // With only one other line the middle already shows that exact vote.
    if(award?.lines.length>1){
      const toggle=el("button",award.sample ? R.showSample : R.showVotes);
      toggle.type="button";toggle.id="showVotes";
      toggle.setAttribute("role","switch");
      toggle.setAttribute("aria-controls","chart");
      toggle.setAttribute("aria-checked",String(award.visible));
      toggle.addEventListener("click",()=>{
        award.visible=!award.visible;
        toggle.setAttribute("aria-checked",String(award.visible));
        if(award.visible)map.crowd(award.lines);
        else map.clear();
      });
      key.append(toggle);
    }
    show("legend",true);
  }
  function paint(announce=false) {
    const start=step==="start",placing=step==="line",done=step==="result";
    const editable=placing && L.isLine(line);
    document.body.dataset.step=step;
    guide(announce);draw();
    show("first",start);show("lining",placing);
    show("support",!done);show("homeSupport",editable);
    show("useKeys",editable);
    show("replay",!!store?.local&&done);
    show("cancel",fixing||replacing);
    text("cancel",replacing?ui.previous:ui.cancel);
    show("manual-line",manual&&editable);show("nudge",editable);
    $("useKeys").setAttribute("aria-expanded",String(manual&&editable));
    $("county").value=county==null?"":String(county);
    text("lock",fixing?ui.save:replacing?ui.replace:line==="mind"?ui.confirmMind:ui.lock);
    show("legend",done);show("sending",done);show("byline",done);show("after",done);
    if(done) {
      legend();
      text("score",R.pending);
      const native=typeof navigator.share==="function";
      show("send",native);
      $("copy").className=native?"small":"main";
      text("copy",native?w.send.copy:w.send.copyForFriend);
      show("manual",false);text("feedback","");text("receipt","");
      $("info").replaceChildren();
      const homeNote=homeSummary();
      if(homeNote)$("info").append(el("p",homeNote));
    }
  }
  function focus(id) {
    $(id).focus({preventScroll:true});
  }
  function top(id="lead"){
    // On short phones move just the masthead out of view so the map,
    // comparison and primary send button fit together.
    let y=0;
    if(step==="result" && innerWidth<541){
      const bottom=$("copy").getBoundingClientRect().bottom+window.scrollY;
      if(bottom>innerHeight)y=Math.min($("press").offsetTop,bottom-innerHeight+5);
    }
    if(Math.abs(window.scrollY-y)>1)window.scrollTo({top:y,behavior:"instant"});
    focus(id);
  }
  function place(next,{anchor=null,area=null,notice="",keyboard=false}={}) {
    if(!L.isLine(next) || (step!=="start" && step!=="line"))return;
    const entering=step==="start" || line==="mind";
    line=next;pin=anchor;district=area;hint=notice;
    if(!fixing)count("place");
    step="line";
    if(entering)paint(true);
    else {guide(true);draw()}
    if(keyboard)focus("surface");
  }
  function startOver(){
    line=null;step="start";county=null;manual=false;pin=null;district=null;hint="";
    $("place").value="";$("lineCounty").value="";
    paint(true);top("surface");
  }
  click("mind",()=>{
    if(step!=="start")return;
    step="line";line="mind";county=null;paint(true);focus("lock");
  });
  click("clear",startOver);
  click("cancel",()=>{if((fixing||replacing) && answer){restore(answer);top()}});
  click("redo",()=>{
    fixing=true;award=null;example=null;map.clear();order++;busy=false;
    for(const v of $("after").querySelectorAll("details"))v.open=false;
    for(const v of $("references").querySelectorAll("button"))v.setAttribute("aria-pressed","false");
    if(L.isLine(line)){
      step="line";paint(true);top("surface");
    } else startOver();
  });
  click("useKeys",()=>{
    manual=!manual;
    show("manual-line",manual);
    $("useKeys").setAttribute("aria-expanded",String(manual));
    if (manual) $("nudge").querySelector("button").focus();
  });
  function fillList(id,rows){
    for(const [value,name] of rows.sort((a,b)=>a[1].localeCompare(b[1],"en-US"))){
      const opt=el("option",name);opt.value=String(value);$(id).append(opt);
    }
  }
  const counties=mi.counties.map(([id,name])=>[id,T(ui.county,{county:name})]);
  fillList("lineCounty",counties);
  fillList("county",counties);
  $("county").append(new Option(ui.away,"away"));
  fillList("place",mi.places.map(([name],i)=>[i,name]));
  $("county").addEventListener("change",e=>{
    if(step!=="line")return;
    const value=e.target.value;
    county=!value?null:value==="away"?"away":Number(value);
  });
  $("place").addEventListener("change",e=>{
    if(!e.target.value)return;
    const lat=L.pickLats[Number(e.target.value)];
    place([lat,lat],{keyboard:true});
  });
  $("lineCounty").addEventListener("change",e=>{
    if(!e.target.value)return;
    const area=Number(e.target.value),lat=L.countyLats.get(area);
    place([lat,lat],{area,keyboard:true});
  });
  function nudge(end,by) {
    if(!L.isLine(line))return;
    if(end==null)place(L.move(line,by));
    else {
      const moved=line.slice();moved[end]=L.clamp(moved[end]+by);place(moved);
    }
  }
  document.querySelectorAll("[data-end]").forEach(node=>{
    const i=Number(node.dataset.end),sign=Number(node.dataset.sign);
    node.textContent=sign===1 ? w.access.up : w.access.down;
    node.setAttribute("aria-label",T(sign===1?w.access.closer:w.access.lower,{end:i?W.east:W.west}));
    node.addEventListener("click",()=>nudge(i,sign*20));
  });
  click("level",()=>{const lat=L.clamp(L.at(line));place([lat,lat])});
  function tap(p){
    if(step==="result")return;
    if(!p){
      if(L.isLine(line)){focus("lock");return}
      place([L.latitude(180),L.latitude(180)],{keyboard:true});
      return;
    }
    const point=map.anchor(p);
    if(!pin) {
      const lat=L.latitude(point.y);
      place([lat,lat],{anchor:point});
      return;
    }
    const pick=L.through(pin,point);
    if(!pick){
      if(Math.abs(pin.y-point.y)<6)place(line);
      else {hint=ui.further;guide(true)}
      return;
    }
    place(pick.line,{notice:pick.limited?ui.tiltLimit:""});
  }
  function stroke(a,b,finished){
    if(step==="result")return;
    const pick=L.through(a,b);
    const lat=L.latitude(b.y),next=pick?.line??[lat,lat];
    // Previews never change the draft. A cancelled touch restores it.
    if(!finished){map.layer({step:"line",line:next,preview:true});return}
    place(next,{notice:!pick?ui.vertical:pick.limited?ui.tiltLimit:""});
  }
  function drag(end,delta,first,last){
    if(step!=="line" || !L.isLine(line))return;
    if(first){motionStart=line.slice();return}
    if(!motionStart)return;
    const next=map.tilt(motionStart,end,delta);
    if(!last)map.layer({step:"line",line:next});
    else {motionStart=null;place(next)}
  }
  function keyboard(e,end){
    if(step!=="line" && step!=="start")return;
    const v={ArrowUp:1,ArrowRight:1,ArrowDown:-1,ArrowLeft:-1,PageUp:10,PageDown:-10};
    if(!Object.hasOwn(v,e.key) && !["Home","End"].includes(e.key))return;
    e.preventDefault();
    if(!L.isLine(line))place([L.latitude(180),L.latitude(180)]);
    const by=e.key==="Home"?-10000:e.key==="End"?10000:v[e.key]*(e.shiftKey?50:10);
    nudge(end,by);
  }
  map.bind(tap,stroke,drag,keyboard,()=>{motionStart=null;draw()});

  // Paint the answer and comparison synchronously. A successful write can
  // add the tally, but a failed write cannot take away the map or send.
  async function lock(){
    if(step!=="line" || !L.isAnswer(line) || $("lock").disabled)return;
    const other=saved();
    if(replacing){
      // The editor link is non-destructive until the player chooses Replace.
      // Only the local test server supports replay with a new browser key.
      if(!store?.local || !other || other.key!==key){location.replace(location.pathname);return}
      const nextKey=newKey();
      $("lock").disabled=true;$("play").inert=true;
      try {
        const receipt=await store.save({key,line:null,county:null,hand:0});
        if(!validTally(receipt) || !receipt.out)throw Error("withdrawal");
        if(saved()?.key!==key){location.replace(location.pathname);return}
        key=nextKey;replacing=false;answer=null;
        localStorage.setItem(keyName,key);
      } catch {
        hint=ui.replaceFail;guide(true);return;
      } finally {
        $("lock").disabled=false;$("play").inert=false;
      }
    } else if(!fixing && other){restore(other);top();return}
    pin=null;district=null;hint="";
    if(!fixing) {
      count(county===null?"skip":"home");count("lock");
      if(friend)count("friend_lock");
    }
    slip=fixing;
    answer={key,line,county,hand:answer?.hand??startLink?.hand??0,fixed:slip};
    // This flag only lives in the local preview. A repeat visit through the
    // map update link must never erase the replacement choice.
    if(store?.local) answer.townMap=true;
    try {
      if(canSave){
        localStorage.setItem(storageKey,JSON.stringify(answer));
        canSave=saved()?.key===key;
      }
    } catch {canSave=false}
    step="result";fixing=false;manual=false;award=null;
    paint();top();count("reveal");
    sync();
  }
  click("lock",lock);
  const number=n=>n.toLocaleString("en-US");
  function setFeedback(msg,receipt="",retry=false){
    text("score",msg);
    text("receipt",receipt);
    show("retry",retry);
    $("retry").disabled=false;
  }
  function homeSummary(usual){
    const home=map.lookup.get(county);
    if(!home || !L.isLine(line)) return "";
    const d=L.homeMiles(line,home);
    let msg=Math.abs(d)<2.5?R.levelHome:T(R.home,L.gap(d,5));
    if(usual!=null)msg+=" "+(usual===0?R.usualEven:T(R.usual,L.gap(usual,5)));
    return msg;
  }
  function formatTally(tally){
    const {lines,serial,minds,usual,district,out}=tally;
    const n=tally.total??lines.length;
    const hasLine=L.isLine(line);
    const pos=hasLine?(tally.north??lines.filter(l=>L.at(l)>L.at(line)+1e-7).length):0;
    let score;
    if(hasLine){
      if(n===0)score=serial===1?R.blank:R.noLines;
      else if(n===1)score=L.miles(L.compare(lines[0],line))===0?R.same:pos?R.oneNorth:R.oneSouth;
      else score=T(R.northCount,{n:number(pos),total:number(n)});
    }else score=n===0?R.noLines:n===1?R.oneLine:T(R.allLines,{total:number(n)});
    const info=$("info"); info.replaceChildren();
    const add=s=>info.append(el("p",s));
    const home=map.lookup.get(county);
    if(hasLine && home) {
      add(homeSummary(usual));
      if(!slip && !out){
        add(district==null ? T(R.countyFew,{county:home[1]}) :
          T(district===0 ? R.countyTie : R.county,{county:home[1],...L.gap(district)}));
      }
    }
    if(serial>0 && hasLine && !slip) add(T(R.number,{n:number(serial)}));
    if(!hasLine && minds===1 && !slip && !out)add(R.mindFirst);
    else if(minds) add(minds===1?R.mindOne:T(R.mindMany,{n:number(minds)}));
    else if(!slip)add(R.mindNone);
    const sample=n>lines.length;
    const receipt=[out&&!slip?R.withdrawn:"",store.local?R.preview:"",
      sample?T(R.sample,{n:number(lines.length),total:number(n)}):""].filter(Boolean).join(" · ");
    setFeedback(score,receipt);
    award={median:tally.middle??L.medianLine(lines),lines,sample,visible:false};
    draw();legend();
  }
  const validTally=v=> v && Array.isArray(v.lines) && v.lines.every(L.isLine) &&
    (v.total===undefined || (Number.isSafeInteger(v.total) && v.total>=v.lines.length &&
      v.lines.length===Math.min(1200,v.total) && Number.isSafeInteger(v.north) && v.north>=0 && v.north<=v.total &&
      (v.total===0?v.middle===null:Array.isArray(v.middle)&&v.middle.length===2&&
        v.middle.every(n=>Number.isFinite(n)&&n>=L.south&&n<=L.north)))) &&
    Number.isSafeInteger(v.serial) && v.serial>=0 && v.serial<=(v.total??v.lines.length)+1 &&
    Number.isSafeInteger(v.minds) && v.minds>=0 && typeof v.out==="boolean" &&
    [v.usual,v.district].every(x=>x===null||Number.isFinite(x));
  async function sync(){
    if(busy || step!=="result")return;
    if(!store?.active) {setFeedback(R.waiting,R.file);return}
    if(!canSave) {setFeedback(R.waiting,R.unsaved);return}
    const current=++order;
    busy=true;
    $("retry").disabled=true;show("retry",false);text("score",R.pending);text("receipt","");
    const req=slip?{key,line:null,county:null,hand:0}:{key,line,county,hand:answer.hand};
    try {
      const v=await store.save(req);
      if(current!==order || step!=="result")return;
      if(!validTally(v) || (slip && !v.out))throw Error("tally");
      // A locally reset answer can still be cached in a closed browser.
      // Exclude deliberate post-result corrections, which are saved as fixes.
      if(store.local && v.out && !slip && !saved()?.fixed) {
        return finishReplay(req.key);
      }
      formatTally(v);
    } catch {
      if(current===order && step==="result")setFeedback(R.waiting,slip?R.withdrawFail:R.offline,true);
    } finally { if(current===order)busy=false }
  }
  click("retry",sync);
  function finishReplay(oldKey) {
    if(saved()?.key===oldKey) {
      if(localStorage.getItem(keyName)===oldKey)localStorage.removeItem(keyName);
      localStorage.removeItem(storageKey);
    }
    location.replace(location.pathname);
  }
  // Preview-only replay. The normal withdrawal prevents a stale tab from
  // counting the old answer again. Never clear any other browser's row.
  async function playAgain(prior) {
    if(!store?.local || !prior || $("again").disabled)return;
    $("again").disabled=true;
    text("againHint",ui.resetting);
    const before=saved();
    if(!before || before.key!==prior.key){location.replace(location.pathname);return}
    try {
      const receipt=await store.save({key:prior.key,line:null,county:null,hand:0});
      if(!validTally(receipt)||!receipt.out)throw Error("withdrawal");
      finishReplay(prior.key);
    } catch {
      if(step!=="result")restore(prior);
      $("again").disabled=false;
      text("againHint",ui.resetFailed);
    }
  }
  click("again",()=>playAgain(answer));
  function invite(){
    // A returning player's original vote doesn't change when they open
    // a new friend's link, but their outgoing message continues that chain.
    const hop=startLink?.hand??answer.hand;
    const fragment=L.encode(line,Math.min(2147483647,hop+1));
    // Never copy a user's local directory name into a message.
    const base=location.protocol==="file:" ? "https://bapperlabs.com/upnorth/" :
      location.href.split(/[?#]/)[0].replace(/index\.html$/,"");
    const url=base+fragment;
    const msg=line==="mind"?w.send.mind:T(w.send.text,{name:L.nameOf(line)});
    return {msg,url};
  }
  function manualCopy(payload,label) {
    text("feedback",label || w.send.fallback);
    const box=$("manual");
    box.value=payload;box.hidden=false;
    box.focus({preventScroll:true});box.select();box.setSelectionRange(0,payload.length);
  }
  async function dispatch(native){
    if(sending||step!=="result")return;
    sending=true;
    const {msg,url}=invite();
    const payload=msg+"\n"+url;
    const btn=$(native?"send":"copy");
    btn.disabled=true;
    $("manual").hidden=true;text("feedback","");
    try{
      if(native){
        // Call on the user gesture. Do not read the clipboard or open a
        // messaging app. The sheet itself owns the choice of destination.
        await navigator.share({title:w.name,text:msg,url});
        text("feedback",w.send.sent);
      }else{
        if(!navigator.clipboard?.writeText)throw Error("manual copy");
        await navigator.clipboard.writeText(payload);
        text("feedback",w.send.copied);
      }
      count("send");
    }catch(error){
      if(native)text("feedback",w.send.cancelled);
      else manualCopy(payload);
    }finally{btn.disabled=false;sending=false}
  }
  click("send",()=>dispatch(true));click("copy",()=>dispatch(false));
  $("manual").addEventListener("copy",e=>{
    if(e.isTrusted && $("manual").selectionStart===0 &&
      $("manual").selectionEnd===$("manual").value.length)count("send");
  });
  function sources(){
    const group=$("references");
    let last;
    mi.examples.forEach(ref=>{
      const [label,origin]=ref;
      if(origin!==last){
        const a=el("a",({wdiv:w.notes.poll,radio:w.notes.billboard,dnr:w.notes.nature})[origin]);
        a.href=mi.credits[origin];a.rel="noreferrer";
        group.append(a);last=origin;
      }
      const b=el("button",label);
      b.type="button";b.setAttribute("aria-pressed","false");
      b.addEventListener("click",()=>{
        example=example===ref?null:ref;
        group.querySelectorAll("button").forEach(btn=>btn.setAttribute("aria-pressed",String(btn===b && example!==null)));
        draw();legend();
        if(example){
          text("announce",w.notes.label+" · "+label);top();
        }
      });
      group.append(b);
    });
    $("comparisons").addEventListener("toggle",()=>{
      if(!$("comparisons").open && example){
        example=null;draw();legend();
        group.querySelectorAll("button").forEach(btn=>btn.setAttribute("aria-pressed","false"));
      }
    });
  }
  sources();
  if(store?.local)text("host",w.notes.local);
  else if(!store?.active)text("host",R.file);
  document.body.classList.add("ready");
  count("open");
  if(friend)count("friend_open");
  const previous=identity();
  const freshLink=store?.local&&new URLSearchParams(location.search).get("play")==="again";
  const drawLink=store?.local&&new URLSearchParams(location.search).get("draw")==="1";
  if(freshLink||drawLink)history.replaceState(null,"",location.pathname+location.hash);
  if(drawLink && previous) {
    replacing=true;answer=previous;paint();
  }
  else if(freshLink && previous && !previous.townMap) {
    signal(ui.resetting);
    $("play").inert=true;
    playAgain(previous).finally(()=>{$("play").inert=false});
  }
  else if(previous) {restore(previous);count("reveal")}
  else paint();
  // Pasting a different invitation in this tab can change only the fragment.
  // Keep the current thumb position or saved vote and never submit it again.
  window.addEventListener("hashchange",e=>{
    if(!/^#u1/.test(location.hash) && !/^#u1/.test(new URL(e.oldURL).hash))return;
    readInvite();
    if(friend)count("friend_open");
    if(step==="start")guide(true);
    if(step==="result"){
      show("manual",false);text("feedback","");
      guide(true);draw();legend();
    }
  });
  window.addEventListener("storage",e=>{
    if(store?.local&&e.key===storageKey&&!e.newValue&&e.oldValue) {
      location.replace(location.pathname);return;
    }
    if(e.key!==storageKey || !e.newValue)return;
    const a=saved();
    if(!a || (answer?.key===a.key && !a.fixed))return;
    key=a.key;order++;busy=false;restore(a);
  });
})();
