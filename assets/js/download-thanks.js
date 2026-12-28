// Starts the Blowhorn disk image download when /download/thanks/ opens, from
// the page's own manual download link (#download-fallback), so the two never
// disagree. A reload or a back or forward move does not start a second
// download; a new visit from the download button always does.
(function () {
  "use strict";

  var link = document.getElementById("download-fallback");
  if (!link) {
    return;
  }
  var nav = window.performance && performance.getEntriesByType && performance.getEntriesByType("navigation")[0];
  if (nav && nav.type !== "navigate") {
    return;
  }
  window.setTimeout(function () {
    window.location.href = link.href;
  }, 400);
})();
