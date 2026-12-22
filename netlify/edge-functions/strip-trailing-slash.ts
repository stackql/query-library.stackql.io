// Trailing-slash canonicaliser for the query library origin.
//
// The site builds with trailingSlash: false, so a page is <route>.html and
// no <route>/index.html exists. Left alone, Netlify answers a request for
// /<route>/ with its built-in "301 Location: /<route>": a relative Location
// WITHOUT the /docs/query-library prefix. stackql.io's proxy passes that 301
// through unchanged, the browser resolves it against stackql.io and lands
// on https://stackql.io/<route>, a 404. This function answers first, with
// the prefix in the Location:
//
//   via the proxy: stackql.io/docs/query-library/<route>/
//                  -> origin /<route>/ -> 301 /docs/query-library/<route>
//   direct hit:    origin /docs/query-library/<route>/
//                  -> 301 /docs/query-library/<route>, which the non-forced
//                     /docs/query-library/* -> /:splat rule in netlify.toml
//                     serves
//
// The Location stays relative so deploy previews never send testers to
// production. The library root (/ via the proxy, /docs/query-library/ on a
// direct hit) is the canonical slash form and passes through untouched, as
// does every path without a trailing slash (pages, .json/.md artifacts,
// llms.txt). See the CONTRACT block at the top of netlify.toml.
//
// A [[redirects]] rule cannot do this: Netlify matches /foo and /foo/
// against the same rule, so a rule cannot target only the slash form.

import type { Config } from "@netlify/edge-functions";

const PREFIX = "/docs/query-library";

export default (request: Request): Response | undefined => {
  const url = new URL(request.url);
  let path = url.pathname;
  if (!path.endsWith("/")) return;
  if (path.startsWith(`${PREFIX}/`)) path = path.slice(PREFIX.length);
  path = path.replace(/\/+$/, "");
  if (path === "") return;
  return new Response(null, {
    status: 301,
    headers: {
      Location: `${PREFIX}${path}${url.search}`,
      // Netlify's own 301 carries no Cache-Control, which lets browsers cache
      // a permanent redirect indefinitely. Bound it so the rule stays
      // changeable.
      "Cache-Control": "public, max-age=3600",
    },
  });
};

// Netlify compiles `path` as a URLPattern and appends an optional trailing
// slash: "/*/" -> ^\/(.*)\/\/?$, which matches only paths that end in "/"
// and never the bare "/". Nothing else invokes the function.
export const config: Config = {
  path: "/*/",
};
