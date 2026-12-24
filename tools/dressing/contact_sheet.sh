#!/bin/zsh
# contact_sheet.sh out.png cols width in1.png in2.png ...
out=$1; cols=$2; w=$3; shift 3; n=$#; rows=$(( (n + cols - 1) / cols ))
args=(); f=""; i=0
for p in "$@"; do args+=(-i "$p"); f+="[${i}:v]scale=${w}:-1[v${i}];"; i=$((i+1)); done
l=""; for ((k=0;k<n;k++)); do c=$((k%cols)); r=$((k/cols)); x="0"; for ((j=0;j<c;j++)); do x+="+w0"; done; y="0"; for ((j=0;j<r;j++)); do y+="+h0"; done; l+="${l:+|}${x}_${y}"; done
s=""; for ((k=0;k<n;k++)); do s+="[v${k}]"; done
if [ $n -eq 1 ]; then ffmpeg -y -loglevel error $args -vf scale=${w}:-1 $out; else ffmpeg -y -loglevel error $args -filter_complex "${f}${s}xstack=inputs=${n}:layout=${l}:fill=black" $out; fi
