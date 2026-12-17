import assert from 'node:assert/strict';
import test from 'node:test';
import {chromium} from 'playwright';
import {createClient} from '@supabase/supabase-js';
import {confirmationLink} from './mail.mjs';

test('real local Auth requires email confirmation, refreshes sessions, recovers passwords and isolates new owners', {timeout:120000},async()=>{
 const base=process.env.TOVARIX_TEST_WEB, url=process.env.VITE_SUPABASE_URL, key=process.env.VITE_SUPABASE_PUBLISHABLE_KEY;
 assert.ok(base&&url&&key&&new URL(url).hostname==='127.0.0.1','Use isolated loopback Supabase only');
 const browser=await chromium.launch({
  executablePath:process.env.TOVARIX_CHROMIUM||undefined,
  args:['--no-sandbox'],
 });
 const client=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}});
 const email='beta-auth-'+Date.now()+'@example.test', password='Disposable-Beta-2026!';
 try{
  const signup=await client.auth.signUp({email,password,options:{emailRedirectTo:base+'/',data:{
   given_name:'Synthetic',family_name:'Owner',middle_name:'',contact_phone:'+998901234567',language:'en',terms_revision:'pilot-v0.4',
  }}});
  assert.equal(signup.error,null);assert.equal(signup.data.session,null);
  assert.equal((await client.auth.signInWithPassword({email,password})).error?.code,'email_not_confirmed');
  assert.ok((await client.rpc('open_business',{p_name:'Forbidden',p_store:'Main'})).error);
  const page=await browser.newPage({viewport:{width:390,height:844}});
  await page.goto(await confirmationLink(email));
  await page.getByRole('combobox',{name:'Language'}).selectOption('en');
  await page.getByRole('button',{name:'Sign out',exact:true}).waitFor();
  const signed=await client.auth.signInWithPassword({email,password});assert.equal(signed.error,null);
  assert.ok(signed.data.user.email_confirmed_at);
  const refreshed=await client.auth.refreshSession();assert.equal(refreshed.error,null);
  assert.ok(refreshed.data.session.access_token);
  const request=crypto.randomUUID();
  const opened=await client.rpc('onboard_business',{p_request:request,p_name:'Beta owner',p_store:'Main',p_type:'grocery',p_address:'',p_unit:'piece',p_register:'Cash'});
  assert.equal(opened.error,null);
  const billing=await client.rpc('billing_overview',{p_business:opened.data});assert.equal(billing.error,null);assert.equal(billing.data.plan,'PREMIUM');
  await page.getByRole('button',{name:'Sign out',exact:true}).click();
  await page.getByRole('button',{name:'Reset password',exact:true}).click();
  await page.getByRole('textbox',{name:'Email',exact:true}).fill(email);
  await page.getByRole('button',{name:'Request reset link',exact:true}).click();
  await page.goto(await confirmationLink(email,'recovery'));
  await page.getByLabel('Password',{exact:true}).fill(password+'Updated');
  await page.getByLabel('Repeat password',{exact:true}).fill(password+'Updated');
  const updated=page.waitForResponse(response=>response.url().endsWith('/auth/v1/user')&&response.request().method()==='PUT');
  await page.getByRole('button',{name:'Save new password',exact:true}).click();
  assert.equal((await updated).status(),200);
  await page.locator('.menu-button').click();
  await page.locator('.menu-drawer .navigation-settings').click();
  await page.getByRole('button',{name:'Sign out',exact:true}).waitFor();
  await client.auth.signOut();
  assert.ok((await client.auth.signInWithPassword({email,password})).error);
  assert.equal((await client.auth.signInWithPassword({email,password:password+'Updated'})).error,null);
  // A separate confirmed owner cannot see this workspace, even knowing its UUID.
  const other=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}});
  const otherEmail='other-'+email;
  assert.equal((await other.auth.signUp({email:otherEmail,password})).error,null);
  await fetch(await confirmationLink(otherEmail),{redirect:'manual'});
  assert.equal((await other.auth.signInWithPassword({email:otherEmail,password})).error,null);
  assert.equal((await other.from('businesses').select('id').eq('id',opened.data)).data?.length,0);
  assert.ok((await other.rpc('billing_overview',{p_business:opened.data})).error);
  const own = signed.data.user.id;
  const consent = {p_action:'set_preferences',p_account:own,p_analytics:false,p_marketing:true};
  for (let retry=0;retry<2;retry++) assert.ifError((await client.rpc('privacy_account',consent)).error);
  const exported = await client.rpc('privacy_account',{p_action:'export',p_account:own});
  assert.ifError(exported.error);
  assert.equal(exported.data.account.email,email);
  assert.equal(exported.data.history.length,1);
  assert.equal(exported.data.marketing,true);
  const deletion = {p_action:'request_deletion',p_account:own};
  const first = await client.rpc('privacy_account',deletion);
  assert.ifError(first.error);
  const repeated = await client.rpc('privacy_account',deletion);
  assert.ifError(repeated.error);
  assert.equal(first.data.deletion.id,repeated.data.deletion.id);
  assert.equal((await other.rpc('privacy_account',{p_action:'export',p_account:own})).error?.code,'42501');
  assert.equal((await other.rpc('control_privacy_requests')).error?.code,'42501');
  await other.auth.signOut();
 }finally{await client.auth.signOut();await browser.close();}
});
