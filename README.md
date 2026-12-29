# Nathaniel's Adventure — Kiki Forest

Web game **action-adventure 2D top-down** bertema hutan gelap berkabut yang menceritakan **Nathaniel** (20) yang terjebak di **Kiki Forest**. Jelajahi 3 wilayah, pecahkan teka-teki lingkungan, kalahkan monster dan bos di tiap level, serta tingkatkan **senjata, skill, dan armor** untuk keluar hidup-hidup.

## Fitur Utama
- **3 Wilayah & Boss Unik:**
  1. **Whispering Canopy** — Teka-teki urutan 3 Lentera Rune → Bos **Gnarlroot**
  2. **Hollow Marsh** — Teka-teki 3 Pilar Cermin Cahaya & genangan racun → Bos **Vespera**
  3. **Heart of Kiki** — Teka-teki 3 Pelat Segel Elemen → Bos akhir **Kiki, The Hollow Sovereign** (2 fase)
- **Sistem Upgrade:** 4 Tier Senjata (+ Tempa), 4 Tier Armor (+ Penguatan), 3 Skill Aktif (`Q`, `E`, `R`), dan 3 Skill Pasif.
- **Atmosfer & Audio:** Pencahayaan lentera dinamis, kabut bergerak, minimap, indikator serangan (*telegraph*), dan sintesis suara prosedural **Web Audio API**.
- **Save Otomatis:** Tersimpan otomatis di `localStorage` saat beristirahat di Api Unggun, upgrade, atau mengalahkan bos.

## Kontrol
- `WASD` / Panah — Bergerak
- `Klik Kiri` / `Spasi` — Serang
- `Shift` — Dash (invincibility frame)
- `Q` / `E` / `R` — Tebasan Gelombang / Suar Lentera / Perisai Akar
- `F` — Interaksi (Api Unggun, Prasasti, Peti, Lentera/Cermin)
- `H` / `1` — Ramuan Darah
- `Tab` / `B` — Menu Upgrade
- `M` — Mute Audio
- `Esc` — Jeda

## Menjalankan Secara Lokal
```powershell
npm install
npm run dev
```

## Build & Test
```powershell
npm test
npm run build
```

Dibangun dengan **Vite**, **TypeScript**, dan **HTML5 Canvas 2D** (siap deploy di **Vercel**).
