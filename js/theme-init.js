/*
 * Ранняя установка темы до отрисовки страницы.
 * Подключается в <head> без defer, чтобы не было вспышки тёмной темы
 * у посетителей со светлой системной темой.
 */
(function () {
  "use strict";

  var KEY = "dias-help-theme";
  var theme = null;

  try {
    theme = window.localStorage.getItem(KEY);
  } catch (error) {
    theme = null;
  }

  if (theme !== "light" && theme !== "dark") {
    theme =
      window.matchMedia && window.matchMedia("(prefers-color-scheme: light)").matches
        ? "light"
        : "dark";
  }

  document.documentElement.setAttribute("data-theme", theme);
})();
