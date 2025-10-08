/* ================= Helpers & state ================= */

const fmt = (s) =>
  `${String(Math.floor(s/60)).padStart(2,"0")}:${String(s%60).padStart(2,"0")}`;

let started = false, t0 = 0, tick = null, matches = 0;
let timerEl, matchesEl;

/* simpele foutbanner */
function showBanner(msg){
  let b = document.getElementById("banner");
  if(!b){
    b = Object.assign(document.createElement("div"), { id:"banner" });
    b.style.cssText =
      "position:fixed;left:16px;right:16px;bottom:16px;background:#fee;border:1px solid #f99;padding:10px;border-radius:8px;box-shadow:0 6px 20px rgba(0,0,0,.2);z-index:9999;font:14px system-ui";
    document.body.appendChild(b);
  }
  b.textContent = msg;
}

document.addEventListener("DOMContentLoaded", init);

async function init(){
  document.getElementById("year").textContent = new Date().getFullYear();
  timerEl = document.getElementById("timer");
  matchesEl = document.getElementById("matches");
  document.getElementById("herstart").addEventListener("click", () => startOver());

  await Promise.all([renderBabies(), renderStack()]);
  startOver(true);
}

/* ================= Fetch helper ================= */

async function fetchJSON(url){
  try{
    const res = await fetch(url);                 // Fetch API
    if(!res.ok) throw new Error(`${url} → ${res.status}`);
    return await res.json();
  }catch(err){
    console.error(err);
    showBanner(`Fout bij laden: ${url}`);
    return [];
  }
}

/* =============== Baby-grid (rechts) =============== */

async function renderBabies(){
  const babies = await fetchJSON("get_babies.php");
  const grid = document.getElementById("babykaarten");
  grid.innerHTML = "";

  babies.forEach(b => {
    const tile = document.createElement("div");
    tile.className = "baby";
    tile.dataset.koppel = b.koppel_id;
    tile.innerHTML = `<img src="animalcards/${b.afbeelding}" alt="${b.naam}">`;
    tile.tabIndex = 0;

    // DnD targets
    tile.addEventListener("dragover", e => {
      e.preventDefault();                        // allow drop
      e.dataTransfer.dropEffect = "copy";
      tile.classList.add("drop-ok");
    });
    tile.addEventListener("dragleave", () => tile.classList.remove("drop-ok"));
    tile.addEventListener("drop", e => {
      e.preventDefault();
      tile.classList.remove("drop-ok");
      const data = JSON.parse(e.dataTransfer.getData("text/plain"));
      handleMatch(tile, data);
    });

    // Klik/keyboard
    tile.addEventListener("click", () => {
      const active = document.querySelector(".kaart.active");
      if(active) handleMatch(tile, activeToData(active));
    });
    tile.addEventListener("keydown", e => {
      if(e.key === "Enter" || e.key === " "){
        const active = document.querySelector(".kaart.active");
        if(active) handleMatch(tile, activeToData(active));
      }
    });

    grid.appendChild(tile);
  });

  // ⛳️ Nieuw: start met verborgen/uitgeschakelde grid
  grid.classList.add("hidden");
}

/* =============== Stapel (links) =============== */

async function renderStack(){
  const adults = await fetchJSON("get_kaarten.php"); // server-side shuffle
  const stack = document.getElementById("stapel");
  stack.innerHTML = "";

  adults.forEach((a, i) => {
    const card = document.createElement("div");
    card.className = "kaart";
    card.style.setProperty("--rot", (Math.random()*10-5).toFixed(2));
    card.style.translate = `0 ${-i*1.5}px`;

    card.dataset.koppel = a.koppel_id;
    card.dataset.src = `animalcards/${a.afbeelding}`;
    card.dataset.naam = a.naam;

    // NOTE: als jouw backside.png NIET in /animalcards staat,
    // vervang het pad hieronder door "backside.png"
    card.innerHTML = `
      <div class="kaart-inner">
        <div class="kaart-front"><img src="animalcards/${a.afbeelding}" alt="${a.naam}"></div>
        <div class="kaart-back"><img src="animalcards/backside.png" alt="Achterkant kaart"></div>
      </div>
    `;

    card.tabIndex = 0;
    card.addEventListener("click", () => flip(card));
    card.addEventListener("keydown", e => {
      if(e.key === "Enter" || e.key === " "){ e.preventDefault(); flip(card); }
    });

    card.addEventListener("dragstart", e => {
      if(!card.classList.contains("open")){ e.preventDefault(); return; }
      e.dataTransfer.setData("text/plain", JSON.stringify(activeToData(card)));
    });

    stack.appendChild(card);
  });

  updateTopCard();
}

/* Alleen de bovenste kaart zichtbaar/actief */
function updateTopCard(){
  const cards = document.querySelectorAll(".kaart");
  cards.forEach(c => c.classList.remove("top"));
  const unplaced = [...cards].filter(c => !c.classList.contains("placed"));
  const top = unplaced.at(-1);
  if(top) top.classList.add("top");
}

function topUnplacedCard(){
  const cards = [...document.querySelectorAll(".kaart:not(.placed)")];
  return cards.at(-1) || null;
}

/* Flip: alleen bovenste kaart mag */
function flip(card){
  if(card !== topUnplacedCard()) return;
  if(!started) startTimer();
  if(document.querySelector(".kaart:not(.placed).open.active")) return; // 1 tegelijk

  if(!card.classList.contains("open")){
    card.classList.add("open","active");
    card.setAttribute("draggable","true");
    // ⛳️ Nieuw: zodra een kaart open is → grid tonen/activeren
    document.getElementById("babykaarten").classList.remove("hidden");
  }else{
    card.classList.toggle("active");
  }
}

/* serialize active card (voor DnD/klik) */
function activeToData(card){
  return { koppel_id: card.dataset.koppel, naam: card.dataset.naam, src: card.dataset.src };
}

/* =============== Matching =============== */

function handleMatch(tile, data){
  const active = document.querySelector(".kaart.active.open:not(.placed)");
  if(!active) return;

  const ok = String(tile.dataset.koppel) === String(active.dataset.koppel);
  if(ok){
    // plaats volwassen afbeelding op de tegel
    tile.innerHTML = `<img src="${active.dataset.src}" alt="${active.dataset.naam}">`;

    // verwijder bovenste kaart, update zichtbare top
    active.classList.remove("active");
    active.classList.add("placed");
    active.remove();

    matches++;
    matchesEl.textContent = `${matches} / 9`;
    updateTopCard();

    if(matches === 9){
      stopTimer();

      return;
    }

   
    const next = topUnplacedCard();
    if(next){
      setTimeout(() => {
        next.classList.add("open","active");
        next.setAttribute("draggable","true");
        // grid actief houden
        document.getElementById("babykaarten").classList.remove("hidden");
      }, 250);
    }
  }else{
    // kleine feedback bij fout
    active.style.transform += " rotate(2deg)";
    setTimeout(() => {
      active.style.transform = active.style.transform.replace(" rotate(2deg)","");
    }, 200);
  }
}


function startTimer(){
  started = true; matches = 0; matchesEl.textContent = "0 / 9";
  t0 = Date.now();
  tick = setInterval(() => {
    const s = Math.floor((Date.now()-t0)/1000);
    timerEl.textContent = fmt(s);
  }, 250);
}
function stopTimer(){ clearInterval(tick); tick = null; }


async function startOver(first=false){
  stopTimer(); started=false; timerEl.textContent="00:00";
  matches=0; matchesEl.textContent="0 / 9";

  if(!first) await Promise.all([renderBabies(), renderStack()]);
  updateTopCard();

  document.getElementById("babykaarten").classList.add("hidden");
}
