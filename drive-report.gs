/** Coach's Vision — owner-deployed Drive + email delivery.
 * Configure CV_RECIPIENTS in Project Settings > Script properties.
 * Run setupCoachVision once, then deploy Web app (execute as owner).
 * Never commit the generated private delivery key to GitHub.
 */
const CV_ROOT = 'Jr Indians';
const CV_ARCHIVE = '2026-2027 Game Report';
function setupCoachVision(){
  const p=PropertiesService.getScriptProperties();
  recipients_();
  let root;
  if(p.getProperty('CV_FOLDER_ID')) root=DriveApp.getFolderById(p.getProperty('CV_FOLDER_ID'));
  else {
    const folders=DriveApp.getFoldersByName(CV_ROOT);
    if(!folders.hasNext())throw new Error('The Jr Indians folder was not found. Set CV_FOLDER_ID to the existing folder ID.');
    root=folders.next();
    if(folders.hasNext())throw new Error('Multiple Jr Indians folders found. Set CV_FOLDER_ID to the correct folder ID.');
    p.setProperty('CV_FOLDER_ID',root.getId());
  }
  const archive=childFolder_(root,CV_ARCHIVE);
  p.setProperty('CV_ARCHIVE_ID',archive.getId());
  let token=p.getProperty('CV_TOKEN');
  if(!token){token=(Utilities.getUuid()+Utilities.getUuid()).replace(/-/g,'');p.setProperty('CV_TOKEN',token)}
  console.log('Archive: '+archive.getUrl());
  console.log('PRIVATE DELIVERY KEY (share only via coach invite): '+token);
  console.log('Setup complete. Deploy as a web app; execute as Me, access Anyone. No report has been emailed.');
}
function rotateCoachVisionKey(){
  const p=PropertiesService.getScriptProperties();
  p.setProperty('CV_TOKEN',(Utilities.getUuid()+Utilities.getUuid()).replace(/-/g,''));
  console.log('New private delivery key: '+p.getProperty('CV_TOKEN'));
}
function childFolder_(parent,name){
  const it=parent.getFoldersByName(name);
  if(!it.hasNext())return parent.createFolder(name);
  const found=it.next();if(it.hasNext())throw new Error('Duplicate archive folders. Ask Coach Buddy to resolve them.');return found;
}
function recipients_(){
  const list=(PropertiesService.getScriptProperties().getProperty('CV_RECIPIENTS')||'').split(',').map(s=>s.trim()).filter(Boolean);
  if(!list.length||list.length>10||list.some(s=>!(/^[^\s@,]+@[^\s@,]+\.[^\s@,]+$/).test(s)))throw new Error('Set CV_RECIPIENTS to the approved coach email addresses, comma-separated.');
  return [...new Set(list.map(s=>s.toLowerCase()))];
}
function esc_(v){return String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
function response_(title,message,file){
  return HtmlService.createHtmlOutput('<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><style>body{font:16px Arial;color:#193452;background:#f4f6fa;max-width:580px;padding:24px;margin:35px auto}main{background:white;border-radius:12px;padding:24px;border:1px solid #d9e2ec}h1{font-size:24px}p{line-height:1.5}a{color:#1c58a0}</style><main><p style="font-weight:bold;font-size:12px;letter-spacing:1.5px">COACH’S VISION</p><h1>'+esc_(title)+'</h1><p>'+esc_(message)+'</p>'+(file?'<p><a href="'+esc_(file.getUrl())+'" target="_blank" rel="noopener">Open saved PDF in Google Drive</a> (Drive access may be required).</p>':'')+'<p>You may close this tab and return to your review.</p></main>');
}
function doGet(){return response_('Film report delivery','Use the Done button on your private Coach’s Vision film review link.')}
function field_(s,limit,required){if(typeof s!=='string'||s.length>limit||(required&&!s.trim()))throw new Error('Invalid report field.');return s.trim()}
function validTime_(s){return /^(\d{1,3}:)?[0-5]?\d:[0-5]\d$/.test(s)}
function parseReport_(raw){
  if(typeof raw!=='string'||raw.length>2200000)throw new Error('Report too large.');
  const r=JSON.parse(raw);
  if(!r||!r.id||!/^[-a-f0-9]{36}$/i.test(r.id)||!Array.isArray(r.halves)||r.halves.length!==2)throw new Error('Invalid report.');
  r.coach=field_(r.coach,80,true);r.game=field_(r.game,120,true);r.date=field_(r.date,10,true);r.overview=field_(r.overview,2000,false);
  if(!/^\d{4}-\d{2}-\d{2}$/.test(r.date)||!r.halves.some(h=>(h.notes&&h.notes.length)||(h.shots&&h.shots.length))&&!r.overview)throw new Error('The report is incomplete.');
  r.halves.forEach((h,i)=>{
    h.name=i===0?'First half':'Second half';
    if(typeof h.url!=='string'||!/^https:\/\/drive\.google\.com\/file\/d\/[A-Za-z0-9_-]{10,120}\/view$/.test(h.url))throw new Error('Invalid film link.');
    if(!Array.isArray(h.notes)||!Array.isArray(h.shots)||h.notes.length>300||h.shots.length>300)throw new Error('Report exceeds the note or shot limit.');
    h.notes.forEach(n=>{n.time=field_(n.time,16,true);n.player=field_(n.player,80,false);n.type=field_(n.type,80,true);n.note=field_(n.note,2000,true);if(!validTime_(n.time))throw new Error('Invalid timestamp.');});
    h.shots.forEach(s=>{s.time=field_(s.time,16,true);s.player=field_(s.player,80,false);s.note=field_(s.note,100,false);if(!validTime_(s.time)||!['made','missed'].includes(s.result)||!['Paint','Mid-range','3-point','Free throw'].includes(s.zone)||!Number.isFinite(s.x)||!Number.isFinite(s.y)||s.x<8||s.x>492||s.y<8||s.y>462)throw new Error('Invalid shot tag.');});
    if(h.shots.length&&(!h.chart||h.chart.length>800000||!/^data:image\/png;base64,iVBORw0KGgo[A-Za-z0-9+/=]+$/.test(h.chart)))throw new Error('Invalid shot chart.');
  });
  if(r.halves[0].url===r.halves[1].url)throw new Error('Select two different film files.');
  return r;
}
function stats_(shots){
  return {made:shots.filter(s=>s.result==='made').length,attempts:shots.length,points:shots.reduce((n,s)=>n+(s.result==='made'?(s.zone==='3-point'?3:s.zone==='Free throw'?1:2):0),0)};
}
function heading_(body,text,level){
  const par=body.appendParagraph(text);par.setHeading(level===1?DocumentApp.ParagraphHeading.HEADING1:DocumentApp.ParagraphHeading.HEADING2);par.editAsText().setForegroundColor('#193e68');return par;
}
function grid_(body,rows){
  const table=body.appendTable(rows);table.setBorderColor('#d7dfea').setBorderWidth(0.6);
  for(let i=0;i<table.getNumRows();i++){
    const row=table.getRow(i);for(let j=0;j<row.getNumCells();j++){
      const c=row.getCell(j);c.editAsText().setFontSize(9);
      if(i===0){c.setBackgroundColor('#e9eff7');c.editAsText().setBold(true);}
    }
  }
}
function createPdf_(r,filename,folder){
  const doc=DocumentApp.create(filename.replace(/\.pdf$/,'')+' (temporary)');
  try{
    const b=doc.getBody();b.setMarginTop(42).setMarginBottom(42).setMarginLeft(44).setMarginRight(44);
    b.appendParagraph('COACH’S VISION  •  JR INDIANS BLUE').editAsText().setForegroundColor('#315e90').setBold(true).setFontSize(11);
    heading_(b,r.game,1);b.appendParagraph('FILM REVIEW  |  '+r.date+'  |  '+r.coach).editAsText().setFontSize(11);
    if(r.overview){heading_(b,'Game overview',2);b.appendParagraph(r.overview)}
    const all=stats_(r.halves.flatMap(h=>h.shots));
    b.appendParagraph(r.halves.reduce((n,h)=>n+h.notes.length,0)+' coaching notes  •  '+all.made+'/'+all.attempts+' tagged shots made  •  '+all.points+' tagged points').editAsText().setBold(true);
    b.appendParagraph('Manual film tags may be incomplete. These are not official box-score statistics.').editAsText().setItalic(true).setFontSize(9);
    r.halves.forEach((h,i)=>{
      if(i===1)b.appendPageBreak();
      heading_(b,h.name,1);b.appendParagraph('Open game footage in Google Drive').setLinkUrl(h.url);
      heading_(b,'Coaching notes',2);
      if(h.notes.length)grid_(b,[['Video time','Focus / player','Observation'],...h.notes.map(n=>[n.time,n.type+(n.player?' · '+n.player:''),n.note])]);
      else b.appendParagraph('No coaching notes recorded.');
      if(h.shots.length){
        const st=stats_(h.shots);heading_(b,'Shot chart',2);
        b.appendParagraph(st.made+'/'+st.attempts+' made  •  '+st.points+' tagged points');
        const data=Utilities.base64Decode(h.chart.split(',')[1]);const chart=b.appendImage(Utilities.newBlob(data,'image/png','shot-chart.png'));
        chart.setWidth(310).setHeight(291);
        b.appendParagraph('Green = made  •  Red = missed  •  Marker numbers match the shot log.').editAsText().setFontSize(9);
        grid_(b,[['#','Time','Player','Result / zone','Note'],...h.shots.map((s,j)=>[String(j+1),s.time,s.player||'—',s.result+' · '+s.zone,s.note])]);
      }else b.appendParagraph('No shot attempts tagged.');
    });
    doc.saveAndClose();
    const pdf=DriveApp.getFileById(doc.getId()).getAs(MimeType.PDF).setName(filename);
    return folder.createFile(pdf);
  }finally{try{DriveApp.getFileById(doc.getId()).setTrashed(true)}catch(ignore){}}
}
function safeName_(s){return s.replace(/[\\\/:*?"<>|\r\n]/g,' ').replace(/\s+/g,' ').trim().slice(0,130)}
function doPost(e){
  const props=PropertiesService.getScriptProperties();
  const token=props.getProperty('CV_TOKEN');
  if(!token||!e||!e.parameter||e.parameter.token!==token)return response_('Delivery not authorized','Ask Coach Buddy for the private review link.');
  let report;
  try{report=parseReport_(e.parameter.payload)}catch(err){return response_('Report not submitted','The report is incomplete or too large. Return to Coach’s Vision and review the fields.')}
  const lock=LockService.getScriptLock();
  if(!lock.tryLock(15000))return response_('Please retry','Another report is being processed. Your notes remain saved.');
  let saved=null;
  try{
    const recipients=recipients_();
    const archive=DriveApp.getFolderById(props.getProperty('CV_ARCHIVE_ID'));
    const folder=childFolder_(archive,safeName_(report.date+' · '+report.game));
    const name=safeName_('Film Review · '+report.coach).slice(0,88)+' · '+report.id+'.pdf';
    const found=folder.getFilesByName(name);
    if(found.hasNext()){
      saved=found.next();
      if(saved.getDescription()==='CV_SENT')return response_('Already sent','This report was previously saved and emailed to the coaching staff.',saved);
      if(saved.getDescription()==='CV_SENDING')return response_('Report saved; email status needs checking','Coach Buddy should check Gmail Sent before attempting another send.',saved);
    }
    const day=Utilities.formatDate(new Date(),'America/Chicago','yyyy-MM-dd');
    const quotaKey='CV_DELIVERY_DAY',countKey='CV_DELIVERY_COUNT';
    const count=props.getProperty(quotaKey)===day?Number(props.getProperty(countKey)||0):0;
    if(count>=20)return response_('Daily delivery limit reached','Please use the PDF preview or contact Coach Buddy.');
    if(!saved){saved=createPdf_(report,name,folder);saved.setDescription('CV_SAVED')}
    if(MailApp.getRemainingDailyQuota()<recipients.length)return response_('PDF saved; email not sent','Google’s daily email quota has been reached. Coach Buddy can retrieve the PDF from Drive.',saved);
    props.setProperties({[quotaKey]:day,[countKey]:String(count+1)});
    const subject='Coach’s Vision | Film review | '+report.game+' | '+report.coach;
    const body='Coaches,\n\n'+report.coach+' completed a film review for '+report.game+' ('+report.date+'). The attached PDF contains coaching notes, video timestamps, player tags and any logged shot charts for both halves.\n\nFirst half: '+report.halves[0].url+'\nSecond half: '+report.halves[1].url+'\n\nThe report is also archived in Jr Indians / 2026-2027 Game Report.\n\nCoach’s Vision';
    saved.setDescription('CV_SENDING');
    MailApp.sendEmail({to:recipients.join(','),subject,body,attachments:[saved.getBlob().setName(name)],name:'Coach’s Vision'});
    saved.setDescription('CV_SENT');
    return response_('Report saved and emailed','Your final PDF is in Jr Indians / 2026-2027 Game Report and has been emailed to all configured coaches.',saved);
  }catch(err){
    console.error('Coach Vision report delivery failed: '+String(err.message||err));
    return response_(saved?'PDF saved; delivery not confirmed':'Report could not be saved',saved?'Coach Buddy should check Gmail Sent and the archived PDF. Your local notes have been retained.':'Ask Coach Buddy to verify the Drive setup and permissions. Your local notes have been retained.',saved);
  }finally{lock.releaseLock()}
}
