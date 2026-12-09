// Run the real Edge handler with a loopback listener in the disposable stack.
const serve = Deno.serve.bind(Deno);
Deno.serve = handler => serve({ hostname: '127.0.0.1', port: 54322 }, handler);
await import('../../supabase/functions/control-login/index.ts');
