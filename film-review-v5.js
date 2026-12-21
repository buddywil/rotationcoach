/* Coach's Vision: final film report, scoped to one or two selected Drive files. */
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
function pairOK(a,b){return !!driveFileId(a)&&(!String(b||"").trim()||(!!driveFileId(b)&&driveFileId(a)!==driveFileId(b)))}
function filmUrl(value){return normalizedDriveUrl(value,"view")}
function updateHalfButtons(){
 const two=!!reviewFilms.second;
 el("firstHalfFilm").textContent=two?"▶ FIRST HALF":"▶ GAME FILM";
 ["secondHalfFilm","copySecondReview"].forEach(id=>{const b=el(id);b.hidden=!two;b.style.display=two?"":"none"});
 el("copyFirstReview").textContent=two?"COPY FIRST HALF LINK":"COPY GAME FILM LINK";
 el("firstHalfFilm").parentElement.style.gridTemplateColumns=two?"1fr 1fr":"1fr";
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
 return [reviewFilms.first,reviewFilms.second].filter(Boolean).map(f=>{
  const id=driveFileId(f.url);
  return {name:f.name,url:filmUrl(f.url),notes:ordered(readClipNotes().filter(n=>n.fileKey===id)).map(n=>({time:max(n.time,16),type:max(n.type,80),player:max(n.player,80),note:max(n.note,2000)})),shots:ordered(readShots().filter(n=>n.fileKey===id)).map(n=>({time:max(n.time,16),player:max(n.player,80),note:max(n.note,100),zone:max(n.zone,40),result:n.result==="made"?"made":"missed",x:Math.min(492,Math.max(8,Number(n.x)||250)),y:Math.min(462,Math.max(8,Number(n.y)||205))}))};
 });
}
function totals(s){return {attempts:s.length,made:s.filter(x=>x.result==="made").length,points:s.reduce((a,x)=>a+(x.result==="made"?(x.zone==="Free throw"?1:x.zone==="3-point"?3:2):0),0)}}
function setStatus(msg){el("reportStatus").textContent=msg}
function updateTotals(){
 const halves=getHalves();el("reportTotals").textContent=halves.map(h=>h.name+": "+h.notes.length+" notes · "+h.shots.length+" shots").join("  |  ");
}
const oldNotes=renderClipNotes,oldShots=renderShots;
renderClipNotes=function(){oldNotes();updateTotals();window.cvRefreshMarkers?.()};
renderShots=function(){oldShots();updateTotals();window.cvRefreshMarkers?.()};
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
 const a=el("setupFilmFirst").value.trim(),b=el("setupFilmSecond").value.trim(),p1=el("setupProxyFirst").value.trim(),p2=el("setupProxySecond").value.trim(),endpoint=el("reportEndpoint").value.trim(),token=el("reportInviteKey").value.trim();
 if(!pairOK(a,b)){setStatus("Enter one valid Google Drive video link, and a different second link if needed.");return false}
 if(!proxyOK(a,b,p1,p2)){setStatus("Enter valid playback-copy links matching the original game or half.");return false}
 if((endpoint||token)&&(!endpointOK(endpoint)||!tokenOK(token))){setStatus("Enter the deployed Apps Script /exec URL and the private delivery key, or leave both blank.");return false}
 const previous=pairId(), oldTitle=el("reviewGameTitle").value,oldDate=el("reviewGameDate").value;
 config={first:filmUrl(a),second:b?filmUrl(b):"",proxy1:p1?filmUrl(p1):"",proxy2:p2?filmUrl(p2):"",endpoint,token,recipients:emailList(el("reportRecipients").value).join(",")};localStorage.setItem(key,JSON.stringify(config));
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
  const body="Coaches,\n\nAttached is my Coach's Vision game film review for "+r.game+" on "+r.date+". It includes coaching notes, video timestamps, and any tagged shot charts.\n\nPlease attach the downloaded file before sending:\n"+readyFile.name+"\n\n"+r.coach;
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
 for(let i=0;i<r.halves.length;i++){
  const h=r.halves[i];if(i>0)page();heading(h.name);write(h.url,8,false,"#234f7e",9);
  write("COACHING NOTES",11,true,"#193e68",5);
  if(!h.notes.length)write("No coaching notes recorded.",10,false,"#56667a");
  for(const n of h.notes){
   ensure(28);write(n.time+"  •  "+n.type+(n.player?"  •  "+n.player:""),11,true,"#234f7e",3);
   write(n.note,11,false,"#182638",9);
  }
  if(h.shots.length){
   const st=totals(h.shots),img=await loadChart(h.chart),iw=330,ih=iw*img.height/img.width;
   ensure(ih+52);write("SHOT CHART  |  "+st.made+"/"+st.attempts+" made  |  "+st.points+" tagged points",12,true,"#193e68",4);
   ctx.drawImage(img,margin,y,iw,ih);y+=ih+6;write("Green = made. Red = missed. Numbers match the shot log.",10,false,"#56667a",9);
   for(let j=0;j<h.shots.length;j++){const s=h.shots[j];ensure(27);write("#"+(j+1)+"  •  "+s.time+"  •  "+(s.player||"Not identified")+"  •  "+s.result.toUpperCase()+"  •  "+s.zone,10,true,s.result==="made"?"#14744e":"#b52b37",2);if(s.note)write(s.note,10,false,"#182638",5);}
  }else write("No shot attempts tagged.",10,false,"#56667a");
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
 if(!reviewFilms.second||!endpointOK(config.endpoint||"")||!tokenOK(config.token||"")){fallbackFinish();return}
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
function makeInvite(a,b,title,date,recipients,which="",p1="",p2=""){
 const p=new URLSearchParams({film1:a,game:title,date});
 if(b)p.set("film2",b);if(p1)p.set("proxy1",p1);if(b&&p2)p.set("proxy2",p2);
 if(b&&endpointOK(config.endpoint||"")&&tokenOK(config.token||"")){p.set("delivery",config.endpoint);p.set("key",config.token)}
 if(recipients)p.set("emails",recipients);
 if(which)p.set("half",which);
 return location.origin+location.pathname+"?v=39#review&"+p.toString();
}
const dialog=el("cvNewGameDialog"),newLink=el("cvNewGameLink"),newStatus=el("cvNewGameStatus"),newOpen=el("cvOpenNewReview");
function openNewGame(){
 el("cvNewGameTitle").value=params.get("new")==="1"?max(params.get("game"),120):"";
 el("cvNewGameDate").value=params.get("new")==="1"&&/^\d{4}-\d{2}-\d{2}$/.test(params.get("date")||"")?params.get("date"):localDateKey();
 el("cvNewGameFirst").value=params.get("new")==="1"&&driveFileId(params.get("original"))?filmUrl(params.get("original")):"";el("cvNewGameSecond").value="";el("cvNewProxyFirst").value="";el("cvNewProxySecond").value="";
 el("cvNewGameRecipients").value=config.recipients||"";
 newLink.value="";newLink.hidden=true;newOpen.disabled=true;newStatus.textContent="";
 dialog.showModal();
}
function draftInvite(){
 const title=el("cvNewGameTitle").value.trim(),date=el("cvNewGameDate").value,a=el("cvNewGameFirst").value.trim(),b=el("cvNewGameSecond").value.trim(),p1=el("cvNewProxyFirst").value.trim(),p2=el("cvNewProxySecond").value.trim(),recipients=emailList(el("cvNewGameRecipients").value).join(",");
 if(!title||!/^\d{4}-\d{2}-\d{2}$/.test(date)){newStatus.textContent="Enter the game name and date.";return ""}
 if(!pairOK(a,b)){newStatus.textContent="Paste a Google Drive video file link (not a folder). A second, different video is optional.";return ""}
 if(!proxyOK(a,b,p1,p2)){newStatus.textContent="Paste a valid Drive viewing copy for the matching original footage.";return ""}
 config.recipients=recipients;try{localStorage.setItem(key,JSON.stringify(config))}catch(e){}
 const link=makeInvite(filmUrl(a),b?filmUrl(b):"",title,date,recipients,"",p1?filmUrl(p1):"",p2?filmUrl(p2):"");
 newLink.value=link;newLink.hidden=false;newOpen.disabled=false;return link;
}
el("cvNewGame").onclick=openNewGame;
el("cvCloseNewGame").onclick=()=>dialog.close();
["cvNewGameTitle","cvNewGameDate","cvNewGameFirst","cvNewGameSecond","cvNewProxyFirst","cvNewProxySecond","cvNewGameRecipients"].forEach(id=>el(id).addEventListener("input",()=>{newLink.value="";newLink.hidden=true;newOpen.disabled=true;newStatus.textContent=""}));
el("cvCopyNewReview").onclick=async()=>{
 const link=draftInvite();if(!link)return;
 try{await navigator.clipboard.writeText(link);newStatus.textContent="Coach link copied! Share it privately. The selected film loads when they open it."}
 catch(e){newLink.focus();newLink.select();newStatus.textContent="Select and copy the link below."}
};
newOpen.onclick=()=>{const link=newLink.value;if(link){location.href=link;location.reload()}};
fillSetup();updateHalfButtons();updateTotals();
function updateFilmHeading(){el("reviewFilmHeading").textContent=el("reviewGameTitle").value.trim()||"Game review"}
el("reviewGameTitle").addEventListener("input",updateFilmHeading);updateFilmHeading();
chooseReviewFilm(params.get("half")==="second"&&reviewFilms.second?"second":"first",false);window.cvReviewActivate?.();
if(params.get("new")==="1")openNewGame();
setStatus(endpointOK(config.endpoint||"")&&tokenOK(config.token||"")?"Drive delivery is configured for this device. Click Done when your review is ready.":"Click Done to download the full PDF and open the email draft. Automatic sending requires the separate Drive delivery authorization.");
})();
