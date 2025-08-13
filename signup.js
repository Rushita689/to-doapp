
requireLoggedOut();

const suName = document.getElementById("suName");
const suPass = document.getElementById("suPass");
const suShow = document.getElementById("suShow");
const suErr  = document.getElementById("suErr");
const suOk   = document.getElementById("suOk");

suShow.addEventListener("change", ()=> suPass.type = suShow.checked ? "text" : "password");
document.getElementById("suBtn").addEventListener("click", ()=>{
  suErr.style.display="none"; suOk.style.display="none";
  const u = suName.value.trim(), p = suPass.value.trim();
  if(!u || !p){ suErr.textContent="Please fill in both fields."; suErr.style.display="block"; return; }
  if(p.length<4){ suErr.textContent="Password must be at least 4 characters."; suErr.style.display="block"; return; }
  const res = createUser(u,p);
  if(!res.ok){ suErr.textContent=res.message||"Could not create account."; suErr.style.display="block"; return; }
  suOk.style.display="block";
  setTimeout(()=>location.href="login.html?msg="+encodeURIComponent("Account created! Please log in."), 700);
});
