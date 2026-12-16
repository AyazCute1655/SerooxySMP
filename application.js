"use strict";

const APPLICATION_STATUS = document.querySelector("#application-status");
const APPLICATION_FORM = document.querySelector("#application-form");

function getSupabaseConfig() {
  return window.SEROOXY_CONFIG || {};
}

function createApplicationClient() {
  const { supabaseUrl, supabaseAnonKey } = getSupabaseConfig();
  if (!supabaseUrl || !supabaseAnonKey || !window.supabase) return null;
  return window.supabase.createClient(supabaseUrl, supabaseAnonKey);
}

function setApplicationStatus(message, kind = "") {
  if (!APPLICATION_STATUS) return;
  APPLICATION_STATUS.textContent = message;
  APPLICATION_STATUS.dataset.kind = kind;
}

APPLICATION_FORM?.addEventListener("submit", async (event) => {
  event.preventDefault();
  const submitButton = APPLICATION_FORM.querySelector('button[type="submit"]');
  const client = createApplicationClient();
  if (!client) {
    setApplicationStatus("Başvuru sistemi henüz yapılandırılmadı. Lütfen site yöneticisiyle iletişim kur.", "error");
    return;
  }

  const form = new FormData(APPLICATION_FORM);
  const payload = {
    minecraft_username: String(form.get("minecraft_username")).trim(),
    discord_username: String(form.get("discord_username")).trim(),
    age: Number(form.get("age")),
    previous_staff: String(form.get("previous_staff")),
    daily_hours: Number(form.get("daily_hours")),
    rank: String(form.get("rank")),
    motivation: String(form.get("motivation")).trim(),
    introduction: String(form.get("introduction")).trim(),
    contribution: String(form.get("contribution")).trim()
  };

  submitButton.disabled = true;
  submitButton.querySelector("span").textContent = "Gönderiliyor...";
  setApplicationStatus("Başvurun gönderiliyor.", "loading");

  const { error } = await client.from("staff_applications").insert(payload);
  submitButton.disabled = false;
  submitButton.querySelector("span").textContent = "Başvuruyu gönder";

  if (error) {
    console.error(error);
    setApplicationStatus("Başvurun gönderilemedi. Lütfen daha sonra tekrar dene.", "error");
    return;
  }

  APPLICATION_FORM.reset();
  setApplicationStatus("Başvurun başarıyla gönderildi. İnceleme sürecinde sana dönüş yapılabilir.", "success");
});
