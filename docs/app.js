"use strict";

const $ = selector => document.querySelector(selector);
const $$ = selector => Array.from(document.querySelectorAll(selector));
const {months, sales, films, models} = projectData;
const defaults = ["Spider-Man", "Avengers"];
const colors = {"Spider-Man":"#dc3044", "Avengers":"#1769be"};
const accents = ["#008477", "#8a4ab0", "#b25f0e", "#355694", "#a3285e"];
const metricName = {revenue:"Revenue", units:"Estimated units sold"};
const sum = values => values.reduce((total, n) => total + n, 0);
const order = metric => Object.keys(sales).sort((a,b) => sum(sales[b][metric]) - sum(sales[a][metric]));
const money = n => "$" + Math.round(n).toLocaleString("en-US");
const signed = n => (n < 0 ? "−" : "+") + money(Math.abs(n));
function short(n, dollars=true, precision=1) {
  const scale = n >= 1e9 ? 1e9 : n >= 1e6 ? 1e6 : n >= 1e3 ? 1e3 : 1;
  return (dollars ? "$" : "") + +(n / scale).toFixed(precision)
    + ({1:"", 1000:"K", 1000000:"M", 1000000000:"B"})[scale];
}
const displayMonth = month => new Date(month.slice(0,7) + "-01T12:00:00Z")
  .toLocaleDateString("en-US", {month:"short", year:"numeric", timeZone:"UTC"});
const filmByMonth = new Map(films.map(film => [film.date.slice(0,7), film]));
const chart = $("#plot");
const svg = $(".series");
const tooltip = $(".tooltip");
let selected = [...defaults];
let metric = "revenue";
let showOthers = true;
let currentIndex = -1;
let layout;

// Keep a slot for every calendar month. An absent value is a break in a line.
const timeline = [];
for (let year = 2012; year <= 2019; year++) {
  $("#year").add(new Option(year, year));
  for (let i=1; i<=12; i++) {
    const month = year + "-" + String(i).padStart(2, "0");
    if (month <= months.at(-1)) timeline.push({month, index:months.indexOf(month)});
  }
}
function pathFor(values, dates, x, y) {
  let pen = "M", path = "";
  dates.forEach(({index}, i) => {
    if (index < 0) { pen = "M"; return; }
    path += `${pen}${x(i).toFixed(2)},${y(values[index]).toFixed(2)}`;
    pen = "L";
  });
  return path;
}
function ink(name) {
  return colors[name] || accents[selected.filter(n => !colors[n]).indexOf(name)];
}
function legend() {
  $("#selected").innerHTML = selected.map(name => `<button style="--color:${ink(name)}"
    title="Edit comparison" aria-label="${name}, edit comparison">${name}</button>`).join("");
  $("#context").textContent = `${15 - selected.length} other characters`;
  $("#context").setAttribute("aria-pressed", showOthers);
  $$("[data-metric]").forEach(b => b.setAttribute("aria-pressed", b.dataset.metric === metric));
  $$("#selected button").forEach((button, index) => {
    button.onclick = openComparison;
    button.onpointerenter = () => emphasize(selected[index]);
    button.onpointerleave = () => emphasize(null);
  });
}
function emphasize(name) {
  $$(".series-line").forEach(line => {
    line.style.opacity = !name || line.dataset.name === name ? 1 : .14;
  });
}

function drawChart() {
  const width = chart.clientWidth, height = chart.clientHeight;
  if (!width || !height) return;
  hideReadout();
  const compact = width < 620;
  const year = $("#year").value;
  const dates = timeline.filter(d => d.month.startsWith(year));
  const other = showOthers ? Object.keys(sales).filter(name => !selected.includes(name)) : [];
  const names = [...other, ...selected.toReversed()];
  const max = Math.max(...names.flatMap(name => dates.map(d => sales[name][metric][d.index] || 0)));
  const step = [1,10,100,500,1000,2000,5000,10000,20000,25000,50000,100000,200000,250000,500000,1000000]
    .find(s => max <= s*5);
  const ticks = Math.max(3, Math.ceil(max/step));
  const left = compact ? 48 : 62, right = width - (compact ? 9 : 17);
  const top = 18, floor = height - 35;
  const x = i => left + (right-left) * i/(dates.length-1);
  const y = value => floor - (floor-top) * value/(ticks*step);
  layout = {dates, x, y, top, floor, left, right, width, height, other};
  const pieces = [];
  for (let j=0; j<=ticks; j++) {
    const yp = y(j*step);
    const label = short(j*step,metric==="revenue",2);
    pieces.push(`<path d="M${left},${yp}H${right}" stroke="${j ? "#e0e1e3" : "#909296"}"/>
      <text x="${left-12}" y="${yp+4}" text-anchor="end">${label}</text>`);
  }
  dates.forEach(({month}, i) => {
    if (year ? (compact && i%2) : (!month.endsWith("-01") || (width < 395 && i%24))) return;
    const label = year ? displayMonth(month).split(" ")[0] : month.slice(0,4);
    pieces.push(`<text class="tick" x="${x(i)}" y="${floor+24}" text-anchor="middle">${label}</text>`);
  });
  for (const name of names) {
    const focus = selected.includes(name);
    const path = pathFor(sales[name][metric], dates, x, y);
    pieces.push(`<path class="series-line" data-name="${name}" d="${path}"
      stroke="${focus ? ink(name) : "#c4c7ce"}" stroke-opacity="${focus ? 1 : .7}"
      stroke-width="${focus ? (compact ? 2 : 2.7) : 1.15}"/>`);
  }
  if (!max) pieces.push(`<text x="${(left+right)/2}" y="${y(1.5)}" text-anchor="middle" class="halo">No sales recorded in ${year}</text>`);
  if ($("#releases").checked) pieces.push(releaseMarks(year));
  pieces.push('<g id="crosshair"></g>');
  svg.innerHTML = pieces.join("");
  $("#chart-summary").textContent = `${metricName[metric]} for ${selected.join(", ")} from
    ${displayMonth(dates[0].month)} to ${displayMonth(dates.at(-1).month)}.
    ${dates.some(d => d.index < 0) ? "March 2017 is missing." : ""}`;
}

// Label the releases analyzed in the study. Keep the rest as inspectable dots.
function releaseMarks(year) {
  const {dates,x,y,width,top,floor,left,right} = layout;
  const labels = {
    "2012-05":["The Avengers", .08],
    "2015-05":["Age of Ultron", .26],
    "2017-07":["Homecoming", .13],
    "2019-04":["Endgame", .08]
  };
  let marks = "";
  const occupied = [];
  dates.forEach(({month,index}, i) => {
    const film = filmByMonth.get(month);
    if (!film || !selected.includes(film.character)) return;
    const cx = x(i), cy = y(sales[film.character][metric][index]);
    const color = ink(film.character);
    const caption = labels[month];
    const narrow = width < 520;
    const primary = month === "2015-05" || month === "2017-07";
    if (year || (caption && (!narrow || (width > 300 && primary)))) {
      const title = year ? film.title.split(": ").at(-1) : caption[0];
      const labelWidth = title.length*7.2 + 14;
      const offset = !year && width < 560 && month === '2017-07' ? -17 : 0;
      const tx = Math.min(right-labelWidth/2, Math.max(left + labelWidth/2, cx + offset));
      const ty = top + (floor-top)*(year ? .05 : narrow ? (month==="2015-05" ? .35 : .12) : caption[1]);
      const crowded = labelWidth > right-left || occupied.some(([px,py]) => Math.abs(px-tx)<labelWidth && Math.abs(py-ty)<42);
      if (!crowded && cy > ty+46) {
        occupied.push([tx,ty]);
        marks += `<path d="M${cx},${ty+25}V${cy}" stroke="#777c83" stroke-dasharray="2 3"/>
          <text x="${tx}" y="${ty}" class="annotation halo" text-anchor="middle">${title}</text>
          <text x="${tx}" y="${ty+16}" class="date halo" text-anchor="middle">${displayMonth(month)}</text>`;
      }
    }
    marks += `<circle cx="${cx}" cy="${cy}" r="5" stroke="white" stroke-width="2" fill="${color}"/>
      <circle cx="${cx}" cy="${cy}" r="6" stroke="${color}" stroke-width="1"/>`;
  });
  return marks;
}
function inspect(i, pointerY) {
  const {dates, x, y, top, floor, width, other} = layout;
  currentIndex = i;
  const {month,index} = dates[i];
  const cx = x(i);
  const film = filmByMonth.get(month);
  const value = name => sales[name][metric][index];
  const names = [...selected];
  const closest = other.find(n => Math.abs(y(value(n))-pointerY) < 5);
  if (closest && !names.some(n => Math.abs(y(value(n))-pointerY)<6)) names.push(closest);
  let tip = `<strong>${displayMonth(month)}</strong>`;
  let marks = `<path d="M${cx},${top}V${floor}" stroke="#444" stroke-width="1"/>`;
  if (index === -1) tip += "No data reported";
  else for (const name of names) {
    const color = ink(name) || "#646970";
    const number = metric === "revenue" ? money(value(name)) : value(name).toLocaleString("en-US");
    tip += `<div class="row"><span class="key" style="--color:${color}">${name}</span> <b>${number}</b></div>`;
    marks += `<circle cx="${cx}" cy="${y(value(name))}" r="5" fill="${color}" stroke="white" stroke-width="2"/>`;
  }
  if (film && $("#releases").checked && selected.includes(film.character)) {
    tip += `<div class="film-note">${film.title} released</div>`;
  }
  $("#crosshair").innerHTML = marks;
  tooltip.innerHTML = tip;
  tooltip.hidden = false;
  const tw = tooltip.offsetWidth;
  const tx = cx + 16 + tw < width ? cx + 16 : Math.max(0, cx-16-tw);
  tooltip.style.left = tx+"px";
  tooltip.style.top = (width < 520 ? 0 : 15)+"px";
  $("#readout").textContent = tooltip.innerText;
}
function hideReadout() {
  tooltip.hidden = true;
  if ($("#crosshair")) $("#crosshair").replaceChildren();
  currentIndex = -1;
}
function pointer(event) {
  const {dates, left, right} = layout;
  const box = chart.getBoundingClientRect();
  const ratio = (event.clientX-box.left-left)/(right-left);
  inspect(Math.max(0, Math.min(dates.length-1, Math.round(ratio*(dates.length-1)))), event.clientY-box.top);
}
chart.onpointermove = pointer;
chart.onpointerdown = pointer;
chart.onpointerleave = e => { if (e.pointerType !== "touch") hideReadout(); };
chart.onblur = hideReadout;
chart.onkeydown = e => {
  const last = layout.dates.length-1;
  if (e.key === "Escape") return hideReadout();
  const positions = {ArrowRight:currentIndex+1, ArrowLeft:currentIndex<0 ? last : currentIndex-1, Home:0, End:last};
  if (!Object.hasOwn(positions,e.key)) return;
  e.preventDefault();
  inspect(Math.min(last, Math.max(0, positions[e.key])));
};
document.addEventListener("pointerdown", e => { if (!chart.contains(e.target)) hideReadout(); });

$("#year").onchange = drawChart;
$("#releases").onchange = drawChart;
$("#context").onclick = () => {
  showOthers = !showOthers;
  legend();
  drawChart();
};
$$("[data-metric]").forEach(b => b.onclick = () => {
  metric = b.dataset.metric;
  legend();
  drawChart();
});
const compare = $("#compare-dialog");
function choices(names) {
  $("#choices").innerHTML = order("revenue").map(name =>
    `<label><input type="checkbox" value="${name}" ${names.includes(name) ? "checked":""}>${name}</label>`
  ).join("");
  limitChoices();
}
function limitChoices() {
  const count = $$("#choices :checked").length;
  $$("#choices input").forEach(input => input.disabled = !input.checked && count >= 5);
  $("#apply").disabled = !count;
}
function openComparison() {
  choices(selected);
  compare.showModal();
}
$("#compare").onclick = openComparison;
$("#choices").onchange = limitChoices;
$("#defaults").onclick = () => choices(defaults);
$("#apply").onclick = () => {
  selected = $$("#choices :checked").map(input => input.value);
  showOthers = selected.join() === defaults.join();
  compare.close();
  legend();
  drawChart();
};
$(".dismiss").onclick = () => compare.close();
const expanded = $("#chart-dialog");
const expand = $("#expand-chart");
function expandLabel(open) {
  expand.title = open ? "Close chart" : "Expand chart";
  expand.setAttribute("aria-label", expand.title);
  expand.querySelector("use").setAttribute("href", open ? "#close" : "#expand");
}
expand.onclick = () => {
  if (expanded.open) {
    expanded.close();
    restoreChart();
    return;
  }
  expanded.append($("#sales-card"));
  expandLabel(true);
  expanded.showModal();
  expand.focus();
};
expanded.onclose = restoreChart;
function restoreChart() {
  if (!expanded.contains(chart)) return;
  $("#chart-home").append($("#sales-card"));
  expandLabel(false);
  expand.focus({preventScroll:true});
}
$$("dialog").forEach(d => d.onclick = e => {
  const r = d.getBoundingClientRect();
  if (e.target === d && (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)) d.close();
});

legend();
new ResizeObserver(drawChart).observe(chart);

// Character comparison. Each sparkline is scaled to its own peak.
function disclosure(button, expanded, text) {
  button.setAttribute("aria-expanded", expanded);
  button.firstChild.textContent = (expanded ? "Show fewer" : text) + " ";
}
function rankings() {
  const key = $("#rank-metric").value;
  const all = $("#view-all").getAttribute("aria-expanded") === "true";
  const names = order(key);
  const max = sum(sales[names[0]][key]);
  $("#rank-heading").textContent = key === "revenue" ? "Total revenue" : "Total units";
  $("#leaders").innerHTML = names.slice(0, all ? 15 : 5).map((name, i) => {
    const values = sales[name][key];
    const total = sum(values), peak = Math.max(...values);
    const path = pathFor(values, timeline, j => 180*j/(timeline.length-1), n => 34-30*n/peak);
    const exact = key === "revenue" ? money(total) : total.toLocaleString("en-US");
    return `<li><button style="--color:${colors[name] || "#818a95"};--size:${total/max*100}%"
      data-character="${name}" title="${name} · ${exact}" aria-label="Explore ${name}, ${exact}">
      <span><em>${i+1}</em>${name}</span>
      <svg viewBox="0 0 180 37" preserveAspectRatio="none" aria-hidden="true">
        <path d="${path}" vector-effect="non-scaling-stroke"/></svg>
      <span class="bar"></span><b>${short(total,key === "revenue",2)}</b>
    </button></li>`;
  }).join("");
}
$("#leaders").onclick = e => {
  const row = e.target.closest("button");
  if (row) focusSeries(row.dataset.character, $("#rank-metric").value);
};
function focusSeries(name, key, date) {
  selected = [name];
  metric = key;
  showOthers = false;
  $("#year").value = date ? date.slice(0,4) : "";
  if (date) $("#releases").checked = true;
  legend();
  drawChart();
  $("#sales").scrollIntoView();
  chart.focus({preventScroll:true});
  if (date) inspect(layout.dates.findIndex(d => d.month === date.slice(0,7)));
}
$("#rank-metric").onchange = rankings;
$("#view-all").onclick = function() {
  const expand = this.getAttribute("aria-expanded") !== "true";
  disclosure(this, expand, "View all 15 characters");
  rankings();
  if (!expand) $(".ranks").scrollIntoView({block:"nearest"});
};
rankings();

// A common zero line keeps the three estimates and intervals comparable.
const position = n => (n + 1600000) / 2600000 * 100;
function renderEffects() {
  const ticks = [-1500000,-1000000,-500000,0,500000,1000000];
  const guides = ticks.map(n => `<i class="guide ${n===0?"zero":""}" style="left:${position(n)}%">
    <span>${n<0?"−":""}${short(Math.abs(n))}</span></i>`).join("");
  $("#effects").innerHTML = `<div class="effect-axis" aria-hidden="true">${guides}</div>` +
    models.map(({date,estimate,se}, i) => {
      const film = filmByMonth.get(date.slice(0,7));
      const lower = estimate-1.96*se, upper = estimate+1.96*se;
      return `<button class="effect" style="--color:${colors[film.character]}" aria-controls="detail"
        aria-label="${film.title}, ${signed(estimate)}, interval ${signed(lower)} to ${signed(upper)}">
        <span>${film.title}<small>${displayMonth(date)}</small></span>
        <span class="track"><span class="interval" style="left:${position(lower)}%;width:${position(upper)-position(lower)}%"></span></span>
        <b>${signed(estimate)}</b>
      </button>`;
    }).join("");
  $$(".effect").forEach((button,i) => button.onclick = () => showModel(i));
  showModel(1);
}
function showModel(index) {
  $$(".effect").forEach((button,i) => button.setAttribute("aria-pressed", index===i));
  const m = models[index];
  const film = filmByMonth.get(m.date.slice(0,7));
  const row = (name,a,b) => `<tr><th scope="row">${name}</th><td>${money(a)}</td><td>${money(b)}</td>
    <td>${signed(b-a)}</td></tr>`;
  const direction = m.estimate < 0 ? "less" : "more";
  $("#detail").innerHTML = `<h4>${film.title}</h4>
    <p>Relative to the other characters, ${film.character} earned <strong>${money(Math.abs(m.estimate))} ${direction}</strong> per month after the release.</p>
    <table>
      <thead><tr><th scope="col">Monthly mean</th><th scope="col">Before</th><th scope="col">After</th><th scope="col">Change</th></tr></thead>
      <tbody>${row(film.character,m.before,m.after)}${row("Others",m.comparisonBefore,m.comparisonAfter)}</tbody>
    </table>
    <p class="model-meta">${m.n} observations &nbsp; · &nbsp; R² = ${m.r2} &nbsp; · &nbsp; Standard error ${money(m.se)}</p>`;
}
renderEffects();

const franchiseSelect = $("#franchise");
const moreFilms = $("#more-films");
for (const name of Array.from(new Set(films.map(f => f.character))).sort()) {
  franchiseSelect.add(new Option(name,name));
}
function filmChart() {
  const franchise = franchiseSelect.value;
  const list = films.filter(f => !franchise || f.character === franchise);
  if ($("#film-sort").value === "gross") list.sort((a,b) => b.gross-a.gross);
  const all = moreFilms.getAttribute("aria-expanded") === "true";
  moreFilms.hidden = list.length <= 7;
  const highest = Math.max(...films.map(f => f.gross));
  $("#films").innerHTML = list.slice(0,all ? list.length : 7).map(f =>
    `<li class="film-row" style="--color:${colors[f.character] || "#818a95"};--size:${f.gross/highest*100}%"
       title="${f.title} · ${money(f.gross)}">
      ${months.includes(f.date.slice(0,7))
        ? `<button data-date="${f.date}">${f.title}</button>` : `<span>${f.title}</span>`}
      <time datetime="${f.date}">${f.date.slice(0,4)}</time>
      <span class="bar"></span><b>${short(f.gross,true,2)}</b>
    </li>`).join("");
}
$("#films").onclick = e => {
  const date = e.target.dataset.date;
  if (date) focusSeries(filmByMonth.get(date.slice(0,7)).character,"revenue",date);
};
franchiseSelect.onchange = filmChart;
$("#film-sort").onchange = filmChart;
moreFilms.onclick = function() {
  const expand = this.getAttribute("aria-expanded") !== "true";
  disclosure(this,expand,"Show all 25 films");
  filmChart();
  if (!expand) $(".films-card").scrollIntoView({block:"nearest"});
};
filmChart();

const menu = $(".menu");
function toggleMenu(open) {
  menu.setAttribute("aria-expanded",open);
  $("#nav").classList.toggle("open",open);
  menu.querySelector("use").setAttribute("href",open ? "#close" : "#menu");
}
menu.onclick = () => toggleMenu(menu.getAttribute("aria-expanded") !== "true");
document.addEventListener("click",e => { if (!menu.contains(e.target)) toggleMenu(false); });
document.addEventListener("keydown",e => {
  if (e.key === "Escape" && menu.getAttribute("aria-expanded")==="true") {
    toggleMenu(false);
    menu.focus();
  }
});
const links = $$("nav a");
function readingProgress() {
  const range = document.documentElement.scrollHeight - window.innerHeight;
  const percent = Math.max(0,Math.min(100,100*window.scrollY/range));
  $("header").style.setProperty("--progress",percent+"%");
  const active = percent>99.8 ? links.at(-1) :
    links.findLast(a => $(a.hash).getBoundingClientRect().top < 130);
  links.forEach(a => {
    if (a===active) a.setAttribute("aria-current","location");
    else a.removeAttribute("aria-current");
  });
}
window.addEventListener("scroll",readingProgress,{passive:true});
new ResizeObserver(readingProgress).observe(document.body);

