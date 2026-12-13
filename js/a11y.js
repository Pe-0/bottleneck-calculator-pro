/* ============================================================
 * A11Y - accessibility pass over the shell the app already has:
 * a skip link, landmark labels, aria-current on the active tab,
 * aria-pressed on the sub-tab chips, arrow-key movement between chips,
 * and a polite live region that announces a tab change.
 * Nothing here changes how the app looks except the skip link.
 * ============================================================ */
(function () {
  "use strict";

  function ready(fn) {
    if (document.readyState !== "loading") fn();
    else document.addEventListener("DOMContentLoaded", fn);
  }

  ready(function () {
    var nav = document.querySelector(".tab-nav");
    var main = document.querySelector("main") || document.querySelector(".view");
    if (!main) return;
    if (!main.id) main.id = "main-content";
    main.setAttribute("role", "main");

    // Skip link first in the document.
    if (!document.querySelector(".skip-link")) {
      var skip = document.createElement("a");
      skip.className = "skip-link";
      skip.href = "#" + main.id;
      skip.textContent = "Skip to the content";
      document.body.insertBefore(skip, document.body.firstChild);
      skip.addEventListener("click", function () { main.setAttribute("tabindex", "-1"); main.focus(); });
    }

    // Live region for tab announcements.
    var live = document.getElementById("a11y-live");
    if (!live) {
      live = document.createElement("div");
      live.id = "a11y-live";
      live.className = "sr-only";
      live.setAttribute("aria-live", "polite");
      document.body.appendChild(live);
    }

    if (nav) {
      nav.setAttribute("role", "navigation");
      nav.setAttribute("aria-label", "Main sections");
      var markActive = function () {
        var btns = nav.querySelectorAll(".tab-btn");
        var name = "";
        btns.forEach(function (b) {
          var on = b.classList.contains("active");
          if (on) b.setAttribute("aria-current", "page");
          else b.removeAttribute("aria-current");
          if (on && !name) name = b.textContent.trim();
        });
        if (name) live.textContent = name;
      };
      markActive();
      new MutationObserver(markActive).observe(nav, { subtree: true, attributes: true, attributeFilter: ["class"] });
    }

    // Chips: aria-pressed, and arrow keys move between them.
    function syncChips(root) {
      (root || document).querySelectorAll(".mk-chips").forEach(function (row) {
        if (!row.getAttribute("role")) row.setAttribute("role", "group");
        var chips = row.querySelectorAll(".mk-chip");
        chips.forEach(function (c) {
          c.setAttribute("aria-pressed", c.classList.contains("active") ? "true" : "false");
          c.setAttribute("tabindex", c.classList.contains("active") ? "0" : "-1");
        });
      });
    }
    document.addEventListener("keydown", function (e) {
      var chip = e.target.closest ? e.target.closest(".mk-chip") : null;
      if (!chip) return;
      if (e.key !== "ArrowRight" && e.key !== "ArrowLeft" && e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
      var row = chip.parentNode;
      var chips = [].slice.call(row.querySelectorAll(".mk-chip"));
      var i = chips.indexOf(chip);
      if (i < 0) return;
      var next = (e.key === "ArrowRight" || e.key === "ArrowDown") ? (i + 1) % chips.length : (i - 1 + chips.length) % chips.length;
      e.preventDefault();
      chips[next].focus();
      chips[next].click();
    });

    syncChips();
    new MutationObserver(function () { syncChips(); })
      .observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ["class"] });

    // Progress bars and decorative bars are not information for a screen reader.
    document.querySelectorAll(".rv-bar").forEach(function (b) { b.setAttribute("aria-hidden", "true"); });
  });
})();
