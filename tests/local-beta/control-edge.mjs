// Run the real Edge handler with a loopback listener in the disposable stack.
const shop = Deno.args[0] === 'shops';
const staff=Deno.args[0]==='staff';
const serve = Deno.serve.bind(Deno);
Deno.serve = handler => serve({ hostname: '127.0.0.1', port: staff ? 54325 : shop ? 54323 : 54322 }, handler);
if(staff)await import('../../supabase/functions/staff-account/index.ts');
else if (shop) await import('../../supabase/functions/control-shop-invite/index.ts');
else await import('../../supabase/functions/control-login/index.ts');
