// Small "demo site" tag shown on every demo. Shadow DOM keeps each site's
// CSS from leaking in or out. The showcase lives two folders up.
const KEY = 'studio-badge-hidden';

class StudioBadge extends HTMLElement {
  connectedCallback() {
    if (sessionStorage.getItem(KEY) === '1') return;
    const root = this.attachShadow({ mode: 'open' });
    root.innerHTML = `
      <style>
        :host { position: fixed; left: 12px; bottom: 12px; z-index: 2147483000; }
        .tag {
          display: flex; align-items: center; gap: 10px;
          font: 500 12px/1.2 ui-monospace, 'SFMono-Regular', Menlo, Consolas, monospace;
          letter-spacing: 0.02em;
          color: #f4eedd; background: rgba(18, 23, 42, 0.94);
          border: 1px solid rgba(244, 238, 221, 0.28);
          padding: 8px 8px 8px 12px;
        }
        a { color: #ffd27a; text-decoration: underline; text-underline-offset: 3px; }
        a:focus-visible, button:focus-visible { outline: 2px solid #ffd27a; outline-offset: 2px; }
        button {
          font: inherit; color: inherit; background: none; border: 0; cursor: pointer;
          width: 28px; height: 28px; line-height: 1; font-size: 16px;
        }
        @media (max-width: 480px) { .long { display: none; } }
        @media print { :host { display: none; } }
      </style>
      <div class="tag" role="note">
        <span>Demo site<span class="long">, fictional business</span></span>
        <a href="../../">All demos</a>
        <button type="button" aria-label="Hide this note">&times;</button>
      </div>`;
    root.querySelector('button').addEventListener('click', () => {
      sessionStorage.setItem(KEY, '1');
      this.remove();
    });
  }
}

if (!customElements.get('studio-badge')) customElements.define('studio-badge', StudioBadge);
if (!document.querySelector('studio-badge')) document.body.appendChild(document.createElement('studio-badge'));
