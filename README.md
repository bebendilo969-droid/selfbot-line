# Panduan Instalasi & Tata Cara Login 3 Selfbot LINE

## 1. Download Repositori & Pasang Paket (Di Termux Baru)
```bash
pkg update -y && pkg install git nodejs nano -y
git clone https://github.com ~/repo_3bot
cd ~/repo_3bot && ./setup.sh
```

## 2. Tata Cara Login & Isi Email/Sandi Pakai `nano`
*(Buka aplikasi **Termux** dan **LINE** secara **Split Screen / Layar Terpisah** agar kode PIN verifikasi 6 digit langsung masuk dan tidak timeout).*

### A. Login Bot 1 (Akun Utama)
```bash
cd ~/selfbot_js && nano index.mjs
```
*(Simpan dengan **`Ctrl + O`** -> **`Enter`**, keluar dengan **`Ctrl + X`**, lalu jalankan **`node index.mjs`**, pilih **`2`**, masukkan Email/Sandi & PIN. Setelah muncul `Selfbot siap menerima perintah`, tekan **`Ctrl + C`**).*

### B. Login Bot 2 (`ohayo`)
```bash
cd ~/selfbot_cadangan && nano bot_bayangan.mjs
```
*(Simpan dengan **`Ctrl + O`** -> **`Enter`**, keluar dengan **`Ctrl + X`**, lalu jalankan **`node bot_bayangan.mjs`**, pilih **`2`**, masukkan Email/Sandi & PIN. Setelah aktif, tekan **`Ctrl + C`**).*

### C. Login Bot 3 (`Tanaka`)
```bash
cd ~/selfbot_ketiga && nano bot_ketiga.mjs
```
*(Simpan dengan **`Ctrl + O`** -> **`Enter`**, keluar dengan **`Ctrl + X`**, lalu jalankan **`node bot_ketiga.mjs`**, pilih **`2`**, masukkan Email/Sandi & PIN. Setelah aktif, tekan **`Ctrl + C`**).*

## 3. Menjalankan Ketiga Bot Sekaligus (Setelah Semua Login)
```bash
~/mulai3bot.sh
```

## 4. Jika Ingin Login Ulang (Hapus Sesi Lama)
- **Bot 1:** `cd ~/selfbot_js && rm -f session.json && node index.mjs`
- **Bot 2:** `cd ~/selfbot_cadangan && rm -f session.json && node bot_bayangan.mjs`
- **Bot 3:** `cd ~/selfbot_ketiga && rm -f session.json && node bot_ketiga.mjs`
