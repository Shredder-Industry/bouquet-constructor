// Layout time vs stem count. Run from the repo root: node tools/spiral-checks/perf.js app|spiral 51,101,201
const path=require('path');const repo=process.cwd();const g=globalThis;
Object.assign(g, require(path.join(repo,'js/head-shapes-data.js')), require(path.join(repo,'js/head-shape.js')), require(path.join(repo,'js/stage-size.js')), require(path.join(repo,'js/head-pose.js')));
g.location={search:process.argv[2]==='spiral'?'?spiral=1':''};g.window=g;
require(path.join(repo,'js/spiral-spike.js'));
const dp=require(path.join(repo,'js/dome-pack.js'));g.domePackHeads=dp.domePackHeads;g.spiralSpikePatch();
const {LIBRARY}=require(path.join(repo,'js/library.js'));const {SHOP}=require(path.join(repo,'js/shop.js'));const {applyShop}=require(path.join(repo,'js/catalog.js'));const {domeHeadSize}=require(path.join(repo,'js/dome.js'));
const kinds=applyShop(LIBRARY,SHOP).kinds;
for (const n of (process.argv[3]||'51,101,201').split(',').map(Number)) {
  const st=Array.from({length:n},(_,i)=>({id:i+1,kind:i%2?'rose_cream':'rose_red',rot:0,manual:false}));
  const size=k=>domeHeadSize(k)*.75;
  let t=Date.now();
  const packed=dp.domePack(st,kinds,{headSize:size,scaleOf:s=>g.headPoseScale(s.id)}).stems;
  const tp=Date.now()-t;
  const R=dp.domePackRadius(packed,kinds,k=>domeHeadSize(k),s=>g.headPoseScale(s.id));
  t=Date.now();
  const heads=g.headPoseApply(g.domePackHeads(packed,kinds,R,size,s=>g.headPoseScale(s.id)),1);
  console.log(`${process.argv[2]||'app'} n ${n}: domePack ${tp} ms, heads ${Date.now()-t} ms, R ${R.toFixed(0)}`);
}
