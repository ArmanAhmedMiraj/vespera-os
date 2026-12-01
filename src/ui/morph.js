// Updates a DOM element to match new HTML while keeping the elements that did not change.
// Re-rendering the inspector with innerHTML several times a second would destroy the buttons
// under the user's cursor and swallow clicks; patching in place keeps them alive.

export function morph(target, html) {
  const tpl = document.createElement('template');
  tpl.innerHTML = html.trim();
  patchChildren(target, tpl.content);
}

function patchChildren(oldParent, newParent) {
  const oldNodes = [...oldParent.childNodes];
  const newNodes = [...newParent.childNodes];
  newNodes.forEach((n, i) => {
    const o = oldNodes[i];
    if (!o) { oldParent.appendChild(n.cloneNode(true)); return; }
    if (o.nodeType !== n.nodeType || o.nodeName !== n.nodeName) {
      oldParent.replaceChild(n.cloneNode(true), o);
      return;
    }
    if (o.nodeType === Node.TEXT_NODE || o.nodeType === Node.COMMENT_NODE) {
      if (o.nodeValue !== n.nodeValue) o.nodeValue = n.nodeValue;
      return;
    }
    patchAttributes(o, n);
    patchChildren(o, n);
  });
  for (let i = oldNodes.length - 1; i >= newNodes.length; i--) oldNodes[i].remove();
}

function patchAttributes(o, n) {
  for (const { name } of [...o.attributes]) {
    if (!n.hasAttribute(name)) o.removeAttribute(name);
  }
  for (const { name, value } of [...n.attributes]) {
    if (o.getAttribute(name) !== value) o.setAttribute(name, value);
  }
}
