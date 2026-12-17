import "@fontsource/ibm-plex-sans/400.css";
import "@fontsource/ibm-plex-sans/500.css";
import "@fontsource/ibm-plex-sans/600.css";
import "@fontsource/ibm-plex-serif/400.css";
import "@fontsource/ibm-plex-serif/600.css";
import "@fontsource/ibm-plex-mono/400.css";
import "./style.css";

// Highlight the nav link for the section in view.
const links = new Map(
  Array.from(document.querySelectorAll<HTMLAnchorElement>(".nav-links a")).map((a) => [a.hash.slice(1), a]),
);

const observer = new IntersectionObserver(
  (entries) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      for (const link of links.values()) {
        link.classList.toggle("active", link.hash === `#${entry.target.id}`);
      }
    }
  },
  { rootMargin: "-40% 0px -55% 0px" },
);

for (const id of links.keys()) {
  const section = document.getElementById(id);
  if (section) observer.observe(section);
}
