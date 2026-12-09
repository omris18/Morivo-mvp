const assert=require('node:assert/strict');
const {geminiImage,imageMime}=require('../functions/geminiImage');
const {vertexUrl}=require('../functions/vertexAI');
const ok=(b64,mimeType='image/png')=>({ok:true,status:200,json:async()=>({candidates:[{content:{parts:[{text:'here you go'},{inlineData:{mimeType,data:b64}}]}}]})});
const fail=(status,text='nope')=>({ok:false,status,text:async()=>text});
const tokenImpl=async()=>'tok';
(async()=>{
 // Calls go to Vertex AI (Google Cloud), signed in with the service account - never the Gemini API.
 assert.match(vertexUrl('m1'),/^https:\/\/aiplatform\.googleapis\.com\/v1\/projects\/[^/]+\/locations\/global\/publishers\/google\/models\/m1:generateContent$/);
 // First model retired (404), second rejects the aspect ratio (400) then succeeds without it.
 const seen=[];
 const fetchImpl=async(url,init)=>{const model=url.split('/models/')[1].split(':')[0];const body=JSON.parse(init.body);seen.push(`${model}:${body.generationConfig.imageConfig?'ratio':'plain'}`);
  assert.ok(url.includes('aiplatform.googleapis.com'),'Vertex AI, not generativelanguage');assert.equal(init.headers.Authorization,'Bearer tok');assert.equal(body.contents[0].role,'user');
  if(model==='m1')return fail(404);if(body.generationConfig.imageConfig)return fail(400,'imageConfig not supported');return ok('aW1n','image/jpeg')};
 const r=await geminiImage({prompt:'p',aspectRatio:'3:2',fetchImpl,tokenImpl,models:['m1','m2']});
 assert.deepEqual(seen,['m1:ratio','m2:ratio','m2:plain']);assert.equal(r.b64,'aW1n');assert.equal(r.mimeType,'image/jpeg');assert.equal(r.model,'m2');
 // Photo editing sends the uploaded image with its real type.
 const png=Buffer.from([0x89,0x50,0x4e,0x47,1,2,3,4]);let sentParts;
 await geminiImage({prompt:'cartoon',image:png,tokenImpl,fetchImpl:async(u,i)=>{sentParts=JSON.parse(i.body).contents[0].parts;return ok('eA==')},models:['m']});
 assert.equal(sentParts[1].inlineData.mimeType,'image/png');assert.equal(sentParts[1].inlineData.data,png.toString('base64'));
 assert.equal(imageMime(Buffer.from([0xff,0xd8,0xff,0])),'image/jpeg');
 // A text-only answer, every model failing, or no sign-in gives one clear error listing each model.
 await assert.rejects(geminiImage({prompt:'p',tokenImpl,fetchImpl:async()=>({ok:true,status:200,json:async()=>({candidates:[{finishReason:'SAFETY',content:{parts:[{text:'no'}]}}]})}),models:['a']}),/a: no image in the answer \(SAFETY\)/);
 await assert.rejects(geminiImage({prompt:'p',tokenImpl,fetchImpl:async()=>fail(503),models:['a','b']}),/a: HTTP 503.*b: HTTP 503/);
 await assert.rejects(geminiImage({prompt:'p',tokenImpl:async()=>{throw new Error('Vertex AI sign-in failed (HTTP 403)')},models:['a']}),/sign-in failed/);
 // If Vertex AI can't reach the model (403/404), the same request goes to the Gemini API with the key.
 const routes=[];
 const r2=await geminiImage({apiKey:'k',prompt:'p',tokenImpl,models:['m'],fetchImpl:async(u,i)=>{routes.push(u.includes('aiplatform')?'vertex':u.includes('generativelanguage')?'api':'?');if(u.includes('aiplatform'))return fail(404,'no access');assert.equal(i.headers['x-goog-api-key'],'k');return ok('YXBp')}});
 assert.deepEqual(routes,['vertex','api']);assert.equal(r2.b64,'YXBp');
 // Without a key there is no fallback: the Vertex error is reported.
 await assert.rejects(geminiImage({prompt:'p',tokenImpl,models:['m'],fetchImpl:async()=>fail(404,'no access')}),/m: HTTP 404/);
 console.log('geminiImage: Vertex AI with service-account sign-in, model fallback, aspect-ratio retry, photo editing input, clear errors');
})().catch(e=>{console.error(e);process.exit(1)});
