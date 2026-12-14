// Calendar and service windows have already passed the planner's checks.
// The phone only chooses which of those windows still apply.
(() => {
  const zone = 'America/Detroit'
  const date = new Intl.DateTimeFormat('en-CA', { timeZone: zone, year:'numeric',month:'2-digit',day:'2-digit' })
  const clock = new Intl.DateTimeFormat('en-US',{timeZone: zone,hour:'numeric',minute:'2-digit'})
  const time = n=>clock.format(n).replace(':00','')
  const all = selector => [...document.querySelectorAll(selector)]
  const visible = el => el && !el.closest('[hidden]')
  function sync(){
    for(const a of all('.jump a[href^="#"]')){
      const target=document.getElementById(a.hash.slice(1))
      a.hidden=!visible(target)
      if (target?.classList.contains('group') && a.querySelector('b'))
        a.querySelector('b').textContent=target.querySelectorAll('.place:not([hidden])').length
    }
  }
  const services=all('[data-windows]').map(el=>({
    el, times:JSON.parse(el.dataset.windows), tag:el.querySelector('.tonight'), facts:el.querySelector('details')
  }))
  function refresh(){
    const now=Date.now()
    const parts=Object.fromEntries(date.formatToParts(now).map(x=>[x.type,x.value]))
    const day=[parts.year,parts.month,parts.day].join('-')
    for(const {el,times,tag,facts} of services){
      const fresh=day<=el.dataset.through
      if(el.dataset.active!==String(fresh)) {
        el.dataset.active=String(fresh)
        facts.open=fresh
        facts.querySelector('summary').hidden=fresh
      }
      const slot=fresh && times[day]?.find(([,end])=>end>now+20*60000)
      tag.hidden=!slot
      if(slot){
        const [start,end]=slot
        tag.textContent='Today '+(start>now?time(start)+' to ':'until ')+time(end)+' · confirm'
      } else tag.textContent=''
    }
    for(const row of all('.ev[data-until]'))row.hidden=now>=Number(row.dataset.until)
    for(const list of all('.day,.week,.events'))list.hidden=!list.querySelector('.ev:not([hidden])')
    const empty=document.querySelector('.empty')
    if(empty)empty.hidden=!!document.querySelector('.ev:not([hidden])')
    sync()
  }
  refresh()
  window.setInterval(()=>{if(!document.hidden)refresh()},60000)
  window.addEventListener('pageshow',refresh)
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh()})
  const hoods=document.querySelector('.hoods')
  if(hoods)hoods.addEventListener('click',evt=>{
    const button=evt.target.closest('button')
    if(!button)return
    const id=button.dataset.hood
    for(const b of hoods.querySelectorAll('button'))b.setAttribute('aria-pressed',String(b===button))
    for(const p of all('.place'))p.hidden=Boolean(id)&&p.dataset.area!==id
    for(const group of all('.group'))group.hidden=!group.querySelector('.place:not([hidden])')
    for(const pair of all('.pair'))pair.hidden=[...pair.querySelectorAll('a')].some(a=>!visible(document.getElementById(a.hash.slice(1))))
    const pairs=document.getElementById('pairs')
    if(pairs)pairs.hidden=!pairs.querySelector('.pair:not([hidden])')
    for(const a of all('a[data-plan]'))a.href=id?a.dataset.plan+encodeURIComponent(id):a.dataset.all
    const landmarks=document.getElementById('landmarks')
    if(landmarks)landmarks.hidden=Boolean(id)
    document.getElementById('hoodStatus').textContent=all('.place:not([hidden])').length+' places showing'
    sync()
  })
  const roll=document.getElementById('rollTown')
  if(roll)roll.onclick=()=>{
    const towns=JSON.parse(roll.dataset.towns)
    location.href='./'+towns[Math.floor(Math.random()*towns.length)]+'/'
  }
})()
