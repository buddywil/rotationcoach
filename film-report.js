/* Coach's Vision: final film report, scoped to the selected two Drive files. */
(function(){
"use strict";
const el=id=>document.getElementById(id);
const key="cv_film_report_setup_v1", coachKey="cv_film_coach_v1";
let config={};
try{config=JSON.parse(localStorage.getItem(key)||"{}")||{}}catch(e){}
const params=new URLSearchParams(location.hash.startsWith("#review&")?location.hash.slice(8):"");
const max=(v,n)=>String(v||"").trim().slice(0,n);
const endpointOK=v=>/^https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]+\/exec$/.test(v);
const tokenOK=v=>/^[a-f0-9]{48,128}$/i.test(v);
function pairOK(a,b){return !!driveFileId(a)&&!!driveFileId(b)&&driveFileId(a)!==driveFileId(b)}
function filmUrl(id){return "https://drive.google.com/file/d/"+id+"/view"}
function usePair(a,b){
 if(!pairOK(a,b))return false;
 reviewFilms={first:{name:"First half",url:filmUrl(driveFileId(a))},second:{name:"Second half",url:filmUrl(driveFileId(b))}};
 chooseReviewFilm("first");return true;
}
const initialFirst=params.get("film1"),initialSecond=params.get("film2");
if(pairOK(initialFirst,initialSecond))usePair(initialFirst,initialSecond);
else if(pairOK(config.first,config.second))usePair(config.first,config.second);
if(endpointOK(params.get("delivery")||"")&&tokenOK(params.get("key")||"")){
 config.endpoint=params.get("delivery");config.token=params.get("key");
}
function pairId(){return driveFileId(reviewFilms.first.url)+"_"+driveFileId(reviewFilms.second.url)}
const metadataKey=()=> "cv_film_report_meta_"+pairId();
function loadMeta(){
 let m={};try{m=JSON.parse(localStorage.getItem(metadataKey())||"{}")||{}}catch(e){}
 el("reviewGameTitle").value=m.title||max(params.get("game"),120)||"";
 el("reviewGameDate").value=m.date||max(params.get("date"),10)||localDateKey();
 el("reviewOverview").value=m.overview||"";
}
function saveMeta(){localStorage.setItem(metadataKey(),JSON.stringify({title:el("reviewGameTitle").value,date:el("reviewGameDate").value,overview:el("reviewOverview").value}));localStorage.setItem(coachKey,el("reviewCoach").value)}
el("reviewCoach").value=localStorage.getItem(coachKey)||"";
loadMeta();
["reviewGameTitle","reviewGameDate","reviewOverview","reviewCoach"].forEach(id=>el(id).addEventListener("input",saveMeta));
["shotPlayer","clipPlayer"].forEach(id=>roster.forEach(p=>{const o=document.createElement("option");o.value=p.name;o.textContent=p.name;el(id).appendChild(o)}));
const seconds=t=>String(t).split(":").reduce((a,b)=>a*60+Number(b),0);
function ordered(arr){return arr.slice().sort((a,b)=>seconds(a.time)-seconds(b.time))}
function getHalves(){
 return [reviewFilms.first,reviewFilms.second].map(f=>{
  const id=driveFileId(f.url);
  return {name:f.name,url:filmUrl(id),notes:ordered(readClipNotes().filter(n=>n.fileKey===id)).map(n=>({time:max(n.time,16),type:max(n.type,80),player:max(n.player,80),note:max(n.note,2000)})),shots:ordered(readShots().filter(n=>n.fileKey===id)).map(n=>({time:max(n.time,16),player:max(n.player,80),note:max(n.note,100),zone:max(n.zone,40),result:n.result==="made"?"made":"missed",x:Math.min(492,Math.max(8,Number(n.x)||250)),y:Math.min(462,Math.max(8,Number(n.y)||205))}))};
 });
}
function totals(s){return {attempts:s.length,made:s.filter(x=>x.result==="made").length,points:s.reduce((a,x)=>a+(x.result==="made"?(x.zone==="Free throw"?1:x.zone==="3-point"?3:2):0),0)}}
function setStatus(msg){el("reportStatus").textContent=msg}
function updateTotals(){
 const halves=getHalves();el("reportTotals").textContent=halves.map(h=>h.name+": "+h.notes.length+" notes · "+h.shots.length+" shots").join("  |  ");
}
const oldNotes=renderClipNotes,oldShots=renderShots;
renderClipNotes=function(){oldNotes();updateTotals()};
renderShots=function(){oldShots();updateTotals()};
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
 halves.forEach(h=>{if(h.shots.length)h.chart=courtImage(h.shots)});
 return {coach:max(el("reviewCoach").value,80),game:max(el("reviewGameTitle").value,120),date:el("reviewGameDate").value,overview:max(el("reviewOverview").value,2000),halves};
}
function validate(r){if(!r.coach||!r.game||!/^\d{4}-\d{2}-\d{2}$/.test(r.date)){setStatus("Please enter the coach name, game/opponent and game date.");return false}if(!r.halves.some(h=>h.notes.length||h.shots.length)&&!r.overview){setStatus("Add at least one coaching note, shot or game overview before finishing.");return false}if(r.halves.some(h=>h.notes.length>300||h.shots.length>300)){setStatus("This report exceeds 300 notes or shots per half. Contact Coach Buddy.");return false}return true}
function reportHTML(r){
 const all=r.halves.flatMap(h=>h.shots),t=totals(all);
 return '<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'+esc(r.game)+' – Film Review</title><style>body{font:14px Arial,sans-serif;color:#142238;margin:30px auto;max-width:780px;padding:0 15px}h1{font-size:28px;margin-bottom:6px}h2{font-size:20px;color:#1b4c83;border-bottom:2px solid #e1b34a;padding-bottom:7px}p{line-height:1.5;white-space:pre-wrap}table{border-collapse:collapse;width:100%;font-size:12px}th,td{padding:7px;text-align:left;vertical-align:top;border-bottom:1px solid #d8dce4;overflow-wrap:anywhere}th{background:#edf2f7}tr{break-inside:avoid}img{max-width:400px;width:100%;display:block;break-inside:avoid}a{color:#1b4c83}button{background:#193d65;border:0;padding:12px 18px;color:white;font-weight:bold;border-radius:5px;cursor:pointer}.eyebrow{font-size:12px;letter-spacing:2px;color:#35638e;font-weight:bold}.block{break-inside:avoid}.legend{font-size:12px}.made{color:#14744e}.missed{color:#b52b37}@media print{button{display:none}body{margin:0;max-width:none;padding:0}a{text-decoration:none}h2,h3{break-after:avoid}thead{display:table-header-group}}</style></head><body><button onclick="window.print()">PRINT / SAVE AS PDF</button><p class="eyebrow">COACH’S VISION · JR INDIANS BLUE</p><h1>'+esc(r.game)+'</h1><p>Film review · '+esc(r.date)+' · '+esc(r.coach)+'</p>'+(r.overview?'<h2>Game overview</h2><p>'+esc(r.overview)+'</p>':'')+'<p><strong>'+r.halves.reduce((a,h)=>a+h.notes.length,0)+' coaching notes · '+t.made+'/'+t.attempts+' tagged shots made · '+t.points+' tagged points</strong></p><p>Manual film tags; totals may be incomplete and are not official box-score statistics.</p>'+r.halves.map(h=>{
 const st=totals(h.shots);
 return '<h2>'+esc(h.name)+'</h2><p><a href="'+esc(h.url)+'">Open '+esc(h.name.toLowerCase())+' footage in Google Drive</a></p><h3>Coaching notes</h3>'+(h.notes.length?'<table><thead><tr><th>Video time</th><th>Focus / player</th><th>Observation</th></tr></thead><tbody>'+h.notes.map(n=>'<tr><td>'+esc(n.time)+'</td><td>'+esc(n.type)+(n.player?' · '+esc(n.player):'')+'</td><td>'+esc(n.note)+'</td></tr>').join("")+'</tbody></table>':'<p>No coaching notes recorded.</p>')+(h.shots.length?'<div class="block"><h3>Shot chart · '+st.made+'/'+st.attempts+' made · '+st.points+' tagged points</h3><img src="'+h.chart+'" alt="Numbered half-court shot chart"><p class="legend"><span class="made">● Made</span> &nbsp; <span class="missed">● Missed</span> · Numbers correspond to the shot log.</p></div><table><thead><tr><th>#</th><th>Video time</th><th>Player</th><th>Result / zone</th><th>Note</th></tr></thead><tbody>'+h.shots.map((s,i)=>'<tr><td>'+(i+1)+'</td><td>'+esc(s.time)+'</td><td>'+esc(s.player||"—")+'</td><td>'+esc(s.result+" · "+s.zone)+'</td><td>'+esc(s.note)+'</td></tr>').join("")+'</tbody></table>':'<p>No shot attempts tagged.</p>');
 }).join("")+'</body></html>';
}
function preview(){
 const r=buildReport();
 if(!validate(r))return;
 saveMeta();const w=window.open("","_blank");if(!w){setStatus("Allow pop-ups to preview your PDF.");return}w.opener=null;w.document.open();w.document.write(reportHTML(r));w.document.close();setStatus("Report preview opened. Print / Save as PDF to keep a copy.");
}
function saveSetup(){
 const a=el("setupFilmFirst").value.trim(),b=el("setupFilmSecond").value.trim(),endpoint=el("reportEndpoint").value.trim(),token=el("reportInviteKey").value.trim();
 if(!pairOK(a,b)){setStatus("Enter two different valid Google Drive video links.");return false}
 if((endpoint||token)&&(!endpointOK(endpoint)||!tokenOK(token))){setStatus("Enter the deployed Apps Script /exec URL and the private delivery key, or leave both blank.");return false}
 const previous=pairId(), oldTitle=el("reviewGameTitle").value,oldDate=el("reviewGameDate").value;
 config={first:filmUrl(driveFileId(a)),second:filmUrl(driveFileId(b)),endpoint,token};localStorage.setItem(key,JSON.stringify(config));
 usePair(config.first,config.second);if(previous!==pairId()){loadMeta();el("reviewGameTitle").value="";el("reviewGameDate").value=localDateKey();el("reviewOverview").value="";setStatus("Film links saved. Enter the new game's opponent and date before sharing.")}else{el("reviewGameTitle").value=oldTitle;el("reviewGameDate").value=oldDate;saveMeta();setStatus(endpoint?"Drive delivery settings saved. Copy the private coach invite.":"Film links saved. Drive delivery is not yet configured.")}
 return true;
}
function fillSetup(){el("setupFilmFirst").value=reviewFilms.first.url;el("setupFilmSecond").value=reviewFilms.second.url;el("reportEndpoint").value=config.endpoint||"";el("reportInviteKey").value=config.token||""}
el("saveFilmSetup").onclick=saveSetup;
el("copyCoachInvite").onclick=async()=>{
 if(!saveSetup())return;
 if(!el("reviewGameTitle").value.trim()){setStatus("Enter the game/opponent before copying the invite.");return}
 const p=new URLSearchParams({film1:reviewFilms.first.url,film2:reviewFilms.second.url,game:el("reviewGameTitle").value.trim(),date:el("reviewGameDate").value});if(config.endpoint&&config.token){p.set("delivery",config.endpoint);p.set("key",config.token)}
 const link=location.origin+location.pathname+"?v=35#review&"+p.toString();
 try{await navigator.clipboard.writeText(link);setStatus("Coach review link copied. Share privately with the coaching staff.")}catch(e){window.prompt("Copy the coach review link:",link)}
};
el("previewFilmReport").onclick=preview;
el("finishFilmReview").onclick=()=>{
 if(!endpointOK(config.endpoint||"")||!tokenOK(config.token||"")){setStatus("Automatic Drive and email delivery needs Coach Buddy’s one-time setup. You can still preview and save a PDF below.");return}
 const r=buildReport();if(!validate(r))return;
 saveMeta();
 const signature=JSON.stringify(r);let hash=2166136261;for(let i=0;i<signature.length;i++)hash=Math.imul(hash^signature.charCodeAt(i),16777619);
 const attemptKey="cv_review_submission_"+pairId()+"_"+(hash>>>0).toString(16)+"_"+signature.length;
 r.id=localStorage.getItem(attemptKey)||crypto.randomUUID();localStorage.setItem(attemptKey,r.id);
 const form=document.createElement("form");form.method="POST";form.action=config.endpoint;form.target="_blank";form.style.display="none";
 [["token",config.token],["payload",JSON.stringify(r)]].forEach(([name,value])=>{const input=document.createElement("input");input.type="hidden";input.name=name;input.value=value;form.appendChild(input)});
 document.body.appendChild(form);form.submit();form.remove();
 setStatus("Report submitted to Google. Check the new tab for confirmation that it was saved to Drive and emailed. Your local notes are retained.");
};
fillSetup();updateTotals();
setStatus(endpointOK(config.endpoint||"")&&tokenOK(config.token||"")?"Drive delivery is configured for this device. Click Done when your review is ready.":"PDF preview is available. Coach Buddy must connect Drive delivery once to enable automatic email.");
})();
