
/* ========= Guard ========= */
requireLoggedIn();

/* ========= User State ========= */
const user = getCurrentUser(); // full record
document.body.setAttribute("data-theme", user.prefs.theme || "purple");
applyBackground(user.prefs.bg || "default");
function saveUser(){ setCurrentUserRecord(user); }

/* ========= DOM Shortcuts ========= */
const tabs = document.querySelectorAll(".bottom-nav button");
const sections = document.querySelectorAll("main .section");
tabs.forEach(b=>b.addEventListener("click", ()=>{
  tabs.forEach(x=>x.classList.remove("active"));
  b.classList.add("active");
  const id = b.dataset.nav;
  sections.forEach(s=> s.id===id ? s.classList.remove("hidden") : s.classList.add("hidden"));
  if(id==="secCalendar") renderCalendar();
  if(id==="secPerformance"){ drawWeeklyChart(); renderPerformance(); }
  if(id==="secProfile"){ refreshProfileWidgets(); }
}));

/* Search & Sort */
const searchInput = document.getElementById("search");
const sortSelect = document.getElementById("sort");
searchInput.addEventListener("input", renderTasks);
sortSelect.addEventListener("change", renderTasks);

/* Category tabs */
const categoryTabs = document.getElementById("categoryTabs");
let currentCategory = "all";
categoryTabs.querySelectorAll(".tab").forEach(btn=>{
  btn.addEventListener("click", ()=>{
    categoryTabs.querySelectorAll(".tab").forEach(x=>x.classList.remove("active"));
    btn.classList.add("active");
    currentCategory = btn.dataset.cat;
    if(currentCategory==="custom"){
      toast("Tip: Use ＋ to save a custom category.");
      currentCategory="all";
      categoryTabs.querySelector('[data-cat="all"]').classList.add("active");
    }
    renderTasks();
  });
});

/* KPIs */
const kpiPending = document.getElementById("kpiPending");
const kpiDone = document.getElementById("kpiDone");

/* Task list */
const taskList = document.getElementById("taskList");
const emptyTasks = document.getElementById("emptyTasks");

/* FAB + Sheet */
const fab = document.getElementById("fab");
const sheet = document.getElementById("sheet");
const closeSheet = document.getElementById("closeSheet");
const sheetTitle = document.getElementById("sheetTitle");

const tTitle = document.getElementById("tTitle");
const tCategory = document.getElementById("tCategory");
const tCustomCat = document.getElementById("tCustomCat");
const tDue = document.getElementById("tDue");
const tTemplate = document.getElementById("tTemplate");
const subList = document.getElementById("subList");
const addSub = document.getElementById("addSub");
const repeatDays = document.getElementById("repeatDays");
const remList = document.getElementById("remList");
const addRem = document.getElementById("addRem");
const saveTask = document.getElementById("saveTask");

let editingId = null;

/* Open/close sheet */
fab.addEventListener("click", openAddSheet);
closeSheet.addEventListener("click", ()=> sheet.classList.remove("open"));

function openAddSheet(){
  sheet.classList.add("open");
  sheetTitle.textContent = "Add Task";
  editingId = null;
  tTitle.value = "";
  tCategory.value = "personal";
  tCustomCat.classList.add("hidden"); tCustomCat.value="";
  tDue.value = ""; tTemplate.value="";
  subList.innerHTML=""; remList.innerHTML="";
  repeatDays.innerHTML = buildRepeatDayChecks();
  addRemInput(); // one default reminder slot
}
tCategory.addEventListener("change", ()=> tCustomCat.classList.toggle("hidden", tCategory.value!=="custom"));
tTemplate.addEventListener("change", ()=> { if(tTemplate.value) tTitle.value = tTemplate.value; });
addSub.addEventListener("click", ()=> addSubInput());
addRem.addEventListener("click", ()=> addRemInput());

function addSubInput(text=""){
  const id = rid();
  const row = document.createElement("div");
  row.className="row";
  row.innerHTML = `
    <input class="input subInput" data-id="${id}" placeholder="Subtask" value="${escapeHtml(text)}" />
    <button class="btn" type="button">✖</button>
  `;
  row.querySelector("button").addEventListener("click", ()=> row.remove());
  subList.appendChild(row);
}
function addRemInput(val=""){
  const id = rid();
  const row = document.createElement("div");
  row.className="row";
  row.innerHTML = `
    <input class="input remInput" data-id="${id}" type="time" value="${val}">
    <button class="btn" type="button">✖</button>
  `;
  row.querySelector("button").addEventListener("click", ()=> row.remove());
  remList.appendChild(row);
}
function buildRepeatDayChecks(selected=[]){
  const days = ["Sun","Mon","Tue","Wed","Thu","Fri","Sat"];
  return days.map((d,i)=> `<label class="badge"><input type="checkbox" class="repChk" data-day="${i}" ${selected.includes(i)?'checked':''}> ${d}</label>`).join(" ");
}

saveTask.addEventListener("click", ()=>{
  const title = tTitle.value.trim();
  if(!title){ toast("Please enter a title"); return; }
  const cat = tCategory.value==="custom" ? (tCustomCat.value.trim()||"custom") : tCategory.value;
  const due = tDue.value || null;

  const subtasks = [...document.querySelectorAll(".subInput")].map(el=>({ id:el.dataset.id, text:el.value.trim(), done:false })).filter(s=>s.text);
  const reminders = [...document.querySelectorAll(".remInput")].map(el=>el.value).filter(Boolean);
  const repeat = [...document.querySelectorAll(".repChk")].filter(x=>x.checked).map(x=>Number(x.dataset.day));

  if(editingId){
    const idx = user.data.tasks.findIndex(t=>t.id===editingId);
    if(idx>=0){
      Object.assign(user.data.tasks[idx], { title, category:cat, due, subtasks, reminders, repeat });
    }
  } else {
    user.data.tasks.push({
      id: rid(),
      title, category:cat, due,
      createdAt: Date.now(),
      completed:false, completedAt:null,
      subtasks, reminders, repeat,
      lastCompletedDate:null, streak:0
    });
  }
  saveUser();
  sheet.classList.remove("open");
  renderTasks(); renderKpi(); renderCalendar();
});

/* ========= Render tasks ========= */
function renderTasks(){
  const q = searchInput.value.trim().toLowerCase();
  const cat = currentCategory;
  let tasks = [...user.data.tasks];

  if(cat!=="all") tasks = tasks.filter(t=> (t.category||"").toLowerCase()===cat.toLowerCase());
  if(q) tasks = tasks.filter(t=> t.title.toLowerCase().includes(q));

  switch (sortSelect.value) {
    case "alpha": tasks.sort((a,b)=> a.title.localeCompare(b.title)); break;
    case "due": tasks.sort((a,b)=> (a.due||"") < (b.due||"") ? -1 : (a.due||"")>(b.due||"")?1:0); break;
    default: tasks.sort((a,b)=> a.createdAt - b.createdAt);
  }

  taskList.innerHTML="";
  if(tasks.length===0){ emptyTasks.classList.remove("hidden"); } else emptyTasks.classList.add("hidden");

  tasks.forEach(task=>{
    const el = document.createElement("div");
    el.className="task";
    const emoji = categoryEmoji(task.category);

    const meta = [];
    if(task.category) meta.push(task.category);
    if(task.due) meta.push(`Due ${task.due}`);
    if(task.repeat?.length) meta.push("Repeats: "+ task.repeat.map(d=>["Sun","Mon","Tue","Wed","Thu","Fri","Sat"][d]).join(","));
    if(task.reminders?.length) meta.push("Reminders: "+ task.reminders.join(", "));

    el.innerHTML = `
      <input type="checkbox" class="checkbox" ${task.completed?"checked":""}>
      <div style="flex:1">
        <div class="task-title ${task.completed?'strike':''}">${emoji} ${escapeHtml(task.title)}</div>
        <div class="task-meta">${meta.map(m=>`<span>${escapeHtml(m)}</span>`).join("")}</div>
        ${task.subtasks?.length ? `<div class="subtasks">${task.subtasks.map(s=>`
          <div class="sub"><input type="checkbox" ${s.done?'checked':''} data-sub="${s.id}"> <span class="${s.done?'strike':''}">${escapeHtml(s.text)}</span></div>
        `).join("")}</div>` : ``}
      </div>
      <div class="task-actions">
        <button class="btn" data-act="edit">✎</button>
        <button class="btn" data-act="del">🗑️</button>
      </div>
    `;

    // completion
    const cb = el.querySelector(".checkbox");
    cb.addEventListener("change", ()=>{
      if(cb.checked) completeTask(task.id); else uncompleteTask(task.id);
      renderTasks(); renderKpi(); renderCalendar();
    });

    // subtasks
    el.querySelectorAll('[data-sub]').forEach(subCb=>{
      subCb.addEventListener("change", ()=>{
        const sid = subCb.getAttribute("data-sub");
        const T = user.data.tasks.find(t=>t.id===task.id);
        const S = T.subtasks.find(s=>s.id===sid);
        S.done = subCb.checked;
        saveUser(); renderTasks();
      });
    });

    // actions
    el.querySelector('[data-act="edit"]').addEventListener("click", ()=> openEdit(task));
    el.querySelector('[data-act="del"]').addEventListener("click", ()=>{
      user.data.tasks = user.data.tasks.filter(t=>t.id!==task.id);
      saveUser(); renderTasks(); renderKpi(); renderCalendar();
    });

    taskList.appendChild(el);
  });

  renderKpi();
}

/* KPI */
function renderKpi(){
  const pending = user.data.tasks.filter(t=>!t.completed).length;
  const done = user.data.tasks.filter(t=>t.completed).length;
  kpiPending.textContent = `⏳ ${pending} pending`;
  kpiDone.textContent = `✅ ${done} done`;
}

/* Complete / Uncomplete + Streak + Confetti */
function completeTask(id){
  const t = user.data.tasks.find(x=>x.id===id); if(!t) return;
  t.completed = true; t.completedAt = Date.now();
  const today = ymd(new Date()), yesterday = ymd(new Date(Date.now()-86400000));
  if(t.lastCompletedDate === yesterday) t.streak = (t.streak||0)+1;
  else if(t.lastCompletedDate !== today) t.streak = 1;
  t.lastCompletedDate = today;
  saveUser(); confetti();
}
function uncompleteTask(id){
  const t = user.data.tasks.find(x=>x.id===id); if(!t) return;
  t.completed = false; saveUser();
}

/* Edit */
function openEdit(task){
  sheet.classList.add("open");
  sheetTitle.textContent = "Edit Task";
  editingId = task.id;
  tTitle.value = task.title;
  tCategory.value = ["personal","work","birthday","wishlist"].includes((task.category||"").toLowerCase()) ? task.category : "custom";
  tCustomCat.value = (!["personal","work","birthday","wishlist"].includes((task.category||"").toLowerCase())) ? task.category : "";
  tCustomCat.classList.toggle("hidden", tCategory.value!=="custom");
  tDue.value = task.due || "";
  tTemplate.value = "";
  subList.innerHTML = ""; (task.subtasks||[]).forEach(s=> addSubInput(s.text));
  remList.innerHTML = ""; (task.reminders||[]).forEach(r=> addRemInput(r));
  repeatDays.innerHTML = buildRepeatDayChecks(task.repeat||[]);
}

/* Helpers */
function categoryEmoji(cat=""){
  const c=(cat||"").toLowerCase();
  if(c==="work") return "💼";
  if(c==="personal") return "🌸";
  if(c==="birthday") return "🎂";
  if(c==="wishlist") return "📝";
  return "✨";
}
function rid(){ return Math.random().toString(36).slice(2)+Date.now().toString(36); }
function escapeHtml(s){ return s.replace(/[&<>"']/g, m=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[m])); }
function ymd(d){ return d.toISOString().slice(0,10); }

/* ===== Calendar ===== */
const calEl = document.getElementById("calendar");
function renderCalendar(){
  const now = new Date(), year=now.getFullYear(), month=now.getMonth();
  const first = new Date(year, month, 1);
  const startDay = first.getDay();
  const daysInMonth = new Date(year, month+1, 0).getDate();

  calEl.innerHTML = `
    <div class="row" style="justify-content:space-between; align-items:center; margin-bottom:8px">
      <h3>${now.toLocaleString(undefined,{month:"long"})} ${year}</h3>
      <button class="btn" id="addFromCal">Add task for today</button>
    </div>
    <div class="grid">
      ${["Sun","Mon","Tue","Wed","Thu","Fri","Sat"].map(d=>`<div class="header-cell">${d}</div>`).join("")}
      ${Array.from({length:startDay}).map(()=>`<div></div>`).join("")}
      ${Array.from({length:daysInMonth}).map((_,i)=>{
        const day = i+1;
        const dateStr = ymd(new Date(year, month, day));
        const isToday = dateStr === ymd(new Date());
        const hasTask = user.data.tasks.some(t=> (t.due===dateStr) || (t.repeat||[]).includes(new Date(year,month,day).getDay()));
        const anyCompleted = user.data.tasks.some(t=> t.completed && t.completedAt && ymd(new Date(t.completedAt))===dateStr);
        return `<div class="day ${isToday?'today':''}">
          ${day}
          ${hasTask? `<div class="dot" style="${anyCompleted?'background:#3b82f6':''}"></div>`:''}
        </div>`;
      }).join("")}
    </div>
  `;
  document.getElementById("addFromCal").onclick = ()=>{
    openAddSheet(); tDue.value = ymd(new Date());
  };
}

/* ===== Performance ===== */
const canvas = document.getElementById("weeklyChart");
function drawWeeklyChart(){
  const ctx = canvas.getContext("2d");
  ctx.clearRect(0,0,canvas.width,canvas.height);

  const days = [...Array(7)].map((_,i)=> new Date(Date.now() - (6-i)*86400000));
  const counts = days.map(d=>{
    const dStr = ymd(d);
    return user.data.tasks.filter(t=> t.completedAt && ymd(new Date(t.completedAt))===dStr).length;
  });

  const W = canvas.width, H = canvas.height, pad=40;
  const max = Math.max(1, ...counts);

  // axis
  ctx.strokeStyle="#cbd5e1"; ctx.lineWidth=1;
  ctx.beginPath(); ctx.moveTo(pad, H-pad); ctx.lineTo(W-pad, H-pad); ctx.stroke();

  // bars
  const barW = (W - pad*2) / counts.length - 16;
  counts.forEach((c,idx)=>{
    const x = pad + idx*((W - pad*2)/counts.length) + 8;
    const h = (H - pad*2) * (c/max);
    const y = H - pad - h;
    ctx.fillStyle = getComputedStyle(document.body).getPropertyValue("--primary").trim() || "#8b5cf6";
    ctx.fillRect(x, y, barW, h);
    // labels
    ctx.fillStyle="#334155";
    ctx.font="12px system-ui";
    ctx.fillText(["S","M","T","W","T","F","S"][days[idx].getDay()], x+barW/2-4, H-pad+16);
  });
}

function renderPerformance(){
  const done = user.data.tasks.filter(t=>t.completed).length;
  const pending = user.data.tasks.filter(t=>!t.completed).length;
  document.getElementById("ovDone").textContent = done;
  document.getElementById("ovPending").textContent = pending;
  const best = Math.max(0, ...user.data.tasks.map(t=>t.streak||0));
  document.getElementById("ovStreak").textContent = best;

  const list = document.getElementById("pendingList");
  list.innerHTML = "";
  user.data.tasks.filter(t=>!t.completed).slice(0,6).forEach(t=>{
    const el = document.createElement("div");
    el.className="task";
    el.innerHTML = `
      <input type="checkbox" class="checkbox">
      <div style="flex:1">
        <div class="task-title">${escapeHtml(t.title)}</div>
        <div class="task-meta">${[t.category, t.due?("Due "+t.due):""].filter(Boolean).join(" • ")}</div>
      </div>`;
    el.querySelector(".checkbox").addEventListener("change", (e)=>{
      if(e.target.checked){ completeTask(t.id); renderPerformance(); renderTasks(); }
    });
    list.appendChild(el);
  });
}

/* ===== Profile: Theme, Background, Widgets ===== */
document.querySelectorAll('[data-theme]').forEach(btn=>{
  btn.addEventListener("click", ()=>{
    user.prefs.theme = btn.getAttribute("data-theme");
    document.body.setAttribute("data-theme", user.prefs.theme);
    saveUser(); toast("Theme updated");
    drawWeeklyChart();
  });
});

const bgPicker = document.getElementById("bgPicker");
bgPicker.value = user.prefs.bg || "default";
bgPicker.addEventListener("change", ()=>{
  user.prefs.bg = bgPicker.value; applyBackground(bgPicker.value); saveUser();
});

function applyBackground(key){
  const map = {
    default: 'radial-gradient(1200px 700px at -10% -10%, #eaf2ff 0%, transparent 60%), radial-gradient(1200px 700px at 110% 0%, #eafff4 0%, transparent 55%), linear-gradient(180deg, #fbfdff 0%, #f4f7ff 100%)',
    glass: '#f8fafc',
    sunset: 'linear-gradient(180deg, #ffd1c1 0%, #ffecd2 100%)',
    mint: 'linear-gradient(180deg, #e0fff6 0%, #f4fff9 100%)'
  };
  document.body.style.background = map[key] || map.default;
}

/* Widgets toggles */
const widToggles = {
  date: document.getElementById("wDate"),
  motivation: document.getElementById("wQuote"),
  miniCal: document.getElementById("wMiniCal")
};
Object.entries(widToggles).forEach(([key, el])=>{
  el.addEventListener("change", ()=>{
    user.prefs.widgets[key] = el.checked; saveUser(); refreshProfileWidgets();
  });
});
function refreshProfileWidgets(){
  document.getElementById("widDate").style.display = user.prefs.widgets.date ? "" : "none";
  document.getElementById("widQuote").style.display = user.prefs.widgets.motivation ? "" : "none";
  document.getElementById("widMiniCal").style.display = user.prefs.widgets.miniCal ? "" : "none";
  document.getElementById("todayText").textContent = new Date().toLocaleDateString(undefined, {weekday:"long", month:"long", day:"numeric"});
  document.getElementById("quoteText").textContent = pickQuote();
  renderMiniCalendar();
}
function pickQuote(){
  const arr = [
    "Small steps every day 💪",
    "Progress, not perfection.",
    "Show up for yourself.",
    "You got this. 🌟",
    "Discipline beats motivation."
  ];
  return arr[Math.floor(Math.random()*arr.length)];
}
function renderMiniCalendar(){
  const grid = document.getElementById("miniCalGrid");
  const now = new Date(), y=now.getFullYear(), m=now.getMonth();
  const first = new Date(y,m,1), start = first.getDay(), days = new Date(y,m+1,0).getDate();
  grid.innerHTML = `
    ${["Sun","Mon","Tue","Wed","Thu","Fri","Sat"].map(d=>`<div class="header-cell">${d}</div>`).join("")}
    ${Array.from({length:start}).map(()=>`<div></div>`).join("")}
    ${Array.from({length:days}).map((_,i)=>{
      const d=i+1; const ds=ymd(new Date(y,m,d));
      const isToday = ds===ymd(new Date());
      const anyCompleted = user.data.tasks.some(t=> t.completedAt && ymd(new Date(t.completedAt))===ds);
      return `<div class="day ${isToday?'today':''}">${d}${anyCompleted?'<div class="dot" style="background:#3b82f6"></div>':''}</div>`;
    }).join("")}
  `;
}

/* Logout */
document.getElementById("btnLogout").addEventListener("click", ()=>{ logout(); location.href="login.html"; });

/* ===== Notifications (simple toast at reminder times) ===== */
setInterval(()=> checkReminders(), 30000); // every 30s
function checkReminders(){
  const now = new Date();
  const hm = now.toTimeString().slice(0,5); // "HH:MM"
  const dow = now.getDay();
  const today = ymd(now);
  user.data.tasks.forEach(t=>{
    const dueOk = !t.due || t.due<=today;
    const repeatOk = !t.repeat?.length || t.repeat.includes(dow);
    if(dueOk && repeatOk && (t.reminders||[]).includes(hm) && !t.completed){
      toast(`Reminder: ${t.title}`);
    }
  });
}

/* ===== Toast ===== */
const toastEl = document.getElementById("toast");
let toastTimer = null;
function toast(msg){
  toastEl.textContent = msg; toastEl.style.display="block";
  clearTimeout(toastTimer);
  toastTimer = setTimeout(()=> toastEl.style.display="none", 2500);
}

/* ===== Confetti ===== */
function confetti(){
  const canvas = document.getElementById("confettiCanvas");
  const ctx = canvas.getContext("2d");
  canvas.width = innerWidth; canvas.height = innerHeight;
  canvas.style.display="block";
  const N = 160, parts = Array.from({length:N}).map(()=>({
    x: Math.random()*canvas.width, y: -20-Math.random()*100, r: 3+Math.random()*4,
    vy: 2+Math.random()*3, vx: -1+Math.random()*2, life: 100+Math.random()*60
  }));
  let frame=0;
  function step(){
    ctx.clearRect(0,0,canvas.width,canvas.height);
    parts.forEach(p=>{
      p.x+=p.vx; p.y+=p.vy; p.life--;
      ctx.beginPath(); ctx.arc(p.x,p.y,p.r,0,Math.PI*2);
      ctx.fillStyle = ["#8b5cf6","#06b6d4","#f59e0b","#10b981","#ef4444"][Math.floor(Math.random()*5)];
      ctx.fill();
    });
    frame++;
    if(frame<120) requestAnimationFrame(step); else canvas.style.display="none";
  }
  step();
}

/* ===== Init ===== */
function init(){
  repeatDays.innerHTML = buildRepeatDayChecks();
  renderTasks(); renderKpi(); renderCalendar(); refreshProfileWidgets(); drawWeeklyChart();
}
init();

/* ===== Small helpers ===== */
function applyCategoryBackground(cat){
  // (Optional aesthetic backgrounds by category if you want to expand later)
}

/* ====== END ====== */
