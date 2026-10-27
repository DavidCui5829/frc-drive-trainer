// every request goes to the frc-drive-trainer Worker unchanged (its address stays awtybots.pages.dev)
export default {
  fetch(req, env) {
    return env.SITE.fetch(req);
  },
};
