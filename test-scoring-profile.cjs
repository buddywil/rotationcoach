const fs=require('fs'),vm=require('vm'),assert=require('assert/strict');
const s=fs.readFileSync('film-assist-v1.js','utf8'),fragment=(a,b)=>s.slice(s.indexOf(a),s.indexOf(b,s.indexOf(a)));
const context=vm.createContext({shotHalfFor:s=>s.half});
vm.runInContext(fragment('const scoringZones=','$('+"'shotSummary'"+').insertAdjacentHTML')+fragment('function scoringSlice','let scoringRosterSignature')+`
globalThis.profile=scoringProfile([
 {zone:'Paint',result:'made'},{zone:'Paint',result:'made'},{zone:'Paint',result:'missed'},
 {zone:'3-point',result:'made'},{zone:'Free throw',result:'made'},{zone:'Mid-range',result:'missed'},
 {zone:'unknown',result:'made'},{zone:'3-point',result:''}
]);
globalThis.filtered=scoringSlice([{half:1,player:'A'},{half:2,player:'A'},{half:1,player:'B'}],'1','A');
globalThis.empty=scoringProfile([]);
globalThis.tied=scoringProfile([{zone:'Paint',result:'made'},{zone:'Mid-range',result:'made'}]);
`,context);
const {profile,filtered,empty,tied}=context;
assert.equal(profile.total,8);assert.equal(profile.rows[0].zone,'Paint');assert.equal(profile.rows[0].share,50);assert.equal(profile.rows[0].attempts,3);assert.equal(profile.rows[0].made,2);
assert.equal(profile.rows.find(r=>r.zone==='3-point').points,3);assert.equal(profile.unlocatedMakes,1);assert.equal(filtered.length,1);assert.equal(empty.total,0);assert.equal(empty.leaders.length,0);assert.equal(tied.leaders.length,2);
console.log('PASS: zone point values, shares, attempts, unknown locations, team/player and period filter, empty and tied results.');
