// Owner-only addresses. Vercel keeps every deployment address behind the owner's Vercel login (Deployment Protection,
// "all except custom domains"); only the public site (drive-trainer-5829.vercel.app) is open to everyone. So a request
// that arrives on one of the protected addresses has already passed the owner's login:
//   VERCEL_URL                       this deployment's own address, e.g. drive-trainer-5829-<hash>-<scope>.vercel.app
//   <project>-<scope>.vercel.app     the project's stable team address (same scope, no hash), also protected
// (files starting with _ are not functions on Vercel; the leaderboard and admin functions require this one)
module.exports = function ownerHost(req) {
  const host = String((req.headers || {}).host || '').toLowerCase(), own = String(process.env.VERCEL_URL || '').toLowerCase();
  if (!own || !host) return false;
  if (host === own) return true;
  const m = /^(.+?)-[a-z0-9]{9}-(.+)$/.exec(own);   // <project>-<9 char hash>-<scope>.vercel.app
  return !!m && m[2].endsWith('.vercel.app') && host === `${m[1]}-${m[2]}`;
};
