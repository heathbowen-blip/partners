/* Plu Ultra trial tracking. Loaded by every trial page.
   It gives each signup one ID, keeps the ad click details that arrived in the
   page address, and hands both to the page's own signup code.
   Nothing here may ever block a signup: every call is wrapped, and the page
   works the same if this file fails to load. */
(function (w, d) {
  "use strict";

  var KEY = "pu_trial_track_v1";
  var MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;
  var URL_FIELDS = ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term", "fbclid", "campaign_id", "adset_id", "ad_id"];
  var memory = null;

  function load() {
    try {
      var raw = w.localStorage.getItem(KEY);
      if (raw) {
        var parsed = JSON.parse(raw);
        if (parsed && parsed.saved_at && Date.now() - parsed.saved_at < MAX_AGE_MS) return parsed;
      }
    } catch (e) { /* storage blocked */ }
    return memory || {};
  }

  function save(state) {
    state.saved_at = Date.now();
    memory = state;
    try { w.localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { /* storage blocked */ }
  }

  function cookie(name) {
    try {
      var match = d.cookie.match(new RegExp("(?:^|; )" + name + "=([^;]*)"));
      return match ? decodeURIComponent(match[1]) : "";
    } catch (e) { return ""; }
  }

  // Short one-way label so the email itself is never kept on the device.
  function hash(text) {
    var h1 = 5381, h2 = 52711;
    for (var i = 0; i < text.length; i++) {
      var c = text.charCodeAt(i);
      h1 = ((h1 << 5) + h1) ^ c;
      h2 = ((h2 << 5) + h2) ^ c;
    }
    return (h1 >>> 0).toString(36) + (h2 >>> 0).toString(36);
  }

  function newId() {
    try {
      if (w.crypto && typeof w.crypto.randomUUID === "function") return w.crypto.randomUUID();
    } catch (e) { /* fall through */ }
    return "l-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 12) + Math.random().toString(36).slice(2, 8);
  }

  // Keep the newest ad click details. A visit with no details in its address
  // keeps the ones saved earlier.
  function captureUrl() {
    try {
      var params = new URLSearchParams(w.location.search);
      var state = load();
      var found = false;
      var fresh = {};
      for (var i = 0; i < URL_FIELDS.length; i++) {
        var value = params.get(URL_FIELDS[i]);
        if (value) { fresh[URL_FIELDS[i]] = value.slice(0, 500); found = true; }
      }
      if (found) {
        var kept = state.url || {};
        // A new ad click replaces the old click details; a visit that only
        // carries campaign labels keeps the earlier click ID.
        if (!fresh.fbclid && kept.fbclid) fresh.fbclid = kept.fbclid;
        if (fresh.fbclid !== kept.fbclid || !state.url_at) state.url_at = Date.now();
        state.url = fresh;
        save(state);
      }
    } catch (e) { /* never block the page */ }
  }

  function clickId(state) {
    var fromCookie = cookie("_fbc");
    if (fromCookie) return fromCookie;
    var url = state.url || {};
    if (url.fbclid) return "fb.1." + (state.url_at || Date.now()) + "." + url.fbclid;
    return "";
  }

  w.PUTrack = {
    /* Call once at form submit. The same email gets the same ID for a week,
       so a second try by the same person is not counted as a second lead. */
    lead: function (email) {
      var fields = {};
      try {
        var state = load();
        var key = hash(w.location.pathname + "|" + String(email || "").toLowerCase());
        if (!state.leads) state.leads = {};
        if (!state.leads[key]) state.leads[key] = newId();
        save(state);
        var url = state.url || {};
        fields.lead_id = state.leads[key];
        fields.fbp = cookie("_fbp");
        fields.fbc = clickId(state);
        fields.user_agent = (w.navigator && w.navigator.userAgent) || "";
        fields.page_url = w.location.href;
        for (var i = 0; i < URL_FIELDS.length; i++) {
          if (url[URL_FIELDS[i]]) fields[URL_FIELDS[i]] = url[URL_FIELDS[i]];
        }
        try { if (new URLSearchParams(w.location.search).get("pu_test") === "1") fields.test = "1"; } catch (e2) { /* no flag */ }
      } catch (e) { /* return what we have */ }
      return fields;
    },

    /* Posts form-encoded fields. A JSON beacon reaches Zapier empty. */
    send: function (url, fields) {
      try {
        if (!url) return;
        var body = new URLSearchParams(fields);
        if (w.navigator.sendBeacon && w.navigator.sendBeacon(url, body)) {
          return;
        } else {
          w.fetch(url, { method: "POST", mode: "no-cors", body: body, keepalive: true }).catch(function () {});
        }
      } catch (e) { /* tracking must never block signup */ }
    }
  };

  captureUrl();
})(window, document);
