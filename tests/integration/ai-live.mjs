// Synthetic prompts only. Requires a test Gemini project with billing/quota.
import assert from 'node:assert/strict';
import {GeminiProvider} from '../../supabase/functions/tovarix-ai/provider.ts';
import {demoCount,demoProducts} from '../../src/demo-products.ts';
const sample='Bro men razrabotchikman, menga 50 ta demo mahsulotlar kerak!';
assert.equal(demoProducts(demoCount(sample),'Meva,Non').length,50);
assert.ok(process.env.GEMINI_API_KEY,'Test GEMINI_API_KEY required');
const provider=new GeminiProvider(process.env.GEMINI_API_KEY,process.env.GEMINI_MODEL||'gemini-3.1-flash-lite');
for(const [language,short,long] of [
  ['uz','Savdoni qanday oshirish mumkin?', '50 ta mahsulot nomi va tavsifini jadvalda yozing.'],
  ['ru','Как увеличить продажи?', 'Перечисли 50 товаров с описаниями в таблице.'],
]){
  for(const question of [short,short.repeat(150)+'\n'+long]){
    let stream='';
    const result=await provider.analyze({},question,undefined,[],{language,onDelta:chunk=>stream+=chunk,reserve:async n=>n>0&&n<=64000});
    assert.equal(result.answer,stream.trim());
    assert.ok(result.answer.length>0);
    console.log(language,question.length,result.answer.length,result.outputTokens);
  }
}
