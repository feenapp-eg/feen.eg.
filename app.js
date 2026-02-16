/* Feen - Glass Map Demo (v2)
   - Modern cards + categories
   - Demo places + add place (local)
   - Live map + pins + user live location
   - Optional Supabase Google login (toggle in config.js)
*/
const $ = (sel) => document.querySelector(sel);
const $$ = (sel) => Array.from(document.querySelectorAll(sel));

const state = {
  theme: "dark",
  filter: "All",
  places: [],
  user: null,
  map: null,
  markers: [],
  userMarker: null,
  watchId: null,
};

const CATS = [
  { key: "Restaurants", label: "مطاعم", icon: "🍽️", hint: "أكل ووجبات" },
  { key: "Cafés", label: "كافيهات", icon: "☕", hint: "قهوة وشغل وخروجة" },
  { key: "Gyms", label: "جيم", icon: "🏋️", hint: "تمرين ولياقة" },
  { key: "Clinics", label: "عيادات", icon: "🩺", hint: "دكاترة وخدمات" },
  { key: "Shops", label: "محلات", icon: "🛍️", hint: "تسوق واحتياجات" },
];

const DEMO = [
  { id:"p1", name:"Resto One", category:"Restaurants", rating:4.6, desc:"أكل سريع ونضيف", address:"وسط المدينة", lat:31.2001, lng:29.9187 },
  { id:"p2", name:"Café Breeze", category:"Cafés", rating:4.4, desc:"قعدة هادية", address:"محطة الرمل", lat:31.1992, lng:29.9123 },
  { id:"p3", name:"Iron Gym", category:"Gyms", rating:4.2, desc:"معدات كويسة", address:"سيدي جابر", lat:31.2140, lng:29.9420 },
  { id:"p4", name:"Clinic Pro", category:"Clinics", rating:4.7, desc:"حجز سريع", address:"سبورتنج", lat:31.2202, lng:29.9502 },
  { id:"p5", name:"Shop Corner", category:"Shops", rating:4.1, desc:"أسعار حلوة", address:"ميامي", lat:31.2832, lng:30.0125 },
  { id:"p6", name:"Sea View Café", category:"Cafés", rating:4.8, desc:"منظر بحر", address:"كورنيش", lat:31.2158, lng:29.8857 },
];

function safeText(s){ return (s ?? "").toString().trim(); }

function loadPlaces(){
  const local = localStorage.getItem("feen_places_local");
  const localArr = local ? JSON.parse(local) : [];
  // Merge demo + local (local first)
  const byId = new Map();
  [...localArr, ...DEMO].forEach(p => byId.set(p.id, p));
  state.places = Array.from(byId.values());
}

function saveLocalPlace(place){
  const local = localStorage.getItem("feen_places_local");
  const arr = local ? JSON.parse(local) : [];
  arr.unshift(place);
  localStorage.setItem("feen_places_local", JSON.stringify(arr));
}

function setTheme(next){
  state.theme = next;
  document.body.dataset.theme = next;
  $("#themeLabel").textContent = next === "dark" ? "داكن" : "نهاري";
  $("#themeBtn .chip-ico").textContent = next === "dark" ? "☾" : "☀";
}

function toggleTheme(){
  setTheme(state.theme === "dark" ? "light" : "dark");
}

function openModal(el){ el.classList.add("show"); el.setAttribute("aria-hidden","false"); }
function closeModal(el){ el.classList.remove("show"); el.setAttribute("aria-hidden","true"); }

function bindModalClose(){
  $$(".auth-modal").forEach(m => {
    m.addEventListener("click", (e) => {
      const t = e.target;
      if (t && t.dataset && t.dataset.close) closeModal(m);
    });
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") $$(".auth-modal.show").forEach(closeModal);
  });
}

function ratingBadge(r){
  const val = (Math.round((r ?? 0) * 10) / 10).toFixed(1);
  return `<span class="badge"><span aria-hidden="true">★</span> ${val}</span>`;
}

function placeCard(p){
  const cat = CATS.find(c => c.key === p.category);
  const icon = cat ? cat.icon : "📍";
  const desc = safeText(p.desc) || "—";
  const addr = safeText(p.address) || "—";
  return `
  <div class="glass card" data-place="${p.id}">
    <div class="row" style="justify-content:space-between; align-items:flex-start">
      <div>
        <h4>${icon} ${escapeHtml(p.name)}</h4>
        <p>${escapeHtml(desc)}</p>
      </div>
      ${ratingBadge(p.rating)}
    </div>
    <div class="badges">
      <span class="badge">${cat ? cat.label : p.category}</span>
      <span class="badge">📌 ${escapeHtml(addr)}</span>
    </div>
  </div>`;
}

function categoryCard(c){
  return `
  <div class="glass card" data-cat="${c.key}">
    <h4>${c.icon} ${c.label}</h4>
    <p>${escapeHtml(c.hint)}</p>
    <div class="badges">
      <span class="badge">عرض الأماكن</span>
      <span class="badge">فلترة</span>
    </div>
  </div>`;
}

function renderCategories(){
  $("#categories").innerHTML = CATS.map(categoryCard).join("");
}

function renderFeatured(){
  const top = [...state.places].sort((a,b)=>(b.rating||0)-(a.rating||0)).slice(0,6);
  $("#featured").innerHTML = top.map(p => `
    <div class="glass fcard" data-place="${p.id}">
      <div class="meta">
        <div style="min-width:0">
          <div style="font-weight:800">${escapeHtml(p.name)}</div>
          <div class="muted" style="font-size:12px">${escapeHtml((CATS.find(c=>c.key===p.category)?.label)||p.category)} • ${escapeHtml(p.address||"")}</div>
        </div>
        ${ratingBadge(p.rating)}
      </div>
      <div class="badges">
        <span class="badge">فتح على الخريطة</span>
        <span class="badge">تفاصيل</span>
      </div>
    </div>
  `).join("");
}

function currentFiltered(){
  const q = safeText($("#searchInput").value).toLowerCase();
  return state.places.filter(p => {
    const okCat = state.filter === "All" || p.category === state.filter;
    const blob = `${p.name} ${p.category} ${p.desc||""} ${p.address||""}`.toLowerCase();
    const okQ = !q || blob.includes(q);
    return okCat && okQ;
  });
}

function renderPlaces(){
  const list = currentFiltered();
  $("#countText").textContent = `${list.length} مكان`;
  $("#places").innerHTML = list.map(placeCard).join("") || `
    <div class="glass card" style="grid-column:span 12; cursor:default">
      <h4>مفيش نتائج</h4>
      <p>جرّب تغيّر البحث أو القسم، أو أضف مكان جديد.</p>
    </div>`;
  // refresh pins if map exists
  refreshPins();
}

function escapeHtml(str){
  return (str ?? "").toString()
    .replaceAll("&","&amp;")
    .replaceAll("<","&lt;")
    .replaceAll(">","&gt;")
    .replaceAll('"',"&quot;")
    .replaceAll("'","&#039;");
}

/* Map */
function ensureMap(){
  if (state.map) return state.map;
  const mapEl = $("#map");
  state.map = L.map(mapEl, { zoomControl: true, attributionControl: false }).setView([31.2001, 29.9187], 12);
  L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 19 }).addTo(state.map);
  return state.map;
}

function clearMarkers(){
  state.markers.forEach(m => m.remove());
  state.markers = [];
}

function refreshPins(){
  if (!state.map) return;
  clearMarkers();
  const list = currentFiltered();
  list.forEach(p => {
    if (!p.lat || !p.lng) return;
    const marker = L.marker([p.lat, p.lng]).addTo(state.map);
    marker.bindPopup(`<b>${escapeHtml(p.name)}</b><br>${escapeHtml(p.address||"")}`);
    state.markers.push(marker);
  });
}

function flyToPlace(p){
  ensureMap();
  if (p.lat && p.lng){
    state.map.setView([p.lat,p.lng], 15, { animate:true });
  }
}

function startLiveLocation(){
  if (!navigator.geolocation) return alert("المتصفح مش بيدعم تحديد الموقع.");
  if (state.watchId) return;
  ensureMap();
  state.watchId = navigator.geolocation.watchPosition((pos) => {
    const { latitude, longitude } = pos.coords;
    if (!state.userMarker){
      state.userMarker = L.circleMarker([latitude, longitude], { radius: 8 }).addTo(state.map);
      state.userMarker.bindPopup("موقعك الحالي").openPopup();
    } else {
      state.userMarker.setLatLng([latitude, longitude]);
    }
  }, (err)=>{
    alert("مش قادر أحدد موقعك. فعّل Location واسمح للموقع في المتصفح.");
    console.error(err);
  }, { enableHighAccuracy:true, maximumAge: 5000, timeout: 15000 });
}

function stopLiveLocation(){
  if (state.watchId){
    navigator.geolocation.clearWatch(state.watchId);
    state.watchId = null;
  }
}

/* Supabase (optional) */
let supabase = null;
function initSupabase(){
  const use = window.FEEN_USE_SUPABASE === true;
  const url = window.FEEN_SUPABASE_URL;
  const key = window.FEEN_SUPABASE_ANON_KEY;
  if (!use) return null;
  if (!url || url.includes("PASTE_") || !key || key.includes("PASTE_")) return null;
  try{
    supabase = window.supabase.createClient(url, key);
    return supabase;
  }catch(e){
    console.error(e);
    return null;
  }
}

async function refreshAuthUI(){
  if (!supabase){
    $("#logoutBtn").style.display = "none";
    return;
  }
  const { data } = await supabase.auth.getUser();
  state.user = data?.user || null;
  $("#logoutBtn").style.display = state.user ? "inline-flex" : "none";
}

async function googleSignIn(){
  if (!supabase){
    alert("Supabase مش متفعل. افتح config.js وحط URL/KEY وخلي FEEN_USE_SUPABASE = true");
    return;
  }
  await supabase.auth.signInWithOAuth({ provider: "google" });
}

async function logout(){
  if (!supabase) return;
  await supabase.auth.signOut();
  await refreshAuthUI();
}

/* Events */
function bindEvents(){
  $("#themeBtn").addEventListener("click", toggleTheme);

  $("#searchInput").addEventListener("input", () => renderPlaces());

  $("#openMapBtn").addEventListener("click", () => {
    $("#mapWrap").scrollIntoView({ behavior:"smooth", block:"start" });
    ensureMap();
    refreshPins();
    startLiveLocation();
    // give time then invalidate size for leaflet rendering
    setTimeout(()=>state.map.invalidateSize(), 150);
  });

  $("#liveBtn").addEventListener("click", () => {
    ensureMap();
    startLiveLocation();
    $("#mapWrap").scrollIntoView({ behavior:"smooth", block:"start" });
    setTimeout(()=>state.map.invalidateSize(), 150);
  });

  $("#filterAll").addEventListener("click", () => {
    state.filter = "All";
    $$(".chip").forEach(x=>x.classList.remove("primary"));
    $("#filterAll").classList.add("primary");
    renderPlaces();
  });

  $("#categories").addEventListener("click", (e) => {
    const card = e.target.closest("[data-cat]");
    if (!card) return;
    state.filter = card.dataset.cat;
    renderPlaces();
  });

  $("#places").addEventListener("click", (e) => {
    const card = e.target.closest("[data-place]");
    if (!card) return;
    const p = state.places.find(x => x.id === card.dataset.place);
    if (!p) return;
    $("#mapWrap").scrollIntoView({ behavior:"smooth", block:"start" });
    ensureMap();
    refreshPins();
    flyToPlace(p);
    setTimeout(()=>state.map.invalidateSize(), 150);
  });

  $("#featured").addEventListener("click", (e) => {
    const card = e.target.closest("[data-place]");
    if (!card) return;
    const p = state.places.find(x => x.id === card.dataset.place);
    if (!p) return;
    $("#mapWrap").scrollIntoView({ behavior:"smooth", block:"start" });
    ensureMap();
    refreshPins();
    flyToPlace(p);
    setTimeout(()=>state.map.invalidateSize(), 150);
  });

  // Add place
  $("#addPlaceBtn").addEventListener("click", ()=> openModal($("#addModal")));
  $("#savePlace").addEventListener("click", () => {
    const name = safeText($("#pName").value);
    const category = $("#pCat").value;
    const address = safeText($("#pAddr").value);
    const desc = safeText($("#pDesc").value);
    if (!name) return alert("اكتب اسم المكان.");
    const id = "l_" + Math.random().toString(16).slice(2);
    const place = { id, name, category, address, desc, rating: 4.0, lat:null, lng:null };
    // If user location exists, attach
    if (state.userMarker){
      const ll = state.userMarker.getLatLng();
      place.lat = ll.lat; place.lng = ll.lng;
    }
    saveLocalPlace(place);
    loadPlaces();
    renderFeatured();
    renderPlaces();
    closeModal($("#addModal"));
    $("#pName").value=""; $("#pAddr").value=""; $("#pDesc").value="";
  });

  // Contact WhatsApp
  const phone = window.FEEN_WHATSAPP || "01278214028";
  const wa = $("#waBtn");
  const url = `https://wa.me/${phone.replace(/\D/g,"")}?text=${encodeURIComponent("أهلاً، محتاج مساعدة في Feen.")}`;
  wa.setAttribute("href", url);

  // Auth
  $("#authBtn").addEventListener("click", async ()=>{
    openModal($("#authModal"));
    await refreshAuthUI();
  });
  $("#googleLogin").addEventListener("click", googleSignIn);
  $("#logoutBtn").addEventListener("click", logout);

  bindModalClose();

  window.addEventListener("beforeunload", () => stopLiveLocation());
}

function init(){
  setTheme((localStorage.getItem("feen_theme") || "dark") === "light" ? "light" : "dark");
  $("#themeBtn").addEventListener("click", ()=> localStorage.setItem("feen_theme", state.theme === "dark" ? "light" : "dark"));

  loadPlaces();
  renderCategories();
  renderFeatured();
  renderPlaces();

  supabase = initSupabase();
  if (supabase){
    supabase.auth.onAuthStateChange(async ()=>{ await refreshAuthUI(); });
    refreshAuthUI();
  }

  bindEvents();

  // Pre-initialize map for smoother first open
  ensureMap();
  refreshPins();
  setTimeout(()=>state.map.invalidateSize(), 150);
}

document.addEventListener("DOMContentLoaded", init);
