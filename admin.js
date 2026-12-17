"use strict";

const loginSection = document.querySelector("#admin-login");
const dashboard = document.querySelector("#admin-dashboard");
const loginForm = document.querySelector("#login-form");
const loginStatus = document.querySelector("#login-status");
const signoutButton = document.querySelector("#signout-button");
const applicationsBody = document.querySelector("#applications-body");
const tableEmpty = document.querySelector("#table-empty");
const searchInput = document.querySelector("#application-search");
const rankFilter = document.querySelector("#rank-filter");
const dateSort = document.querySelector("#date-sort");
const dialog = document.querySelector("#application-dialog");
const toast = document.querySelector("#toast");
let applications = [];
let selectedApplication = null;
let toastTimeout;
let applicationChannel = null;

function supabaseConfig() {
  return window.SEROOXY_CONFIG || {};
}

function createClient() {
  const { supabaseUrl, supabaseAnonKey } = supabaseConfig();
  if (!supabaseUrl || !supabaseAnonKey) return null;
  if (!window.supabase) return null;
  try {
    return window.supabase.createClient(supabaseUrl, supabaseAnonKey);
  } catch (error) {
    console.error(error);
    return null;
  }
}

const client = createClient();

function showToast(message) {
  if (!toast) return;
  toast.textContent = message;
  toast.classList.add("is-visible");
  clearTimeout(toastTimeout);
  toastTimeout = setTimeout(() => toast.classList.remove("is-visible"), 2600);
}

function formatDate(value) {
  return new Intl.DateTimeFormat("tr-TR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit"
  }).format(new Date(value));
}

function statusClass(status) {
  if (status === "Kabul Edildi") return "approved";
  if (status === "Reddedildi") return "rejected";
  if (status === "İnceleniyor") return "reviewing";
  return "pending";
}

function escapeHtml(value) {
  const node = document.createElement("span");
  node.textContent = value ?? "";
  return node.innerHTML;
}

async function verifyAdmin() {
  if (!client) return false;
  const { data: { session } } = await client.auth.getSession();
  if (!session) return false;
  const { data, error } = await client.from("staff_admins").select("user_id").eq("user_id", session.user.id).maybeSingle();
  if (error || !data) {
    await client.auth.signOut();
    return false;
  }
  document.querySelector("#admin-session").textContent = session.user.email || "Yetkili";
  return true;
}

async function subscribeToApplications() {
  if (!client || applicationChannel) return;
  applicationChannel = client
    .channel("staff-applications-live")
    .on("postgres_changes", { event: "*", schema: "public", table: "staff_applications" }, () => {
      loadApplications();
    })
    .subscribe();
}

async function loadApplications() {
  if (!client) {
    loginStatus.textContent = "Supabase yapılandırması eksik veya Supabase istemci kütüphanesi yüklenemedi.";
    return;
  }
  const { data, error } = await client
    .from("staff_applications")
    .select("*")
    .order("created_at", { ascending: false });
  if (error) {
    showToast(`Başvurular yüklenemedi: ${error.message || error.code || "Bilinmeyen hata"}`);
    console.error(error);
    return;
  }
  applications = data || [];
  renderApplications();
}

function renderStats() {
  document.querySelector("#stat-total").textContent = applications.length;
  document.querySelector("#stat-pending").textContent = applications.filter((item) => item.status === "Beklemede").length;
  document.querySelector("#stat-approved").textContent = applications.filter((item) => item.status === "Kabul Edildi").length;
  document.querySelector("#stat-rejected").textContent = applications.filter((item) => item.status === "Reddedildi").length;
}

function renderApplications() {
  renderStats();
  const query = searchInput.value.trim().toLocaleLowerCase("tr");
  const rank = rankFilter.value;
  const ascending = dateSort.value === "asc";
  const filtered = applications
    .filter((item) => !query || item.minecraft_username.toLocaleLowerCase("tr").includes(query))
    .filter((item) => !rank || item.rank === rank)
    .sort((a, b) => ascending
      ? new Date(a.created_at) - new Date(b.created_at)
      : new Date(b.created_at) - new Date(a.created_at));

  applicationsBody.innerHTML = filtered.map((item) => `
    <tr>
      <td><span class="application-number">#${String(item.application_number).padStart(4, "0")}</span></td>
      <td><strong>${escapeHtml(item.minecraft_username)}</strong></td>
      <td>${escapeHtml(item.discord_username)}</td>
      <td>${escapeHtml(item.rank)}</td>
      <td>${formatDate(item.created_at)}</td>
      <td><span class="status-pill ${statusClass(item.status)}">${escapeHtml(item.status)}</span></td>
      <td><button class="detail-button" type="button" data-detail-id="${item.id}" aria-label="${escapeHtml(item.minecraft_username)} başvurusu detayını aç">↗</button></td>
    </tr>
  `).join("");
  tableEmpty.hidden = filtered.length !== 0;
}

function openApplication(application) {
  selectedApplication = application;
  document.querySelector("#dialog-number").textContent = `BAŞVURU #${String(application.application_number).padStart(4, "0")}`;
  document.querySelector("#dialog-name").textContent = application.minecraft_username;
  document.querySelector("#dialog-meta").innerHTML = `
    <span><small>Discord</small>${escapeHtml(application.discord_username)}</span>
    <span><small>Rütbe</small>${escapeHtml(application.rank)}</span>
    <span><small>Yaş</small>${escapeHtml(application.age)}</span>
    <span><small>Günlük</small>${escapeHtml(application.daily_hours)} saat</span>
    <span><small>Durum</small><b class="status-pill ${statusClass(application.status)}">${escapeHtml(application.status)}</b></span>`;
  document.querySelector("#dialog-details").innerHTML = `
    <article><span>Daha önce yetkililik</span><p>${escapeHtml(application.previous_staff)}</p></article>
    <article><span>Neden yetkili olmak istiyor?</span><p>${escapeHtml(application.motivation)}</p></article>
    <article><span>Kendini tanıtımı</span><p>${escapeHtml(application.introduction)}</p></article>
    <article><span>Katkı planı</span><p>${escapeHtml(application.contribution)}</p></article>`;
  document.querySelector("#admin-note").value = application.admin_note || "";
  dialog.showModal();
}

async function saveSelectedApplication(changes) {
  if (!selectedApplication || !client) return;
  const adminNote = document.querySelector("#admin-note").value.trim();
  const payload = { ...changes, admin_note: adminNote };
  const { error } = await client
    .from("staff_applications")
    .update(payload)
    .eq("id", selectedApplication.id);
  if (error) {
    console.error(error);
    showToast("Değişiklik kaydedilemedi.");
    return false;
  }
  Object.assign(selectedApplication, payload);
  await loadApplications();
  openApplication(applications.find((item) => item.id === selectedApplication.id) || selectedApplication);
  showToast("Başvuru güncellendi.");
  return true;
}

async function deleteSelectedApplication() {
  if (!selectedApplication || !client) return;
  if (!window.confirm("Bu başvuruyu kalıcı olarak silmek istiyor musunuz?")) return;
  const { error } = await client
    .from("staff_applications")
    .delete()
    .eq("id", selectedApplication.id);
  if (error) {
    showToast("Başvuru silinemedi.");
    return;
  }
  dialog.close();
  await loadApplications();
  showToast("Başvuru silindi.");
}

loginForm?.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!client) {
    loginStatus.textContent = "Supabase yapılandırması yapılmamış.";
    return;
  }
  const form = new FormData(loginForm);
  loginStatus.textContent = "Giriş doğrulanıyor...";
  const { error } = await client.auth.signInWithPassword({
    email: String(form.get("email")).trim(),
    password: String(form.get("password"))
  });
  if (error) {
    loginStatus.textContent = "E-posta veya şifre geçersiz.";
    return;
  }
  if (!(await verifyAdmin())) {
    loginStatus.textContent = "Bu hesap yönetim yetkisine sahip değil.";
    return;
  }
  loginSection.hidden = true;
  dashboard.hidden = false;
  signoutButton.hidden = false;
  loginForm.reset();
  await loadApplications();
  await subscribeToApplications();
});

signoutButton?.addEventListener("click", async () => {
  if (applicationChannel) {
    await client?.removeChannel(applicationChannel);
    applicationChannel = null;
  }
  await client?.auth.signOut();
  dashboard.hidden = true;
  loginSection.hidden = false;
  signoutButton.hidden = true;
});

applicationsBody?.addEventListener("click", (event) => {
  const button = event.target.closest("[data-detail-id]");
  if (!button) return;
  const application = applications.find((item) => item.id === button.dataset.detailId);
  if (application) openApplication(application);
});

[searchInput, rankFilter, dateSort].forEach((control) => control?.addEventListener("input", renderApplications));
document.querySelector("#dialog-close")?.addEventListener("click", () => dialog.close());
document.querySelector("#delete-application")?.addEventListener("click", deleteSelectedApplication);
document.querySelector("#admin-note")?.addEventListener("change", async () => {
  if (selectedApplication) await saveSelectedApplication({});
});
document.querySelectorAll("[data-status]").forEach((button) => {
  button.addEventListener("click", () => saveSelectedApplication({ status: button.dataset.status }));
});

(async () => {
  if (await verifyAdmin()) {
    loginSection.hidden = true;
    dashboard.hidden = false;
    signoutButton.hidden = false;
    await loadApplications();
    await subscribeToApplications();
  }
})();