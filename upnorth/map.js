/* All paths share a 360-unit viewBox. Only the anonymous crowd is drawn on
   canvas. One's own stroke, a friend's stroke and place labels stay vector. */
(() => {
  "use strict";
  const get=id=>document.getElementById(id);
  function graphic(type, attrs, parent) {
    const node=document.createElementNS("http://www.w3.org/2000/svg",type);
    for (const [k,v] of Object.entries(attrs)) node.setAttribute(k,v);
    parent.append(node);
    return node;
  }
  window.UpNorthMap = function(mi,words,L) {
    const chart=get("chart"), svg=get("print"),glass=get("glass"),canvas=get("band");
    const highlight=get("county-ink");
    const handles=[get("west"),get("east")],offsets=[36,324];
    const lookup=new Map(mi.counties.map(c=>[c[0],c]));
    const towns=svg.querySelector(".towns");
    const markers=[...towns.children].map(group=>{
      const id=Number(group.dataset.place);
      const [,lon,lat]=mi.places[id];
      return {id,x:L.x(lon),y:L.row(lat),text:group.querySelector("text")};
    });
    // Tapping a name gives the exact same line as selecting that place.
    // A near miss at the Straits goes to the closer of the two dots.
    function placeAt(p) {
      let id=null,best=Infinity;
      for (const m of markers) {
        const b=m.text.getBBox(),x=p.x-m.x,y=p.y-m.y;
        const dx=Math.max(b.x-x,0,x-b.x-b.width);
        const dy=Math.max(b.y-y,0,y-b.y-b.height);
        const d=Math.min(Math.hypot(x,y),Math.hypot(dx,dy));
        if(d<=4.2 && d<best) { best=d;id=m.id; }
      }
      return id;
    }
    function anchor(p) {
      const id=placeAt(p);
      if(id==null) return {x:p.x,y:p.y};
      return {x:L.x(mi.places[id][1]),y:L.row(L.pickLats[id])};
    }
    let frame=0;
    function point(e) {
      const b=chart.getBoundingClientRect();
      return {x:(e.clientX-b.left)/b.width*360,y:(e.clientY-b.top)/b.height*360};
    }
    const coords=line=>({x1:0,y1:L.atX(line,0),x2:360,y2:L.atX(line,360)});
    const ink=(line,paint,weight,dash="",opacity=1)=>graphic("line",{
      ...coords(line),stroke:"var(--"+paint+")","stroke-width":weight,
      "stroke-dasharray":dash || "none",opacity,class:"ink"
    },glass);
    function layer({step,line,friend,district,median,example,pin,preview=false}) {
      const placing=step==="line" && L.isLine(line),reveal=step==="result";
      glass.replaceChildren();
      get("surface").hidden=reveal;
      get("surface").setAttribute("aria-label",placing?words.access.move:words.access.tap);
      const c=placing && lookup.get(district);
      highlight.setAttribute("d",c ? c[4] : "");
      if (reveal && example) {
        const area=example[1]==="dnr";
        if (area) ink(example[2],"ref",16,"",.28);
        ink(example[2],"outline",5,"2 6");
        ink(example[2],"ref",2.8,"2 6");
      }
      if(reveal && median){
        ink(median,"outline",5.5);
        ink(median,"middle",2.8);
      }
      if(reveal && L.isLine(friend)){
        ink(friend,"outline",7,"11 7");
        ink(friend,"guest",4.7,"11 7");
      }
      if(L.isLine(line)){
        if(pin) {
          ink(line,"outline",6,"7 5");
          ink(line,"actor",3.5,"7 5");
        }
        else{
          if(reveal && median && Math.abs(L.compare(median,line))<6) ink(median,"middle",10);
          if(reveal && L.isLine(friend) && Math.abs(L.compare(friend,line))<6) ink(friend,"guest",9,"10 8");
          ink(line,"outline",7.3);
          ink(line,"actor",4.6);
        }
      }
      // Put the single SVG name layer above every stroke, including on
      // returning players' results. There is no duplicate set of labels.
      if(pin) {
        const center={cx:pin.x,cy:L.atX(line,pin.x)};
        graphic("circle",{...center,r:9,stroke:"var(--actor)","stroke-width":2,fill:"var(--outline)",class:"origin"},glass);
        graphic("circle",{...center,r:5,fill:"var(--actor)"},glass);
      }
      if(reveal && example){
        const badge=graphic("g",{transform:"translate(126 14)"},glass);
        const t=graphic("text",{x:7,y:15,fill:"var(--btn)","font-size":12,"font-family":"Post, sans-serif"},badge);
        t.textContent=example[0];
        const bg=graphic("rect",{x:0,y:0,width:Math.ceil(t.getComputedTextLength())+14,height:22,rx:5,fill:"var(--push)"},badge);
        badge.prepend(bg);
      }
      const selected=L.isLine(line)&&line[0]===line[1] ? L.pickLats.indexOf(line[0]) : -1;
      for(const group of towns.children)
        group.classList.toggle("chosen-city", Number(group.dataset.place)===selected);
      if(placing || reveal)glass.append(towns);
      else if(towns.parentElement!==svg)svg.append(towns);
      handles.forEach((h,i)=>{
        h.hidden=!placing || !!pin || preview;
        if (h.hidden) return;
        const v=offsets[i];
        h.style.left=v/3.6+"%";
        h.style.top="clamp(24px,"+(L.atX(line,v)/3.6)+"%,calc(100% - 24px))";
        h.setAttribute("aria-valuemin",L.south);
        h.setAttribute("aria-valuemax",L.north);
        h.setAttribute("aria-valuenow",line[i]);
        h.setAttribute("aria-valuetext",L.townAt(line[i]));
      });
    }
    function clear() {
      cancelAnimationFrame(frame);frame=0;canvas.hidden=true;
      canvas.getContext("2d")?.clearRect(0,0,canvas.width,canvas.height);
    }
    function crowd(lines, instant=false) {
      clear();
      if(!lines.length) return;
      const ctx=canvas.getContext("2d");
      if(!ctx) return;
      const n=lines.length;
      const dpr=Math.min(3,Math.max(2,window.devicePixelRatio||1));
      canvas.width=canvas.height=Math.round(360*dpr);
      ctx.setTransform(canvas.width/360,0,0,canvas.width/360,0,0);
      ctx.strokeStyle=getComputedStyle(chart).getPropertyValue("--crowd").trim();
      ctx.lineWidth=n<=12 ? 1.55 : n<=60 ? 1.1 : .74;
      ctx.globalAlpha=n<=12 ? .58 : Math.max(.006,Math.min(.32,1.08/Math.sqrt(n)));
      // Composite the group at bounded opacity so repeated strokes cannot
      // turn the underlying coastline into an opaque bar.
      canvas.style.opacity=n>150 ? ".69" : "1";
      canvas.hidden=false;
      // Interleave the sorted strokes. The band builds everywhere at once.
      let stride=Math.max(1,Math.floor(n*.618034));
      function gcd(a,b){return b ? gcd(b,a%b):a}
      while(gcd(stride,n)!==1)stride++;
      let done=0;
      const start=performance.now();
      const animate=!instant && n>1 && !matchMedia("(prefers-reduced-motion: reduce)").matches;
      const draw=now=>{
        const t=animate?Math.max(0,Math.min(1,(now-start)/540)):1;
        const count=Math.min(n,Math.ceil(n*(1-(1-t)**2)) || 1);
        while(done<count){
          const l=lines[done*stride%n];
          ctx.beginPath();ctx.moveTo(0,L.atX(l,0));ctx.lineTo(360,L.atX(l,360));ctx.stroke();done++;
        }
        if(done<n) frame=requestAnimationFrame(draw);
      };
      draw(start);
    }
    function bind(onTap,onStroke,onDrag,onKey,onCancel) {
      let motion=null;
      const moved=(m,p)=>Math.hypot(p.x-m.start.x,p.y-m.start.y)>6;
      function wire(element,end){
        // Finish a one-finger drawing gesture here. Otherwise Chromium can
        // treat it as a fling and consume the next tap on Start over or Lock.
        // Leave two-finger pinch zoom and ordinary taps to the browser.
        element.addEventListener("touchmove",e=>{
          if(motion?.element===element && e.touches.length===1 && e.cancelable)
            e.preventDefault();
        },{passive:false});
        element.addEventListener("pointerdown",e=>{
          if(!e.isPrimary || e.button!==0 || motion) return;
          motion={start:point(e),id:e.pointerId,moved:false,element};
          element.setPointerCapture?.(e.pointerId);
          if(end!=null)onDrag(end,0,true);
        });
        function matches(e) {
          return motion && motion.id===e.pointerId && motion.element===element;
        }
        element.addEventListener("pointermove",e=>{
          if(!matches(e))return;
          const p=point(e);
          motion.moved ||= moved(motion,p);
          if(end!=null)onDrag(end,p.y-motion.start.y,false);
          else if(motion.moved)onStroke(motion.start,p,false);
        });
        element.addEventListener("pointerup",e=>{
          if(!matches(e))return;
          const p=point(e),m=motion;
          motion=null;
          if(end!=null) onDrag(end,p.y-m.start.y,false,true);
          else if(m.moved || moved(m,p))onStroke(m.start,p,true);
          else if(p.x>=0 && p.y>=0 && p.x<=360 && p.y<=360) onTap(p);
        });
        for(const kind of ["pointercancel","lostpointercapture"])
          element.addEventListener(kind,e=>{
            if(!matches(e))return;
            motion=null;onCancel();
          });
        element.addEventListener("keydown",e=>onKey(e,end));
      }
      const surface=get("surface");
      wire(surface,null);
      // Assistive technology often fires a click without pointer events.
      surface.addEventListener("click",e=>{if(e.detail===0)onTap(null)});
      handles.forEach((node,i)=>wire(node,i));
    }
    function tilt(start,i,dy) {
      const line=start.slice();
      const scale=(L.north-L.south)/(L.bottom-L.top) * (L.right-L.left)/(offsets[1]-L.left);
      line[i]=L.clamp(start[i]-dy*scale);
      return line;
    }
    return { layer,bind,crowd,clear,tilt,anchor,lookup };
  };
})();
