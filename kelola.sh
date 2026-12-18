#!/bin/bash
case "$1" in
  start)
    pkill -f "node index.mjs" 2>/dev/null
    cd ~/selfbot_js && node index.mjs
    ;;
  backup)
    mkdir -p ~/selfbot_cadangan/full_rapi
    cp -r ~/selfbot_js/* ~/selfbot_cadangan/full_rapi/
    echo "✅ Semua skrip bot berhasil dicadangkan ke ~/selfbot_cadangan/full_rapi/"
    ;;
  restore)
    cp -r ~/selfbot_cadangan/full_rapi/* ~/selfbot_js/
    echo "✅ Semua skrip bot berhasil dikembalikan ke kondisi rapi!"
    ;;
  edit-menu)
    nano ~/selfbot_js/menu_template.mjs
    ;;
  edit-bot)
    nano ~/selfbot_js/index.mjs
    ;;
  *)
    echo "Gunakan perintah:"
    echo "  bash kelola.sh start      -> Jalankan / restart bot"
    echo "  bash kelola.sh backup     -> Simpan cadangan semua file"
    echo "  bash kelola.sh restore    -> Kembalikan file jika berantakan"
    echo "  bash kelola.sh edit-menu  -> Edit tampilan menu"
    echo "  bash kelola.sh edit-bot   -> Edit skrip utama bot"
    ;;
esac
