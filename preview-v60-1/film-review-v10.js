/* Coach's Vision: final film report, scoped to one or two selected Drive files. */
(function(){
"use strict";
const el=id=>document.getElementById(id);
const key="cv_film_report_setup_v1", coachKey="cv_film_coach_v1";
let config={};
try{config=JSON.parse(cvPreviewStorage.getItem(key)||"{}")||{}}catch(e){}
const params=new URLSearchParams(location.hash.startsWith("#review&")?location.hash.slice(8):"");
const max=(v,n)=>String(v||"").trim().slice(0,n);
const endpointOK=v=>/^https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]+\/exec$/.test(v);
const tokenOK=v=>/^[a-f0-9]{48,128}$/i.test(v);
function pairOK(a,b){return !!driveFileId(a)&&(!String(b||"").trim()||(!!driveFileId(b)&&driveFileId(a)!==driveFileId(b)))}
function filmUrl(value){return normalizedDriveUrl(value,"view")}
function updateHalfButtons(){
 const two=!!reviewFilms.second;
 el("firstHalfFilm").textContent=two?"▶ FIRST HALF":"▶ GAME FILM";
 ["secondHalfFilm","copySecondReview"].forEach(id=>{const b=el(id);b.hidden=!two;b.style.display=two?"":"none"});
 el("copyFirstReview").textContent=two?"COPY FIRST HALF LINK":"COPY GAME FILM LINK";
 el("firstHalfFilm").parentElement.style.gridTemplateColumns=two?"1fr 1fr":"1fr";el("cvHalfChooser").hidden=!two;el("cvSeparateHalfLinks").hidden=!two;
}
function proxyOK(a,b,p1,p2){return (!p1||!!driveFileId(p1))&&(!p2||!!b&&!!driveFileId(p2))&&(!p1||!p2||driveFileId(p1)!==driveFileId(p2))&&(!p1||!b||driveFileId(p1)!==driveFileId(b))&&(!p2||driveFileId(p2)!==driveFileId(a))}
function usePair(a,b,p1="",p2=""){
 if(!pairOK(a,b))return false;
 const two=!!String(b||"").trim();
 reviewFilms={first:{name:two?"First half":"Game film",url:filmUrl(a),proxy:driveFileId(p1)?filmUrl(p1):""},second:two?{name:"Second half",url:filmUrl(b),proxy:driveFileId(p2)?filmUrl(p2):""}:null};
 updateHalfButtons();chooseReviewFilm("first",false);return true;
}
const initialFirst=params.get("film1"),initialSecond=params.get("film2");
if(pairOK(initialFirst,initialSecond))usePair(initialFirst,initialSecond,params.get("proxy1"),params.get("proxy2"));
else if(pairOK(config.first,config.second))usePair(config.first,config.second,config.proxy1,config.proxy2);
if(endpointOK(params.get("delivery")||"")&&tokenOK(params.get("key")||"")){
 config.endpoint=params.get("delivery");config.token=params.get("key");
}
if(params.get("emails"))config.recipients=params.get("emails");
function pairId(){return driveFileId(reviewFilms.first.url)+"_"+(driveFileId(reviewFilms.second?.url)||"single")}
const metadataKey=()=> "cv_film_report_meta_"+pairId();
function loadMeta(){
 let m={};try{m=JSON.parse(cvPreviewStorage.getItem(metadataKey())||"{}")||{}}catch(e){}
 el("reviewGameTitle").value=m.title||max(params.get("game"),120)||"";
 el("reviewGameDate").value=m.date||max(params.get("date"),10)||localDateKey();
 el("reviewOverview").value=m.overview||"";
}
function saveMeta(){cvPreviewStorage.setItem(metadataKey(),JSON.stringify({title:el("reviewGameTitle").value,date:el("reviewGameDate").value,overview:el("reviewOverview").value}));cvPreviewStorage.setItem(coachKey,el("reviewCoach").value)}
el("reviewCoach").value=cvPreviewStorage.getItem(coachKey)||"";
loadMeta();
["reviewGameTitle","reviewGameDate","reviewOverview","reviewCoach"].forEach(id=>el(id).addEventListener("input",saveMeta));
["shotPlayer","clipPlayer"].forEach(id=>roster.forEach(p=>{const o=document.createElement("option");o.value=p.name;o.textContent=p.name;el(id).appendChild(o)}));
const seconds=t=>/^(\d{1,3}:)?[0-5]?\d:[0-5]\d$/.test(String(t))?String(t).split(":").reduce((a,b)=>a*60+Number(b),0):Number.MAX_SAFE_INTEGER;
function ordered(arr){return arr.slice().sort((a,b)=>seconds(a.time)-seconds(b.time))}
function getHalves(){
 return [reviewFilms.first,reviewFilms.second].filter(Boolean).map(f=>{
  const id=driveFileId(f.url);
  return {name:f.name,url:filmUrl(f.url),notes:ordered(readClipNotes().filter(n=>n.fileKey===id)).map(n=>({time:max(n.time,16),type:max(n.type,80),player:max(n.player,80),note:max(n.note,2000)})),shots:ordered(readShots().filter(n=>n.fileKey===id)).map(n=>({half:shotHalfFor(n),source:f.name,time:max(n.time,16),player:max(n.player,80),note:max(n.note,100),zone:max(n.zone,40),result:n.result==="made"?"made":"missed",x:Math.min(492,Math.max(8,Number(n.x)||250)),y:Math.min(462,Math.max(8,Number(n.y)||205))}))};
 });
}
function totals(s){return {attempts:s.length,made:s.filter(x=>x.result==="made").length,points:s.reduce((a,x)=>a+(x.result==="made"?(x.zone==="Free throw"?1:x.zone==="3-point"?3:2):0),0)}}
function shotSplit(s){
 const line=items=>{const made=items.filter(x=>x.result==="made").length,att=items.length;return {made,att,text:made+"/"+att+" ("+(att?Math.round(made/att*100)+"%":"—")+")"}};
 return {points:totals(s).points,fg:line(s.filter(x=>x.zone!=="Free throw")),paint:line(s.filter(x=>x.zone==="Paint")),mid:line(s.filter(x=>x.zone==="Mid-range")),two:line(s.filter(x=>x.zone!=="Free throw"&&x.zone!=="3-point")),three:line(s.filter(x=>x.zone==="3-point")),ft:line(s.filter(x=>x.zone==="Free throw"))};
}
function buildShotPeriods(halves){
 const all=halves.flatMap(h=>h.shots);
 const periods=[{name:"1st half",half:1},{name:"2nd half",half:2},{name:"Overtime",half:3},{name:"Unassigned (earlier shots)",half:0}].map(p=>({...p,shots:all.filter(s=>s.half===p.half)})).filter(p=>[1,2].includes(p.half)||p.shots.length||p.half===3&&window.cvAssistReport?.().scores.some(s=>s.period===3));
 if(all.length)periods.forEach(p=>{p.chart=courtImage(p.shots);p.stats=shotSplit(p.shots)});
 return periods;
}
function setStatus(msg){el("reportStatus").textContent=msg;el("cvSetupStatus").textContent=msg}

/* Film stat events are scoped by original file ID. Official GameChanger data is kept separately. */
const statKey="cv_film_events_v1",gcKey=()=> "cv_gc_comparison_"+pairId();
const statTypes={ORB:"Offensive rebound",DRB:"Defensive rebound",AST:"Assist",STL:"Steal",BLK:"Block",TO:"Turnover",PF:"Personal foul"};
const boxCols=["PTS","FG","3PT","FT","ORB","DRB","REB","AST","STL","BLK","TO","PF"];
function statRead(){try{return JSON.parse(cvPreviewStorage.getItem(statKey)||"[]")||[]}catch(e){return []}}
function statWrite(events){cvPreviewStorage.setItem(statKey,JSON.stringify(events))}
function officialRead(){try{return JSON.parse(cvPreviewStorage.getItem(gcKey())||"null")}catch(e){return null}}
function activeIds(){return [reviewFilms.first,reviewFilms.second].filter(Boolean).map(f=>driveFileId(f.url))}
function gameStatEvents(){const ids=activeIds();return statRead().filter(e=>ids.includes(e.fileKey))}
function emptyRow(p){return {name:p.name,number:p.number,PTS:0,FG:[0,0],"3PT":[0,0],FT:[0,0],ORB:0,DRB:0,REB:0,AST:0,STL:0,BLK:0,TO:0,PF:0}}
function filmBox(){
 const rows=roster.map(emptyRow),byName=new Map(rows.map(p=>[p.name,p])),ids=activeIds();
 for(const s of readShots().filter(s=>ids.includes(s.fileKey))){
  const r=byName.get(s.player);if(!r)continue;const ft=s.zone==="Free throw",three=s.zone==="3-point",made=s.result==="made"?1:0;
  const f=ft?r.FT:r.FG;f[0]+=made;f[1]++;if(three){r["3PT"][0]+=made;r["3PT"][1]++}r.PTS+=made*(ft?1:three?3:2)
 }
 for(const e of gameStatEvents()){const r=byName.get(e.player);if(r&&Object.hasOwn(statTypes,e.type))r[e.type]++}
 for(const r of rows)r.REB=r.ORB+r.DRB;
 return rows.map(p=>deriveShotMetrics(p));
}
function statCell(v){return Array.isArray(v)?v.join("-"):v??"—"}
const filmDisplayCols=["PTS","2PT","2P%","3PT","3P%","FG","FG%","FT","FT%","ORB","DRB","REB","AST","STL","BLK","TO","PF"];
function filmStatTable(rows,official=null){
 return '<table><thead><tr><th>PLAYER</th>'+filmDisplayCols.map(k=>"<th>"+k+"</th>").join("")+'</tr></thead><tbody>'+rows.map(p=>{const raw=official?.rows?.find(x=>String(x.number)===String(p.number)),gc=raw?deriveShotMetrics({...raw}):null;return '<tr><td>#'+esc(p.number)+' '+esc(p.name)+'</td>'+filmDisplayCols.map(k=>'<td>'+esc(statCell(p[k]))+(gc&&gc[k]!=null?'<span class="cv-official">GC '+esc(statCell(gc[k]))+'</span>':'')+'</td>').join("")+'</tr>'}).join("")+'</tbody></table>';
}

/* Manual whole-game box scores, separate from timestamped film tags. */
const manualKey=()=> "cv_manual_box_"+pairId();
const manualLabels={PTS:"Points (if shooting incomplete)",ORB:"Off. rebounds",DRB:"Def. rebounds",AST:"Assists",STL:"Steals",BLK:"Blocks",TO:"Turnovers",PF:"Fouls",MIN:"Minutes (MM:SS or decimal)"};
const manualCols=["PTS","2PT","2P%","3PT","3P%","FG","FG%","FT","FT%","ORB","DRB","REB","AST","STL","BLK","TO","PF","MIN"];
const manualCountCols=["PTS","ORB","DRB","AST","STL","BLK","TO","PF","MIN"];
const manualShooting=["2PT","3PT","FT"];
let manualPlayer="",manualGame="",manualReady=false;
function manualRead(){try{const rows=JSON.parse(cvPreviewStorage.getItem(manualKey())||"[]");return Array.isArray(rows)?rows:[]}catch(e){return []}}
function manualField(k){return el("cvManual_"+k)}
function manualStatus(msg){el("cvManualStatus").textContent=msg}

function percent(m,a){return a>0?(100*m/a).toFixed(1)+"%":"—"}
function deriveShotMetrics(p){
 if(!p["2PT"]&&Array.isArray(p.FG)&&Array.isArray(p["3PT"]))p["2PT"]=[p.FG[0]-p["3PT"][0],p.FG[1]-p["3PT"][1]];
 if(p["2PT"]&&p["3PT"])p.FG=[p["2PT"][0]+p["3PT"][0],p["2PT"][1]+p["3PT"][1]];
 for(const [k,pk] of [["2PT","2P%"],["3PT","3P%"],["FG","FG%"],["FT","FT%"]])if(Array.isArray(p[k]))p[pk]=percent(...p[k]);
 if(p.PTS==null&&p["2PT"]&&p["3PT"]&&p.FT)p.PTS=p["2PT"][0]*2+p["3PT"][0]*3+p.FT[0];
 if(p.ORB!=null&&p.DRB!=null)p.REB=p.ORB+p.DRB;
 return p;
}
function minStr(s){return s==null?"—":Math.floor(s/60)+":"+String(s%60).padStart(2,"0")}
function parseMinutes(v){if(/^\d{1,3}:[0-5]\d$/.test(v)){const [m,s]=v.split(":").map(Number);return m*60+s}if(/^\d{1,3}(?:\.\d{1,2})?$/.test(v))return Math.round(Number(v)*60);return null}
function linkedRead(){try{return JSON.parse(cvPreviewStorage.getItem("cv_manual_minutes_"+pairId())||"null")}catch(e){return null}}
function manualTable(rows,cols=manualCols){return '<table class="recap-table"><thead><tr><th>PLAYER</th>'+cols.map(k=>"<th>"+esc(k)+"</th>").join("")+'</tr></thead><tbody>'+rows.map(p=>'<tr><td>#'+esc(p.number)+' '+esc(p.name)+'</td>'+cols.map(k=>'<td>'+esc(k==="MIN"?minStr(p[k]):statCell(p[k]))+'</td>').join("")+'</tr>').join("")+'</tbody></table>'}
function impactData(){
 const linked=linkedRead(),manual=manualRead(),film=el("cvImpactFilm").checked,tagged=film?filmBox():[],rows=roster.map(p=>{
  const stats=manual.find(r=>r.name===p.name),s=stats?deriveShotMetrics({...stats}):null,archive=linked?.players?.find(r=>String(r.number)===String(p.number)),mins=s?.MIN??archive?.seconds??null;
  const source=film?tagged.find(r=>r.name===p.name):s,complete=!!source&&["PTS","ORB","DRB","AST","STL"].every(k=>source[k]!=null);
  const production=complete?source.PTS+source.ORB+source.DRB+source.AST+source.STL:null;
  return {name:p.name,number:p.number,MIN:mins,production,rate:production!=null&&mins>0?production/(mins/60):null};
 });
 const full=rows.every(p=>p.MIN!=null&&(p.MIN===0?(p.production==null||p.production===0):p.production!=null));
 const teamTime=rows.reduce((s,p)=>s+(p.MIN||0),0),teamProd=rows.reduce((s,p)=>s+(p.production||0),0);
 for(const p of rows){
  p["Prod/min"]=p.rate==null?null:p.rate.toFixed(2);
  if(full&&teamTime>0&&teamProd>0){p["Prod share"]=percent(p.production||0,teamProd);p["Min share"]=percent(p.MIN,teamTime);p["Impact index"]=p.MIN>0?Math.round(100*(p.production||0)/teamProd/(p.MIN/teamTime)):null}
 }
 return {source:film?"Complete film tags (coach confirmed)":"Manual player totals",linked:linked?.name||"",full:full&&teamTime>0&&teamProd>0,rows:rows.filter(p=>p.MIN!=null||p.production!=null)};
}
const impactCols=["MIN","production","Prod/min","Prod share","Min share","Impact index"];
function impactDescription(d){return d.full?"Impact index: production share ÷ minutes share × 100; 100 = proportional to minutes.":"Enter minutes for every player and points, ORB, DRB, AST and STL (including zeros) for every player who played to show team shares and impact index. Individual production per minute appears when available."}
function refreshMinuteOptions(){
 const sel=el("cvMinutesGame"),prior=sel.value,date=el("reviewGameDate").value,games=readGameArchive().filter(g=>g.dateKey===date&&Array.isArray(g.players));
 sel.replaceChildren();const empty=document.createElement("option");empty.value="";empty.textContent=games.length?"Select exact game":"No games saved on this device for this date";sel.appendChild(empty);
 games.forEach((g,n)=>{const opt=document.createElement("option");opt.value=String(n);opt.textContent=g.name+" · "+(g.date||date);sel.appendChild(opt)});
 if(games[Number(prior)]&&prior!=="")sel.value=prior;el("cvMinutesApply").disabled=!games.length;
 return games;
}
function loadManualPlayer(name){
 manualPlayer=name;el("cvManualPlayer").value=name;
 const row=manualRead().find(p=>p.name===name);
 for(const k of manualCountCols){const f=manualField(k);f.disabled=!name;f.value=row&&row[k]!=null?(k==="MIN"?minStr(row[k]):String(row[k])):"";f.removeAttribute("aria-invalid")}
 for(const k of manualShooting){const m=manualField(k+"_M"),x=manualField(k+"_X");m.disabled=x.disabled=!name;m.value=row?.[k]?.[0]??"";x.value=row?.[k]?row[k][1]-row[k][0]:"";m.removeAttribute("aria-invalid");x.removeAttribute("aria-invalid")}
 for(const id of ["cvManualSave","cvManualNext","cvManualClear"])el(id).disabled=!name;
 el("cvManualComputed").textContent=row?["2P%","3P%","FG%","FT%"].map(k=>k+": "+statCell(deriveShotMetrics({...row})[k])).join(" · "):"";
 manualStatus(!name?"Choose a player to enter stats.":row?"✓ "+name+" — saved totals loaded.":"Enter any known totals for "+name+".");
}
function manualRender(){
 if(!manualReady)return;
 if(manualGame!==pairId()){manualGame=pairId();try{el("cvImpactFilm").checked=cvPreviewStorage.getItem("cv_impact_film_"+pairId())==="1"}catch(e){}loadManualPlayer("");refreshMinuteOptions()}
 const rows=manualRead().map(p=>deriveShotMetrics({...p})),d=impactData();
 el("cvManualTable").innerHTML=rows.length?manualTable(rows):'<p class="hint">No manual player totals yet.</p>';
 el("cvImpactTable").innerHTML=(d.rows.length?manualTable(d.rows,impactCols):"")+'<p class="hint">'+esc(impactDescription(d))+'</p>';
 el("cvMinutesStatus").textContent=(d.linked?"✓ Linked: "+d.linked+". Manual player minutes override linked minutes.":"No rotation minutes linked to this review.")+" Production = points + ORB + DRB + AST + STL. This is a custom metric, not plus/minus.";
}
function commitManualPlayer(){
 if(!manualReady||!manualPlayer||manualGame!==pairId())return true;
 const p=roster.find(p=>p.name===manualPlayer);if(!p)return false;
 const row={name:p.name,number:p.number};let entered=0;
 for(const k of manualCountCols){
  const f=manualField(k),v=f.value.trim();f.removeAttribute("aria-invalid");if(!v)continue;
  const n=k==="MIN"?parseMinutes(v):(/^\d{1,3}$/.test(v)?Number(v):null);
  if(n==null){f.setAttribute("aria-invalid","true");manualStatus(k==="MIN"?"Enter minutes as MM:SS or decimal minutes.":"Enter a whole number from 0 to 999 for "+manualLabels[k]+".");return false}
  row[k]=n;entered++;
 }
 for(const k of manualShooting){const a=manualField(k+"_M"),b=manualField(k+"_X"),m=a.value.trim(),x=b.value.trim();a.removeAttribute("aria-invalid");b.removeAttribute("aria-invalid");if(!m&&!x)continue;
  if(!/^\d{1,3}$/.test(m)||!/^\d{1,3}$/.test(x)){manualStatus("Enter both makes and misses for "+k+" (use 0 if none).");return false}
  row[k]=[Number(m),Number(m)+Number(x)];entered++;
 }
 const computed=deriveShotMetrics({...row});
 let rows=manualRead().filter(r=>r.name!==p.name);
 if(entered)rows.push(row);
 rows.sort((a,b)=>roster.findIndex(p=>p.name===a.name)-roster.findIndex(p=>p.name===b.name));
 try{cvPreviewStorage.setItem(manualKey(),JSON.stringify(rows))}catch(e){manualStatus("Could not save here. Free up device storage and try again.");return false}
 el("cvManualComputed").textContent=["PTS","2P%","3P%","FG%","FT%"].map(k=>k+": "+statCell(computed[k])).join(" · ");
 manualStatus(entered?"✓ "+p.name+" — totals saved.":"No manual totals entered for "+p.name+".");
 manualRender();updateTotals();return true;
}
function setupManualBox(){
 const sel=el("cvManualPlayer");
 for(const p of roster){const opt=document.createElement("option");opt.value=p.name;opt.textContent="#"+p.number+" "+p.name;sel.appendChild(opt)}
 function field(k,labelText,placeholder,mode="numeric"){
  const wrap=document.createElement("div"),label=document.createElement("label"),f=document.createElement("input");
  f.id="cvManual_"+k;label.htmlFor=f.id;label.textContent=labelText;f.type="text";f.inputMode=mode;f.placeholder=placeholder;f.maxLength=8;f.autocomplete="off";f.disabled=true;
  f.addEventListener("change",commitManualPlayer);wrap.appendChild(label);wrap.appendChild(f);return wrap;
 }
 for(const k of manualShooting){const wrap=document.createElement("div"),heading=document.createElement("strong");wrap.className="cv-shot-pair";heading.textContent=k;wrap.appendChild(heading);wrap.appendChild(field(k+"_M","MADE","0"));wrap.appendChild(field(k+"_X","MISSED","0"));el("cvManualFields").appendChild(wrap)}
 for(const k of manualCountCols)el("cvManualFields").appendChild(field(k,manualLabels[k],k==="MIN"?"12:30":"—",k==="MIN"?"text":"numeric"));
 sel.onchange=()=>{const target=sel.value;if(commitManualPlayer())loadManualPlayer(target);else sel.value=manualPlayer};
 el("cvManualSave").onclick=commitManualPlayer;
 el("cvManualNext").onclick=()=>{if(!commitManualPlayer())return;const n=roster.findIndex(p=>p.name===manualPlayer);if(n+1<roster.length)loadManualPlayer(roster[n+1].name);else manualStatus("✓ Last player saved. Your totals will be included in the report.")};
 el("cvManualClear").onclick=()=>{if(!manualPlayer||!window.confirm("Clear all manual stats for "+manualPlayer+"?"))return;for(const k of manualCountCols)manualField(k).value="";for(const k of manualShooting){manualField(k+"_M").value="";manualField(k+"_X").value=""}commitManualPlayer()};
 el("reviewGameDate").addEventListener("change",refreshMinuteOptions);
 el("cvMinutesGame").addEventListener("focus",refreshMinuteOptions);
 el("cvMinutesApply").onclick=()=>{const n=el("cvMinutesGame").value,games=readGameArchive().filter(g=>g.dateKey===el("reviewGameDate").value&&Array.isArray(g.players)),g=n===""?null:games[Number(n)];if(!g){el("cvMinutesStatus").textContent="Choose a saved game first.";return}if(!window.confirm("Use rotation minutes from "+g.name+" on "+g.dateKey+"?"))return;try{cvPreviewStorage.setItem("cv_manual_minutes_"+pairId(),JSON.stringify({name:g.name,date:g.dateKey,players:g.players.map(p=>({number:p.number,seconds:playerSeconds(p)}))}));manualRender()}catch(e){el("cvMinutesStatus").textContent="Unable to store linked minutes."}};
 el("cvMinutesClear").onclick=()=>{cvPreviewStorage.removeItem("cv_manual_minutes_"+pairId());manualRender()};
 el("cvImpactFilm").onchange=()=>{try{cvPreviewStorage.setItem("cv_impact_film_"+pairId(),el("cvImpactFilm").checked?"1":"0")}catch(e){}manualRender()};
 manualReady=true;manualRender();
}

function statRefresh(){
 manualRender();
 const rows=filmBox(),off=officialRead(),active=currentFilmId(),events=statRead().filter(e=>e.fileKey===active);
 el("cvStatBox").innerHTML=filmStatTable(rows,off);
 el("cvStatLog").innerHTML=events.length?events.slice().reverse().map(e=>'<p class="hint">'+esc(e.time)+' · '+esc(e.player)+' · '+esc(statTypes[e.type])+'</p>').join(""):'<p class="hint">No stats tagged in this video yet.</p>';
 el("cvUndoStat").disabled=!events.length;
 el("cvGCStatus").textContent=off?"Official comparison: "+off.filename+" · "+off.rows.length+" matched/numbered rows · film totals above; GC in smaller text.":"No official comparison imported.";
}
function validTime(v){return /^(\d{1,3}:)?[0-5]?\d:[0-5]\d$/.test(v)}
function logStat(type){
 const player=el("cvStatPlayer").value;
 if(!player){el("cvStatStatus").textContent="Choose a player first.";return}
 const field=el("cvStatTime"), marked=field.dataset.markedFilm===currentFilmId();
 let t=nativeActive()&&!marked?cvTimeString(cvNative.currentTime):field.value.trim()||el("reviewVideoTime").value.trim();
 if(!validTime(t)){el("cvStatStatus").textContent="Enter the video time, or use Mark Stat to capture it.";return}
 const id=currentFilmId(),events=statRead();if(!id)return;if(events.filter(e=>e.fileKey===id).length>=1500){el("cvStatStatus").textContent="This video has reached 1,500 stat tags.";return}
 try{events.push({fileKey:id,player,type,time:t});statWrite(events);delete field.dataset.markedFilm;field.value=t;el("cvStatStatus").textContent="✓ "+t+" · "+player+" · "+statTypes[type]+" saved.";statRefresh();window.cvRefreshMarkers?.();updateTotals()}catch(e){el("cvStatStatus").textContent="Unable to save. Check local storage."}
}
// AI suggestions are never published to film stats until individually confirmed.
window.cvConfirmFilmStat=function(s,allowNearDuplicate=false){
 const player=roster.find(p=>String(p.number)===String(s.jersey));
 if(!player||!activeIds().includes(s.filmId)||!Object.hasOwn(statTypes,s.type)||!validTime(s.time)||!s.id)throw Error("Choose a valid player, stat, film and timestamp.");
 const events=statRead(),id="assist-stat-"+s.id;
 if(events.some(e=>e.id===id))return "already";
 if(events.filter(e=>e.fileKey===s.filmId).length>=1500)throw Error("This video has reached 1,500 stat tags.");
 if(!allowNearDuplicate&&events.some(e=>e.fileKey===s.filmId&&e.player===player.name&&e.type===s.type&&validTime(e.time)&&Math.abs(cvSeconds(e.time)-cvSeconds(s.time))<=3))return "duplicate";
 statWrite([...events,{id,fileKey:s.filmId,player:player.name,type:s.type,time:s.time,reviewer:String(s.reviewer||"").slice(0,80)}]);
 updateTotals();window.cvRefreshMarkers?.();return "saved";
};
function parseCSV(text){
 const rows=[];let row=[],cell="",quoted=false;for(let n=0;n<text.length;n++){let c=text[n];if(c==='"'){if(quoted&&text[n+1]==='"'){cell+='"';n++}else quoted=!quoted}else if(!quoted&&c===","){row.push(cell.trim());cell=""}else if(!quoted&&(c==="\n"||c==="\r")){if(c==="\r"&&text[n+1]==="\n")n++;row.push(cell.trim());if(row.some(Boolean))rows.push(row);row=[];cell=""}else cell+=c}if(cell||row.length){row.push(cell.trim());rows.push(row)}return rows;
}
function parseGameChanger(text){
 const data=parseCSV(text.replace(/^\uFEFF/,"")),idx=data.findIndex(r=>r.some(v=>/^(number|jersey|#)$/i.test(v))&&r.includes("PTS")&&r.includes("REB"));if(idx<0)throw Error("Expected a GameChanger totals CSV with Number, PTS and REB columns.");
 const h=data[idx],num=h.findIndex(v=>/^(number|jersey|#)$/i.test(v)),gp=h.lastIndexOf("GP"),cols=Object.fromEntries(boxCols.map(k=>[k,h.lastIndexOf(k)])),out=[],seen=new Set();
 for(const row of data.slice(idx+1)){const number=String(row[num]||"").replace(/^#/,"");if(!/^\d{1,3}$/.test(number)||!roster.some(p=>String(p.number)===number))continue;if(seen.has(number))throw Error("Duplicate jersey in CSV. Export a single game.");if(gp>=0&&Number(row[gp])>1)throw Error("CSV includes multiple games. Filter GameChanger to a single game first.");const rec={number};for(const k of boxCols){const v=row[cols[k]];if(cols[k]<0||v==null||v==="")continue;if(/^\d+-\d+$/.test(v)){rec[k]=v.split("-").map(Number)}else if(/^\d+(?:\.0+)?$/.test(v)){rec[k]=Number(v)}}seen.add(number);out.push(rec)}
 if(!out.length)throw Error("No matching jersey numbers found.");return out;
}
// Our independent stat book: no imported or unverified totals are mixed into the box score.
function ownStatCSV(rows,meta){
 const columns=filmDisplayCols;
 return [['Game','Date','Player','Jersey',...columns],...rows.map(p=>[...meta,p.name,p.number,...columns.map(k=>statCell(p[k]))])];
}
function csvDocument(rows){
 return rows.map(row=>row.map(v=>{let cell=String(v??'');if(/^[=+@-]/.test(cell))cell="'"+cell;return '"'+cell.replace(/"/g,'""')+'"'}).join(',')).join('\n');
}
function ownStatEventRows(shots,stats,pending,meta,ids){
 const filmLabel=id=>id===ids[0]?'Film 1':id===ids[1]?'Film 2':'Other film';
 const playerName=jersey=>roster.find(p=>String(p.number)===String(jersey))?.name||'';
 const rows=[
 ...shots.map(s=>[...meta,filmLabel(s.fileKey),s.time||'',s.player||'','Shot',s.result,s.zone||'','verified',s.note||'','Coach verified']),
 ...stats.map(e=>[...meta,filmLabel(e.fileKey),e.time||'',e.player||'',statTypes[e.type]||e.type,'','','verified','',e.reviewer?'Coach verified: '+e.reviewer:'Coach verified']),
 ...pending.map(e=>[...meta,filmLabel(e.filmId),e.time||'',playerName(e.jersey),e.type,e.result||'','','review needed',e.note||'',e.source==='coach'?'Coach flagged':'AI suggestion'])
 ];
 return [['Game','Date','Film','Video time','Player','Event','Outcome','Zone','Status','Evidence / note','Source'],...rows];
}
function setupStats(){
 for(const p of roster){const opt=document.createElement("option");opt.value=p.name;opt.textContent="#"+p.number+" "+p.name;el("cvStatPlayer").appendChild(opt)}
 Object.entries(statTypes).forEach(([type,label])=>{const b=document.createElement("button");b.type="button";b.textContent="+ "+label;b.onclick=()=>logStat(type);el("cvStatButtons").appendChild(b)});
 el("cvUndoStat").onclick=()=>{const es=statRead(),id=currentFilmId(),n=es.findLastIndex(e=>e.fileKey===id);if(n<0)return;es.splice(n,1);try{statWrite(es);el("cvStatStatus").textContent="Last stat removed.";statRefresh();window.cvRefreshMarkers?.();updateTotals()}catch(e){el("cvStatStatus").textContent="Could not undo stat."}};
 el("cvGCImport").onclick=()=>{if(!el("cvGCConfirm").checked){el("cvGCStatus").textContent="Confirm that the CSV is filtered to this one game.";return}el("cvGCFile").click()};
 el("cvGCFile").onchange=async e=>{const file=e.target.files?.[0];e.target.value="";if(!file)return;try{if(file.size>2e6)throw Error("CSV is too large.");const rows=parseGameChanger(await file.text());cvPreviewStorage.setItem(gcKey(),JSON.stringify({filename:file.name,rows}));statRefresh()}catch(err){el("cvGCStatus").textContent="Comparison not imported: "+err.message}};
 el("cvGCClear").onclick=()=>{cvPreviewStorage.removeItem(gcKey());statRefresh()};
 el("cvStatExport").onclick=()=>{if(!commitManualPlayer())return;const rows=filmBox(),off=officialRead(),meta=[el("reviewGameTitle").value,el("reviewGameDate").value],csv=[["Game","Date","Source","Player","Jersey",...manualCols],...rows.flatMap(p=>{const gc=off?.rows?.find(x=>x.number===String(p.number));return [[...meta,"Film tags",p.name,p.number,...manualCols.map(k=>k==="MIN"?"":statCell(p[k]))],...(gc?[[...meta,"GameChanger",p.name,p.number,...manualCols.map(k=>k==="MIN"?"":statCell(deriveShotMetrics({...gc})[k]))]]:[])]}),...manualRead().map(raw=>{const p=deriveShotMetrics({...raw});return [...meta,"Manual totals",p.name,p.number,...manualCols.map(k=>k==="MIN"?minStr(p[k]):statCell(p[k]))]})];archiveDownload("cv-film-box-score-"+el("reviewGameDate").value+".csv",csv.map(r=>r.map(v=>'"'+String(v??"").replace(/"/g,'""')+'"').join(",")).join("\n"),"text/csv")};
 const ownBox=document.createElement('button');ownBox.type='button';ownBox.textContent='EXPORT OUR STAT BOOK';
 const ownLog=document.createElement('button');ownLog.type='button';ownLog.textContent='EXPORT PLAY REVIEW LOG';
 el('cvStatExport').before(ownBox,ownLog);el('cvStatExport').textContent='EXPORT COMBINED CSV';
 const gameMeta=()=>[el('reviewGameTitle').value,el('reviewGameDate').value];
 ownBox.onclick=()=>archiveDownload('cv-own-stat-book-'+el('reviewGameDate').value+'.csv',csvDocument(ownStatCSV(filmBox(),gameMeta())), 'text/csv');
 ownLog.onclick=()=>archiveDownload('cv-play-review-log-'+el('reviewGameDate').value+'.csv',csvDocument(ownStatEventRows(gameShots(),gameStatEvents(),window.cvReviewMomentRows?.()||[],gameMeta(),activeIds())), 'text/csv');
 window.cvStatMarkers=id=>statRead().filter(e=>e.fileKey===id).map(e=>({time:e.time,label:e.player+" · "+statTypes[e.type],kind:"clip"}));
}


/* Imported AI review: unverified observations stay out of coaching reports. */
const aiKey=()=> "cv_ai_review_"+pairId();
const aiCategories=["Offense","Defense","Team playmaking","Rebounding","Hustle / effort","Transition","Substitution","Player development","Other"];
let aiGame="",aiReady=false;
function aiRead(){try{const v=JSON.parse(cvPreviewStorage.getItem(aiKey())||"null");if(v&&Array.isArray(v.items)&&Array.isArray(v.stats))return v}catch(e){}return {summary:"",summaryConfirmed:false,items:[],stats:[]}}
function aiWrite(v){try{cvPreviewStorage.setItem(aiKey(),JSON.stringify(v));return true}catch(e){el("cvAiStatus").textContent="Unable to save AI review on this device.";return false}}
function aiStatus(t){el("cvAiStatus").textContent=t}
function aiCounts(v=aiRead()){
 const c=["pending","confirmed","rejected"].map(s=>v.items.filter(a=>a.state===s).length);
 el("cvAiCounts").innerHTML=c.map((n,k)=>'<div><strong>'+n+'</strong>'+["TO VERIFY","CONFIRMED","REJECTED"][k]+'</div>').join("");
 el("cvAiSummaryStatus").textContent=v.summary?(v.summaryConfirmed?"✓ Confirmed · included in PDF":"Unverified · not included in PDF"):"No summary yet.";
 el("cvAiApproveSummary").disabled=!v.summary||v.summaryConfirmed;
 el("cvAiUnapproveSummary").disabled=!v.summaryConfirmed;
}
function aiReport(){const a=aiRead();return {summary:a.summaryConfirmed?a.summary:"",items:a.items.filter(x=>x.state==="confirmed").map(x=>({half:x.half,time:x.time,player:x.player,category:x.category,note:x.note})),acceptedStats:a.stats.filter(x=>x.accepted&&manualRead().some(p=>String(p.number)===String(x.number))).map(x=>x.name)}}
function aiHasReport(a=aiReport()){return !!(a.summary||a.items.length||a.acceptedStats.length)}
function aiNewObject(x={}){
 const half=Number(x.half||1),time=max(x.time,16),player=max(x.player,80),category=aiCategories.includes(x.category)?x.category:"Other",note=max(x.note,2000);
 if(![1,2].includes(half)||half===2&&!reviewFilms.second)throw Error("Observation uses a nonexistent video.");
 if(time&&!validTime(time))throw Error("Use MM:SS or HH:MM:SS for video timestamps.");
 if(player&&!roster.some(p=>p.name===player))throw Error("Unknown player: "+player+". Use roster names or leave blank.");
 if(!note)throw Error("Each observation needs a note.");
 return {id:crypto.randomUUID(),half,time,player,category,note,state:"pending"};
}
function aiSanitizeStat(x){
 const p=roster.find(p=>String(p.number)===String(x.number));if(!p)throw Error("Unknown jersey number "+x.number+".");
 const row={name:p.name,number:p.number};let n=0;
 for(const k of manualCountCols.filter(k=>k!=="MIN")){
  if(x[k]==null)continue;
  const v=x[k];if(!Number.isInteger(v)||v<0||v>999)throw Error(p.name+": invalid "+k);row[k]=v;n++;
 }
 for(const k of manualShooting){
  if(x[k]==null)continue;const v=x[k];
  if(!Array.isArray(v)||v.length!==2||!v.every(t=>Number.isInteger(t)&&t>=0&&t<=999)||v[0]>v[1])throw Error(p.name+": "+k+" must be [makes, attempts].");
  row[k]=v;n++;
 }
 if(!n)throw Error(p.name+": no proposed stats.");
 return row;
}
function aiImportPackage(raw){
 const normalized=String(raw||"").trim().replace(/^```(?:json)?\s*/i,"").replace(/\s*```$/,"");
 const pkg=JSON.parse(normalized);
 if(!pkg||typeof pkg!=="object"||Array.isArray(pkg))throw Error("Expected an analysis JSON object.");
 if(driveFileId(pkg.film1)!==driveFileId(reviewFilms.first.url)||(driveFileId(pkg.film2)||"")!==(driveFileId(reviewFilms.second?.url)||""))throw Error("This analysis is for different footage. Use COPY ANALYSIS REQUEST for this game.");
 const items=Array.isArray(pkg.observations)?pkg.observations:[],stats=Array.isArray(pkg.stats)?pkg.stats:[];
 if(items.length>150||stats.length>roster.length)throw Error("Import is too large or has duplicate player rows.");
 const clean=items.map(aiNewObject),cleanStats=stats.map(aiSanitizeStat);
 if(new Set(cleanStats.map(r=>String(r.number))).size!==cleanStats.length)throw Error("More than one suggested stat row for the same player.");
 const v=aiRead(),summary=max(pkg.summary,6000);
 if(summary&&summary!==v.summary){if(!v.summary||window.confirm("Replace the existing game summary with this unverified AI summary?")){v.summary=summary;v.summaryConfirmed=false}}
 for(const x of clean){if(v.items.length>=200)throw Error("This game has reached 200 suggested observations.");if(!v.items.some(r=>r.half===x.half&&r.time===x.time&&r.player===x.player&&r.note===x.note))v.items.push(x)}
 for(const s of cleanStats){const prev=v.stats.find(r=>String(r.number)===String(s.number));if(!prev)v.stats.push(s);else if(!prev.accepted)Object.assign(prev,s)}
 if(!aiWrite(v))return false;
 aiRender(true);aiStatus("✓ Analysis imported. Confirm the observations and stats against the footage before including them.");return true;
}
function aiAcceptStats(number){
 if(!commitManualPlayer()){aiStatus("Finish or correct the current manual player entry in Stats first.");return}
 const v=aiRead(),suggestion=v.stats.find(s=>String(s.number)===String(number));if(!suggestion)return;
 const rows=manualRead(),prev=rows.find(r=>String(r.number)===String(number)),merged=prev?{...prev}:{name:suggestion.name,number:suggestion.number};let n=0,skipped=0;
 for(const k of [...manualCountCols.filter(k=>k!=="MIN"),...manualShooting])if(suggestion[k]!=null){if(merged[k]==null){merged[k]=suggestion[k];n++}else skipped++}
 if(!n){aiStatus("No missing stats to copy. Existing manual totals were kept.");return}
 if(!window.confirm("Copy "+n+" coach-verified suggested fields for "+suggestion.name+"? "+skipped+" existing fields will not be changed."))return;
 if(prev)rows[rows.indexOf(prev)]=merged;else rows.push(merged);
 rows.sort((a,b)=>roster.findIndex(p=>p.name===a.name)-roster.findIndex(p=>p.name===b.name));
 try{cvPreviewStorage.setItem(manualKey(),JSON.stringify(rows))}catch(e){aiStatus("Could not save these stats.");return}
 suggestion.accepted=true;aiWrite(v);if(manualPlayer===merged.name)loadManualPlayer(manualPlayer);
 manualRender();aiRender(true);aiStatus("✓ "+n+" suggested fields copied; "+skipped+" manual values preserved. Edit the final totals in Stats.");
}
function aiRender(force=false){
 if(!aiReady)return;
 const changed=aiGame!==pairId();if(!changed&&!force)return;
 aiGame=pairId();const v=aiRead();if(changed)el("cvAiImportText").value="";
 el("cvAiSummary").value=v.summary||"";aiCounts(v);
 const list=el("cvAiList");list.replaceChildren();
 if(!v.items.length){const p=document.createElement("p");p.className="hint";p.textContent="No suggested moments yet. Import an analysis or add an observation.";list.appendChild(p)}
 for(const x of v.items){
  const card=document.createElement("div");card.className="cv-ai-item";card.dataset.state=x.state;
  card.innerHTML='<div class="cv-ai-item-header"><strong>Video observation</strong><span class="cv-ai-state">'+esc(x.state.toUpperCase())+'</span></div><div class="cv-ai-inputs"><div class="field"><label>VIDEO</label><select data-k="half"><option value="1">'+esc(reviewFilms.first.name)+'</option>'+(reviewFilms.second?'<option value="2">'+esc(reviewFilms.second.name)+'</option>':'')+'</select></div><div class="field"><label>TIME</label><input data-k="time" placeholder="MM:SS" maxlength="16"></div><div class="field"><label>PLAYER</label><select data-k="player"><option value="">Team / unclear</option>'+roster.map(p=>'<option value="'+esc(p.name)+'">#'+esc(p.number)+' '+esc(p.name)+'</option>').join("")+'</select></div><div class="field"><label>CATEGORY</label><select data-k="category">'+aiCategories.map(k=>'<option>'+esc(k)+'</option>').join("")+'</select></div></div><div class="field"><label>OBSERVATION</label><textarea data-k="note" rows="3" maxlength="2000"></textarea></div><div class="actions"><button data-action="jump" type="button">VIEW MOMENT</button><button data-action="confirm" type="button" class="gold">CONFIRM</button><button data-action="pending" type="button">UNVERIFY</button><button data-action="reject" type="button">REJECT</button></div>';
  const field=k=>card.querySelector('[data-k="'+k+'"]');
  for(const k of ["half","time","player","category","note"])field(k).value=String(x[k]??"");
  const state=card.querySelector(".cv-ai-state");
  function edit(mode,rerender){
   const current=aiRead(),r=current.items.find(y=>y.id===x.id);if(!r)return false;
   const changed=Number(field("half").value)!==r.half||field("time").value!==r.time||field("player").value!==r.player||field("category").value!==r.category||field("note").value!==r.note;
   if(!changed&&!mode)return true;
   const edited={...r,half:Number(field("half").value),time:field("time").value.trim(),player:field("player").value,category:field("category").value,note:field("note").value.trim(),state:mode||"pending"};
   if(mode==="confirmed"&&(!edited.note||(edited.time&&!validTime(edited.time)))){aiStatus("Enter an observation and a valid video time (or leave time blank for a general observation).");return false}
   Object.assign(r,edited);if(!aiWrite(current))return false;card.dataset.state=r.state;state.textContent=r.state.toUpperCase();aiCounts(current);if(rerender){aiStatus(mode==="confirmed"?"✓ Observation confirmed; included in PDF.":mode==="rejected"?"Observation rejected; excluded from PDF.":"Observation marked unverified.");}return true;
  }
  for(const k of ["half","time","player","category","note"])field(k).addEventListener("input",()=>edit(null,false));
  for(const [action,mode] of [["confirm","confirmed"],["pending","pending"],["reject","rejected"]])card.querySelector('[data-action="'+action+'"]').onclick=()=>edit(mode,true);
  card.querySelector('[data-action="jump"]').onclick=()=>{
   const half=Number(field("half").value),time=field("time").value.trim();if(!validTime(time)){aiStatus("Enter a valid timestamp before viewing a moment.");return}
   const film=half===2?reviewFilms.second:reviewFilms.first;if(!film)return;
   if(currentFilmId()!==driveFileId(film.url))chooseReviewFilm(half===2?"second":"first");
   if(nativeActive()){const t=seconds(time);if(Number.isFinite(cvNative.duration)&&t<=cvNative.duration){cvNative.currentTime=t;cvNative.pause()}}
   else{el("reviewVideoTime").value=time;el("cvCaptureStatus").textContent="AI observation at "+time+" — seek to this time in the Drive player."}
   cvScrollFilm();
  };list.appendChild(card);
 }
 const stats=el("cvAiStats");stats.replaceChildren();
 if(!v.stats.length){const p=document.createElement("p");p.className="hint";p.textContent="No AI player totals imported.";stats.appendChild(p)}
 for(const x of v.stats){const card=document.createElement("div");card.className="cv-ai-item";const d=deriveShotMetrics({...x});card.innerHTML='<div class="cv-ai-item-header"><strong>#'+esc(x.number)+' '+esc(x.name)+'</strong><span class="cv-ai-state">'+(x.accepted?"ACCEPTED":"UNVERIFIED")+'</span></div><p class="hint">'+manualCols.filter(k=>k!=="MIN"&&d[k]!=null).map(k=>esc(k)+" "+esc(statCell(d[k]))).join(" · ")+'</p>';const b=document.createElement("button");b.type="button";b.textContent=x.accepted?"COPY REMAINING MISSING STATS":"VERIFY & COPY MISSING STATS";b.onclick=()=>aiAcceptStats(x.number);card.appendChild(b);stats.appendChild(card)}
}
function setupAiReview(){
 el("cvAiSummary").addEventListener("input",()=>{const v=aiRead();v.summary=max(el("cvAiSummary").value,6000);v.summaryConfirmed=false;if(aiWrite(v))aiCounts(v)});
 el("cvAiApproveSummary").onclick=()=>{const v=aiRead();if(v.summary){v.summaryConfirmed=true;if(aiWrite(v)){aiCounts(v);aiStatus("✓ Game summary confirmed; included in PDF.")}}};
 el("cvAiUnapproveSummary").onclick=()=>{const v=aiRead();v.summaryConfirmed=false;if(aiWrite(v))aiCounts(v)};
 el("cvAiAdd").onclick=()=>{const v=aiRead();if(v.items.length>=200){aiStatus("This game has reached 200 observations.");return}v.items.push({id:crypto.randomUUID(),half:currentFilmId()===driveFileId(reviewFilms.second?.url)?2:1,time:"",player:"",category:"Other",note:"",state:"pending"});if(aiWrite(v))aiRender(true)};
 el("cvAiImport").onclick=()=>{try{if(aiImportPackage(el("cvAiImportText").value))el("cvAiImportText").value=""}catch(e){aiStatus("Not imported: "+e.message)}};
 el("cvAiCopyPrompt").onclick=async()=>{
  const prompt="Analyze only footage you can actually inspect for "+el("reviewGameTitle").value+" ("+el("reviewGameDate").value+"). Review rotation flow, team offense, defense, shot selection, rebounding and teaching moments. Do not guess times, jersey numbers, or counts. Leave uncertain or unobserved stats out; 0 only if verified. Return ONLY JSON matching this schema. Shot arrays are [made, attempted] (not made/missed). Observations are unverified until coaches confirm them. Roster: "+roster.map(p=>"#"+p.number+" "+p.name).join(", ")+". Schema: "+JSON.stringify({film1:reviewFilms.first.url,film2:reviewFilms.second?.url||"",summary:"Game summary and practice priorities; disclose limitations.",observations:[{half:1,time:"MM:SS",player:"",category:"Other",note:"Observed event; flag uncertainty"}],stats:[{number:0,"2PT":[0,0],"3PT":[0,0],FT:[0,0],ORB:0,DRB:0,AST:0,STL:0}]});
  try{await navigator.clipboard.writeText(prompt);aiStatus("✓ Analysis request copied. Paste it in ChatGPT with accessible footage.")}catch(e){el("cvAiImportText").value=prompt;el("cvAiImportText").focus();el("cvAiImportText").select();aiStatus("Copy the selected analysis request and paste into ChatGPT. Replace it with returned JSON.")}
 };
 el("aiBackFilm").onclick=()=>cvScrollFilm();
 aiReady=true;aiRender(true);
}

function updateTotals(){
 aiRender();
 const halves=getHalves();el("reportTotals").textContent=halves.map(h=>h.name+": "+h.notes.length+" notes · "+h.shots.length+" shots").join("  |  ")+" · "+gameStatEvents().length+" stat tags · "+manualRead().length+" manual player rows";statRefresh();
}
const oldNotes=renderClipNotes,oldShots=renderShots;
renderClipNotes=function(){oldNotes();updateTotals();window.cvRefreshMarkers?.()};
renderShots=function(){oldShots();updateTotals();window.cvRefreshMarkers?.()};
window.cvResetReviewUI=()=>{manualGame='';aiGame='';el('cvAiImportText').value='';loadManualPlayer('');aiRender(true);updateTotals();};
function courtImage(shots){
 const c=document.createElement("canvas");c.width=750;c.height=705;const ctx=c.getContext("2d");ctx.scale(1.5,1.5);
 ctx.fillStyle="#f4e8d5";ctx.fillRect(0,0,500,470);ctx.strokeStyle="#3e4c59";ctx.lineWidth=2.3;
 const path=(done)=>{ctx.beginPath();done(ctx);ctx.stroke()};
 ctx.strokeRect(8,8,484,454);ctx.strokeRect(190,8,120,197);
 path(p=>p.arc(250,205,60,0,2*Math.PI));path(p=>p.arc(250,45,15,0,2*Math.PI));
 path(p=>{p.moveTo(225,45);p.lineTo(275,45)});
 path(p=>{p.moveTo(55,8);p.lineTo(55,108);p.arc(250,45,205,Math.PI-Math.asin(63/205),Math.asin(63/205),true);p.lineTo(445,8)});
 shots.forEach((s,i)=>{const j=i+1;ctx.fillStyle=s.result==="made"?"#14744e":"#b52b37";ctx.strokeStyle="#fff";ctx.lineWidth=1.8;ctx.beginPath();ctx.arc(s.x,s.y,10,0,2*Math.PI);ctx.fill();ctx.stroke();ctx.fillStyle="#fff";ctx.font="bold 10px Arial";ctx.textAlign="center";ctx.textBaseline="middle";ctx.fillText(String(j),s.x,s.y)});
 return c.toDataURL("image/png");
}
function buildReport(){
 const halves=getHalves();
 const shotPeriods=buildShotPeriods(halves);
 return {coach:max(el("reviewCoach").value,80),game:max(el("reviewGameTitle").value,120),date:el("reviewGameDate").value,overview:max(el("reviewOverview").value,2000),halves,shotPeriods,filmStats:filmBox(),filmEvents:gameStatEvents(),official:officialRead(),manual:manualRead().map(p=>deriveShotMetrics({...p})),impact:impactData(),ai:aiReport(),assist:window.cvAssistReport?.()||{scores:[],rows:[],imported:0,pending:0,rejected:0,unidentified:0}};
}
function validate(r){if(!r.coach||!r.game||!/^\d{4}-\d{2}-\d{2}$/.test(r.date)){setStatus("Please enter the coach name, game/opponent and game date.");return false}if(!r.halves.some(h=>h.notes.length||h.shots.length)&&!r.overview&&!r.filmEvents.length&&!r.manual.length&&!aiHasReport(r.ai)&&!r.assist?.scores?.length&&!r.assist?.imported){setStatus("Add at least one coaching note, shot, stat or game overview before finishing.");return false}if(r.halves.some(h=>h.notes.length>300||h.shots.length>300)){setStatus("This report exceeds 300 notes or shots per half. Contact Coach Buddy.");return false}return true}
function shotComparisonHTML(r){
 const periods=r.shotPeriods||[],all=periods.flatMap(p=>p.shots);if(!all.length)return "";
 const panel=p=>{const st=p.stats;return '<div class="period-panel"><h3>'+esc(p.name.toUpperCase())+'</h3><div class="period-points">'+st.points+' <small>PTS LOGGED</small></div><img src="'+p.chart+'" alt="'+esc(p.name)+' numbered shot chart"><p class="period-metrics"><strong>FG '+st.fg.text+'</strong><br>2PT '+st.two.text+'<br>3PT '+st.three.text+'<br>FT '+st.ft.text+'<br>Paint '+st.paint.text+'<br>Mid-range '+st.mid.text+'</p>'+(!p.shots.length?'<p class="legend">No shots tagged for this half.</p>':'')+'</div>'};
 return '<div class="block shot-compare"><h2>Shot chart · half-by-half</h2><div class="period-grid">'+periods.filter(p=>p.half!==0).map(panel).join("")+'</div><p class="legend"><span class="made">● Made</span> &nbsp; <span class="missed">● Missed</span> · Numbers match each half’s shot log. FG excludes free throws. Points reflect tagged shots only.</p></div>'+(periods.some(p=>p.half===0)?'<div class="block"><h3>Unassigned shots — not included in half totals</h3>'+periods.filter(p=>p.half===0).map(panel).join("")+'</div>':'');
}
function periodLogsHTML(r){
 return (r.shotPeriods||[]).filter(p=>p.shots.length).map(p=>'<h2>'+esc(p.name)+' shot log</h2><table><thead><tr><th>#</th><th>Video time</th><th>Player</th><th>Result / zone</th><th>Note</th></tr></thead><tbody>'+p.shots.map((s,i)=>'<tr><td>'+(i+1)+'</td><td>'+esc(s.time)+(r.halves.length>1?' · '+esc(s.source):'')+'</td><td>'+esc(s.player||"—")+'</td><td>'+esc(s.result+" · "+s.zone)+'</td><td>'+esc(s.note)+'</td></tr>').join("")+'</tbody></table>').join("");
}
function assistComparisonHTML(r){
 const a=r.assist;if(!a)return "";let out="";
 if(a.scores.length)out+='<h2>Scoreboard-confirmed period scoring</h2><table><thead><tr><th>Period</th><th>Our points</th><th>Opponent points</th><th>Tagged points</th></tr></thead><tbody>'+a.scores.map(x=>'<tr><td>'+esc(x.name)+'</td><td>'+x.our+'</td><td>'+x.opp+'</td><td>'+(r.shotPeriods.find(p=>p.half===x.period)?.stats?.points??0)+'</td></tr>').join("")+'</tbody></table>';
 if(a.imported)out+='<h2>AI shot suggestions vs coach review</h2><p>Partial clip analysis, not official statistics. '+a.imported+' imported · '+a.pending+' pending · '+a.rejected+' rejected · '+a.unidentified+' unidentified shooter. Raw suggestions include rejected attempts and are not added to coach totals.</p><table><thead><tr><th>Player</th><th>AI PTS / FG / FT</th><th>Verified film PTS / FG / FT</th><th>Manual PTS / FG / FT</th></tr></thead><tbody>'+a.rows.map(x=>{const f=r.filmStats.find(p=>String(p.number)===String(x.number)),m=r.manual.find(p=>String(p.number)===String(x.number));return '<tr><td>#'+esc(x.number)+' '+esc(x.name)+'</td><td>'+x.pts+' / '+x.fg+' / '+x.ft+'</td><td>'+esc(f?[f.PTS,statCell(f.FG),statCell(f.FT)].join(' / '):'—')+'</td><td>'+esc(m?[m.PTS??'—',statCell(m.FG),statCell(m.FT)].join(' / '):'—')+'</td></tr>'}).join("")+'</tbody></table>';
 return out;
}
function reportHTML(r){
 const all=r.halves.flatMap(h=>h.shots),t=totals(all);
 return '<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'+esc(r.game)+' – Film Review</title><style>body{font:14px Arial,sans-serif;color:#142238;margin:30px auto;max-width:780px;padding:0 15px}h1{font-size:28px;margin-bottom:6px}h2{font-size:20px;color:#1b4c83;border-bottom:2px solid #e1b34a;padding-bottom:7px}p{line-height:1.5;white-space:pre-wrap}table{border-collapse:collapse;width:100%;font-size:12px}th,td{padding:7px;text-align:left;vertical-align:top;border-bottom:1px solid #d8dce4;overflow-wrap:anywhere}th{background:#edf2f7}tr{break-inside:avoid}img{max-width:400px;width:100%;display:block;break-inside:avoid}a{color:#1b4c83}button{background:#193d65;border:0;padding:12px 18px;color:white;font-weight:bold;border-radius:5px;cursor:pointer}.eyebrow{font-size:12px;letter-spacing:2px;color:#35638e;font-weight:bold}.block{break-inside:avoid}.period-grid{display:grid;grid-template-columns:1fr 1fr;gap:14px}.period-panel{min-width:0;border:1px solid #d3dce8;border-radius:6px;padding:10px;break-inside:avoid}.period-panel h3{margin:0 0 5px;color:#193e68;font-size:15px}.period-panel img{width:100%;max-width:100%;margin:6px auto}.period-points{font-size:26px;font-weight:bold;color:#193e68}.period-points small{font-size:11px;letter-spacing:.5px}.period-metrics{font-size:12px;line-height:1.45;margin:6px 0}.legend{font-size:12px}.made{color:#14744e}.missed{color:#b52b37}@media print{button{display:none}body{margin:0;max-width:none;padding:0}a{text-decoration:none}h2,h3{break-after:avoid}thead{display:table-header-group}}</style></head><body><button onclick="window.print()">PRINT / SAVE AS PDF</button><p class="eyebrow">COACH’S VISION · JR INDIANS BLUE</p><h1>'+esc(r.game)+'</h1><p>Film review · '+esc(r.date)+' · '+esc(r.coach)+'</p>'+(r.overview?'<h2>Game overview</h2><p>'+esc(r.overview)+'</p>':'')+'<p><strong>'+r.halves.reduce((a,h)=>a+h.notes.length,0)+' coaching notes · '+t.made+'/'+t.attempts+' tagged shots made · '+t.points+' tagged points</strong></p><p>Manual film tags; totals may be incomplete and are not official box-score statistics.</p>'+shotComparisonHTML(r)+assistComparisonHTML(r)+(aiHasReport(r.ai)?'<h2>AI-assisted review · coach verified</h2>'+(r.ai.summary?'<p>'+esc(r.ai.summary)+'</p>':'')+(r.ai.items.length?'<table><thead><tr><th>Video / time</th><th>Player / category</th><th>Confirmed observation</th></tr></thead><tbody>'+r.ai.items.map(x=>'<tr><td>'+esc(r.halves[x.half-1]?.name||"Game film")+' · '+esc(x.time||"General")+'</td><td>'+esc(x.player||"Team")+' · '+esc(x.category)+'</td><td>'+esc(x.note)+'</td></tr>').join("")+'</tbody></table>':'')+(r.ai.acceptedStats.length?'<p>AI stat suggestions accepted into the manual box score (coach corrections take priority): '+esc(r.ai.acceptedStats.join(", "))+'</p>':''):'')+(r.manual.length?'<h2>Coach-entered player totals</h2><p>Manual totals are separate from film tags. Dash = not entered or no attempts. Shot lines show made-attempted.</p>'+manualTable(r.manual):"")+(r.impact.rows.length?'<h2>Playing time &amp; game impact</h2><p>'+esc(r.impact.source)+' · '+esc(r.impact.linked||"Manual minutes")+'</p><p>Production = points + ORB + DRB + AST + STL. Not plus/minus.</p>'+manualTable(r.impact.rows,impactCols)+'<p>'+esc(impactDescription(r.impact))+'</p>':"")+((r.filmEvents.length||all.length||r.official)?'<h2>Reviewed box score</h2>'+filmStatTable(r.filmStats,r.official)+'<p>Film tags shown first; GC values are the official imported totals and are not merged.</p>':'')+r.halves.map(h=>{
 const st=totals(h.shots),events=r.filmEvents.filter(e=>e.fileKey===driveFileId(h.url));
 return '<h2>'+esc(h.name)+'</h2><p><a href="'+esc(h.url)+'">Open '+esc(h.name.toLowerCase())+' footage in Google Drive</a></p><h3>Coaching notes</h3>'+(h.notes.length?'<table><thead><tr><th>Video time</th><th>Focus / player</th><th>Observation</th></tr></thead><tbody>'+h.notes.map(n=>'<tr><td>'+esc(n.time)+'</td><td>'+esc(n.type)+(n.player?' · '+esc(n.player):'')+'</td><td>'+esc(n.note)+'</td></tr>').join("")+'</tbody></table>':'<p>No coaching notes recorded.</p>')+(events.length?'<h3>Stat events</h3><table><thead><tr><th>Time</th><th>Player</th><th>Event</th></tr></thead><tbody>'+events.map(e=>'<tr><td>'+esc(e.time)+'</td><td>'+esc(e.player)+'</td><td>'+esc(statTypes[e.type])+'</td></tr>').join("")+'</tbody></table>':'');
 }).join("")+periodLogsHTML(r)+'</body></html>';
}
function preview(){
 if(!commitManualPlayer()){setStatus("Finish the manual stat fields before previewing.");return}
 const r=buildReport();
 if(!validate(r))return;
 saveMeta();const w=window.open("","_blank");if(!w){setStatus("Allow pop-ups to preview your PDF.");return}w.opener=null;w.document.open();w.document.write(reportHTML(r));w.document.close();setStatus("Report preview opened. Print / Save as PDF to keep a copy.");
}
function saveSetup(){
 if(!commitManualPlayer()){setStatus("Finish entering the current player stats before changing games.");return false}
 const a=el("setupFilmFirst").value.trim(),b=el("setupFilmSecond").value.trim(),p1=el("setupProxyFirst").value.trim(),p2=el("setupProxySecond").value.trim(),endpoint=el("reportEndpoint").value.trim(),token=el("reportInviteKey").value.trim();
 if(!pairOK(a,b)){setStatus("Enter one valid Google Drive video link, and a different second link if needed.");return false}
 if(!proxyOK(a,b,p1,p2)){setStatus("Enter valid playback-copy links matching the original game or half.");return false}
 if((endpoint||token)&&(!endpointOK(endpoint)||!tokenOK(token))){setStatus("Enter the deployed Apps Script /exec URL and the private delivery key, or leave both blank.");return false}
 const previous=pairId(), oldTitle=el("reviewGameTitle").value,oldDate=el("reviewGameDate").value;
 config={first:filmUrl(a),second:b?filmUrl(b):"",proxy1:p1?filmUrl(p1):"",proxy2:p2?filmUrl(p2):"",endpoint,token,recipients:emailList(el("reportRecipients").value).join(",")};cvPreviewStorage.setItem(key,JSON.stringify(config));
 usePair(config.first,config.second,config.proxy1,config.proxy2);window.cvReviewActivate?.();if(previous!==pairId()){loadMeta();el("reviewGameTitle").value="";el("reviewGameDate").value=localDateKey();el("reviewOverview").value="";setStatus("Film links saved. Enter the new game's opponent and date before sharing.")}else{el("reviewGameTitle").value=oldTitle;el("reviewGameDate").value=oldDate;saveMeta();setStatus(endpoint?"Drive delivery settings saved. Copy the private coach invite.":"Film links saved. Drive delivery is not yet configured.")}
 updateFilmHeading();return true;
}

/* Local PDF fallback: generates a true PDF on-device without external libraries. */
let readyFile=null,readyReport=null;
function emailList(v){
 return [...new Set(String(v||"").split(/[,;\s]+/).map(s=>s.trim().toLowerCase()).filter(s=>/^[^\s@,]+@[^\s@,]+\.[^\s@,]+$/.test(s)))].slice(0,10);
}
function fallbackControls(){
 if(el("cvFallbackActions"))return;
 const box=document.createElement("div");box.id="cvFallbackActions";box.className="actions";box.style.marginTop="10px";box.hidden=true;box.style.display="none";
 const dl=document.createElement("button");dl.type="button";dl.textContent="DOWNLOAD PDF AGAIN";dl.onclick=()=>readyFile&&downloadPdf(readyFile);
 const mail=document.createElement("button");mail.type="button";mail.className="gold";mail.textContent="OPEN EMAIL DRAFT";mail.onclick=()=>{
  if(!readyFile||!readyReport)return;
  const to=emailList(config.recipients);
  if(!to.length){setStatus("No email addresses were supplied with this review link. Enter the coaching staff addresses in game setup, or attach the downloaded PDF to your own email.");return}
  const r=readyReport,subject="[CV REPORT] | "+r.date+" | "+r.game.replace(/\|/g,"-")+" | "+r.coach.replace(/\|/g,"-");
  const body="Hey guys,\n\nHere’s my film review for "+r.game+" on "+r.date+". It includes my notes, video timestamps, tagged shots, shooting percentages, reviewed stats, and any coach-entered player totals, playing-time impact analysis and coach-verified AI observations.\n\nOriginal Google Drive footage:\n"+r.halves.map(h=>h.name+": "+h.url).join("\n")+"\n\nPlease attach the downloaded file before sending:\n"+readyFile.name+"\n\n"+r.coach;
  const mailto="mailto:"+to.join(",")+"?subject="+encodeURIComponent(subject)+"&body="+encodeURIComponent(body);
  location.href=mailto;
  setStatus("Email draft opened. Attach "+readyFile.name+" from Downloads, then send. The web browser cannot attach files to an email draft automatically.");
 };
 const share=document.createElement("button");share.type="button";share.textContent="SHARE PDF FILE";share.hidden=true;share.id="cvShareFile";share.onclick=async()=>{
  if(!readyFile)return;
  try{await navigator.share({files:[readyFile],title:"Coach’s Vision film review",text:"Coach's Vision film review PDF. For automatic archiving, use the [CV REPORT] email subject in the email-draft option."});setStatus("Share sheet completed. Check your email app to confirm the report was sent.")}
  catch(e){if(e.name!=="AbortError")setStatus("File sharing unavailable. Use the downloaded PDF and email draft instead.")}
 };
 box.append(dl,mail,share);el("reportStatus").after(box);
}
function downloadPdf(file){const u=URL.createObjectURL(file),a=document.createElement("a");a.href=u;a.download=file.name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),20000)}
function fileSafe(v){return String(v).normalize("NFKD").replace(/[^\w -]/g,"").trim().replace(/\s+/g,"-").slice(0,70)||"Review"}
function loadChart(url){return new Promise((resolve,reject)=>{const im=new Image();im.onload=()=>resolve(im);im.onerror=reject;im.src=url})}
async function renderLocalPdf(r){
 const pages=[],W=612,H=792,margin=42,contentW=W-2*margin,limit=H-48;let canvas,ctx,y;
 function page(){
  if(canvas)pages.push(canvas.toDataURL("image/jpeg",0.92));
  canvas=document.createElement("canvas");canvas.width=W*2;canvas.height=H*2;ctx=canvas.getContext("2d");ctx.scale(2,2);ctx.fillStyle="#fff";ctx.fillRect(0,0,W,H);
  ctx.fillStyle="#193e68";ctx.fillRect(0,0,W,8);ctx.font="bold 10px Arial";ctx.fillStyle="#234f7e";ctx.fillText("COACH'S VISION  |  JR INDIANS BLUE",margin,30);
  ctx.strokeStyle="#dce4ee";ctx.beginPath();ctx.moveTo(margin,38);ctx.lineTo(W-margin,38);ctx.stroke();
  ctx.font="9px Arial";ctx.fillStyle="#657487";ctx.fillText("Film review  •  "+r.date,margin,H-23);ctx.textAlign="right";ctx.fillText(String(pages.length+1),W-margin,H-23);ctx.textAlign="left";y=56;
 }
 function ensure(h){if(y+h>limit)page()}
 function wrap(text,size,bold){
  ctx.font=(bold?"bold ":"")+size+"px Arial";
  const out=[];String(text||"").split("\n").forEach(par=>{
   if(!par){out.push("");return}
   let row="";for(const word of par.split(/\s+/)){
    let next=row?row+" "+word:word;
    if(ctx.measureText(next).width<=contentW){row=next;continue}
    if(row){out.push(row);row=""}
    if(ctx.measureText(word).width<=contentW){row=word;continue}
    let frag="";for(const ch of word){if(ctx.measureText(frag+ch).width>contentW&&frag){out.push(frag);frag=""}frag+=ch}row=frag;
   }if(row)out.push(row);
  });return out;
 }
 function write(text,size=11,bold=false,color="#182638",after=6){
  const line=size*1.35,rows=wrap(text,size,bold);
  for(const row of rows){ensure(line);ctx.font=(bold?"bold ":"")+size+"px Arial";ctx.fillStyle=color;ctx.fillText(row,margin,y+size);y+=line}y+=after;
 }
 function heading(text){ensure(42);write(text,17,true,"#193e68",4);ctx.strokeStyle="#d4a541";ctx.beginPath();ctx.moveTo(margin,y);ctx.lineTo(W-margin,y);ctx.stroke();y+=9}
 page();
 write(r.game,24,true,"#193e68",4);write(r.coach+"  |  "+r.date,12,false,"#56667a",14);
 if(r.overview){heading("Game overview");write(r.overview)}
 const all=totals(r.halves.flatMap(h=>h.shots));
 write(r.halves.reduce((n,h)=>n+h.notes.length,0)+" coaching notes  |  "+all.made+"/"+all.attempts+" tagged shots made  |  "+all.points+" tagged points",12,true);
 write("Manual film tags may be incomplete; these are not official box-score statistics.",10,false,"#56667a",12);
 if(r.shotPeriods?.some(p=>p.shots.length)){
  const halfPanels=r.shotPeriods.filter(p=>p.half!==0),gap=12,pw=(contentW-gap)/2,iw=pw-16,ih=iw*470/500,ph=ih+123;
  ensure(ph+82);heading("Shot chart | half-by-half");
  let top=y;
  for(let i=0;i<halfPanels.length;i++){
   if(i>0&&i%2===0){y=top+ph+8;ensure(ph+12);top=y}
   const p=halfPanels[i],st=p.stats,x=margin+(i%2)*(pw+gap),img=await loadChart(p.chart);
   ctx.fillStyle="#f4f7fa";ctx.fillRect(x,top,pw,ph);ctx.strokeStyle="#d3dce8";ctx.lineWidth=0.8;ctx.strokeRect(x,top,pw,ph);
   ctx.fillStyle="#193e68";ctx.font="bold 12px Arial";ctx.fillText(p.name.toUpperCase(),x+8,top+17);
   ctx.font="bold 24px Arial";ctx.fillText(st.points+" PTS",x+8,top+42);
   ctx.font="11px Arial";ctx.fillText("FG "+st.fg.text,x+8,top+56);
   ctx.drawImage(img,x+8,top+63,iw,ih);
   const metricsY=top+63+ih+13;ctx.fillStyle="#182638";ctx.font="9.5px Arial";
   ctx.fillText("2PT "+st.two.text+"   |   3PT "+st.three.text,x+8,metricsY);
   ctx.fillText("FT "+st.ft.text+"   |   Paint "+st.paint.text,x+8,metricsY+12);
   ctx.fillText("Mid-range "+st.mid.text+(p.shots.length?"":"   |   No shots tagged"),x+8,metricsY+24);
  }
  y=top+ph+5;write("Green = made; red = missed. Numbers match each half's shot log. FG excludes free throws. Tagged points only.",9,false,"#56667a",10);
  const unassigned=r.shotPeriods.find(p=>p.half===0);
  if(unassigned){const iw=235,ih=iw*470/500,img=await loadChart(unassigned.chart);ensure(ih+76);heading("Unassigned earlier shots");write(unassigned.shots.length+" attempts · "+unassigned.stats.points+" points not included in either half",11,true,"#193e68",6);ctx.drawImage(img,margin,y,iw,ih);y+=ih+8}
 }
 if(aiHasReport(r.ai)){heading("AI-assisted review | coach verified");if(r.ai.summary)write(r.ai.summary,11,false,"#182638",9);for(const x of r.ai.items){ensure(30);write((r.halves[x.half-1]?.name||"Game film")+" · "+(x.time||"General")+" · "+(x.player||"Team")+" · "+x.category,11,true,"#234f7e",3);write(x.note,11,false,"#182638",9)}if(r.ai.acceptedStats.length)write("AI stat suggestions accepted into the manual box score (coach corrections take priority): "+r.ai.acceptedStats.join(", "),10,false,"#56667a",8)}
 if(r.assist?.scores.length){heading("Scoreboard-confirmed period scoring");for(const x of r.assist.scores){const tagged=r.shotPeriods.find(p=>p.half===x.period)?.stats?.points??0;write(x.name+"  |  Our "+x.our+" · Opponent "+x.opp+" · Tagged "+tagged,11,true)}}
 if(r.assist?.imported){heading("AI shot suggestions vs coach review");const a=r.assist;write("Partial clip analysis (not official): "+a.imported+" imported · "+a.pending+" pending · "+a.rejected+" rejected · "+a.unidentified+" unknown shooter. Raw suggestions include rejected attempts; they are never added directly to coach totals.",10,false,"#56667a",8);for(const x of a.rows){ensure(65);const f=r.filmStats.find(p=>String(p.number)===String(x.number)),m=r.manual.find(p=>String(p.number)===String(x.number));write("#"+x.number+" "+x.name,11,true,"#193e68",2);write("AI proposed: PTS "+x.pts+" · FG "+x.fg+" · FT "+x.ft,10,false,"#182638",2);write("Verified film: "+(f?["PTS "+f.PTS,"FG "+statCell(f.FG),"FT "+statCell(f.FT)].join(" · "):"—")+" | Manual: "+(m?["PTS "+(m.PTS??"—"),"FG "+statCell(m.FG),"FT "+statCell(m.FT)].join(" · "):"—"),10,false,"#182638",5)}}
 if(r.manual.length){heading("Coach-entered player totals");write("Manual totals are separate from film tags. Shot lines show made-attempted. Dash = not entered or no attempts.",10,false,"#56667a",8);for(const p of r.manual){ensure(75);write("#"+p.number+" "+p.name,12,true,"#193e68",2);write(["PTS","2PT","2P%","3PT","3P%","FG","FG%","FT","FT%"].map(k=>k+" "+statCell(p[k])).join("  |  "),10,false,"#182638",3);write(["ORB","DRB","REB","AST","STL","BLK","TO","PF"].map(k=>k+" "+statCell(p[k])).join("  |  ")+"  |  MIN "+minStr(p.MIN),10,false,"#182638",8)}}
 if(r.impact.rows.length){heading("Playing time & game impact");write(r.impact.source+"  |  "+(r.impact.linked||"Manual minutes"),10,true,"#193e68",4);write("Production = points + ORB + DRB + AST + STL. Not plus/minus. "+impactDescription(r.impact),10,false,"#56667a",8);for(const p of r.impact.rows){ensure(36);write("#"+p.number+" "+p.name+": MIN "+minStr(p.MIN)+"  |  "+impactCols.slice(1).map(k=>k+" "+statCell(p[k])).join("  |  "),10,false,"#182638",6)}}
 if(r.filmEvents.length||r.halves.some(h=>h.shots.length)||r.official){heading("Film-tagged box score");for(const p of r.filmStats){ensure(63);write("#"+p.number+" "+p.name,11,true,"#193e68",3);write(filmDisplayCols.map(k=>k+" "+statCell(p[k])).join("  |  "),10,false,"#182638",3);const gc=r.official?.rows?.find(x=>x.number===String(p.number));if(gc)write("GameChanger: "+filmDisplayCols.map(k=>k+" "+statCell(deriveShotMetrics({...gc})[k])).join("  |  "),9,false,"#56667a",4)}}
 for(let i=0;i<r.halves.length;i++){
  const h=r.halves[i];if(i>0)page();heading(h.name);write(h.url,8,false,"#234f7e",9);
  write("COACHING NOTES",11,true,"#193e68",5);
  if(!h.notes.length)write("No coaching notes recorded.",10,false,"#56667a");const statEvents=r.filmEvents.filter(e=>e.fileKey===driveFileId(h.url));if(statEvents.length){write("STAT EVENTS",11,true,"#193e68",5);for(const e of statEvents)write(e.time+"  •  "+e.player+"  •  "+statTypes[e.type],10,false,"#182638",3)}
  for(const n of h.notes){
   ensure(28);write(n.time+"  •  "+n.type+(n.player?"  •  "+n.player:""),11,true,"#234f7e",3);
   write(n.note,11,false,"#182638",9);
  }
 }
 for(const p of (r.shotPeriods||[]).filter(p=>p.shots.length)){
  heading(p.name+" shot log");for(let i=0;i<p.shots.length;i++){const s=p.shots[i];ensure(29);write("#"+(i+1)+"  •  "+s.time+(r.halves.length>1?"  •  "+s.source:"")+"  •  "+(s.player||"Not identified")+"  •  "+s.result.toUpperCase()+"  •  "+s.zone,10,true,s.result==="made"?"#14744e":"#b52b37",2);if(s.note)write(s.note,10,false,"#182638",5);}
 }
 pages.push(canvas.toDataURL("image/jpeg",0.92));
 return pdfFromImages(pages,W,H);
}
function pdfFromImages(images,W,H){
 const enc=new TextEncoder(),chunks=[],offsets=[0];let len=0;
 const append=x=>{const b=typeof x==="string"?enc.encode(x):x;chunks.push(b);len+=b.byteLength};
 const begin=n=>{offsets[n]=len;append(n+" 0 obj\n")};const end=()=>append("\nendobj\n");
 const ids=images.map((_,i)=>3+i*3);
 append("%PDF-1.4\n%CVPDF\n");begin(1);append("<< /Type /Catalog /Pages 2 0 R >>");end();
 begin(2);append("<< /Type /Pages /Count "+ids.length+" /Kids ["+ids.map(n=>n+" 0 R").join(" ")+"] >>");end();
 images.forEach((src,i)=>{
  const id=ids[i],bin=atob(src.split(",")[1]),data=Uint8Array.from(bin,c=>c.charCodeAt(0)),stream="q "+W+" 0 0 "+H+" 0 0 cm /Im0 Do Q\n";
  begin(id);append("<< /Type /Page /Parent 2 0 R /MediaBox [0 0 "+W+" "+H+"] /Resources << /XObject << /Im0 "+(id+2)+" 0 R >> >> /Contents "+(id+1)+" 0 R >>");end();
  begin(id+1);append("<< /Length "+enc.encode(stream).length+" >>\nstream\n"+stream+"endstream");end();
  begin(id+2);append("<< /Type /XObject /Subtype /Image /Width "+W*2+" /Height "+H*2+" /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length "+data.length+" >>\nstream\n");append(data);append("\nendstream");end();
 });
 const xref=len,count=3+images.length*3;append("xref\n0 "+count+"\n0000000000 65535 f \n");for(let n=1;n<count;n++)append(String(offsets[n]).padStart(10,"0")+" 00000 n \n");
 append("trailer\n<< /Size "+count+" /Root 1 0 R >>\nstartxref\n"+xref+"\n%%EOF\n");
 return new Blob(chunks,{type:"application/pdf"});
}
async function fallbackFinish(){
 if(!commitManualPlayer()){setStatus("Finish the manual stat fields before generating your report.");return}
 const r=buildReport();if(!validate(r))return;
 saveMeta();fallbackControls();el("finishFilmReview").disabled=true;setStatus("Creating your game film review PDF…");
 try{
  const blob=await renderLocalPdf(r);readyFile=new File([blob],"CV-Report_"+r.date+"_"+fileSafe(r.game)+"_"+fileSafe(r.coach)+".pdf",{type:"application/pdf"});readyReport=r;
  downloadPdf(readyFile);el("cvFallbackActions").hidden=false;el("cvFallbackActions").style.display="flex";
  let canShare=false;try{canShare=!!(navigator.canShare&&navigator.canShare({files:[readyFile]}))}catch(e){}el("cvShareFile").hidden=!canShare;el("cvShareFile").style.display=canShare?"":"none";
  setStatus("PDF downloaded. Open the email draft, attach the downloaded PDF, and send it to the coaching staff. Your local notes remain saved.");
 }catch(e){setStatus("PDF download could not be prepared. Use Preview / Save PDF instead. Your notes are still saved.")}
 finally{el("finishFilmReview").disabled=false}
}

function fillSetup(){el("setupFilmFirst").value=reviewFilms.first.url;el("setupFilmSecond").value=reviewFilms.second?.url||"";el("setupProxyFirst").value=reviewFilms.first.proxy||"";el("setupProxySecond").value=reviewFilms.second?.proxy||"";el("reportEndpoint").value=config.endpoint||"";el("reportInviteKey").value=config.token||"";el("reportRecipients").value=config.recipients||""}
el("saveFilmSetup").onclick=saveSetup;
async function copyCoachReview(which){
 if(!saveSetup())return;
 if(!el("reviewGameTitle").value.trim()){setStatus("Enter the game/opponent before copying the invite.");return}
 const link=makeInvite(reviewFilms.first.url,reviewFilms.second?.url||"",el("reviewGameTitle").value.trim(),el("reviewGameDate").value,config.recipients,which,reviewFilms.first.proxy,reviewFilms.second?.proxy);
 try{await navigator.clipboard.writeText(link);setStatus("Coach review link copied. Share privately with the coaching staff.")}catch(e){window.prompt("Copy the coach review link:",link)}
}
el("copyCoachInvite").onclick=()=>copyCoachReview("");el("copyFirstReview").onclick=()=>copyCoachReview("first");el("copySecondReview").onclick=()=>copyCoachReview("second");
el("previewFilmReport").onclick=preview;
el("finishFilmReview").onclick=()=>{
 if(!commitManualPlayer()){setStatus("Finish the manual stat fields before generating your report.");return}
 if(window.cvAssistReport?.().imported||window.cvAssistReport?.().scores.length||gameShots().length||aiHasReport()||manualRead().length||linkedRead()||gameStatEvents().length||officialRead()||!reviewFilms.second||!endpointOK(config.endpoint||"")||!tokenOK(config.token||"")){fallbackFinish();return}
 const r=buildReport();if(!validate(r))return;
 saveMeta();
 const signature=JSON.stringify(r);let hash=2166136261;for(let i=0;i<signature.length;i++)hash=Math.imul(hash^signature.charCodeAt(i),16777619);
 const attemptKey="cv_review_submission_"+pairId()+"_"+(hash>>>0).toString(16)+"_"+signature.length;
 r.id=cvPreviewStorage.getItem(attemptKey)||crypto.randomUUID();cvPreviewStorage.setItem(attemptKey,r.id);
 const form=document.createElement("form");form.method="POST";form.action=config.endpoint;form.target="_blank";form.style.display="none";
 [["token",config.token],["payload",JSON.stringify(r)]].forEach(([name,value])=>{const input=document.createElement("input");input.type="hidden";input.name=name;input.value=value;form.appendChild(input)});
 document.body.appendChild(form);form.submit();form.remove();
 setStatus("Report submitted to Google. Check the new tab for confirmation that it was saved to Drive and emailed. Your local notes are retained.");
};
function makeInvite(a,b,title,date,recipients,which="",p1="",p2=""){
 const p=new URLSearchParams({film1:a,game:title,date});
 if(b)p.set("film2",b);if(p1)p.set("proxy1",p1);if(b&&p2)p.set("proxy2",p2);
 if(b&&endpointOK(config.endpoint||"")&&tokenOK(config.token||"")){p.set("delivery",config.endpoint);p.set("key",config.token)}
 if(recipients)p.set("emails",recipients);
 if(which)p.set("half",which);
 return location.origin+location.pathname+"?v=56#review&"+p.toString();
}
const dialog=el("cvNewGameDialog"),newLink=el("cvNewGameLink"),newStatus=el("cvNewGameStatus"),newOpen=el("cvOpenNewReview");
function openNewGame(){
 el("cvNewGameTitle").value=params.get("new")==="1"?max(params.get("game"),120):"";
 el("cvNewGameDate").value=params.get("new")==="1"&&/^\d{4}-\d{2}-\d{2}$/.test(params.get("date")||"")?params.get("date"):localDateKey();
 el("cvNewGameFirst").value=params.get("new")==="1"&&driveFileId(params.get("original"))?filmUrl(params.get("original")):"";el("cvNewGameSecond").value="";el("cvNewProxyFirst").value="";el("cvNewProxySecond").value="";
 el("cvNewGameRecipients").value=config.recipients||"";
 newLink.value="";newLink.hidden=true;newStatus.textContent="";el("cvNewGameVideoOptions").open=false;el("cvNewGameEmailOptions").open=false;
 dialog.showModal();
}
function draftInvite(){
 const title=el("cvNewGameTitle").value.trim(),date=el("cvNewGameDate").value,a=el("cvNewGameFirst").value.trim(),b=el("cvNewGameSecond").value.trim(),p1=el("cvNewProxyFirst").value.trim(),p2=el("cvNewProxySecond").value.trim(),recipients=emailList(el("cvNewGameRecipients").value).join(",");
 if(!title||!/^\d{4}-\d{2}-\d{2}$/.test(date)){newStatus.textContent="Enter the game name and date.";return ""}
 if(!pairOK(a,b)){newStatus.textContent="Paste a Google Drive video file link (not a folder). A second, different video is optional.";return ""}
 if(!proxyOK(a,b,p1,p2)){newStatus.textContent="Paste a valid Drive viewing copy for the matching original footage.";return ""}
 config.recipients=recipients;try{cvPreviewStorage.setItem(key,JSON.stringify(config))}catch(e){}
 const link=makeInvite(filmUrl(a),b?filmUrl(b):"",title,date,recipients,"",p1?filmUrl(p1):"",p2?filmUrl(p2):"");
 newLink.value=link;newLink.hidden=false;return link;
}
el("cvNewGame").onclick=openNewGame;
el("cvCloseNewGame").onclick=()=>dialog.close();
["cvNewGameTitle","cvNewGameDate","cvNewGameFirst","cvNewGameSecond","cvNewProxyFirst","cvNewProxySecond","cvNewGameRecipients"].forEach(id=>el(id).addEventListener("input",()=>{newLink.value="";newLink.hidden=true;newStatus.textContent=""}));
el("cvCopyNewReview").onclick=async()=>{
 const link=draftInvite();if(!link)return;
 try{await navigator.clipboard.writeText(link);newStatus.textContent="Coach link copied! Share it privately. The selected film loads when they open it."}
 catch(e){newLink.focus();newLink.select();newStatus.textContent="Select and copy the link below."}
};
newOpen.onclick=()=>{const link=draftInvite();if(link){location.href=link;location.reload()}};
setupManualBox();setupStats();setupAiReview();fillSetup();updateHalfButtons();updateTotals();
function updateFilmHeading(){el("reviewFilmHeading").textContent=el("reviewGameTitle").value.trim()||"Game review"}
el("reviewGameTitle").addEventListener("input",updateFilmHeading);updateFilmHeading();
chooseReviewFilm(params.get("half")==="second"&&reviewFilms.second?"second":"first",false);window.cvReviewActivate?.();
if(params.get("new")==="1")openNewGame();
setStatus(endpointOK(config.endpoint||"")&&tokenOK(config.token||"")?"Drive delivery is configured. Shot-chart reports download the new comparison PDF for sharing.":"Finish creates the PDF. Then use the email draft or Share option to send it to coaches.");
})();
