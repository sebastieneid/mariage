// ---------------------------------------------------------------------------
// À personnaliser
// ---------------------------------------------------------------------------
const WEDDING_DATE = new Date("2027-05-29T14:30:00"); // date et heure de la cérémonie

// ---------------------------------------------------------------------------
// Navigation
// ---------------------------------------------------------------------------
const nav = document.getElementById("nav");
const navToggle = document.getElementById("navToggle");
const navLinks = document.getElementById("navLinks");

function closeMenu() {
  navLinks.classList.remove("is-open");
  navToggle.setAttribute("aria-expanded", "false");
  document.body.style.overflow = "";
}

navToggle.addEventListener("click", () => {
  const open = navLinks.classList.toggle("is-open");
  navToggle.setAttribute("aria-expanded", String(open));
  document.body.style.overflow = open ? "hidden" : "";
});

navLinks.querySelectorAll("a").forEach((a) => a.addEventListener("click", closeMenu));

// ---------------------------------------------------------------------------
// Défilement : fond de la nav
// ---------------------------------------------------------------------------
const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
let ticking = false;

function onScroll() {
  nav.classList.toggle("is-scrolled", window.scrollY > 40);
  ticking = false;
}

window.addEventListener("scroll", () => {
  if (!ticking) {
    requestAnimationFrame(onScroll);
    ticking = true;
  }
}, { passive: true });
onScroll();

// ---------------------------------------------------------------------------
// Apparitions au défilement
// ---------------------------------------------------------------------------
const revealEls = document.querySelectorAll(".reveal");

if ("IntersectionObserver" in window && !reduceMotion) {
  const observer = new IntersectionObserver((entries) => {
    // décalage en cascade des éléments qui entrent en même temps
    entries.filter((e) => e.isIntersecting).forEach((entry, i) => {
      entry.target.style.setProperty("--delay", `${i * 0.09}s`);
      entry.target.classList.add("is-visible");
      observer.unobserve(entry.target);
    });
  }, { threshold: 0.15, rootMargin: "0px 0px -5% 0px" });

  revealEls.forEach((el) => observer.observe(el));
} else {
  revealEls.forEach((el) => el.classList.add("is-visible"));
}

// ---------------------------------------------------------------------------
// Compte à rebours
// ---------------------------------------------------------------------------
const cd = {
  days: document.getElementById("cdDays"),
  hours: document.getElementById("cdHours"),
  minutes: document.getElementById("cdMinutes"),
  seconds: document.getElementById("cdSeconds"),
};
const pad = (n) => String(n).padStart(2, "0");

function updateCountdown() {
  const diff = WEDDING_DATE - Date.now();

  if (diff <= 0) {
    document.getElementById("countdownGrid").hidden = true;
    document.querySelector(".countdown .kicker").hidden = true;
    document.getElementById("countdownDone").hidden = false;
    clearInterval(countdownTimer);
    return;
  }

  const s = Math.floor(diff / 1000);
  cd.days.textContent = Math.floor(s / 86400);
  cd.hours.textContent = pad(Math.floor((s % 86400) / 3600));
  cd.minutes.textContent = pad(Math.floor((s % 3600) / 60));
  cd.seconds.textContent = pad(s % 60);
}

const countdownTimer = setInterval(updateCountdown, 1000);
updateCountdown();

// ---------------------------------------------------------------------------
// Formulaire de réponse envoyés par Web3Forms : le site poste les
// champs à api.web3forms.com, qui les transmet par e-mail à l'adresse liée à la clé
// (bschaurore@gmail.com). La clé n'est pas secrète : elle ne permet que d'envoyer
// des messages vers cette adresse.
// ---------------------------------------------------------------------------
const WEB3FORMS_KEY = "68b21939-e45a-4e4d-a811-fe52e5f14143";

async function sendForm(form, fields, messages) {
  const status = form.querySelector(".form__status");
  const button = form.querySelector("button[type=submit]");

  if (!form.checkValidity()) {
    status.textContent = messages.invalid;
    form.reportValidity();
    return;
  }

  button.disabled = true;
  status.textContent = "Envoi en cours…";

  try {
    const res = await fetch("https://api.web3forms.com/submit", {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({
        access_key: WEB3FORMS_KEY,
        from_name: "Site du mariage",
        botcheck: form.elements.botcheck.checked,
        ...fields,
      }),
    });
    const json = await res.json();
    if (!json.success) throw new Error(json.message);
    status.textContent = messages.ok;
    form.reset();
  } catch (err) {
    status.textContent = "Oups, l'envoi n'a pas marché. Réessayez, ou écrivez-nous à bschaurore@gmail.com.";
  } finally {
    button.disabled = false;
  }
}

// Réponse (RSVP)
const rsvpForm = document.getElementById("rsvpForm");
rsvpForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const d = new FormData(rsvpForm);
  const present = d.get("presence") === "Oui";
  const fields = {
    subject: `Réponse mariage : ${d.get("nom")} (${present ? "présent" : "absent"})`,
    "Nom": d.get("nom"),
    "Présence": present ? "Oui, avec joie" : "Non, malheureusement",
  };
  if (present) fields["Nombre de personnes"] = d.get("personnes");
  if (d.get("message")) fields["Message"] = d.get("message");
  if (d.get("email")) fields.email = d.get("email"); // permet de répondre directement

  sendForm(rsvpForm, fields, {
    invalid: "Il manque votre nom ou votre réponse.",
    ok: present ? "Merci, on a hâte de vous voir !" : "Merci de nous avoir prévenus, vous allez nous manquer.",
  });
});

// ---------------------------------------------------------------------------
// Dormir : carte des hébergements (Leaflet + fond CARTO, données data/hebergements.js)
// ---------------------------------------------------------------------------
(function initMap() {
  const el = document.getElementById("map");
  const data = window.HEBERGEMENTS;
  if (!el || !window.L || !data) return;

  const isTouch = window.matchMedia("(pointer: coarse)").matches;
  const map = L.map(el, {
    scrollWheelZoom: false,       // ne pas bloquer le défilement de la page
    dragging: !isTouch,           // sur mobile : on déplace la carte avec deux doigts
    tap: !isTouch,
    zoomControl: true,
    zoomSnap: 0.25,
  });
  if (isTouch) map.touchZoom.enable();

  // Fond gris clair Esri (sans clé) + couche des noms de lieux
  const esri = "https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/";
  L.tileLayer(esri + "World_Light_Gray_Base/MapServer/tile/{z}/{y}/{x}", {
    maxZoom: 16,
    attribution: 'Fond &copy; Esri · Hébergements &copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
  }).addTo(map);
  L.tileLayer(esri + "World_Light_Gray_Reference/MapServer/tile/{z}/{y}/{x}", { maxZoom: 16 }).addTo(map);

  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const km = (d) => `${d.toLocaleString("fr-FR", { maximumFractionDigits: 1 })} km`;
  const bounds = [];

  // Les deux lieux du mariage
  data.lieux.forEach((lieu) => {
    const icon = L.divIcon({
      className: "venue-pin",
      html: `<span class="venue-pin__mark"></span><span class="venue-pin__label">${esc(lieu.nom)}</span>`,
      iconSize: [20, 20],
      iconAnchor: [10, 10],
    });
    L.marker([lieu.lat, lieu.lon], { icon, keyboard: false, zIndexOffset: 1000, title: lieu.nom }).addTo(map);
    bounds.push([lieu.lat, lieu.lon]);
  });

  // Les hébergements
  const pinIcon = L.divIcon({ className: "", html: '<span class="pin"></span>', iconSize: [14, 14], iconAnchor: [7, 7], popupAnchor: [0, -8] });
  const list = document.getElementById("lodgingList");

  data.hebergements.forEach((h) => {
    const popup = `
      <p class="popup__type">${esc(h.type)}</p>
      <p class="popup__name">${esc(h.nom)}</p>
      <p class="popup__meta">${h.commune ? esc(h.commune) + " · " : ""}${km(h.distance_km)} de La Colonie</p>
      <a class="popup__link" href="${esc(h.site)}" target="_blank" rel="noopener">Voir le site ↗</a>`;
    L.marker([h.lat, h.lon], { icon: pinIcon, title: h.nom, alt: h.nom }).bindPopup(popup, { maxWidth: 260 }).addTo(map);
    bounds.push([h.lat, h.lon]);

    if (list) {
      const li = document.createElement("li");
      li.innerHTML = `<a href="${esc(h.site)}" target="_blank" rel="noopener">${esc(h.nom)}</a><span>${esc(h.type)} · ${km(h.distance_km)}</span>`;
      list.appendChild(li);
    }
  });

  map.fitBounds(bounds, { paddingTopLeft: [20, 20], paddingBottomRight: [120, 20] }); // place pour les étiquettes
})();

// ---------------------------------------------------------------------------
// S'habiller : tableau d'inspirations (contenu dans inspirations.js)
// ---------------------------------------------------------------------------
(function initMoodboard() {
  const board = document.getElementById("moodboard");
  if (!board) return;
  const items = window.INSPIRATIONS || [];

  if (items.length === 0) {
    // Cases d'attente, hauteurs variées pour l'effet mosaïque
    ["3 / 4", "1 / 1", "4 / 5", "1 / 1", "3 / 4", "4 / 5"].forEach((ratio) => {
      const fig = document.createElement("figure");
      fig.className = "mood__item";
      fig.innerHTML = `<div class="mood__placeholder" style="aspect-ratio:${ratio}">Inspiration à venir</div>`;
      board.appendChild(fig);
    });
    return;
  }

  items.forEach((it) => {
    const fig = document.createElement("figure");
    fig.className = "mood__item";
    const img = document.createElement("img");
    img.src = it.image;
    img.alt = it.alt || it.legende || "Inspiration de tenue";
    img.loading = "lazy";
    fig.appendChild(img);
    if (it.legende) {
      const cap = document.createElement("figcaption");
      cap.textContent = it.legende;
      fig.appendChild(cap);
    }
    board.appendChild(fig);
  });
})();
