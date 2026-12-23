// NIST の例（"abc"）と一致することの確認
const fs=require('fs'),path=require('path');global.window=globalThis;new Function(fs.readFileSync(path.join(__dirname,'../WebResources/Hash.js'),'utf8')+';globalThis.T=MyHash')();
const E={'SHA-256':'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad','SHA-384':'cb00753f45a35e8bb5a03d699ac65007272c32ab0eded1631a8b605a43ff5bed8086072ba1e7cc2358baeca134c825a7','SHA-512':'ddaf35a193617abacc417349ae20413112e6fa4e89a97ea20a9eeee64b55d39a2192992a274fc1a836ba3c23a3feebbd454d4423643ce80e2a9ac94fa54ca49f'};
(async()=>{let ng=0;for(const [a,e] of Object.entries(E)){const r=await T.digestText(a,'abc');if(r!==e)ng++;console.log(a,r===e)}
const j=await T.digestText('SHA-256','日本語'),n=require('crypto').createHash('sha256').update('日本語').digest('hex');if(j!==n)ng++;console.log('UTF-8',j===n);console.log('NG',ng);process.exitCode=ng?1:0})()
