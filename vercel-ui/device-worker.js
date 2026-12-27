// Runs only after the user chooses the optional local engine.
// Model and runtime are public files. Prompts stay inside this worker.
let generator,step='module';
async function setup(){
 const {pipeline,env}=await import('https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.8.1/dist/transformers.min.js');
 env.allowLocalModels=false;
 env.backends.onnx.wasm.numThreads=1;
 env.backends.onnx.wasm.wasmPaths='https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.8.1/dist/';
 step='model';
 let pct=-1;
 generator=await pipeline('text-generation','onnx-community/Qwen3-0.6B-ONNX',{
  dtype:'q8',device:'wasm',
  progress_callback(e){
   if(e.status==='progress'&&e.file?.endsWith('.onnx')&&e.total>0){
    const n=Math.floor(e.loaded*100/e.total);
    if(n!==pct){pct=n;postMessage({progress:n})}
   }
  }
 });
}
self.onmessage=async({data})=>{
 try{
  if(!generator)await setup();
  step='reply';
  postMessage({ready:true});
  const prompt=generator.tokenizer.apply_chat_template(data.messages.map(m=>({...m,content:m.content.replaceAll('<|','‹|').replaceAll('|>','|›')})),{tokenize:false,add_generation_prompt:true,enable_thinking:false});
  const result=await generator(prompt,{
   max_new_tokens:160,do_sample:false,repetition_penalty:1.12,return_full_text:false
  });
  const txt=result?.[0]?.generated_text;
  const out=typeof txt==='string'?txt.replace(/^[\s\S]*?<\/think>/,'').replace(/<think>[\s\S]*/,''):'';
  if(typeof out!=='string'||!out.trim())throw Error();
  postMessage({text:out.trim()});
 }catch(e){
  postMessage({error:step});
 }
};
