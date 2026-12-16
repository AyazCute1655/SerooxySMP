"use strict";

const APPLICATION_STATUS = document.querySelector("#application-status");
const APPLICATION_FORM = document.querySelector("#application-form");

function getSupabaseConfig() {
  return window.SEROOXY_CONFIG || {};
}

function createApplicationClient() {
  const { supabaseUrl, supabaseAnonKey } = getSupabaseConfig();
  if (!supabaseUrl || !supabaseAnonKey) return { error: "Supabase Project URL veya anon public key yapılandırılmamış." };
  if (!window.supabase) return { error: "Supabase istemci kütüphanesi yüklenemedi. İnternet bağlantısını veya CDN erişimini kontrol edin." };
  try {
    if (!/^https:\/\/.+\.supabase\.co\/?$/.test(supabaseUrl)) {
      return { error: "Supabase Project URL biçimi geçersiz." };
    }
    return { client: window.supabase.createClient(supabaseUrl, supabaseAnonKey) };
  } catch (error) {
    return { error: `Supabase istemcisi oluşturulamadı: ${error.message || error}` };
  }
}

function setApplicationStatus(message, kind = "") {
  if (!APPLICATION_STATUS) return;
  APPLICATION_STATUS.textContent = message;
  APPLICATION_STATUS.dataset.kind = kind;
}

function formatSupabaseError(error) {
  if (!error) return "Bilinmeyen bir hata oluştu.";
  const details = [error.message, error.details, error.hint].filter(Boolean).join(" — ");
  return `Başvuru gönderilemedi: ${details || error.code || "Bilinmeyen hata"}`;
}

function validatePayload(payload) {
  const textFields = [
    ["minecraft_username", "Minecraft kullanıcı adı", 2, 32],
    ["discord_username", "Discord kullanıcı adı", 2, 64],
    ["motivation", "Neden yetkili olmak istiyorsun?", 20, 1200],
    ["introduction", "Kendini tanıt", 20, 1200],
    ["contribution", "Yetkili olursan neler yaparsın?", 20, 1200]
  ];
  for (const [key, label, minimum, maximum] of textFields) {
    const length = payload[key]?.length || 0;
    if (length < minimum) return `${label} alanı en az ${minimum} karakter olmalı.`;
    if (length > maximum) return `${label} alanı en fazla ${maximum} karakter olabilir.`;
  }
  if (!Number.isInteger(payload.age) || payload.age < 13 || payload.age > 99) {
    return "Yaş 13 ile 99 arasında bir tam sayı olmalıdır.";
  }
  if (!Number.isFinite(payload.daily_hours) || payload.daily_hours < 0 || payload.daily_hours > 24) {
    return "Günlük çevrimiçi saat 0 ile 24 arasında olmalıdır.";
  }
  if (!["Hayır", "Evet, kısa süre", "Evet, uzun süre"].includes(payload.previous_staff)) {
    return "Geçmiş yetkililik bilgisi geçerli değil.";
  }
  if (!["Moderatör", "Etkinlik Sorumlusu", "Destek Uzmanı", "Admin"].includes(payload.rank)) {
    return "Başvurulan rütbe geçerli değil.";
  }
  return "";
}

APPLICATION_FORM?.addEventListener("submit", async (event) => {
  event.preventDefault();
  const submitButton = APPLICATION_FORM.querySelector('button[type="submit"]');
  const connection = createApplicationClient();
  if (connection.error) {
    setApplicationStatus(connection.error, "error");
    return;
  }
  const client = connection.client;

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

  const validationError = validatePayload(payload);
  if (validationError) {
    setApplicationStatus(validationError, "error");
    return;
  }

  submitButton.disabled = true;
  submitButton.setAttribute("aria-busy", "true");
  const submitLabel = submitButton.querySelector("span");
  if (submitLabel) submitLabel.textContent = "Gönderiliyor...";
  setApplicationStatus("Başvurun gönderiliyor.", "loading");

  let result;
  try {
    result = await client
      .from("staff_applications")
      .insert(payload)
      .select("id")
      .single();
  } catch (error) {
    result = { error };
  }
  submitButton.disabled = false;
  submitButton.removeAttribute("aria-busy");
  if (submitLabel) submitLabel.textContent = "Başvuruyu gönder";

  if (result.error) {
    console.error("SerooxySMP başvuru hatası:", result.error);
    setApplicationStatus(formatSupabaseError(result.error), "error");
    return;
  }

  APPLICATION_FORM.reset();
  setApplicationStatus("Başvurun başarıyla gönderildi. İnceleme sürecinde sana dönüş yapılabilir.", "success");
});
