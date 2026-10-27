// every request goes to the frc-drive-trainer Worker unchanged (its address stays 5829-sim.pages.dev)
// (the same file is at pages/_worker.js, so it runs whether the Pages build output folder is pages/ or pages/public/)
export default {
  fetch(req, env) {
    if (!env.SITE) return new Response('Setup: add a service binding named SITE to the frc-drive-trainer Worker (Pages project, Settings, Bindings), then redeploy.', { status: 503, headers: { 'Content-Type': 'text/plain' } });
    return env.SITE.fetch(req);
  },
};
