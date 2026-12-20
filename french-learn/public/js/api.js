/* API-обёртка и утилиты — подключается первой на всех страницах */
(function () {
  'use strict';

 async function request(url, options = {}) {
const res = await fetch(url, {
  headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
  credentials: 'same-origin',   // ← обязательно!
  ...options,
});
  if (res.status === 401) {
    const err = new Error('Unauthorized');
    err.status = 401;
    throw err;
  }
  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new Error(`API ${res.status}: ${text || res.statusText}`);
  }
  return res.json();
}

  window.API = {
    get: (url) => request(url),
    post: (url, data) => request(url, { method: 'POST', body: JSON.stringify(data) }),
    async postForm(url, formData) {
      const res = await fetch(url, { method: 'POST', body: formData });
      if (!res.ok) throw new Error(`API ${res.status}`);
      return res.json();
    },
  };

  window.util = {
    $: (sel, root = document) => root.querySelector(sel),
    $$: (sel, root = document) => Array.from(root.querySelectorAll(sel)),

    el(tag, attrs = {}, children = []) {
      const node = document.createElement(tag);
      for (const [k, v] of Object.entries(attrs)) {
        if (k === 'class') node.className = v;
        else if (k === 'text') node.textContent = v;
        else if (k === 'html') node.innerHTML = v;
        else if (k.startsWith('on') && typeof v === 'function')
          node.addEventListener(k.slice(2).toLowerCase(), v);
        else if (k === 'dataset') Object.assign(node.dataset, v);
        else node.setAttribute(k, v);
      }
      (Array.isArray(children) ? children : [children]).forEach((c) =>
        node.appendChild(typeof c === 'string' ? document.createTextNode(c) : c)
      );
      return node;
    },

    shuffle(arr) {
      const a = [...arr];
      for (let i = a.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [a[i], a[j]] = [a[j], a[i]];
      }
      return a;
    },

    escape(s) {
      return String(s).replace(/[&<>"']/g, (c) => ({
        '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
      }[c]));
    },
  };
})();