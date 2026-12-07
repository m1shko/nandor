// The interface's texts are looked up by their English version. To add a
// language, add its translations here: a missing one shows the English.
(function (root) {
  const STRINGS = {
    en: {},
  };

  const language = (navigator.languages || []).map((tag) => tag.slice(0, 2)).find((tag) => STRINGS[tag]) || 'en';

  root.t = (text, values = {}) =>
    (STRINGS[language][text] || text).replace(/\{(\w+)\}/g, (whole, key) => (key in values ? values[key] : whole));

  // Static texts of the page: <span data-t>Text</span>, and attributes with
  // data-t-attr="title".
  root.translatePage = () => {
    document.documentElement.lang = language;
    for (const element of document.querySelectorAll('[data-t]')) element.textContent = root.t(element.textContent.trim());
    for (const element of document.querySelectorAll('[data-t-attr]')) {
      const name = element.dataset.tAttr;
      element.setAttribute(name, root.t(element.getAttribute(name)));
    }
  };
})(globalThis);
