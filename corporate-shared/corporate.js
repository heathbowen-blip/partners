/* Plu Ultra corporate wellness landing pages: shared behavior for every studio.
   Each studio page sets window.CORPORATE (studio name, webhook) before loading this file.
   Both forms post to the studio's webhook with form_type "employer_inquiry" or "employee_free_week". */
(function () {
  var C = window.CORPORATE || {};
  var CONSENT_TEXT = "I confirm I am happy to be contacted by email and / or SMS about this offer. We may also send over other relevant product information that you may be interested in!*";

  function val(form, name) {
    var el = form.elements[name];
    return el ? String(el.value || "").trim() : "";
  }

  function wire(id, formType, offer, pixelName) {
    var card = document.getElementById(id);
    if (!card) return;
    var form = card.querySelector("form");
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      if (!form.checkValidity()) { form.reportValidity(); return; }
      var btn = form.querySelector("button[type=submit]");
      if (!C.webhookUrl) {
        alert("Draft page: this form is not connected yet. Nothing was sent.");
        return;
      }
      btn.disabled = true;
      var label = btn.textContent;
      btn.textContent = "Sending...";
      var sms = form.elements.sms_consent && form.elements.sms_consent.checked;
      var data = {
        form_type: formType,
        offer: offer,
        studio: C.studio || "",
        first_name: val(form, "first_name"),
        last_name: val(form, "last_name"),
        email: val(form, "email"),
        phone: val(form, "phone"),
        zip: val(form, "zip"),
        company: val(form, "company"),
        team_size: val(form, "team_size"),
        message: val(form, "message"),
        sms_consent: sms ? "yes" : "no",
        sms_consent_text: sms ? CONSENT_TEXT : "",
        consent_timestamp: new Date().toISOString(),
        consent_page: window.location.href
      };
      try {
        if (typeof fbq === "function") fbq("track", "Lead", { content_name: pixelName, studio: C.studio || "" });
      } catch (err) { /* tracking must never block a lead */ }
      // Form-encoded body: a JSON beacon arrives at Zapier with an empty body.
      var body = new URLSearchParams(data);
      fetch(C.webhookUrl, { method: "POST", mode: "no-cors", body: body, keepalive: true })
        .then(function () { card.classList.add("sent"); card.scrollIntoView({ behavior: "smooth", block: "center" }); })
        .catch(function () {
          btn.disabled = false;
          btn.textContent = label;
          alert("Sorry, that didn't go through. Please call us at " + (C.phone || "the studio") + ".");
        });
    });
  }

  wire("employer", "employer_inquiry", "Corporate Wellness Partnership", "Corporate Wellness - Employer Inquiry");
  wire("employee", "employee_free_week", "Corporate Free Trial Week", "Corporate Wellness - Employee Free Week");
})();
