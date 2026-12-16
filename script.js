"use strict";

const SERVER_HOST = "serooxysmp.aternos.me";
const SERVER_API = `https://api.mcsrvstat.us/3/${SERVER_HOST}`;

// Yetkilileri eklemek için her nesneye Minecraft kullanıcı adı, rütbe ve görev girin.
const TEAM_MEMBERS = [];

const loader = document.querySelector("#page-loader");
const toast = document.querySelector("#toast");
const menuToggle = document.querySelector(".menu-toggle");
const siteNav = document.querySelector("#site-nav");
let toastTimeout;

function hideLoader() {
  window.setTimeout(() => loader?.classList.add("is-hidden"), 320);
}

window.addEventListener("load", hideLoader, { once: true });
window.setTimeout(hideLoader, 2200);

function showToast(message) {
  if (!toast) return;
  toast.textContent = message;
  toast.classList.add("is-visible");
  window.clearTimeout(toastTimeout);
  toastTimeout = window.setTimeout(() => toast.classList.remove("is-visible"), 2600);
}

async function copyServerAddress() {
  try {
    await navigator.clipboard.writeText(SERVER_HOST);
    showToast("Sunucu IP'si kopyalandı!");
  } catch {
    const input = document.createElement("textarea");
    input.value = SERVER_HOST;
    input.setAttribute("readonly", "");
    input.style.position = "fixed";
    input.style.opacity = "0";
    document.body.append(input);
    input.select();
    const copied = document.execCommand("copy");
    input.remove();
    showToast(copied ? "Sunucu IP'si kopyalandı!" : `Sunucu adresi: ${SERVER_HOST}`);
  }
}

document.querySelectorAll("[data-copy-ip]").forEach((button) => {
  button.addEventListener("click", copyServerAddress);
});

function setServerState(state, label, playerText, note = "") {
  const indicator = document.querySelector("#status-indicator");
  const status = document.querySelector("#server-status");
  const players = document.querySelector("#player-count");
  const statusNote = document.querySelector("#status-note");
  if (indicator) indicator.dataset.state = state;
  if (status) {
    status.dataset.state = state;
    status.textContent = label;
  }
  if (players) players.innerHTML = playerText;
  if (statusNote) statusNote.textContent = note;
}

async function refreshServerStatus() {
  try {
    const response = await fetch(SERVER_API, { headers: { Accept: "application/json" }, cache: "no-store" });
    if (!response.ok) throw new Error(`Sunucu durumu API yanıtı: ${response.status}`);
    const data = await response.json();

    if (!data.online) {
      setServerState("offline", "Çevrimdışı", "0 <span>/ —</span>", "Sunucu şu anda çevrimdışı.");
      return;
    }

    const online = Number.isFinite(data.players?.online) ? data.players.online : "—";
    const maximum = Number.isFinite(data.players?.max) ? data.players.max : "—";
    setServerState("online", "Çevrimiçi", `${online} <span>/ ${maximum}</span>`);
  } catch (error) {
    console.warn("Sunucu durumu alınamadı:", error);
    setServerState("unknown", "Durum alınamadı", "— <span>/ —</span>", "Canlı sunucu bilgisine şu anda ulaşılamıyor.");
  }
}

function renderTeam() {
  const container = document.querySelector("#team-content");
  if (!container) return;
  if (TEAM_MEMBERS.length === 0) {
    container.innerHTML = `
      <div class="team-empty">
        <span class="team-empty-icon" aria-hidden="true">✳</span>
        <p><strong>Kadro yakında açıklanacak.</strong>Yetkili isimleri ve görevleri duyurulduğunda burada buluşacak.</p>
      </div>`;
    return;
  }

  const grid = document.createElement("div");
  grid.className = "team-grid";
  TEAM_MEMBERS.forEach(({ username, rank, role }) => {
    const card = document.createElement("article");
    card.className = "team-card";
    const skin = document.createElement("img");
    skin.src = `https://mc-heads.net/avatar/${encodeURIComponent(username)}/48`;
    skin.alt = `${username} Minecraft karakter görünümü`;
    skin.width = 48;
    skin.height = 48;
    const info = document.createElement("div");
    const name = document.createElement("h3");
    name.textContent = username;
    const rankLabel = document.createElement("p");
    rankLabel.className = "team-role";
    rankLabel.textContent = rank;
    const duty = document.createElement("p");
    duty.textContent = role;
    info.append(name, rankLabel, duty);
    card.append(skin, info);
    grid.append(card);
  });
  container.replaceChildren(grid);
}

menuToggle?.addEventListener("click", () => {
  const expanded = menuToggle.getAttribute("aria-expanded") === "true";
  menuToggle.setAttribute("aria-expanded", String(!expanded));
  menuToggle.setAttribute("aria-label", expanded ? "Menüyü aç" : "Menüyü kapat");
  siteNav?.classList.toggle("is-open", !expanded);
  document.body.classList.toggle("menu-open", !expanded);
});

siteNav?.querySelectorAll("a").forEach((link) => {
  link.addEventListener("click", () => {
    menuToggle?.setAttribute("aria-expanded", "false");
    menuToggle?.setAttribute("aria-label", "Menüyü aç");
    siteNav.classList.remove("is-open");
    document.body.classList.remove("menu-open");
  });
});

document.querySelector("#current-year").textContent = String(new Date().getFullYear());
renderTeam();
refreshServerStatus();
window.setInterval(refreshServerStatus, 60_000);
