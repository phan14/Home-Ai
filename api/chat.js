// Vercel-only, stateless general advice. Never forward user credentials or Office records.
import {guides,privateOnly} from '../vercel-ui/advice.js';

const model='nvidia/nemotron-3.5-lightning-free';
const gateway='https://ai-gateway.vercel.sh/v1';
const json=(data,status=200)=>Response.json(data,{status,headers:{'cache-control':'private, no-store','x-content-type-options':'nosniff'}});
const fail=(error,status=400)=>json({error},status);
const limits=new Map();
let inflight=0;
function limit(key,now){
 for(const [ip,bucket] of limits)if(now-bucket.start>=60000)limits.delete(ip);
 if(limits.size>=1000||inflight>=8)return false;
 const entry=limits.get(key)||{count:0,start:now};
 limits.set(key,entry);
 return ++entry.count<=10;
}
function valid(messages){
 return Array.isArray(messages)&&messages.length%2===1&&messages.length<=7&&messages.every((m,i)=>
  m?.role===(i%2?'assistant':'user')&&typeof m.content==='string'&&m.content.trim().length>0&&m.content.length<=(i%2?1500:750)&&!privateOnly(m.content));
}
async function freePricing(){
 // Fail closed on model removal, a pricing change, or an unavailable catalog.
 const r=await fetch(gateway+'/models',{signal:AbortSignal.timeout(5500),redirect:'error'});
 if(!r.ok)return false;
 const catalog=await r.json();
 const item=catalog.data?.find(x=>x.id===model);
 const price=item?.pricing;
 const zero=x=>x===0||typeof x==='string'&&/^0(?:\.0+)?$/.test(x);
 return !!price&&zero(price.input)&&zero(price.output)&&Object.values(price).every(x=>x==null||zero(x));
}
function sameSite(req){
 const origin=req.headers.get('origin');
 const host=new URL(req.url).host;
 return origin==='https://'+host&&['home-ai-kappa-dun.vercel.app',process.env.VERCEL_URL,process.env.VERCEL_PROJECT_PRODUCTION_URL].includes(host)&&
   (!req.headers.has('sec-fetch-site')||req.headers.get('sec-fetch-site')==='same-origin');
}
export default {
 async fetch(req){
  if(req.method!=='POST')return fail('method',405);
  if(!sameSite(req))return fail('origin',403);
  if(req.headers.get('content-type')?.split(';')[0]!=='application/json')return fail('format',415);
  if(Number(req.headers.get('content-length'))>24576)return fail('limit',413);
  let data;
  try{
   const raw=await req.text();
   if(raw.length>18000)return fail('limit',413);
   data=JSON.parse(raw);
  }catch{return fail('format')}
  if(data?.consent!==true||typeof data.agent!=='string'||!Object.hasOwn(guides,data.agent))return fail('request');
  if(!valid(data.messages))return fail('protected');
  const oidc=req.headers.get('x-vercel-oidc-token');
  if(!oidc||process.env.VERCEL!=='1')return fail('identity',503);
  if(!limit(req.headers.get('x-vercel-forwarded-for')?.split(',')[0]||'shared',Date.now()))return fail('busy',429);
  inflight++;
  try{
   if(!await freePricing().catch(()=>false))return fail('pricing',503);
   const prompt='Bạn là trợ lý tư vấn về '+guides[data.agent][0]+' tại xưởng may Arden. Trả lời bằng tiếng Việt, xưng em, gọi người dùng là anh. Trả lời thẳng vào câu hỏi, ngắn gọn, diễn đạt tự nhiên, tối đa 140 từ, văn bản thuần. Chỉ tư vấn trong phạm vi xưởng may, không có công cụ hay truy cập hệ thống, không tự nhận là người thật. Không được tuyên bố đã xem dữ liệu, gửi tin, đặt đơn, duyệt việc hay đã thực hiện thay đổi. Không hỏi tên, mã đơn hay thông tin riêng tư. Nếu cần dữ liệu thực tế, hướng dẫn mở Office riêng. Không bịa con số về xưởng, không cam kết giá, tiến độ hay thanh toán. Khi soạn mẫu, ghi rõ là bản nháp.';
   const r=await fetch(gateway+'/chat/completions',{
    method:'POST',redirect:'error',signal:AbortSignal.timeout(27500),
    headers:{'content-type':'application/json',authorization:'Bearer '+oidc},
    body:JSON.stringify({model,max_tokens:1200,stream:false,messages:[{role:'system',content:prompt},...data.messages.map(({role,content})=>({role,content}))]})
   });
   const body=await r.json().catch(()=>null);
   if(!r.ok){
    const detail=body?.error?.code||body?.error?.type;
    if(detail==='customer_verification_required')return fail('verification',503);
    if(r.status===402)return fail('quota',503);
    if(r.status===429)return fail('busy',429);
    if([401,403].includes(r.status))return fail('authorization',503);
    return fail('provider',503);
   }
   const choice=body?.choices?.[0],value=choice?.message?.content;
   if(typeof value!=='string'||!value.trim()||/<\/?think\b/i.test(value)||choice.finish_reason!=='stop')return fail('incomplete',503);
   return json({reply:value.trim(),model});
  }catch{return fail('timeout',503)}
  finally{inflight--}
 }
};
