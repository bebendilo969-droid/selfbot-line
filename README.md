# Panduan Pasang & Login 3 Selfbot LINE di Termux

Panduan lengkap langkah demi langkah untuk memasang dan menjalankan 3 bot LINE (Bot Utama, Bot 2, dan Bot 3) di HP Android menggunakan Termux.

---

## Persiapan di HP Android
1. Instal aplikasi **Termux** (disarankan versi dari F-Droid, bukan Play Store lama).
2. Siapkan **3 akun LINE** yang sudah terdaftar email dan kata sandi (bisa menggunakan aplikasi LINE utama, Dual App / kloningan bawaan HP, dan aplikasi **Island** untuk akun ke-3).
3. Buka aplikasi **Termux** dan **LINE** dalam mode **Split Screen (Layar Terpisah)** saat proses login agar kode PIN 6 digit bisa langsung dimasukkan sebelum waktu habis.

---

## Langkah 1: Download Skrip & Pasang Paket di Termux
Salin dan tempel seluruh perintah di bawah ini ke Termux, lalu tekan **Enter** dan tunggu sampai selesai:

```bash
pkg update -y && pkg install git nodejs nano -y
git clone -b pasukan-3bot https://github.com/bebendilo969-droid/selfbot-line.git ~/repo_3bot
cd ~/repo_3bot && ./setup.sh
```

---

## Langkah 2: Isi Email/Sandi Pakai `nano` & Login Satu per Satu

### A. Login Bot 1 (Akun Utama)
1. Masuk ke folder Bot 1 dan buka skrip jika ingin mengisi email/sandi di dalam file:
   ```bash
   cd ~/selfbot_js
   nano index.mjs
   ```
   *(Setelah selesai mengedit, tekan **`Ctrl + O`** lalu **`Enter`** untuk menyimpan, dan **`Ctrl + X`** untuk keluar).*
2. Jalankan Bot 1 untuk melakukan login pertama kali:
   ```bash
   node index.mjs
   ```
3. Pilih **`2`** (Login Email & Password) -> ketik Email & Kata Sandi akun pertama -> masukkan **6 digit PIN** yang muncul di Termux ke aplikasi LINE utama.
4. Jika sudah muncul tulisan `Selfbot siap menerima perintah (.menu)...`, tekan **`Ctrl + C`** sebentar untuk lanjut ke Bot 2.

---

### B. Login Bot 2 (Akun Kedua / Bayangan)
1. Masuk ke folder Bot 2 dan buka skrip jika perlu:
   ```bash
   cd ~/selfbot_cadangan
   nano bot_bayangan.mjs
   ```
   *(Simpan dengan **`Ctrl + O`** -> **`Enter`**, keluar dengan **`Ctrl + X`**).*
2. Jalankan Bot 2 untuk login:
   ```bash
   node bot_bayangan.mjs
   ```
3. Pilih **`2`** -> masukkan Email & Kata Sandi akun kedua -> masukkan **6 digit PIN** ke aplikasi LINE kedua.
4. Setelah muncul `Selfbot siap menerima perintah (.menu)...`, tekan **`Ctrl + C`** sebentar untuk lanjut ke Bot 3.

---

### C. Login Bot 3 (Akun Ketiga / Island)
1. Masuk ke folder Bot 3 dan buka skrip jika perlu:
   ```bash
   cd ~/selfbot_ketiga
   nano bot_ketiga.mjs
   ```
   *(Simpan dengan **`Ctrl + O`** -> **`Enter`**, keluar dengan **`Ctrl + X`**).*
2. Jalankan Bot 3 untuk login:
   ```bash
   node bot_ketiga.mjs
   ```
3. Pilih **`2`** -> masukkan Email & Kata Sandi akun ketiga -> masukkan **6 digit PIN** ke aplikasi LINE ketiga (Island).
4. Setelah muncul `Selfbot siap menerima perintah (.menu)...`, tekan **`Ctrl + C`**.

---

## Langkah 3: Daftarkan MID Ketiga Bot (Agar Saling Backup)
1. Buka aplikasi LINE akun utama, ketik **`.mid`** (atau cek profil masing-masing bot) untuk mencatat MID Bot 1, Bot 2, dan Bot 3.
2. Masukkan ketiga MID tersebut ke dalam `admins` dan `whitelist` pada `admins.json` di ketiga folder (`~/selfbot_js/admins.json`, `~/selfbot_cadangan/admins.json`, dan `~/selfbot_ketiga/admins.json`) menggunakan `nano`.
3. Pastikan ketiga akun LINE tersebut sudah saling berteman (*Add Friend*).

---

## Langkah 4: Jalankan Ketiga Bot Sekaligus (Sehari-hari)
Setelah semua bot berhasil login sekali dan menyimpan file `session.json`, jalankan ketiga bot bersamaan cukup dengan satu perintah ini:

```bash
~/mulai3bot.sh
```
*(Tarik bilah notifikasi HP dan aktifkan **Acquire wakelock** pada notifikasi Termux agar bot tetap berjalan di latar belakang).*

---

## Daftar Perintah Utama di Grup
- `.menu` / `.grup` : Menampilkan daftar perintah bot.
- `.masuk` / `.keluar` : Mengundang atau mengeluarkan Bot 2 & Bot 3 sekaligus.
- `.setin <kata>` / `.setout <kata>` : Mengubah kata perintah masuk/keluar.
- `.gost on` / `.gost off` : Menjaga diam-diam dari daftar pending saat masuk grup baru.
- `.protect on` / `.protect off` : Mengaktifkan proteksi grup saling backup.
- `.restart` : Menyegarkan ketiga bot sekaligus dari dalam chat.
