const fs=require('fs'),vm=require('vm'),assert=require('assert/strict');
const s=fs.readFileSync('film-assist-v1.js','utf8');
const fragment=(a,b)=>s.slice(s.indexOf(a),s.indexOf(b,s.indexOf(a)));
const c=vm.createContext({shotHalfFor:s=>s.half,secs:t=>/^\d{2}:\d{2}$/.test(t||'')?t.split(':').reduce((a,b)=>a*60+Number(b),0):NaN,rosterPlayer:n=>n==='7'?{name:'A'}:null});
vm.runInContext(fragment('const liveRegions=','$('+"'shotCourt'"+').querySelector')+fragment('function scoringSlice','function renderCameraMap')+`
const tags=[{id:'v',fileKey:'f',time:'00:10',player:'A',half:1,result:'made',x:250,y:100}];
const e=(id,time,region,result,period=0,jersey='7',state='pending')=>({id,source:'ai',state,filmId:'f',time,region,result,period,jersey,points:2});
const events=[e('dupe','00:11','paint-center','made',1),e('b','00:22','mid-left','missed',2),e('c','00:30','paint-left','',0),e('d','00:40','','made',0),e('e','00:50','mid-left','made',0,'','rejected'),e('f','01:00','paint-center','made',0,'')];
globalThis.all=cameraMapData(tags,events,'all','',true);globalThis.first=cameraMapData(tags,events,'1','',true);globalThis.second=cameraMapData(tags,events,'2','A',true);globalThis.verifiedOnly=cameraMapData(tags,events,'all','',false);globalThis.player=cameraMapData(tags,events,'all','A',true);
`,c);
assert.equal(c.all.confirmed.length,1);assert.equal(c.all.unmatched.length,4);assert.equal(c.all.duplicateCount,1);assert.equal(c.all.approximate.length,3);assert.equal(c.all.unlocated,1);assert.equal(c.all.approximate.filter(e=>e.result==='').length,1);assert.equal(c.first.approximate.length,0);assert.equal(c.second.approximate.length,1);assert.equal(c.verifiedOnly.unmatched.length,0);assert.equal(c.player.unmatched.length,3);
console.log('PASS: camera estimates, verified separation, duplicate suppression, uncertain outcome/location, whole-game/period/player filters, toggle.');
