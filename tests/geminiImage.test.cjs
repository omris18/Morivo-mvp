const assert=require('node:assert/strict');
const {geminiImage,imageMime}=require('../functions/geminiImage');
const ok=(b64,mimeType='image/png')=>({ok:true,status:200,json:async()=>({candidates:[{content:{parts:[{text:'here you go'},{inlineData:{mimeType,data:b64}}]}}]})});
const fail=(status,text='nope')=>({ok:false,status,text:async()=>text});
(async()=>{
 // First model retired (404), second rejects the aspect ratio (400) then succeeds without it.
 const seen=[];
 const fetchImpl=async(url,init)=>{const model=url.split('/models/')[1].split(':')[0];const body=JSON.parse(init.body);seen.push(`${model}:${body.generationConfig.imageConfig?'ratio':'plain'}`);
  assert.equal(init.headers['x-goog-api-key'],'k');assert.ok(!url.includes('key='),'the key is sent in a header, not the URL');
  if(model==='m1')return fail(404);if(body.generationConfig.imageConfig)return fail(400,'imageConfig not supported');return ok('aW1n','image/jpeg')};
 const r=await geminiImage({apiKey:'k',prompt:'p',aspectRatio:'3:2',fetchImpl,models:['m1','m2']});
 assert.deepEqual(seen,['m1:ratio','m2:ratio','m2:plain']);assert.equal(r.b64,'aW1n');assert.equal(r.mimeType,'image/jpeg');assert.equal(r.model,'m2');
 // Photo editing sends the uploaded image with its real type.
 const png=Buffer.from([0x89,0x50,0x4e,0x47,1,2,3,4]);let sentParts;
 await geminiImage({apiKey:'k',prompt:'cartoon',image:png,fetchImpl:async(u,i)=>{sentParts=JSON.parse(i.body).contents[0].parts;return ok('eA==')},models:['m']});
 assert.equal(sentParts[1].inlineData.mimeType,'image/png');assert.equal(sentParts[1].inlineData.data,png.toString('base64'));
 assert.equal(imageMime(Buffer.from([0xff,0xd8,0xff,0])),'image/jpeg');
 // A text-only answer or every model failing gives one clear error listing each model.
 await assert.rejects(geminiImage({apiKey:'k',prompt:'p',fetchImpl:async()=>({ok:true,status:200,json:async()=>({candidates:[{finishReason:'SAFETY',content:{parts:[{text:'no'}]}}]})}),models:['a']}),/a: no image in the answer \(SAFETY\)/);
 await assert.rejects(geminiImage({apiKey:'k',prompt:'p',fetchImpl:async()=>fail(503),models:['a','b']}),/a: HTTP 503.*b: HTTP 503/);
 await assert.rejects(geminiImage({apiKey:'',prompt:'p'}),/key missing/);
 console.log('geminiImage: model fallback, aspect-ratio retry, photo editing input, clear errors');
})().catch(e=>{console.error(e);process.exit(1)});
