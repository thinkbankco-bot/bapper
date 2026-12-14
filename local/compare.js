// The report is a dated snapshot. Changing a control only selects a row.
(() => {
  const $ = id=>document.getElementById("lc-"+id);
  const table=JSON.parse($("data").textContent);
  const town=$("t"),kind=$("c"),list=$("rows");
  const points=[...document.querySelectorAll(".compare .lc-dot")];
  let answer="g";
  function refresh(){
    const values=table[town.value+"/"+kind.value]?.[answer] || [];
    const lines = values.length ? values : ["No names returned in this search."];
    list.replaceChildren(...lines.map(name=>{
      const row=document.createElement("li");
      row.textContent=name;
      return row;
    }));
    $("go").href="/local/search-report/#t="+encodeURIComponent(town.value)+"&c="+encodeURIComponent(kind.value);
    for(const point of points){
      const active=point.dataset.t===town.value;
      point.setAttribute("aria-pressed",String(active));
      point.classList.toggle("is-on",active);
    }
    for(const button of $("sw").children)button.setAttribute("aria-pressed",String(button.dataset.v===answer));
  }
  for(const button of $("sw").children)button.onclick=()=>{answer=button.dataset.v;refresh()};
  for(const point of points){
    const select=()=>{town.value=point.dataset.t;refresh()};
    point.addEventListener("click",select);
    point.addEventListener("keydown",event=>{
      if(event.key==="Enter"||event.key===" "){event.preventDefault();select()}
    });
  }
  kind.onchange=town.onchange=refresh;
  // As in the original Search Report sampler, vary the initial example.
  kind.selectedIndex=Math.floor(Math.random()*kind.options.length);
  town.selectedIndex=Math.floor(Math.random()*town.options.length);
  refresh();
})();
