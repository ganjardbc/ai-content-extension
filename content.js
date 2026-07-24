// content.js
// Dijalankan lewat chrome.scripting.executeScript, mengembalikan { title, text, url }

(function extractArticle() {
  function cleanText(str) {
    return str.replace(/\s+/g, " ").replace(/\n{2,}/g, "\n\n").trim();
  }

  function scoreNode(node) {
    const text = node.innerText || "";
    const len = text.length;
    const linkDensity =
      (node.querySelectorAll("a").length * 20) / Math.max(len, 1);
    return len - linkDensity * len;
  }

  // Kandidat container: article, main, atau div dengan teks terbanyak
  const candidates = Array.from(
    document.querySelectorAll("article, main, [role='main'], div, section")
  ).filter((el) => (el.innerText || "").length > 200);

  let best = document.body;
  let bestScore = -Infinity;
  for (const el of candidates) {
    const s = scoreNode(el);
    if (s > bestScore) {
      bestScore = s;
      best = el;
    }
  }

  const title =
    document.querySelector("h1")?.innerText?.trim() ||
    document.title ||
    "Untitled";

  let text = best.innerText || document.body.innerText || "";
  text = cleanText(text);

  // Batasi panjang biar hemat token, ambil ~6000 kata pertama
  const words = text.split(" ");
  if (words.length > 6000) {
    text = words.slice(0, 6000).join(" ");
  }

  return { title, text, url: location.href };
})();
