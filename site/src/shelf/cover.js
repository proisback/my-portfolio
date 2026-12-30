// A book's front cover. Used at build time (book pages, face-out books) and in
// the browser (the book that flies off the shelf), so it stays dependency free.
export const dir = (base, slug) => `${base}case-studies/${slug}/`;

export function coverHtml(b, base, tag = 'p') {
  const logos = b.logos.map((l) => `<img src="${base}case-studies/logos/${l}.webp" alt="" height="52">`).join('');
  return `<div class="cv" style="--acc:${b.acc};--bg:${b.bg};--top:${b.top}">
  <img class="cv-img" src="${dir(base, b.slug)}cover.webp" alt="${b.alt}" width="900" height="1600" decoding="sync">
  <div class="cv-shade"></div>
  <div class="cv-top">${logos ? `<span class="cv-logo">${logos}</span>` : ''}<${tag} class="cv-title">${b.h1}</${tag}></div>
  <div class="cv-low"><p class="cv-lead">${b.lead}</p><p class="cv-by"><b>Prateek Mehta</b> · Agar Me Iska PM Hota Toh, episode ${b.ep}</p></div>
</div>`;
}
