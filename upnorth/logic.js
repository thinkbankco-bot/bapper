/* Geometry and share links. No network, clock or DOM. One unit is .001° latitude. */
(function (root) {
  "use strict";
  const limit = (n, lo, hi) => Math.min(hi, Math.max(lo, n));
  function make(mi, words) {
    const [west, east, south, north, left, right, top, bottom] = mi.frame;
    const T = (str, fields = {}) => str.replace(/\{(\w+)\}/g, (_,k) => fields[k] ?? "");
    const W = words.location;
    const latitude = y => limit(Math.round(north - (y-top)/(bottom-top)*(north-south)), south, north);
    const row = lat => top + (north-lat)/(north-south)*(bottom-top);
    const x = lon => left + (lon-west)/(east-west)*(right-left);
    const interpolate = (line,r) => line[0] + (line[1]-line[0])*r;
    const at = (line,lon=mi.compare) => interpolate(line,(lon-west)/(east-west));
    const atX = (line,v) => row(interpolate(line,(v-left)/(right-left)));
    const isLine = a => Array.isArray(a) && a.length===2 && a.every(v=>Number.isInteger(v) && v>=south && v<=north);
    const isAnswer = a => a==="mind" || isLine(a);
    const clamp = n => limit(Math.round(n), south, north);
    function move(line, delta) {
      const step = limit(Math.round(delta), south-Math.min(...line), north-Math.max(...line));
      return line.map(l=>l+step);
    }
    // Two taps and a stroke use the same straight line, in either order.
    // Pin the midpoint when extending a steep stroke would leave Michigan's
    // latitude range. Both saved ends still fit old links and the tally.
    function through(a,b) {
      if (!a || !b || ![a.x,a.y,b.x,b.y].every(Number.isFinite)) return null;
      if (Math.abs(a.x-b.x)<10) return null;
      const mid=limit((a.x+b.x)/2,left+1,right-1);
      const height=limit((a.y+b.y)/2,top,bottom);
      const wanted=(b.y-a.y)/(b.x-a.x);
      const low=Math.max((height-bottom)/(mid-left),(top-height)/(right-mid));
      const high=Math.min((height-top)/(mid-left),(bottom-height)/(right-mid));
      const rate=limit(wanted,low,high);
      const line=[left,right].map(u=>latitude(height+rate*(u-mid)));
      const limited=[a,b].some(p=>Math.abs(atX(line,p.x)-p.y)>3);
      return {line,limited};
    }
    const mileDelta = (a,b) => (a-b)*.069;
    const miles = n => Math.round(Math.abs(n));
    const units = n => (n===1 ? W.mile : T(W.miles,{n:n.toLocaleString("en-US")}));
    const gap = (n,nearest=1) => ({
      miles:units(nearest * Math.round(Math.abs(n)/nearest)), direction:n>0?W.north:W.south
    });
    const homeMiles = (line,county) => mileDelta(at(line,county[2]),county[3]);
    const compare = (a,b) => mileDelta(at(a),at(b));
    const dir = n => n>0?W.north:W.south;
    const describe = (label,distance,bridge=false) => {
      const name = bridge ? T(W.bridge,{name:label}) : label;
      const d=miles(distance);
      if (d<=1) return name;
      if (d<3) return T(W.by,{name});
      if (d<=7) return T(W.just,{name,direction:dir(distance)});
      return T(W.far,{name,...gap(distance)});
    };
    // A few Census place centers coincide at .001° resolution. Give a list
    // pick the closest free latitude (at most .001° away in this edition).
    // A flat line can then keep its name across a reload or share without a
    // place identifier, location of the tap or any extra fields in the URL.
    const exact=new Map();
    const pickLats=mi.places.map(([name,,lat,size])=>{
      const v=[lat,lat+1,lat-1,lat+2,lat-2].find(n=>n>=south && n<=north && !exact.has(n));
      exact.set(v,size===2?T(W.bridge,{name}):name);
      return v;
    });
    // Reserve county centers after towns so existing place links retain
    // their labels. A county shortcut never supplies a player's home.
    const countyLats=new Map(mi.counties.map(([id,name,,lat])=>{
      let v=lat;
      for (let i=1;exact.has(v);i++) v=lat+(i%2?1:-1)*Math.ceil(i/2);
      exact.set(v,T(words.instructions.county,{county:name}));
      return [id,v];
    }));
    function nameOf(line) {
      if (line==="mind") return words.instructions.mind;
      if (line[0]===line[1] && exact.has(line[0])) return exact.get(line[0]);
      // Compare towns at their own longitude. Prefer familiar landmarks when
      // two towns are practically on the same parallel.
      const ranked = mi.places.map(([name,lon,lat,size])=>{
        const d=mileDelta(at(line,lon),lat);
        return {name,lon,lat,d,size,score:Math.abs(d)+[1.65,0,-.95][size]};
      }).sort((a,b)=>a.score-b.score);
      const best=ranked[0];
      if (Math.abs(line[0]-line[1])>=190) {
        const pollLine=mi.examples.find(([,source,ends])=>source==="wdiv" &&
          ends[0]!==ends[1] && ends.every((v,i)=>Math.abs(v-line[i])<22));
        if (pollLine) return pollLine[0];
        for (const [name,anchors] of mi.routeNames) {
          if (anchors.every(([lon,lat])=>Math.abs(mileDelta(at(line,lon),lat))<=3.8))
            return T(W.road,{name});
        }
        // Don't invent a second coast if a steep line only touches one.
        let pair=null, merit=Infinity;
        const close=ranked.filter(t=>Math.abs(t.d)<4 && t.name.length<=15);
        for (const a of close) for (const b of close) {
          const span=b.lon-a.lon;
          if (span<1.33 || Math.abs(a.lat-b.lat)<70 || a.name.length+b.name.length>23) continue;
          const score=a.score+b.score-span*.64;
          if (score<merit) { merit=score; pair={a:a.name,b:b.name}; }
        }
        if (pair) return T(W.pair,pair);
      }
      return describe(best.name,best.d,best.size===2);
    }
    const townAt = lat => nameOf([lat,lat]);
    function headToHead(mine,theirs) {
      if (theirs==="mind") return mine==="mind"?W.bothMind:W.otherMind;
      if (mine==="mind") return T(W.theirPick,{name:nameOf(theirs)});
      const d=compare(mine,theirs);
      if (mine[0]===theirs[0] && mine[1]===theirs[1]) return W.same;
      return miles(d)===0? W.tie:T(W.friends,gap(d));
    }
    function medianLine(lines) {
      if (!lines.length) return null;
      const ordered=lines.slice().sort((a,b)=>at(a)-at(b) || a[0]-b[0]);
      const mid=ordered.length>>1;
      return ordered.length%2 ? ordered[mid] : ordered[mid].map((v,i)=>(v+ordered[mid-1][i])/2);
    }
    // Compact, versioned and checked for common truncation/typing mistakes.
    // The link is public. No location of origin, browser number or time in it.
    function check(s) {
      let h=23;
      for (let i=0;i<s.length;i++) h=(h*31+s.charCodeAt(i))%1291;
      return h.toString(36).padStart(2,"0");
    }
    function encode(line,hand) {
      if (!isAnswer(line) || !Number.isSafeInteger(hand) || hand<1 || hand>2147483647) return "";
      const body="u1"+(line==="mind"?"m":"l"+line.map(n=>(n-south).toString(36).padStart(3,"0")).join(""))+"-"+hand.toString(36);
      return "#"+body+check(body);
    }
    function decode(hash) {
      const match=/^#(u1(m|l([a-z0-9]{3})([a-z0-9]{3}))-([1-9a-z][a-z0-9]{0,6}))([a-z0-9]{2})$/.exec(hash);
      if (!match || check(match[1])!==match[6]) return null;
      const line=match[2]==="m"?"mind":[parseInt(match[3],36)+south,parseInt(match[4],36)+south];
      const hand=parseInt(match[5],36);
      return isAnswer(line) && hand>=1 && hand<=2147483647 ? {line,hand}:null;
    }
    return {T,latitude,row,at,atX,x,south,north,left,right,top,bottom,isLine,isAnswer,
      move,through,clamp,compare,homeMiles,miles,units,gap,nameOf,pickLats,countyLats,townAt,headToHead,medianLine,encode,decode};
  }
  root.UpNorthLogic = make;
})(globalThis);
