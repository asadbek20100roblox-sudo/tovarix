// Run the real Edge handler with a loopback listener in the disposable stack.
const shop = Deno.args[0] === 'shops';
const serve = Deno.serve.bind(Deno);
Deno.serve = handler => serve({ hostname: '127.0.0.1', port: shop ? 54323 : 54322 }, handler);
if (shop) await import('../../supabase/functions/control-shop-invite/index.ts');
else await import('../../supabase/functions/control-login/index.ts');
