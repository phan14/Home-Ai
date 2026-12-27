// Keep local connection identifiers out of Git and offline tests.
// Never place access tokens or passwords in either configuration file.
import {readFile} from 'node:fs/promises';
const json=async file=>JSON.parse(await readFile(file,'utf8'));
const sample=await json('config.example.json');
const values=new Map();
if(process.argv.includes('--private')){
 const config=await json('config.local.json');
 for(const [key,marker] of Object.entries(sample)){
  const v=config[key];
  const rule=key==='GMAIL_ADDRESS'?/^[a-z0-9_.+-]+@[a-z0-9.-]+\.[a-z]{2,}$/ : /^[A-Za-z0-9_-]+$/;
  if(typeof v!=='string'||v===marker||v.includes('SAMPLE_')||v.length>255||!rule.test(v))
   throw Error('Thiếu hoặc sai cấu hình '+key+' trong config.local.json');
  values.set(marker,v);
 }
}
export async function source(path){
 let text=await readFile(path,'utf8');
 for(const [marker,value] of values)text=text.replaceAll(marker,value);
 return text;
}
