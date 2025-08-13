
/* ===== LocalStorage Auth Utilities ===== */
const USERS_KEY = "users_v4";
const CURRENT_USER_KEY = "auth_current_user";

/* Tiny (non-crypto) hash to avoid plain text storage */
function hash(str){
  let h=5381; for(let i=0;i<str.length;i++) h=((h<<5)+h)+str.charCodeAt(i);
  return String(h>>>0);
}
function normalizeUser(u){ return (u||"").trim().toLowerCase(); }

function loadUsers(){ try{ return JSON.parse(localStorage.getItem(USERS_KEY))||{} }catch{ return {} } }
function saveUsers(obj){ localStorage.setItem(USERS_KEY, JSON.stringify(obj)); }

function createUser(username, password){
  const users = loadUsers();
  const key = normalizeUser(username);
  if(users[key]) return { ok:false, message:"Username already exists." };
  users[key] = {
    usernameOriginal: username.trim(),
    passHash: hash(password.trim()),
    createdAt: Date.now(),
    prefs: { theme:"purple", bg:"default", widgets:{date:true,motivation:true,miniCal:true} },
    data: { tasks:[], lastOpen: Date.now() }
  };
  saveUsers(users);
  return { ok:true };
}

function loginUser(username, password){
  const users = loadUsers();
  const key = normalizeUser(username);
  if(!users[key]) return { ok:false, message:"Invalid username or password." };
  if(users[key].passHash !== hash(password.trim())) return { ok:false, message:"Invalid username or password." };
  localStorage.setItem(CURRENT_USER_KEY, users[key].usernameOriginal);
  return { ok:true, user: users[key] };
}

function getCurrentUser(){
  const n = localStorage.getItem(CURRENT_USER_KEY);
  if(!n) return null;
  const users = loadUsers();
  const key = normalizeUser(n);
  return users[key] || null;
}
function setCurrentUserRecord(rec){
  const users = loadUsers();
  const key = normalizeUser(rec.usernameOriginal);
  users[key] = rec;
  saveUsers(users);
}
function logout(){ localStorage.removeItem(CURRENT_USER_KEY); }

function requireLoggedIn(){ if(!getCurrentUser()) window.location.href="login.html"; }
function requireLoggedOut(){ if(getCurrentUser()) window.location.href="index.html"; }
