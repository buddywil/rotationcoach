const fs=require('fs'),vm=require('vm'),assert=require('node:assert/strict');
const a=fs.readFileSync('film-assist-v1.js','utf8'),r=fs.readFileSync('film-review-v10.js','utf8'),i=fs.readFileSync('index.html','utf8');
const block=(s,start,end)=>s.slice(s.indexOf(start),s.indexOf(end,s.indexOf(start)));
const c={console,roster:[{number:'7',name:'A'}],crypto:require('crypto').webcrypto,window:{},document:{},events:[{fileKey:'f',player:'A',type:'ORB',time:'00:03'}],updates:0};
vm.createContext(c);
vm.runInContext(`
const text=(v,n=100)=>String(v??'').trim().slice(0,n), uid=()=>crypto.randomUUID(), rosterPlayer=n=>roster.find(p=>String(p.number)===String(n)), secs=t=>t.split(':').reduce((a,b)=>a*60+Number(b),0);
const cvTimeString=sec=>String(Math.floor(sec/60)).padStart(2,'0')+':'+String(Math.floor(sec)%60).padStart(2,'0');
const statTypes={ORB:'ORB',DRB:'DRB',AST:'AST',STL:'STL',BLK:'BLK',TO:'TO',PF:'PF'};
const validTime=v=>/^\\d{2}:\\d{2}$/.test(v),activeIds=()=>['f'],statRead=()=>events,statWrite=e=>events=e,cvSeconds=secs,updateTotals=()=>updates++;
`+block(a,'const assistStatTypes=','$(\'cvLivePlayerPanel\').insertAdjacentHTML')+block(r,'window.cvConfirmFilmStat=','function parseCSV'),c);
vm.runInContext(`
const d={events:[{old:true}],hints:{7:'blue sleeve'},scores:{1:{our:2}}};
const candidates=validateStatCandidates({stats:[{frame:1,jersey:'7',type:'AST',evidence:'pass then basket'},{frame:2,jersey:'99',type:'STL',evidence:'steal'},{frame:9,jersey:'7',type:'TO',evidence:'invalid frame'},{frame:1,jersey:'7',type:'XYZ',evidence:'invalid type'},{frame:1,jersey:'7',type:'TO',evidence:''}]},[{at:3},{at:5}],'f',true);
globalThis.result={count:candidates.length,unknown:candidates[1].jersey,first:appendStatCandidates(d,candidates),again:appendStatCandidates(d,candidates),preserved:d.events[0].old&&d.hints[7]==='blue sleeve'&&d.scores[1].our===2,before:events.length};
result.saved=window.cvConfirmFilmStat(candidates[0]);result.retry=window.cvConfirmFilmStat(candidates[0]);result.after=events.length;result.duplicate=window.cvConfirmFilmStat({...candidates[0],id:'other',type:'ORB'});result.afterDup=events.length;
try{window.cvConfirmFilmStat(candidates[1])}catch{result.unknownRejected=true}
try{window.cvConfirmFilmStat({...candidates[0],filmId:'other'})}catch{result.otherFilmRejected=true}
`,c);
assert.deepEqual(JSON.parse(JSON.stringify(c.result)),{count:2,unknown:'',first:2,again:0,preserved:true,before:1,saved:'saved',retry:'already',after:2,duplicate:'duplicate',afterDup:2,unknownRejected:true,otherFilmRejected:true});
assert(!block(i,'function cvCapture(kind)','cvEl("jumpReviewNote")').includes('cvNative.pause()'));
assert(!block(i,'[["saveClipNote","clipTime"]]', 'const driveLoadButton').includes('cvNative.pause()'));
assert(block(r,'function logStat(type)','// AI suggestions').includes('nativeActive()&&!marked'));
assert(a.includes('hints=read().hints'));
console.log('PASS: 14 assertions: validation, dedupe, preservation, confirmation, idempotency, invalid player/film rejection, non-pausing capture and current profile reads.');
