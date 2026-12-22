const {readFileSync}=require('fs'),vm=require('vm'),assert=require('assert/strict');
const s=readFileSync('film-assist-v1.js','utf8');
const fragment=(a,b)=>s.slice(s.indexOf(a),s.indexOf(b,s.indexOf(a)));
const ctx=vm.createContext({text:(v,n)=>String(v??'').slice(0,n),cvTimeString:t=>String(t),regionFor:x=>x.region||'',validateStatCandidates:(p)=>p.stats||[]});
vm.runInContext(fragment('const analysisSettings=','function readScanFrame')+fragment('const localSchema=','async function localProcess')+`
globalThis.focus=analysisSettings('shots');globalThis.full=analysisSettings('full');
globalThis.schema=shotSchema;
globalThis.noShot=localValidate({events:[],observation:'no clear attempt'},[{at:3}],'f',true,1);
globalThis.shot=localValidate({events:[{frame:2,jersey:'7',result:'made',points:2,region:'paint-left',period:1,evidence:'ball through rim'}],observation:'shot seen'},[{at:3},{at:4}],'f',true,1);
globalThis.bad=localValidate({events:[{frame:9,result:'made',evidence:'invalid'}],observation:'shot seen'},[{at:3}],'f',true,1);
`,ctx);
assert(ctx.focus.batch<ctx.full.batch);assert(ctx.focus.width<ctx.full.width);assert(ctx.focus.numPredict<ctx.full.numPredict);assert(ctx.focus.step<ctx.full.step);
assert.equal(ctx.schema.properties.stats,undefined);assert.equal(ctx.schema.properties.events.items.properties.clock,undefined);
assert.equal(ctx.noShot.events.length,0);assert.equal(ctx.noShot.observation,'no clear attempt');assert.equal(ctx.shot.events[0].result,'made');assert.equal(ctx.shot.events[0].time,'4');assert.equal(ctx.bad.events.length,0);
assert(s.includes('focus?shotSchema:localSchema'));
console.log('PASS: shot-first sampling settings, compact schema, empty results, made-shot validation and invalid-frame rejection.');
