import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import test from 'node:test';
import { chromium,devices } from 'playwright';
import { createClient } from '@supabase/supabase-js';
import { confirmationLink } from './mail.mjs';

test('isolated Auth starts a session immediately and provisions one FREE shop', {timeout:90000},async()=>{
  const { TOVARIX_TEST_WEB:web,VITE_SUPABASE_URL:base,VITE_SUPABASE_PUBLISHABLE_KEY:key }=process.env;
  assert.equal(web,'http://127.0.0.1:4173');
  assert.equal(base,'http://127.0.0.1:54321');
  const browser=await chromium.launch({executablePath:process.env.TOVARIX_CHROMIUM||undefined,args:['--no-sandbox']});
  const client=createClient(base,key,{auth:{persistSession:false,autoRefreshToken:false}});
  const nonce=randomUUID().slice(0,8), email='self-'+nonce+'@example.test', name='Preview shop '+nonce;
  const password='Shop!'+randomUUID(), alternate='Reset!'+randomUUID();
  try {
    const page=await browser.newPage({...devices['Pixel 7']});
    await page.goto(web);
    await page.getByLabel('Language').selectOption('en');
    await page.getByRole('button',{name:'Register for free',exact:true}).click();
    await page.getByRole('textbox',{name:'Shop name',exact:true}).fill(name);
    await page.getByRole('textbox',{name:'First name',exact:true}).fill('Synthetic');
    await page.getByRole('textbox',{name:'Last name',exact:true}).fill('Owner');
    await page.getByRole('textbox',{name:'Contact phone (unverified)',exact:true}).fill('+998901234567');
    await page.getByRole('textbox',{name:'Email',exact:true}).fill(email);
    await page.getByLabel('Password',{exact:true}).fill(password);
    await page.getByLabel('Repeat password',{exact:true}).fill(password);
    await page.getByRole('checkbox').check();
    const signup=page.waitForResponse(response=>new URL(response.url()).pathname==='/auth/v1/signup'&&response.request().method()==='POST');
    await page.getByRole('button',{name:'Register',exact:true}).click();
    const response=await signup;
    assert.equal(response.ok(),true);
    assert.ok(typeof (await response.json()).access_token==='string','Initial session is issued without opening email');
    async function checkSelectedShop() {
      await page.locator('.bottom-navigation').getByRole('button',{name:'More',exact:true}).click();
      await page.getByRole('dialog',{name:'All tools'}).getByRole('button',{name:'My business',exact:true}).click();
      const picker=page.getByRole('dialog',{name:'My business'});
      assert.equal(await picker.locator('select').first().locator('option:checked').innerText(),name);
      await picker.getByRole('button',{name:'Close',exact:true}).click();
    }
    await checkSelectedShop();
    await page.reload();
    await page.locator('.app-bar').waitFor();
    assert.equal(await page.locator('html').getAttribute('lang'),'en');
    await checkSelectedShop();
    assert.ifError((await client.auth.signInWithPassword({email,password})).error);
    const duplicate=await createClient(base,key,{auth:{persistSession:false}}).auth.signUp({email,password,options:{data:{
      preview_shop:name,given_name:'Synthetic',family_name:'Owner',contact_phone:'+998901234567',language:'en',terms_revision:'pilot-v0.4',
    }}});
    assert.ok(duplicate.error || !duplicate.data.session);
    const shops=await client.from('businesses').select('id,name,register_name,currency,time_zone');
    assert.ifError(shops.error);
    assert.equal(shops.data.length,1);
    const shop=shops.data[0];
    assert.equal(shop.name,name);
    assert.equal(shop.register_name,'Asosiy kassa');
    assert.equal(shop.currency,'UZS');
    assert.equal(shop.time_zone,'Asia/Tashkent');
    const repeated=await Promise.all([client.rpc('finish_preview_signup'),client.rpc('finish_preview_signup')]);
    assert.ok(repeated.every(result=>result.error===null&&result.data===shop.id));
    const plan=await client.rpc('billing_overview',{p_business:shop.id});
    assert.ifError(plan.error);
    assert.equal(plan.data.plan,'FREE');
    assert.equal((await client.rpc('control_eligible')).data,false);
    assert.equal((await client.rpc('control_shop_list')).error?.code,'42501');
    await page.locator('.menu-button').click();
    await page.locator('.menu-drawer .navigation-settings').click();
    await page.getByRole('button',{name:'Sign out',exact:true}).click();
    await page.getByRole('button',{name:'Reset password',exact:true}).click();
    await page.getByRole('textbox',{name:'Email',exact:true}).fill(email);
    await page.getByRole('button',{name:'Request reset link',exact:true}).click();
    await page.goto(await confirmationLink(email,'recovery'));
    await page.getByLabel('Password',{exact:true}).fill(alternate);
    await page.getByLabel('Repeat password',{exact:true}).fill(alternate);
    const reset=page.waitForResponse(result=>result.url().endsWith('/auth/v1/user')&&result.request().method()==='PUT');
    await page.getByRole('button',{name:'Save new password',exact:true}).click();
    assert.equal((await reset).status(),200);
    assert.ok((await client.auth.signInWithPassword({email,password})).error);
    assert.ifError((await client.auth.signInWithPassword({email,password:alternate})).error);
  } finally {await client.auth.signOut({scope:'local'});await browser.close();}
});
