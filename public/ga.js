// Google Analytics 4 (gtag.js) bootstrap.
// Kept as an external file (not inline) so the CloudFront CSP can stay "script-src 'self' …"
// without 'unsafe-inline'. GA4 enhanced measurement tracks SPA route changes (History API)
// automatically, so no per-route hook is needed in the Vue router.
window.dataLayer = window.dataLayer || []
function gtag() {
  window.dataLayer.push(arguments)
}
window.gtag = gtag

// Skip local dev / preview so it doesn't pollute production stats.
if (!/^(localhost|127\.0\.0\.1|\[::1\])$/.test(window.location.hostname)) {
  gtag('js', new Date())
  gtag('config', 'G-3ZW3FEEE0B')
}
