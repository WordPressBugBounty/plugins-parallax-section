import { createRoot } from "react-dom/client";
import Style from "./Components/Common/Style";
import "./style.scss";
import { parallaxInit } from "./utils/functions";
import { isSmooth, smoothScroll } from "./utils/smoothScroll";

// Every section uses the Default parallax theme here. A block saved with a
// Pro theme is drawn as Default too (src/render.php and utils/theme.js).
const init = () => {
  const parallaxEls = document.querySelectorAll(".wp-block-psb-parallax");
  parallaxEls.forEach((parallaxEl) => {
    if (parallaxEl.dataset.psbReady) return; // never initialise a section twice
    parallaxEl.dataset.psbReady = "1";

    const parallaxImgEl = parallaxEl.querySelector(".psbParallaxImg");

    const attributes = JSON.parse(parallaxEl.dataset.attributes);

    // Keep the server markup and attach the background parallax.
    if (parallaxImgEl) {
      const styleRoot = document.createElement("div");
      parallaxEl.insertBefore(styleRoot, parallaxEl.firstChild);
      createRoot(styleRoot).render(
        <Style {...{ attributes, id: parallaxEl.id }} />
      );

      // rAF-driven; eases toward the scroll position when "Smooth motion" is on.
      smoothScroll(
        parallaxImgEl,
        (y) => parallaxInit(parallaxImgEl, parallaxImgEl.parentElement, y),
        { smooth: isSmooth(attributes) }
      );
    }
  });
};

// Scripts that load late (deferred, or "delay JS until interaction" in caching
// plugins) run after DOMContentLoaded has fired — start right away then.
if ("loading" === document.readyState) {
  document.addEventListener("DOMContentLoaded", init);
} else {
  init();
}
