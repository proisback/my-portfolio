// "Demo site" marker shown on every demo: a slim tab on the right edge that
// never covers content and never goes away, so nobody mistakes a fictional
// business for a real one. Tapping it opens a small note with a link back to
// the showcase (two folders up). Shadow DOM keeps each site's CSS out.
//
// Screenshots and recordings can hide it by setting
// sessionStorage['studio-badge-hidden'] = '1' before the page loads.
const HIDE_KEY = 'studio-badge-hidden';

function hiddenForCapture() {
  try {
    return sessionStorage.getItem(HIDE_KEY) === '1';
  } catch {
    return false;
  }
}

class StudioBadge extends HTMLElement {
  connectedCallback() {
    if (this.shadowRoot || hiddenForCapture()) return;
    const root = this.attachShadow({ mode: 'open' });
    root.innerHTML = `
      <style>
        :host {
          position: fixed; right: 0; top: 50%; z-index: 2147483000;
          transform: translateY(-50%);
          font: 500 11px/1.2 ui-monospace, 'SFMono-Regular', Menlo, Consolas, monospace;
          letter-spacing: 0.08em; color: #f4eedd;
        }
        .tab {
          display: flex; justify-content: flex-end; align-items: center;
          width: 44px; min-height: 44px; padding: 0; margin: 0;
          font: inherit; letter-spacing: inherit; color: inherit;
          background: none; border: 0; cursor: pointer;
        }
        .tab span {
          writing-mode: vertical-rl; text-transform: uppercase;
          padding: 10px 5px; background: rgba(18, 23, 42, 0.94);
          border: 1px solid rgba(244, 238, 221, 0.3); border-right: 0;
        }
        .note {
          position: absolute; right: 30px; top: 50%; width: max-content; max-width: min(260px, calc(100vw - 48px));
          padding: 12px 14px; letter-spacing: 0.02em; font-size: 12px; line-height: 1.5;
          background: rgba(18, 23, 42, 0.97); border: 1px solid rgba(244, 238, 221, 0.3);
          transform-origin: right center;
          transform: translateY(-50%) scale(0.95); opacity: 0; visibility: hidden;
          transition: transform 150ms cubic-bezier(0.23, 1, 0.32, 1), opacity 150ms cubic-bezier(0.23, 1, 0.32, 1), visibility 0s 150ms;
        }
        :host([open]) .note {
          transform: translateY(-50%) scale(1); opacity: 1; visibility: visible;
          transition: transform 250ms cubic-bezier(0.23, 1, 0.32, 1), opacity 250ms cubic-bezier(0.23, 1, 0.32, 1), visibility 0s;
        }
        p { margin: 0 0 8px; }
        a { color: #ffd27a; text-decoration: underline; text-underline-offset: 3px; }
        a:focus-visible, button:focus-visible { outline: 2px solid #ffd27a; outline-offset: 2px; }
        @media (prefers-reduced-motion: reduce) {
          .note, :host([open]) .note { transition: opacity 100ms linear, visibility 0s; transform: translateY(-50%); }
        }
        @media (forced-colors: active) { .tab span, .note { border: 1px solid CanvasText; } }
        @media print { :host { display: none; } }
      </style>
      <button class="tab" type="button" aria-expanded="false" aria-controls="note"><span>Demo site</span></button>
      <div class="note" id="note" role="note">
        <p>This business is fictional. The site is a working demo: forms send nothing.</p>
        <a href="../../index.html">See all demos</a>
      </div>`;

    const tab = root.querySelector('.tab');
    const set = (open) => {
      this.toggleAttribute('open', open);
      tab.setAttribute('aria-expanded', String(open));
    };
    tab.addEventListener('click', () => set(!this.hasAttribute('open')));
    this.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && this.hasAttribute('open')) {
        set(false);
        tab.focus();
      }
    });
    this._outside = (e) => {
      if (this.hasAttribute('open') && !e.composedPath().includes(this)) set(false);
    };
    document.addEventListener('pointerdown', this._outside);
  }

  disconnectedCallback() {
    if (this._outside) document.removeEventListener('pointerdown', this._outside);
  }
}

if (!customElements.get('studio-badge')) customElements.define('studio-badge', StudioBadge);
if (!document.querySelector('studio-badge')) document.body.appendChild(document.createElement('studio-badge'));
