#!/bin/zsh
# sheet_of_shots.sh MAP SHOTS_FILE COLUMNS WIDTH [more shoot.mjs arguments]
# Photographs a map (dev server on port 5190) and lays the pictures on one contact sheet: shots/sheet.jpg
here=${0:h}; map=$1; f=$2; cols=$3; w=$4; shift 4
rm -f shots/sheet.jpg; rm -rf shots/_s; mkdir -p shots
node tools/shoot.mjs --url http://localhost:5190/ --map $map --out shots/_s --shots $f "$@" 2>&1 | grep -v "^shots" | cut -c1-260
n=(${(f)"$(grep -oE '^[a-z0-9_]+=' $f | tr -d =)"}); p=(); for i in $n; do [[ -f shots/_s/$i.png ]] && p+=shots/_s/$i.png; done
(( $#p )) && zsh $here/contact_sheet.sh shots/sheet.jpg $cols $w $p && echo "shots/sheet.jpg: $#p shots"
