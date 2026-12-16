# SerooxySMP

SerooxySMP Minecraft sunucusu için Türkçe, GitHub Pages uyumlu statik web sitesi.

## Yetkili başvurusu kurulumu

1. Supabase Dashboard'da yeni bir proje oluşturun.
2. **SQL Editor** bölümünde `supabase/setup.sql` dosyasının içeriğini çalıştırın.
3. **Authentication > Users** bölümünden yönetici hesabını oluşturun.
4. Supabase **Table Editor** üzerinden `staff_admins` tablosuna, oluşturduğunuz yöneticinin kullanıcı UUID'sini ekleyin.
5. Supabase **Project Settings > API** bölümündeki Project URL ve anon public key değerlerini `config.js` dosyasına girin.
6. Dosyaları GitHub'a gönderin.

Anon key yalnızca istemci kimliklendirmesi için kullanılır ve yalnızca RLS kurallarına bağlıdır. Supabase service-role veya başka gizli anahtarlar sitenin dosyalarında bulunmamalıdır.

- Başvuru formu: `basvuru.html`
- Yönetim paneli: `admin.html`
