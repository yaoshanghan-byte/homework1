// =====================================================================
//  common.js：所有頁面共用的程式（登入檢查、上方選單、資料庫工具）
//  ---------------------------------------------------------------
//  新增功能頁時，通常只要改這個檔案的一個地方：下面的 PAGES 選單清單
//  其他部分請不要修改；請 AI 改功能時，也請它不要改這個檔案
// =====================================================================
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import {
  getAuth, onAuthStateChanged, signOut
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import {
  getFirestore, collection, doc, addDoc, setDoc, getDoc, getDocs,
  updateDoc, deleteDoc, query, orderBy, serverTimestamp
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import { firebaseConfig } from "./firebase-config.js";

export const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
auth.languageCode = "zh-TW";
export const db = getFirestore(app);

// 角色與狀態：資料庫存英文代碼，畫面顯示中文
export const ROLES = { admin: "管理者", sales: "業務", warehouse: "倉管", production: "生管", user: "一般使用者" };
export const STATUS = { pending: "待審核", active: "啟用", disabled: "停用" };

// ---------------------------------------------------------------
// 上方選單：新增一個功能頁，就在這裡加一行
//   file：檔名   label：選單文字   roles：哪些角色看得到（null = 所有已核准的人）
// ---------------------------------------------------------------
export const PAGES = [
  { file: "home.html",      label: "首頁",     roles: null },
  { file: "customers.html", label: "客戶主檔", roles: null },
  { file: "products.html",  label: "產品主檔", roles: ["admin", "production"] },
  // { file: "orders.html",   label: "接單",     roles: ["admin", "sales"] },
  { file: "members.html",   label: "會員管理", roles: ["admin"] }
];

export let currentUser = null;      // Firebase 登入的使用者
export let currentProfile = null;   // users 集合裡的資料：{ name, email, role, status }

// ---------------------------------------------------------------
// 資料庫小工具（每個功能頁都用這幾個函式存取資料）
// ---------------------------------------------------------------
/** 新增一筆資料（自動編號），會記錄建立者與建立時間 */
export async function addData(collectionName, data) {
  return addDoc(collection(db, collectionName), {
    ...data, createdBy: currentUser.email, createdAt: serverTimestamp()
  });
}
/** 以指定編號存一筆資料（例如料號、訂單號），同編號會合併更新 */
export async function setData(collectionName, id, data) {
  return setDoc(doc(db, collectionName, id), {
    ...data, updatedBy: currentUser.email, updatedAt: serverTimestamp()
  }, { merge: true });
}
/** 讀出整個集合，回傳陣列，每筆都有 id；可指定排序欄位 */
export async function listData(collectionName, sortField) {
  const ref = collection(db, collectionName);
  const q = sortField ? query(ref, orderBy(sortField)) : ref;
  const snap = await getDocs(q);
  return snap.docs.map(d => ({ id: d.id, ...d.data() }));
}
/** 讀出一筆資料，找不到回傳 null */
export async function getData(collectionName, id) {
  const snap = await getDoc(doc(db, collectionName, id));
  return snap.exists() ? { id: snap.id, ...snap.data() } : null;
}
/** 修改一筆資料的部分欄位 */
export async function updateData(collectionName, id, changes) {
  return updateDoc(doc(db, collectionName, id), {
    ...changes, updatedBy: currentUser.email, updatedAt: serverTimestamp()
  });
}
/** 刪除一筆資料 */
export async function deleteData(collectionName, id) {
  return deleteDoc(doc(db, collectionName, id));
}

// ---------------------------------------------------------------
// 畫面小工具
// ---------------------------------------------------------------
/** 在畫面上顯示訊息：type 為 "ok" 或 "err" */
export function showMsg(elementId, text, type) {
  const el = document.getElementById(elementId);
  el.textContent = text;
  el.className = "msg " + type;
}
/** 避免使用者輸入的文字被當成 HTML 執行 */
export function esc(value) {
  return String(value ?? "").replace(/[&<>"']/g, c => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  }[c]));
}
/** 目前登入者是否為指定角色之一，例如 hasRole("admin", "sales") */
export function hasRole(...roles) {
  return !!currentProfile && roles.includes(currentProfile.role);
}
/** 把 Firestore 時間顯示成「12/1 09:05」 */
export function fmtTime(ts) {
  if (!ts || !ts.toDate) return "";
  const d = ts.toDate();
  return `${d.getMonth() + 1}/${d.getDate()} ${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}
/** 把 Firebase 的英文錯誤代碼翻成中文 */
export function errorText(err) {
  const map = {
    "auth/invalid-email": "電子郵件格式不正確",
    "auth/missing-email": "請先輸入電子郵件",
    "auth/missing-password": "請輸入密碼",
    "auth/weak-password": "密碼至少要 6 碼",
    "auth/email-already-in-use": "這個電子郵件已經註冊過了，請直接登入",
    "auth/invalid-credential": "帳號或密碼錯誤",
    "auth/user-not-found": "找不到這個帳號",
    "auth/wrong-password": "密碼錯誤",
    "auth/user-disabled": "這個帳號已被停用",
    "auth/too-many-requests": "嘗試太多次，請稍後再試",
    "auth/configuration-not-found": "Firebase 尚未啟用這種登入方式",
    "auth/operation-not-allowed": "Firebase 尚未啟用這種登入方式",
    "auth/invalid-api-key": "firebase-config.js 貼錯了，請重新複製",
    "auth/network-request-failed": "網路連線失敗",
    "auth/popup-blocked": "瀏覽器擋住了 Google 登入視窗，請允許彈出式視窗後再試",
    "auth/popup-closed-by-user": "Google 登入視窗被關閉了",
    "auth/cancelled-popup-request": "Google 登入視窗被關閉了",
    "auth/unauthorized-domain": "這個網址尚未加入 Firebase「已授權網域」",
    "auth/operation-not-supported-in-this-environment": "請用網址（例如 GitHub Pages）開啟系統，不能直接雙擊開檔",
    "auth/account-exists-with-different-credential": "這個電子郵件已用其他方式註冊，請改用原本的方式登入",
    "permission-denied": "沒有權限：請確認帳號已核准，且 Firestore 規則已發布"
  };
  return map[err.code] || ("發生錯誤：" + (err.code || err.message));
}

// ---------------------------------------------------------------
// 會員資料：登入後確認 users 裡有自己的資料，第一次登入就建立「待審核」
// ---------------------------------------------------------------
export async function ensureProfile(user, { name = "", touch = false } = {}) {
  const ref = doc(db, "users", user.uid);
  const snap = await getDoc(ref);
  if (!snap.exists()) {
    const provider = (user.providerData[0] && user.providerData[0].providerId) === "google.com" ? "Google" : "電子郵件";
    const profile = {
      name: name || user.displayName || user.email,
      email: user.email, provider,
      role: "user", status: "pending",
      createdAt: serverTimestamp(), lastLogin: serverTimestamp()
    };
    await setDoc(ref, profile);
    return profile;
  }
  if (touch) await updateDoc(ref, { lastLogin: serverTimestamp() });
  return snap.data();
}

export function logout() {
  signOut(auth).then(() => { location.href = "index.html"; });
}

// ---------------------------------------------------------------
// 頁面守門員：每個功能頁一開始都要呼叫 requirePage()
//   roles：哪些角色可以進這頁，例如 ["admin", "sales"]；不寫 = 所有已核准的人
//   沒登入 → 回登入頁；待審核或停用 → pending.html；角色不符 → 顯示沒有權限
// ---------------------------------------------------------------
export function requirePage({ roles = null, allowInactive = false } = {}) {
  if (firebaseConfig.apiKey.startsWith("請貼上")) {
    document.body.classList.remove("loading");
    document.body.insertAdjacentHTML("afterbegin",
      '<div class="config-warning">⚠ 尚未貼上 Firebase 設定：請打開 firebase-config.js，貼上你們專案的 firebaseConfig。</div>');
    return new Promise(() => {});
  }
  return new Promise(resolve => {
    const stop = onAuthStateChanged(auth, async (user) => {
      stop();
      if (!user) { location.href = "index.html"; return; }
      currentUser = user;
      try {
        currentProfile = await ensureProfile(user);
      } catch (err) {
        document.body.classList.remove("loading");
        document.querySelector("main").innerHTML = `<div class="card"><p class="msg err">${esc(errorText(err))}</p></div>`;
        return;
      }
      if (!allowInactive && currentProfile.status !== "active") { location.href = "pending.html"; return; }
      renderHeader();
      document.body.classList.remove("loading");
      if (roles && !roles.includes(currentProfile.role)) {
        document.querySelector("main").innerHTML =
          '<div class="card"><h2>沒有權限</h2><p>你的角色不能使用這一頁，如需使用請聯絡管理者。</p><a class="btn" href="home.html">回首頁</a></div>';
        return;
      }
      resolve({ user, profile: currentProfile });
    });
  });
}

/** 依角色畫出上方選單 */
function renderHeader() {
  const header = document.getElementById("appHeader");
  if (!header) return;
  const here = location.pathname.split("/").pop() || "index.html";
  const active = currentProfile.status === "active";
  const links = active ? PAGES.filter(p => !p.roles || p.roles.includes(currentProfile.role))
    .map(p => `<a href="${p.file}" class="${p.file === here ? "active" : ""}">${esc(p.label)}</a>`).join("") : "";
  header.innerHTML = `
    <div class="bar">
      <h1>自行車零件廠 ERP</h1>
      <span class="who">${esc(currentProfile.name)} <span class="badge">${esc(ROLES[currentProfile.role] || currentProfile.role)}</span></span>
      <button id="btnLogout" class="secondary">登出</button>
    </div>
    <nav>${links}</nav>`;
  document.getElementById("btnLogout").onclick = logout;
}
