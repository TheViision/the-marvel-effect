"use strict";

// The same calendar, ranked by either revenue or copies. Keep the missing month visible.
(() => {
  const matrix = $("#month-matrix");
  const pop = $("#month-float");
  const monthName = key => new Date(key+"-01T12:00:00Z").toLocaleDateString(
    "en-US",{month:"long",year:"numeric", timeZone:"UTC"}
  );
  const nodes = $$("#month-matrix button");
  let active = 0;
  nodes.forEach((node,i)=>{
    node.onpointerenter = event => { if(event.pointerType==="mouse") reveal(i); };
    node.onfocus = () => reveal(i);
    node.onclick = () => reveal(i);
    node.onblur = hide;
    node.onkeydown = event => {
      const next = {ArrowLeft:i-1, ArrowRight:i+1, ArrowUp:i-3, ArrowDown:i+3, Home:0, End:nodes.length-1};
      if (event.key === "Escape") hide();
      if (Object.hasOwn(next,event.key)) {
        event.preventDefault();
        nodes[Math.min(nodes.length-1, Math.max(0,next[event.key]))].focus();
      }
    };
  });

  function hide() {
    pop.hidden = true;
    nodes[active].classList.remove("inspected");
  }

  function reveal(i) {
    hide();
    nodes[active].tabIndex = -1;
    active = i;
    const node = nodes[i];
    node.classList.add("inspected");
    node.tabIndex = 0;
    pop.innerHTML = `<strong>${node.dataset.date}</strong><span>${node.dataset.value}</span>`;
    pop.hidden = false;
    const box = node.getBoundingClientRect();
    const area = matrix.getBoundingClientRect();
    const center = box.left-area.left+box.width/2;
    pop.style.left = Math.max(0,Math.min(area.width-pop.offsetWidth, center-pop.offsetWidth/2))+"px";
    pop.style.top = (box.top - area.top - pop.offsetHeight - 4) + "px";
  }

  function colorMonths(key) {
    hide();
    const {names,tally} = winners[key];
    timeline.forEach(({month,index},i) => {
      const el = nodes[i];
      el.dataset.date = monthName(month);
      if (index < 0) {
        el.dataset.value = "No data recorded";
      } else {
        const value = name => sales[name][key][index];
        const leader = names[index];
        el.style.setProperty("--dot",colors[leader]);
        const amount = key==="revenue" ? money(value(leader)) : value(leader).toLocaleString("en-US")+" copies";
        el.dataset.value = `${leader} · ${amount}`;
      }
      el.setAttribute("aria-label",el.dataset.date+", "+el.dataset.value);
    });
    $("#month-totals").innerHTML = tally.map(({character:name,n})=>
      `<span style="--dot:${colors[name]}"><i></i>${name} <b>${n}</b></span>`
    ).join("");
    $$("[data-lead]").forEach(b=>b.setAttribute("aria-pressed",b.dataset.lead===key));
  }
  matrix.onpointerleave = event => { if(event.pointerType==="mouse") hide(); };
  window.addEventListener("resize",hide);
  document.addEventListener("pointerdown",e=>{ if(!matrix.contains(e.target)) hide(); });
  $$("[data-lead]").forEach(b=>b.onclick = () => colorMonths(b.dataset.lead));
  colorMonths("revenue");
})();

// Compare the same three premieres over three time windows. No regression adjustment.
(() => {
  const filmsInStudy = models.map(model=>filmByMonth.get(model.date.slice(0,7)));
  const notes = {
    1: "Each arrow compares the film’s release month with the month before it.",
    3: "Each arrow compares the three months starting with release against the three months just before it.",
    0: "Each arrow compares all recorded months from release onward with all recorded months before it. The lengths of the two periods vary by film."
  };
  const scale = 1600000;
  // The build computes all periods in R, including their denominators.
  const abbrev = n => (n<0?"−":"+")+short(Math.abs(n),true, Math.abs(n)>=1e6?2:0);
  const pct = n => (Math.abs(n)*100).toFixed(1)+"%";
  const axis = $(".rules");
  for (let n=-3; n<=3; n++) {
    const guide = document.createElement("span");
    guide.className = n ? "tick" : "origin";
    guide.style.left = (50+50*n*500000/scale)+"%";
    guide.innerHTML = `<i>${n===0 ? "$0" : abbrev(n*500000)}</i>`;
    axis.append(guide);
  }
  const lines = filmsInStudy.map(film => {
    const el = document.createElement("div");
    el.className = "swing-line";
    el.style.setProperty("--series",colors[film.character]);
    el.innerHTML = `<div class="film-name">${film.title} <span>${displayMonth(film.date)}</span></div>
      <span class="arrow-shaft" aria-hidden="true"></span><b class="arrow-value"></b>`;
    $("#arrows").append(el);
    return el;
  });

  function periodLabel(g,label) {
    const count = g.count>1 ? ` · ${g.count} mo.` : "";
    return `<td data-column="${label}">${money(g.mean)}<small>${g.period}${count}</small></td>`;
  }
  // Move the arrow and its label together, including when they cross zero.
  const displayed = [];
  function paint(i,delta) {
    const el = lines[i];
    displayed[i] = delta;
    const reach = 50*delta/scale;
    el.style.setProperty("--reach",Math.abs(reach)+"%");
    el.style.setProperty("--point",(50+reach)+"%");
    el.classList.toggle("negative",delta<0);
    el.querySelector(".arrow-value").textContent = abbrev(delta);
  }
  let frame;
  function updateArrows(stats) {
    cancelAnimationFrame(frame);
    if (!displayed.length || matchMedia("(prefers-reduced-motion: reduce)").matches) {
      stats.forEach((stat, i)=>paint(i,stat.delta));
      return;
    }
    const from = displayed.slice();
    const start = performance.now();
    function move(now) {
      const t = Math.min(1, Math.max(0,(now-start)/470));
      const progress = t*t*(3-2*t);
      stats.forEach(({delta}, i)=>paint(i,from[i]+progress*(delta-from[i])));
      if (t<1) frame = requestAnimationFrame(move);
    }
    frame = requestAnimationFrame(move);
  }

  function show(w) {
    $$("[data-window]").forEach(b=>b.setAttribute("aria-pressed",Number(b.dataset.window)===w));
    const stats = windows[w];
    updateArrows(stats);
    $("#window-data").innerHTML = stats.map(({before,after,delta},i) => {
      const el = lines[i];
      el.setAttribute("role","img");
      el.setAttribute("aria-label",filmsInStudy[i].title+", "+signed(delta)+" per month. "+money(before.mean)+" before, "+money(after.mean)+" after.");
      return `<tr><th scope="row">${filmsInStudy[i].title.split(": ").at(-1)}</th>${periodLabel(before,"Before")}${periodLabel(after,"After")}<td data-column="Change">${signed(delta)}</td></tr>`;
    }).join("");
    $("#window-note").textContent = notes[w]+" Includes zeroes. No adjustment for other characters’ sales.";
    const {before,after,delta} = stats[1];
    const amt = money(Math.abs(delta));
    const change = pct(stats[1].change);
    const stories = {
      1: `Spider-Man comics brought in <strong>${short(before.mean,true,2)} in June 2017</strong>. In July, when <em>Homecoming</em> opened, revenue fell to ${short(after.mean,true,2)}, a drop of ${change}.`,
      3: `Spider-Man comics averaged ${money(before.mean)} a month from April through June 2017. That average fell to ${money(after.mean)} from July through September, a decline of <strong>${change}</strong>.`,
      0: `Over the full study, Spider-Man’s monthly average <strong>rose by ${amt}</strong>, or ${change}. The data cover ${after.count} months starting with <em>Homecoming</em>, compared with just ${stats[2].after.count} starting with <em>Endgame</em>.`
    };
    $("#window-insight").innerHTML = stories[w];
  }
  $$("[data-window]").forEach(b=>b.onclick=()=>show(Number(b.dataset.window)));
  show(1);
})();
