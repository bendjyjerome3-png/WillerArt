const STORAGE_KEY = "boutik_pwodwi_v1";
const CONTACT_KEY = "boutik_kontak_v1";
const USERS_KEY = "boutik_users_v1";
const SESSION_KEY = "boutik_session_v1";
const ADMIN_KEY = "boutik_admin_unlocked_v1";

// SHA-256 pou verifye PIN admin san li pa ekri an klè
async function sha256(text) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

let EXPECTED_ADMIN_HASH = "";
sha256("Willer14A").then((h) => { EXPECTED_ADMIN_HASH = h; });

const defaultContact = {
  shopName: "WillerArt",
  whatsapp: "50900000000",
  phone: "+509 0000 0000",
  email: "ou@gmail.com"
};

const defaultProducts = [
  {
    id: crypto.randomUUID(),
    title: "Egzanp Pwodwi 1",
    price: "$15",
    desc: "Ranplase sa ak pwodwi reyèl ou yo. Klike sou WhatsApp pou kòmande.",
    image: "https://images.unsplash.com/photo-1505740420928-5e560c06d30e?auto=format&fit=crop&w=800&q=80"
  }
];

let contact = JSON.parse(localStorage.getItem(CONTACT_KEY)) || { ...defaultContact };
let products = JSON.parse(localStorage.getItem(STORAGE_KEY)) || [...defaultProducts];
let users = JSON.parse(localStorage.getItem(USERS_KEY)) || [];
let currentUser = JSON.parse(localStorage.getItem(SESSION_KEY)) || null;
let isAdmin = sessionStorage.getItem(ADMIN_KEY) === "1";
let uploadedImageDataUrl = "";

const el = (id) => document.getElementById(id);

function escapeHtml(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function saveState() {
  localStorage.setItem(CONTACT_KEY, JSON.stringify(contact));
  localStorage.setItem(STORAGE_KEY, JSON.stringify(products));
}

function syncAuthUI() {
  const openAuthBtn = el("openAuthBtn");
  const logoutBtn = el("logoutBtn");
  const adminBadge = el("adminBadge");

  if (currentUser) {
    openAuthBtn.textContent = currentUser.email;
    logoutBtn.classList.remove("hidden");
  } else {
    openAuthBtn.textContent = "Login / Kreye kont";
    logoutBtn.classList.add("hidden");
  }

  document.querySelectorAll(".admin-only").forEach((node) => {
    node.classList.toggle("hidden", !isAdmin);
  });
  adminBadge.classList.toggle("hidden", !isAdmin);
}

function renderContact() {
  const name = contact.shopName || "WillerArt";
  el("welcomeTitle").textContent = name;
  el("shopTitle").textContent = name;
  el("shopNameInput").value = contact.shopName || "";
  el("waInput").value = contact.whatsapp || "";
  el("phoneInput").value = contact.phone || "";
  el("emailInput").value = contact.email || "";

  const waClean = (contact.whatsapp || "").replace(/\D/g, "");
  const telHref = contact.phone ? `tel:${contact.phone.replace(/[^\d+]/g, "")}` : "#";
  const mailHref = contact.email ? `mailto:${encodeURIComponent(contact.email)}` : "#";
  const waHref = waClean ? `https://wa.me/${waClean}` : "#";

  el("quickContactBar").innerHTML = `
    <a class="btn btn-wa" href="${waHref}" target="_blank" rel="noopener">WhatsApp</a>
    <a class="btn" href="${telHref}">Rele: ${escapeHtml(contact.phone || "—")}</a>
    <a class="btn" href="${mailHref}">Gmail: ${escapeHtml(contact.email || "—")}</a>
  `;
}

function renderProducts() {
  const q = el("searchInput").value.trim().toLowerCase();
  const filtered = products.filter(
    (p) => (p.title || "").toLowerCase().includes(q) || (p.desc || "").toLowerCase().includes(q)
  );

  if (!filtered.length) {
    el("productsGrid").innerHTML = `<div class="empty">Pa gen pwodwi ki koresponn.</div>`;
    return;
  }

  const waClean = (contact.whatsapp || "").replace(/\D/g, "");

  el("productsGrid").innerHTML = filtered
    .map((p) => {
      const title = p.title || "Pwodwi";
      const price = p.price || "";
      const msg = encodeURIComponent(`Bonjou, mwen enterese achte: ${title}${price ? " (" + price + ")" : ""}`);
      const waUrl = waClean ? `https://wa.me/${waClean}?text=${msg}` : "#";
      const mailUrl = contact.email
        ? `mailto:${encodeURIComponent(contact.email)}?subject=${encodeURIComponent("Kòmand: " + title)}&body=${msg}`
        : "#";
      const imgSrc = p.image || "https://via.placeholder.com/600x400?text=Pa+gen+foto";

      return `
        <article class="card">
          <img src="${escapeHtml(imgSrc)}" alt="${escapeHtml(title)}" />
          <div class="card-body">
            <h3>${escapeHtml(title)}</h3>
            <div class="price">${escapeHtml(price)}</div>
            <p class="desc">${escapeHtml(p.desc || "")}</p>
            <div class="card-actions">
              <a class="btn btn-wa full" href="${waUrl}" target="_blank" rel="noopener">Achte sou WhatsApp</a>
              <a class="btn ${isAdmin ? "" : "full"}" href="${mailUrl}">Gmail</a>
              ${isAdmin ? `<button type="button" class="btn-danger" data-delete="${escapeHtml(p.id)}">Efase</button>` : ""}
            </div>
          </div>
        </article>
      `;
    })
    .join("");
}

// Akèy
el("enterShopBtn").addEventListener("click", () => el("welcomeScreen").classList.add("hide"));
el("brandHome").addEventListener("click", () => el("welcomeScreen").classList.remove("hide"));

// 5 klik sou non boutik la ("WillerArt") pou ouvri / fèmen mòd Admin
let adminTapCount = 0;
let adminTapTimer = null;

function toggleAdminSecretModal() {
  if (isAdmin) {
    isAdmin = false;
    sessionStorage.removeItem(ADMIN_KEY);
    el("addPanel").classList.add("hidden");
    el("contactPanel").classList.add("hidden");
    syncAuthUI();
    renderProducts();
    return;
  }
  el("adminPinErr").classList.add("hidden");
  el("adminPinForm").reset();
  el("adminPinModal").classList.remove("hidden");
}

el("shopTitle").addEventListener("click", (e) => {
  e.stopPropagation();
  adminTapCount += 1;
  clearTimeout(adminTapTimer);

  if (adminTapCount >= 5) {
    adminTapCount = 0;
    toggleAdminSecretModal();
    return;
  }

  adminTapTimer = setTimeout(() => {
    adminTapCount = 0;
  }, 2000);
});

// Fèmen modals
document.querySelectorAll(".close-modal").forEach((b) => {
  b.addEventListener("click", () => {
    el("authModal").classList.add("hidden");
    el("adminPinModal").classList.add("hidden");
  });
});

// Auth tabs
el("openAuthBtn").addEventListener("click", () => {
  el("authErr").classList.add("hidden");
  el("authModal").classList.remove("hidden");
});

el("tabLogin").addEventListener("click", () => {
  el("tabLogin").classList.add("active");
  el("tabSignup").classList.remove("active");
  el("loginForm").classList.remove("hidden");
  el("signupForm").classList.add("hidden");
  el("authErr").classList.add("hidden");
});

el("tabSignup").addEventListener("click", () => {
  el("tabSignup").classList.add("active");
  el("tabLogin").classList.remove("active");
  el("signupForm").classList.remove("hidden");
  el("loginForm").classList.add("hidden");
  el("authErr").classList.add("hidden");
});

el("signupForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const email = el("signupEmail").value.trim().toLowerCase();
  const p1 = el("signupPass1").value;
  const p2 = el("signupPass2").value;

  if (p1 !== p2) {
    el("authErr").textContent = "2 modpas yo pa menm.";
    el("authErr").classList.remove("hidden");
    return;
  }
  if (users.some((u) => u.email === email)) {
    el("authErr").textContent = "Kont sa a deja egziste.";
    el("authErr").classList.remove("hidden");
    return;
  }

  const passHash = await sha256(p1);
  users.push({ email, passHash });
  localStorage.setItem(USERS_KEY, JSON.stringify(users));
  currentUser = { email };
  localStorage.setItem(SESSION_KEY, JSON.stringify(currentUser));
  el("signupForm").reset();
  el("authModal").classList.add("hidden");
  syncAuthUI();
});

el("loginForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const email = el("loginEmail").value.trim().toLowerCase();
  const passHash = await sha256(el("loginPass").value);
  const found = users.find((u) => u.email === email && u.passHash === passHash);

  if (!found) {
    el("authErr").textContent = "Imèl oswa modpas pa kòrèk.";
    el("authErr").classList.remove("hidden");
    return;
  }

  currentUser = { email };
  localStorage.setItem(SESSION_KEY, JSON.stringify(currentUser));
  el("loginForm").reset();
  el("authModal").classList.add("hidden");
  syncAuthUI();
});

el("logoutBtn").addEventListener("click", () => {
  currentUser = null;
  isAdmin = false;
  localStorage.removeItem(SESSION_KEY);
  sessionStorage.removeItem(ADMIN_KEY);
  el("addPanel").classList.add("hidden");
  el("contactPanel").classList.add("hidden");
  syncAuthUI();
  renderProducts();
});

el("adminPinForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const enteredHash = await sha256(el("adminPinInput").value.trim());
  if (EXPECTED_ADMIN_HASH && enteredHash === EXPECTED_ADMIN_HASH) {
    isAdmin = true;
    sessionStorage.setItem(ADMIN_KEY, "1");
    el("adminPinModal").classList.add("hidden");
    syncAuthUI();
    renderProducts();
  } else {
    el("adminPinErr").textContent = "Kòd admin pa kòrèk.";
    el("adminPinErr").classList.remove("hidden");
  }
});

// Kontwòl admin
el("toggleFormBtn").addEventListener("click", () => {
  if (!isAdmin) return;
  el("addPanel").classList.toggle("hidden");
});

el("cancelFormBtn").addEventListener("click", () => {
  el("addPanel").classList.add("hidden");
  el("productForm").reset();
  uploadedImageDataUrl = "";
});

el("toggleContactBtn").addEventListener("click", () => {
  if (!isAdmin) return;
  el("contactPanel").classList.toggle("hidden");
});

el("saveContactBtn").addEventListener("click", () => {
  if (!isAdmin) return;
  contact = {
    shopName: el("shopNameInput").value.trim() || "WillerArt",
    whatsapp: el("waInput").value.trim(),
    phone: el("phoneInput").value.trim(),
    email: el("emailInput").value.trim()
  };
  saveState();
  renderContact();
  renderProducts();
  el("contactPanel").classList.add("hidden");
});

el("pImgFile").addEventListener("change", (e) => {
  const file = e.target.files?.[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => { uploadedImageDataUrl = String(reader.result || ""); };
  reader.readAsDataURL(file);
});

el("productForm").addEventListener("submit", (e) => {
  e.preventDefault();
  if (!isAdmin) return;
  const title = el("pTitle").value.trim();
  const price = el("pPrice").value.trim();
  const desc = el("pDesc").value.trim();
  const url = el("pImgUrl").value.trim();
  if (!title || !price) return;

  products.unshift({
    id: crypto.randomUUID(),
    title,
    price,
    desc,
    image: uploadedImageDataUrl || url
  });

  saveState();
  renderProducts();
  el("productForm").reset();
  uploadedImageDataUrl = "";
  el("addPanel").classList.add("hidden");
});

el("productsGrid").addEventListener("click", (e) => {
  if (!isAdmin) return;
  const btn = e.target.closest("[data-delete]");
  if (!btn) return;
  const id = btn.getAttribute("data-delete");
  if (!confirm("Ou sèten ou vle efase pwodwi sa a?")) return;
  products = products.filter((p) => p.id !== id);
  saveState();
  renderProducts();
});

el("searchInput").addEventListener("input", renderProducts);

el("exportBtn").addEventListener("click", () => {
  if (!isAdmin) return;
  const blob = new Blob([JSON.stringify({ contact, products }, null, 2)], { type: "application/json" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = "boutik-pwodwi.json";
  a.click();
  URL.revokeObjectURL(a.href);
});

el("importFile").addEventListener("change", (e) => {
  if (!isAdmin) return;
  const file = e.target.files?.[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const data = JSON.parse(String(reader.result || "{}"));
      if (data.contact) contact = { ...defaultContact, ...data.contact };
      if (Array.isArray(data.products)) products = data.products;
      saveState();
      renderContact();
      renderProducts();
      alert("Enpòtasyon reyisi.");
    } catch {
      alert("Fichye JSON pa valid.");
    }
  };
  reader.readAsText(file);
});

syncAuthUI();
renderContact();
renderProducts();
