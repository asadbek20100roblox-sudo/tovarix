import assert from 'node:assert/strict';
/** Reads only the disposable local SMTP inbox; never accesses a real mailbox. */
export async function confirmationLink(email, type='signup') {
 const base=process.env.TOVARIX_TEST_MAIL;
 assert.ok(base && new URL(base).hostname==='127.0.0.1','A loopback Mailpit inbox is required');
 for(let attempt=0;attempt<40;attempt++){
  const list=await (await fetch(base+'/api/v1/messages')).json();
  for(const item of list.messages??[]){
   if(!item.To?.some(to=>to.Address===email))continue;
   const message=await (await fetch(base+'/api/v1/message/'+item.ID)).json();
   const content=(message.HTML??'')+' '+(message.Text??'');
   const matches=content.match(/https?:[^\s"<>]+/g)??[];
   const url=matches.map(value=>value.replaceAll('&amp;','&')).find(value=>value.includes('/verify?')&&value.includes('type='+type));
   if(url){assert.equal(new URL(url).hostname,'127.0.0.1');return url;}
  }
  await new Promise(resolve=>setTimeout(resolve,250));
 }
 throw new Error('No local '+type+' email was received for the synthetic test');
}
