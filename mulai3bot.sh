#!/data/data/com.termux/files/usr/bin/bash
pkill -9 -f "index.mjs|bot_bayangan.mjs|bot_ketiga.mjs" 2>/dev/null
cd ~/selfbot_js && nohup node index.mjs > bot1.log 2>&1 &
cd ~/selfbot_cadangan && nohup node bot_bayangan.mjs > bot2.log 2>&1 &
cd ~/selfbot_ketiga && nohup node bot_ketiga.mjs > bot3.log 2>&1 &
echo "🚀 Ketiga bot (Utama, ohayo, Tanaka) aktif serentak!"
