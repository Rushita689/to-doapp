requireLoggedOut();

const liName = document.getElementById("liName");
const liPass = document.getElementById("liPass");
const liShow = document.getElementById("liShow");
const liErr  = document.getElementById("liErr");
const liMsg  = document.getElementById("liMsg");
const msg = new URLSearchParams(location.search).get("msg");
if(msg){ liMsg.textContent = msg; liMsg.style.display="block"; }
liShow.addEventListener("change", ()=> liPass.type = liShow.checked ? "text" : "password");

document.getElementById("liBtn").addEventListener("click", ()=>{
  liErr.style.display="none";
  const u = liName.value.trim(), p = liPass.value.trim();
  if(!u || !p){ liErr.textContent="Enter username and password."; liErr.style.display="block"; return; }
  const res = loginUser(u,p);
  if(!res.ok){ liErr.textContent = res.message || "Invalid credentials."; liErr.style.display="block"; return; }
  location.href = "index.html";
});

[liName, liPass].forEach(el=>el.addEventListener("keydown", e=>{ if(e.key==="Enter") document.getElementById("liBtn").click(); }));
