const ROUTE_PREFIX = "/murder-mystery";

const CONTENT_SECURITY_POLICY = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "connect-src 'self'",
  "font-src 'self' data:",
  "object-src 'none'",
  "base-uri 'none'",
  "form-action 'self'",
  "frame-ancestors 'none'"
].join("; ");

export function assetPathFor(pathname) {
  if (pathname === `${ROUTE_PREFIX}/`) {
    return `${ROUTE_PREFIX}/index.html`;
  }

  return pathname;
}

function securedResponse(response, pathname) {
  const headers = new Headers(response.headers);
  headers.set("Content-Security-Policy", CONTENT_SECURITY_POLICY);
  headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  headers.set("X-Content-Type-Options", "nosniff");
  headers.set("X-Frame-Options", "DENY");
  headers.set("Permissions-Policy", "camera=(), geolocation=(), microphone=()");
  headers.set(
    "Cache-Control",
    pathname.endsWith(".html") ? "no-cache" : "public, max-age=300"
  );
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
}

export default {
  async fetch(request, env) {
    if (request.method !== "GET" && request.method !== "HEAD") {
      return new Response("Method Not Allowed", {
        status: 405,
        headers: { Allow: "GET, HEAD" }
      });
    }

    const url = new URL(request.url);
    if (url.pathname === ROUTE_PREFIX) {
      url.pathname = `${ROUTE_PREFIX}/`;
      return Response.redirect(url.toString(), 308);
    }

    if (!url.pathname.startsWith(`${ROUTE_PREFIX}/`)) {
      return new Response("Not Found", { status: 404 });
    }

    url.pathname = assetPathFor(url.pathname);
    const response = await env.ASSETS.fetch(new Request(url, request));
    return securedResponse(response, url.pathname);
  }
};
