// components.js - small HTML pieces that several pages share.

// <div class="card ..."> wrapper
const card = (cls, inner) => `<div class="card ${cls || ''}">${inner}</div>`;

// Title block at the top of each page. action = optional button on the other side.
function pageHead(eyebrow, title, desc, action) {
  return `<div class="page-head"><div>${eyebrow ? `<span class="eyebrow">${eyebrow}</span>` : ''}<h1>${title}</h1><p>${desc}</p></div>${action || ''}</div>`;
}
