// V14: accepted lessons are keyed only by explicit workshop model codes.
// Similar order history never establishes model identity or current readiness.
async function modelLibrary(db,owner){
 const rows=await db.prepare("SELECT id,revision,code,model_code AS model,lesson,learned_at AS learnedAt FROM meetings WHERE owner=? AND stage='accepted' AND model_code<>'' AND lesson IS NOT NULL AND retired_at IS NULL ORDER BY learned_at DESC,id LIMIT 500").bind(owner).all();
 const manual=(await wsEntries(db,owner,'lesson')).filter(r=>r.state==='approved').map(r=>({id:r.id,revision:r.revision,model:r.body.model,code:r.body.category,lesson:r.body.lesson,learnedAt:r.at,manual:true}));
 return [...(rows.results||[]),...manual].sort((a,b)=>b.learnedAt.localeCompare(a.learnedAt)||a.id.localeCompare(b.id));
}
function modelFacts(c,m,o){
 if(!o)return null;
 const lessons=c.library.filter(x=>x.model===m.model_code&&x.id!==m.id).slice(0,5);
 return {...o,facts:{...o.facts,V14:{model:m.model_code||null,lessons,similar:o.similar??null,referenceOnly:true}}};
}
async function modelHistory(db,owner,s,day){
 const data=await db.prepare("SELECT order_code AS code,json_extract(payload_json,'$.erp.product') AS product,SUM(qty) AS qty,SUM(minutes) AS mins,COUNT(*) AS n FROM hr_records WHERE owner=? AND day BETWEEN ? AND ? AND kind='labor' AND state='approved' AND stage='sewing' AND qty>0 GROUP BY order_code,product ORDER BY order_code").bind(owner,dpAdd(day,-27),day).all();
 const rows=opGroupBy(data.results||[],r=>r.code);
 const unique=opGroupBy(s.orders,o=>o.code),groups=new Map();
 const key=o=>JSON.stringify([dpKey(o.product),dpKey(o.material)]);
 for(const o of s.orders){
  if(!o.closed||!dpKey(o.product)||!dpKey(o.material)||unique.get(o.code)?.length!==1)continue;
  const k=key(o),g=groups.get(k)||{closed:0,qty:0,mins:0,n:0,codes:[]};
  g.closed++;if(g.codes.length<4)g.codes.push(o.code);
  for(const r of rows.get(o.code)||[])if(dpKey(r.product)===dpKey(o.product)){g.qty+=r.qty;g.mins+=r.mins;g.n+=r.n}
  groups.set(k,g);
 }
 return o=>{
  const g=o&&groups.get(key(o));
  return g?{closed:g.closed,codes:g.codes,measuredRecords28d:g.n,unitsPerLaborHour28d:g.mins?Math.round(g.qty*6000/g.mins)/100:null,match:'product_material_only'}:null;
 };
}
