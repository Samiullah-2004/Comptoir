// How many proxies stand between the customer and this server. Each one adds an address
// to X-Forwarded-For; Express counts back this many to find the customer's own, so an
// address the customer made up is never used.
function proxyHops() {
  const hops = Number(process.env.TRUST_PROXY_HOPS || 1);
  if (!Number.isInteger(hops) || hops < 0) {
    throw new Error('TRUST_PROXY_HOPS must be a whole number, like 1');
  }
  return hops;
}

// With too few hops, req.ip is a proxy and all customers share one rate limit. Nothing
// else would show that, so say it in the log, once.
function warnAboutHops(hops) {
  let warned = false;
  return (req, _res, next) => {
    const addresses = (req.headers['x-forwarded-for'] || '').split(',').filter(Boolean).length;
    if (!warned && addresses > hops) {
      warned = true;
      console.warn(
        `[proxy] X-Forwarded-For had ${addresses} addresses, but TRUST_PROXY_HOPS is ${hops}. ` +
          `If an ordinary visit causes this, set it to ${addresses}: customers now share rate limits.`,
      );
    }
    next();
  };
}

module.exports = { proxyHops, warnAboutHops };
