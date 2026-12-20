/* Source tags: tells us which channel a signup came from.
 *
 * Share links like  https://forgegrip.app/?src=events&exp=EXP-001
 * (utm_source / utm_medium / utm_campaign work too, e.g. from Meta ads).
 *
 * On landing, the tags are kept in localStorage for 30 days (the latest TAGGED visit wins; an
 * untagged visit never overwrites them), so someone who clicks a link today and signs up next week
 * is still credited. At submit time they ride along as hidden fields, and Web3Forms puts every
 * field in the email. Values are trimmed to a-z 0-9 - _ . and 64 characters.
 *
 * Same file in both sites: forgegrip (src-tags.js) and thewolfsdenapp-site (assets/src-tags.js).
 * Marketing system: ~/code/marketing-system (the engine maps `src` to a lead's source).
 */
(function () {
  "use strict";
  var KEY = "src_tags_v1";
  var TTL = 30 * 24 * 60 * 60 * 1000;
  var PARAMS = ["src", "exp", "ref", "utm_source", "utm_medium", "utm_campaign", "utm_content"];

  function pageName() {
    return clean(window.location.pathname.replace(/^\/+|\/+$/g, "").replace(/\//g, "_")) || "home";
  }

  function clean(v) {
    return String(v || "").toLowerCase().replace(/[^a-z0-9._-]/g, "").slice(0, 64);
  }

  function readUrl() {
    var q = new URLSearchParams(window.location.search);
    var out = {};
    PARAMS.forEach(function (p) {
      var v = clean(q.get(p));
      if (v) out[p] = v;
    });
    if (out.exp) out.exp = out.exp.toUpperCase(); // matches experiment IDs like EXP-001
    if (q.get("fbclid")) out.click = "meta";
    else if (q.get("gclid")) out.click = "google";
    if (!out.src && out.utm_source) out.src = out.utm_medium === "paid" || out.click ? "paid" : out.utm_source;
    if (!out.src && out.click) out.src = "paid";
    return out;
  }

  function load() {
    try {
      var saved = JSON.parse(localStorage.getItem(KEY) || "null");
      if (saved && Date.now() - saved.t < TTL) return saved;
    } catch (e) { /* storage blocked or corrupt: fall through */ }
    return null;
  }

  function save(tags) {
    try { localStorage.setItem(KEY, JSON.stringify(tags)); } catch (e) { /* private mode */ }
  }

  var fromUrl = readUrl();
  var tags;
  if (Object.keys(fromUrl).length) {
    fromUrl.landing = pageName();
    fromUrl.referrer = clean((document.referrer && new URL(document.referrer).hostname) || "");
    fromUrl.t = Date.now();
    save(fromUrl);
    tags = fromUrl;
  } else {
    tags = load() || {
      src: "website",
      referrer: clean((document.referrer && new URL(document.referrer).hostname) || "direct"),
      landing: pageName()
    };
  }

  function stamp(form) {
    var fields = Object.assign({}, tags, { page: pageName() });
    delete fields.t;
    Object.keys(fields).forEach(function (name) {
      if (!fields[name]) return;
      var input = form.querySelector('input[type="hidden"][name="' + name + '"]');
      if (!input) {
        input = document.createElement("input");
        input.type = "hidden";
        input.name = name;
        form.appendChild(input);
      }
      input.value = fields[name];
    });
  }

  function run() {
    // Every form that posts to Web3Forms carries its access_key field.
    document.querySelectorAll("form").forEach(function (form) {
      if (form.querySelector('input[name="access_key"]')) stamp(form);
    });
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", run);
  else run();
})();
