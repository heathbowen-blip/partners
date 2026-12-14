/* PRC "more" pages: tap tracking (Meta Pixel custom event, same as the link page) and date-based hiding.
   Any element with data-until="YYYY-MM-DD" disappears after that date (studio local time, America/Denver).
   Any element with data-empty shows only when every [data-until] sibling in its list is gone. */
(function () {
  var page = document.body.getAttribute("data-page") || "more";
  function today() {
    try { return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Denver" }).format(new Date()); }
    catch (e) { return new Date().toISOString().slice(0, 10); }
  }
  var d = today();
  document.querySelectorAll("[data-until]").forEach(function (el) {
    if (d > el.getAttribute("data-until")) el.remove();
  });
  document.querySelectorAll("[data-empty]").forEach(function (el) {
    var list = document.getElementById(el.getAttribute("data-empty"));
    el.hidden = !!(list && list.children.length);
  });
  document.querySelectorAll("a[data-track]").forEach(function (a) {
    a.addEventListener("click", function () {
      try { if (typeof fbq === "function") fbq("trackCustom", "BioLinkClick", { studio: "FS8 Parker Road Centennial", button: page + ": " + a.getAttribute("data-track") }); } catch (e) {}
    });
  });
})();
