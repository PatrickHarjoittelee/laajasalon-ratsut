import vm from 'node:vm'; import fs from 'node:fs'; import crypto from 'node:crypto'; import assert from 'node:assert/strict'; import test from 'node:test';
test('isolated Apps Script storage and mutual friend privacy', () => {
const map=new Map();
const ctx={PropertiesService:{getScriptProperties:()=>({
 getProperties:()=>Object.fromEntries(map),
 setProperty:(k,v)=>map.set(k,v),
 deleteProperty:k=>map.delete(k)
})},LockService:{getScriptLock:()=>({tryLock:()=>true,releaseLock(){}})},ContentService:{MimeType:{JSON:'json'},createTextOutput:t=>({setMimeType(){return t}})},Utilities:{DigestAlgorithm:{SHA_256:'sha256'},computeDigest:(a,b)=>crypto.createHash(a).update(b).digest(),base64EncodeWebSafe:b=>b.toString('base64url')}};
const source = fs.readFileSync(new URL('../apps-script/Code.gs', import.meta.url),'utf8');
assert.doesNotMatch(source, /SpreadsheetApp|DriveApp|UrlFetchApp|ScriptApp/);
vm.createContext(ctx);vm.runInContext(source,ctx);
const request=(action,id,secret,body={})=>JSON.parse(ctx.doPost({postData:{contents:JSON.stringify({action,id,secret,...body})}}));
const a=['lcaaa12345','lctestsecret11111111'],b=['lcbbb12345','lctestsecret22222222'];
assert.ok(JSON.parse(ctx.doGet()).ok);
assert.equal(request('sync','=malicious','aaaaaaaaaaaaaaaaa').error,'bad identity');
let A=request('sync',...a,{name:'Nopea Kettu',x:10,n:20,share:true}),B=request('sync',...b,{name:'Iloinen Pöllö',x:30,n:40,share:true});
assert.ok(A.ok&&B.ok);assert.notEqual(A.code,B.code);assert.equal(JSON.parse(map.get('p:'+a[0]))[1].slice(0,5),'hash:');assert.notEqual(JSON.parse(map.get('p:'+a[0]))[1],a[1]);
assert.deepEqual(A.friends,[]);assert.deepEqual(B.friends,[]);
assert.equal(request('sync',a[0],b[1]).error,'auth');
assert.ok(request('addFriend',...a,{code:B.code}).ok);
let out=request('sync',...a,{name:'Nopea Kettu',x:10,n:20,share:true});assert.equal(out.friends.length,0);assert.equal(out.outgoing[0].code,B.code);
out=request('sync',...b,{name:'Iloinen Pöllö',x:30,n:40,share:true});assert.equal(out.incoming[0].code,A.code);assert.equal(out.friends.length,0);
assert.ok(request('addFriend',...b,{code:A.code}).ok);
out=request('sync',...a,{name:'Nopea Kettu',x:10,n:20,share:true});assert.equal(out.friends[0].x,30);assert.equal(out.friends[0].n,40);assert.ok(!('secret' in out.friends[0]));
request('sync',...b,{name:'Iloinen Pöllö',x:30,n:40,share:false});
out=request('sync',...a,{name:'Nopea Kettu',x:10,n:20,share:true});assert.equal(out.friends[0].x,null);
assert.ok(request('removeFriend',...a,{code:B.code}).ok);assert.equal(request('sync',...a,{name:'Nopea Kettu',share:true}).friends.length,0);
assert.ok(request('deletePlayer',...a).ok);
assert.ok(request('deletePlayer',...b).ok);
assert.equal(map.size,0);
});
