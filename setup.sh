#!/data/data/com.termux/files/usr/bin/bash
mkdir -p ~/selfbot_js ~/selfbot_cadangan ~/selfbot_ketiga
cp -rn bot1/* ~/selfbot_js/
cp -rn bot2/* ~/selfbot_cadangan/
cp -rn bot3/* ~/selfbot_ketiga/
cp -f mulai3bot.sh ~/mulai3bot.sh && chmod +x ~/mulai3bot.sh
cd ~/selfbot_js && npm install
cp -r ~/selfbot_js/node_modules ~/selfbot_cadangan/
cp -r ~/selfbot_js/node_modules ~/selfbot_ketiga/
echo "✅ Semua folder bot & paket selesai dipasang!"
