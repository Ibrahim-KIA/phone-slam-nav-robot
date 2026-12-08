#!/usr/bin/env bash
set -euo pipefail
media=${1:-results/media}
font=${DW_FONT:-/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf}
test -s "$media/DW-01-Concept.jpg"
test -s "$media/DW-Drive-Lab-Demo.mp4"
ffmpeg -hide_banner -loglevel error -y -i "$media/DW-01-Concept.jpg" -i "$media/DW-Drive-Lab-Demo.mp4" \
  -filter_complex "[0:v]scale=2200:-1,zoompan=z='1.02+on*0.0009':x='iw/2-iw/zoom/2':y='ih/2-ih/zoom/2':d=72:s=1132x720:fps=24,pad=1280:720:74:0:color=0x111918,format=yuv420p,drawbox=x=74:y=0:w=1132:h=98:color=0x101918@0.89:t=fill,drawtext=fontfile=$font:text='DW-01 / DRIVE LAB':x=108:y=28:fontsize=38:fontcolor=0xeffa95,drawtext=fontfile=$font:text='Phone-guided indoor simulation':x=111:y=72:fontsize=15:fontcolor=0xe4eee5,setsar=1[head];[1:v]scale=1124:720,pad=1280:720:78:0:color=0x111918,format=yuv420p,setsar=1[demo];[head][demo]concat=n=2:v=1:a=0[master]" \
  -map '[master]' -c:v libx264 -preset fast -crf 18 -movflags +faststart "$media/DW-Drive-Lab-Showcase.mp4"
