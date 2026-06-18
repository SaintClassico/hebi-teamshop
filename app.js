let products = [];
let cart = [];
let activeCategory = "Alle";
let modalProduct = null;

const GOOGLE_SCRIPT_URL = "https://script.google.com/macros/s/AKfycbzPc_cOymSTDb9-8bXItODDmN09rNTvfFfKMf4cOTJ-ZJQVecgBtvn9hC9LyUfna1ED/exec";

function euro(value){ return Number(value || 0).toLocaleString("de-DE",{style:"currency",currency:"EUR"}); }

async function loadProducts(){
  try{
    const res = await fetch(GOOGLE_SCRIPT_URL + "?action=products");
    const data = await res.json();
    products = normalizeProducts(data.products || []);
    document.getElementById("priceSourceInfo").textContent = "Preise werden aus Google Sheets geladen.";
  }catch(e){
    const res = await fetch("products.json");
    products = await res.json();
    document.getElementById("priceSourceInfo").textContent = "Offline-Test: Preise aus products.json.";
  }
  setupCategories();
  cart = [];
  renderRequiredProducts();
  renderProducts();
  renderCart();
}

function normalizeProducts(list){
  return list.filter(p => String(p.active || "Ja").toLowerCase() !== "nein").map(p => ({
    id: p.id || p.Artikel_ID,
    active: p.active || p.Aktiv || "Ja",
    category: p.category || p.Kategorie || "Weitere",
    name: p.name || p.Artikelname || "",
    color: p.color || p.Farbe || "",
    code: p.code || p.Nike_Farbcode || "",
    price: Number(String(p.price ?? p.Preis ?? 0).replace(",", ".")),
    required: (
      String(p.required ?? p.Pflicht_Erstausstattung ?? "Nein").trim().toLowerCase() === "ja" ||
      p.required === true ||
      String(p.category || p.Kategorie || "").trim().toLowerCase().includes("pflicht")
    ),
    sizes: Array.isArray(p.sizes) ? p.sizes : String(p.sizes || p.Größen || "").split(",").map(s=>s.trim()).filter(Boolean),
    front: p.front || p.Frontbild || `images/${String(p.id || p.Artikel_ID).toLowerCase()}-front.jpg`,
    back: p.back || p.Rückbild || `images/${String(p.id || p.Artikel_ID).toLowerCase()}-back.jpg`,
    description: p.description || p.Beschreibung || ""
  }));
}

function setupCategories(){
  const cats = ["Alle", ...new Set(products.map(p=>p.category).filter(Boolean))];
  document.getElementById("categoryFilter").innerHTML = cats.map(c=>`<button class="chip ${c==="Alle"?"active":""}" onclick="setCategory('${c}')">${c}</button>`).join("");
}
function setCategory(cat){ activeCategory=cat; document.querySelectorAll(".chip").forEach(btn=>btn.classList.toggle("active", btn.textContent===cat)); renderProducts(); }
function getOrderType(){ return document.querySelector('input[name="orderType"]:checked').value; }

document.querySelectorAll('input[name="orderType"]').forEach(r => {
  r.addEventListener("change", () => {
    document.querySelectorAll(".order-card").forEach(card => card.classList.remove("selected"));
    r.closest(".order-card").classList.add("selected");
    cart = [];
    document.getElementById("requiredSection").classList.toggle("hidden", getOrderType() !== "Erstausstattung");
    renderCart();
  });
});

function applyRequiredItems(){
  const requiredProducts = products.filter(p => p.required);
  requiredProducts.forEach(p => {
    const exists = cart.some(item => item.productId === p.id && item.locked);
    if(!exists){
      cart.push({productId:p.id, size:"", qty:1, locked:true});
    }
  });
}

function renderRequiredProducts(){
  document.getElementById("requiredProducts").innerHTML = products.filter(p=>p.required).map(p => `
    <div class="required-mini"><img src="${p.front}" alt="${p.name}"><div><strong>${p.name}</strong><span>${p.color} ${p.code}</span><small>${euro(p.price)}</small></div></div>`).join("");
}

function renderProducts(){
  const list = products.filter(p => activeCategory === "Alle" || p.category === activeCategory);
  document.getElementById("products").innerHTML = list.map(p => `
    <article class="product">
      <div class="product-img"><img src="${p.front}" alt="${p.name} ${p.color}"></div>
      ${p.required ? '<span class="badge">PFLICHTARTIKEL</span>' : ''}
      <h3>${p.name}</h3><div class="meta">${p.color} · ${p.code}</div><div class="price">${euro(p.price)}</div>
      <div class="product-actions"><button class="details-btn" onclick="openModal('${p.id}')">Details ansehen</button><button class="add-btn" onclick="openModal('${p.id}')">🛒 Auswählen</button></div>
    </article>`).join("");
}

function openModal(id){
  modalProduct = products.find(p=>p.id===id);
  document.getElementById("modalFront").src = modalProduct.front;
  document.getElementById("modalBack").src = modalProduct.back;
  document.getElementById("modalTitle").textContent = modalProduct.name;
  document.getElementById("modalMeta").textContent = `${modalProduct.color} · ${modalProduct.code}`;
  document.getElementById("modalDescription").textContent = modalProduct.description;
  document.getElementById("modalPrice").textContent = euro(modalProduct.price);
  document.getElementById("modalBadge").classList.toggle("hidden", !modalProduct.required);
  document.getElementById("modalSize").innerHTML = '<option value="">Größe wählen</option>' + modalProduct.sizes.map(s=>`<option>${s}</option>`).join("");
  document.getElementById("modalQty").value = 1;
  document.getElementById("modal").classList.remove("hidden");
}
function closeModal(){ document.getElementById("modal").classList.add("hidden"); }

document.getElementById("modalAdd").addEventListener("click", () => {
  const size = document.getElementById("modalSize").value;
  const qty = parseInt(document.getElementById("modalQty").value || "1",10);
  if(!size){ alert("Bitte zuerst eine Größe auswählen."); return; }
  const existing = cart.find(i=>i.productId===modalProduct.id && i.size===size && !i.locked);
  if(existing) existing.qty += qty; else cart.push({productId:modalProduct.id,size,qty,locked:false});
  renderCart(); closeModal();
});

function renderCart(){
  const wrap = document.getElementById("cartItems");
  let total=0, count=cart.reduce((sum,i)=>sum+i.qty,0);
  wrap.innerHTML = cart.map((item,index)=>{
    const p = products.find(x=>x.id===item.productId);
    const sum = p.price * item.qty; total += sum;
    const sizeControl = item.locked ? `<select class="cart-size-select" onchange="setCartSize(${index}, this.value)"><option value="">Größe wählen</option>${p.sizes.map(s=>`<option ${item.size===s?'selected':''}>${s}</option>`).join("")}</select>` : "";
    return `<div class="cart-item"><strong>${p.name} ${p.color}</strong>Größe: ${item.size || "noch wählen"} · Menge: ${item.qty} · ${euro(sum)}${sizeControl}${item.locked ? '<br><span class="badge">PFLICHT</span>' : `<br><button class="remove" onclick="removeItem(${index})">Entfernen</button>`}</div>`;
  }).join("");
  document.getElementById("total").textContent=euro(total);
  document.getElementById("cartCount").textContent=`${count} Artikel`; renderMobileCart(total, count);
}
function setCartSize(index, size){ cart[index].size = size; renderCart(); }
function removeItem(index){ cart.splice(index,1); renderCart(); }

function validate(){
  for(const id of ["firstName","lastName","team","email","initials"]){ if(!document.getElementById(id).value.trim()) return "Bitte alle Pflichtfelder ausfüllen."; }
  if(document.getElementById("initials").value.trim().length > 3) return "Initialen dürfen maximal 3 Zeichen haben.";
  if(cart.length === 0) return "Bitte mindestens einen Artikel auswählen.";
  if(cart.some(i=>!i.size)) return "Bitte bei allen Artikeln im Warenkorb eine Größe wählen.";
  return "";
}


async function performSubmit(source){
  const msg = source === "mobile" ? document.getElementById("mobileMessage") : document.getElementById("message");
  msg.textContent = "";
  const error = validate();
  if(error){ msg.textContent = error; msg.style.color = "#b00020"; return; }

  const payment = source === "mobile"
    ? document.querySelector('input[name="mobilePayment"]:checked').value
    : document.querySelector('input[name="payment"]:checked').value;

  const comment = source === "mobile"
    ? document.getElementById("mobileComment").value.trim()
    : document.getElementById("comment").value.trim();

  const total=cart.reduce((sum,item)=>sum + products.find(x=>x.id===item.productId).price * item.qty,0);
  const order={
    date:new Date().toISOString(), orderType:getOrderType(),
    firstName:document.getElementById("firstName").value.trim(),
    lastName:document.getElementById("lastName").value.trim(),
    team:document.getElementById("team").value,
    email:document.getElementById("email").value.trim(),
    phone:document.getElementById("phone").value.trim(),
    initials:document.getElementById("initials").value.trim().toUpperCase(),
    playerKey:(document.getElementById("firstName").value.trim()+"|"+document.getElementById("lastName").value.trim()+"|"+document.getElementById("team").value).toLowerCase(),
    payment,total, comment,
    items:cart.map(item=>{ const p=products.find(x=>x.id===item.productId); return {...item,name:p.name,color:p.color,code:p.code,price:p.price,lineTotal:p.price*item.qty}; })
  };

  const button = source === "mobile" ? document.querySelector(".drawer-submit") : document.getElementById("submitOrder");
  button.disabled = true;
  button.textContent = "Wird gesendet …";
  try{
    await fetch(GOOGLE_SCRIPT_URL,{method:"POST",mode:"no-cors",headers:{"Content-Type":"application/json"},body:JSON.stringify(order)});
    msg.style.color="#005c32"; msg.textContent="Bestellung wurde erfolgreich erfasst.";
    closeMobileCart();
    showConfirmation(order);
    resetShopAfterSuccessfulOrder();
  }catch(e){
    msg.style.color="#b00020"; msg.textContent="Fehler beim Senden. Bitte später erneut versuchen.";
  }finally{
    button.disabled=false;
    button.textContent = source === "mobile" ? "Bestellung absenden" : "✈ Bestellung absenden";
  }
}

function submitMobileOrder(){
  performSubmit("mobile");
}

document.getElementById("submitOrder").addEventListener("click", async ()=>{
  performSubmit("desktop");
});


function openMobileCart(){
  const drawer = document.getElementById("mobileCartDrawer");
  if(drawer) drawer.classList.remove("hidden");
}

function closeMobileCart(){
  const drawer = document.getElementById("mobileCartDrawer");
  if(drawer) drawer.classList.add("hidden");
}

function renderMobileCart(total, count){
  const barCount = document.getElementById("mobileCartCount");
  const barTotal = document.getElementById("mobileCartTotal");
  const drawerItems = document.getElementById("mobileCartItems");
  const drawerTotal = document.getElementById("mobileDrawerTotal");

  if(barCount) barCount.textContent = `${count} Artikel`;
  if(barTotal) barTotal.textContent = euro(total);
  if(drawerTotal) drawerTotal.textContent = euro(total);

  if(drawerItems){
    drawerItems.innerHTML = cart.map((item,index)=>{
      const p = products.find(x=>x.id===item.productId);
      if(!p) return "";
      const sum = p.price * item.qty;
      const sizeControl = item.locked
        ? `<select class="cart-size-select" onchange="setCartSize(${index}, this.value)"><option value="">Größe wählen</option>${p.sizes.map(s=>`<option ${item.size===s?'selected':''}>${s}</option>`).join("")}</select>`
        : "";
      return `<div class="cart-item">
        <strong>${p.name} ${p.color}</strong>
        Größe: ${item.size || "noch wählen"} · Menge: ${item.qty} · ${euro(sum)}
        ${sizeControl}
        ${item.locked ? '<br><span class="badge">PFLICHT</span>' : `<br><button class="remove" onclick="removeItem(${index})">Entfernen</button>`}
      </div>`;
    }).join("");
  }
}


function resetShopAfterSuccessfulOrder(){
  // Nach erfolgreicher Bestellung alles leeren.
  // Pflichtartikel werden bewusst NICHT automatisch neu in den Warenkorb gelegt.
  cart = [];

  ["firstName","lastName","email","phone","initials","comment","mobileComment"].forEach(id => {
    const el = document.getElementById(id);
    if(el) el.value = "";
  });

  const team = document.getElementById("team");
  if(team) team.value = "";

  const paypal = document.querySelector('input[name="payment"][value="PayPal"]');
  if(paypal) paypal.checked = true;

  const mobilePaypal = document.querySelector('input[name="mobilePayment"][value="PayPal"]');
  if(mobilePaypal) mobilePaypal.checked = true;

  closeMobileCart();
  renderCart();
  renderProducts();

  setTimeout(() => {
    window.scrollTo({top: 0, behavior: "smooth"});
  }, 150);
}

function closeConfirmation(){
  document.getElementById("confirmation").classList.add("hidden");
}

function showConfirmation(order){
  const details = document.getElementById("confirmationDetails");
  const articleCount = order.items.reduce((sum, item) => sum + Number(item.qty || 0), 0);
  details.innerHTML = `
    <strong>${order.firstName} ${order.lastName}</strong><br>
    Mannschaft: ${order.team}<br>
    Initialen: ${order.initials}<br>
    Zahlungsart: ${order.payment}<br>
    Artikel: ${articleCount}<br>
    Gesamtbetrag: ${euro(order.total)}
  `;
  document.getElementById("confirmation").classList.remove("hidden");
}

loadProducts();
