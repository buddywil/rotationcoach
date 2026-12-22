const fs=require('fs'),vm=require('vm'),assert=require('assert/strict');
const a=fs.readFileSync('film-assist-v1.js','utf8'),r=fs.readFileSync('film-review-v10.js','utf8');
function part(s,a,b){return s.slice(s.indexOf(a),s.indexOf(b,s.indexOf(a)))}
const c=vm.createContext({uid:()=>Math.random().toString(),text:(v,n)=>String(v??'').slice(0,n),cvTimeString:n=>'00:'+String(n).padStart(2,'0'),secs:t=>t.split(':').reduce((a,b)=>a*60+Number(b),0),rosterPlayer:n=>n==='7'?{number:'7',name:'A'}:null,roster:[{number:'7',name:'A'}],statTypes:{STL:'Steal',DRB:'Defensive rebound'},filmDisplayCols:['PTS','REB','STL'],statCell:v=>String(v??'—')});
vm.runInContext(part(a,'const assistStatTypes=','$('+"'cvLivePlayerPanel'"+').insertAdjacentHTML')+part(r,'function ownStatCSV','function setupStats')+`
const q=validateStatCandidates({stats:[{frame:1,type:'REB',jersey:'',certainty:'possible',evidence:'contested rebound'},{frame:2,type:'STL',jersey:'7',certainty:'clear',evidence:'blue player gains ball'},{frame:2,type:'POSSESSION',jersey:'99',certainty:'clear',evidence:'possession change'},{frame:99,type:'STL',evidence:'invalid'}]},[{at:8},{at:10}],'film',true);
globalThis.q=q;globalThis.csv=ownStatCSV([{name:'A',number:'7',PTS:2,REB:3,STL:1}],['Test','2026-12-20']);
globalThis.log=ownStatEventRows([{fileKey:'film',time:'00:08',player:'A',result:'made',zone:'Paint'}],[{fileKey:'film',time:'00:10',player:'A',type:'STL'}],[{filmId:'film',time:'00:12',jersey:'',type:'Possible rebound',result:'needs review',note:'unclear'}],['Test','2026-12-20'],['film']);
globalThis.encoded=csvDocument([['=bad','safe']]);
`,c);
assert.equal(c.q.length,3);assert.equal(c.q[0].time,'00:08');assert.equal(c.q[0].certainty,'possible');assert.equal(c.q[1].certainty,'clear');assert.equal(c.q[2].certainty,'possible');assert.equal(c.q[2].jersey,'');assert(!c.csv[0].includes('GameChanger'));assert.equal(c.log[1][8],'verified');assert.equal(c.log[3][8],'review needed');assert.equal(c.log[3][3],'00:12');assert(c.encoded.includes("'=bad"));
assert(a.includes('reviewSchema'));assert(a.includes('r.mode===\'review\''));assert(a.includes('!Object.hasOwn(assistStatTypes,type.value)'));
console.log('PASS: uncertain stat timestamps, player/type review, independent box score and timestamped review export separation.');
