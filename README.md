# Article to Content

Chrome extension (Manifest V3) buat generate script Reels/TikTok atau Carousel dari artikel yang lagi dibuka di tab aktif, pakai LLM lewat API OpenAI-compatible (OpenRouter dll).

## Fitur

- Extract isi artikel dari halaman aktif (heuristik cari container teks terbanyak, potong ~6000 kata).
- Generate 2 format konten: Reels/TikTok atau Carousel, gaya bahasa Indonesia buat audiens developer.
- Tiap slide carousel punya judul bold.
- Riwayat generate tersimpan otomatis (max 30), bisa dibuka ulang atau dihapus.
- Settings API URL/key/model tersimpan lokal di browser.
- Copy per-section atau copy semua sekali klik.

## Instalasi (Developer Mode)

1. Buka `chrome://extensions`.
2. Aktifkan **Developer mode** (kanan atas).
3. Klik **Load unpacked**, pilih folder project ini.
4. Extension muncul di toolbar, pin biar gampang diakses.

Setiap ubah kode, reload extension lewat tombol ↻ di `chrome://extensions`.

## Setup API

1. Klik icon extension → tab **Pengaturan**.
2. Isi:
   - **API URL**: endpoint chat completion OpenAI-compatible (default OpenRouter).
   - **API Key**: API key kamu.
   - **Model**: nama model (default `anthropic/claude-sonnet-4.5`).
3. Simpan.

## Cara Pakai

1. Buka artikel yang mau diubah jadi konten.
2. Klik icon extension.
3. Pilih format (Reels/TikTok atau Carousel).
4. Klik **Generate Artikel Ini**, tunggu 10-30 detik.
5. Copy per-section atau **Copy Semua**.

## Struktur File

- `manifest.json` — konfigurasi extension (MV3).
- `content.js` — script extract artikel, di-inject ke tab aktif.
- `popup.html` / `popup.css` — UI popup.
- `popup.js` — logic: settings, prompt template, API call, parsing, riwayat.

## Catatan

- API key disimpan plain di `chrome.storage.local` (lokal ke browser, gak dikirim ke mana-mana selain API yang dikonfigurasi).
- Permission `<all_urls>` diperlukan buat extract artikel dari halaman manapun.
