import fs from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
for(const dir of ['src','scripts','test'])for(const name of await fs.readdir(dir))if(name.endsWith('.mjs')){
 const r=spawnSync(process.execPath,['--check',`${dir}/${name}`],{encoding:'utf8'});if(r.status!==0)throw Error(r.stderr);
}
for(const page of ['index.html','se.html','se-lab.html','bells.html','rise.html','contours.html','primitives.html','modulation.html','impact.html','ambience.html','boats.html','kitchen.html','workshop.html','balafon.html','rattlewaves.html','pipepedal.html','citharalyre.html','caveentrance.html','epianoreeds.html','organstops.html','groundhandling.html','pastabass.html','vegetation.html','electriccomparisons.html','steelstrings.html','mustel.html','feltupright.html','steelfolk.html','basspick.html','nylonguitar.html','harpcolor.html','lakeice.html','didgeridoo.html','tenorsax.html','scrapedperc.html','parkbirds.html','psaltery.html','harmonicareed.html','fieldmotors.html','surfacewaters.html','parkmammals.html','amphibians.html','wintergrounds.html','dantranh.html','whistlecalls.html','recorderfamily.html','ocarina.html','tambroll.html','framedrum.html','kalimba.html','vibraphone.html','harpsistops.html','upright.html','brushcymbals.html','hihats.html','brushes.html','whales.html','thermal.html','geology.html','parklands.html','musicbox.html','bubbles.html','elastic.html','industrial.html','masonry.html','citybeds.html','buckets.html','handtouch.html','wetland.html','roomtones.html','breathing.html','handperc.html','submerged.html','kit.html','fire-care.html','lifts.html','mechanisms.html','creatures.html','vehicles.html','insects.html','foley.html','fauna.html','wheels.html','footsteps.html','movement.html','props.html','sound-room.html','cue-collection.html','brass-pikoon.html','brass-light.html','brass-l05.html']){
  const html=await fs.readFile(page,'utf8');
  const ids=[...html.matchAll(/\bid="([^"]+)"/g)].map(m=>m[1]);if(new Set(ids).size!==ids.length)throw Error('Duplicate HTML IDs');
  for(const m of html.matchAll(/(?:src|href)="(\.\/[^"]+)"/g))await fs.access(m[1]);
}
console.log('Module syntax, HTML IDs and local links passed.');
