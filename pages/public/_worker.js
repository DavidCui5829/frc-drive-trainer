// every request goes to the frc-drive-trainer Worker unchanged (its address stays 5829-sim.pages.dev)
export default {
  fetch(req, env) {
    return env.SITE.fetch(req);
  },
};
