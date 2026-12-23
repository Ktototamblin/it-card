/*
 * Логика сайта: переключение языков, меню, анимации и интерактивные эффекты.
 * Работает без сборщика и внешних библиотек.
 */
(function () {
  "use strict";

  var STORAGE_KEY = "dias-help-language";
  var THEME_KEY = "dias-help-theme";
  var DEFAULT_LANG = "kz";
  var SUPPORTED = ["kz", "ru", "en"];
  var OG_LOCALES = { kz: "kk_KZ", ru: "ru_RU", en: "en_US" };
  var DEFAULT_OG_IMAGE = "assets/og-image.png";
  var CONTACT_SCHEMES = { "http:": true, "https:": true, "mailto:": true, "tel:": true };
  var SITE_SCHEMES = { "http:": true, "https:": true };
  var THEME_COLORS = { dark: "#060913", light: "#f3f6fd" };

  /* Страница открыта в iframe предпросмотра из settings.html */
  var previewMode =
    window.parent !== window &&
    /[?&]preview=1(?:&|$)/.test(window.location.search || "");

  var translations = window.TRANSLATIONS || {};
  var config = window.SITE_CONFIG || {};
  var absoluteMetaApplied = false;

  var currentLang = DEFAULT_LANG;
  var currentTheme = "dark";
  var reduceMotionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
  var finePointerQuery = window.matchMedia("(hover: hover) and (pointer: fine)");
  var lightSchemeQuery = window.matchMedia("(prefers-color-scheme: light)");

  function isSupported(lang) {
    return SUPPORTED.indexOf(lang) !== -1;
  }

  /* ---------- Язык ---------- */

  function readStoredLanguage() {
    try {
      var stored = window.localStorage.getItem(STORAGE_KEY);
      return isSupported(stored) ? stored : null;
    } catch (error) {
      return null;
    }
  }

  function storeLanguage(lang) {
    try {
      window.localStorage.setItem(STORAGE_KEY, lang);
    } catch (error) {
      /* Приватный режим или отключённое хранилище — просто продолжаем без сохранения. */
    }
  }

  function detectBrowserLanguage() {
    var list = [];
    try {
      if (navigator.languages && navigator.languages.length) {
        list = Array.prototype.slice.call(navigator.languages);
      } else if (navigator.language) {
        list = [navigator.language];
      }
    } catch (error) {
      list = [];
    }

    /* Берём первый поддерживаемый язык из списка предпочтений системы. */
    for (var i = 0; i < list.length; i += 1) {
      var primary = String(list[i] || "").toLowerCase().split(/[-_]/)[0];
      if (primary === "kk" || primary === "kz") return "kz";
      if (primary === "ru") return "ru";
      if (primary === "en") return "en";
    }
    return DEFAULT_LANG;
  }

  function lookup(dict, key) {
    return key.split(".").reduce(function (value, part) {
      if (value && typeof value === "object" && part in value) {
        return value[part];
      }
      return undefined;
    }, dict);
  }

  function translate(key, lang) {
    var value = lookup(translations[lang] || {}, key);
    if (typeof value !== "string") {
      value = lookup(translations[DEFAULT_LANG] || {}, key);
    }
    return typeof value === "string" ? value : key;
  }

  function setMeta(selector, value) {
    var element = document.querySelector(selector);
    if (element) element.setAttribute("content", value);
  }

  function applyLanguage(lang, options) {
    if (!isSupported(lang)) lang = DEFAULT_LANG;
    var persist = !options || options.persist !== false;
    var dict = translations[lang] || translations[DEFAULT_LANG] || {};
    var meta = dict.meta || {};

    currentLang = lang;
    document.documentElement.lang = dict.htmlLang || lang;
    document.documentElement.setAttribute("data-active-lang", lang);

    /* Meta title / description и Open Graph */
    if (meta.title) {
      document.title = meta.title;
      setMeta('meta[property="og:title"]', meta.title);
      setMeta('meta[name="twitter:title"]', meta.title);
    }
    if (meta.description) {
      setMeta('meta[name="description"]', meta.description);
      setMeta('meta[property="og:description"]', meta.description);
      setMeta('meta[name="twitter:description"]', meta.description);
    }
    setMeta('meta[property="og:locale"]', OG_LOCALES[lang] || OG_LOCALES[DEFAULT_LANG]);

    /* Имя автора и название сайта в мета-тегах — из текущего перевода */
    if (dict.brand) {
      if (typeof dict.brand.name === "string" && dict.brand.name) {
        setMeta('meta[name="author"]', dict.brand.name);
      }
      var siteName = [dict.brand.name, dict.brand.tagline]
        .filter(function (part) {
          return typeof part === "string" && part.trim();
        })
        .join(" — ");
      if (siteName) setMeta('meta[property="og:site_name"]', siteName);
    }

    /* Тексты */
    var textNodes = document.querySelectorAll("[data-i18n]");
    for (var i = 0; i < textNodes.length; i += 1) {
      textNodes[i].textContent = translate(textNodes[i].getAttribute("data-i18n"), lang);
    }

    /* Aria-label и другие атрибуты */
    var ariaNodes = document.querySelectorAll("[data-i18n-aria-label]");
    for (var j = 0; j < ariaNodes.length; j += 1) {
      ariaNodes[j].setAttribute(
        "aria-label",
        translate(ariaNodes[j].getAttribute("data-i18n-aria-label"), lang)
      );
    }

    /* Активный язык во всех переключателях */
    var buttons = document.querySelectorAll("button[data-lang]");
    for (var k = 0; k < buttons.length; k += 1) {
      var button = buttons[k];
      var isActive = button.getAttribute("data-lang") === lang;
      button.setAttribute("aria-pressed", isActive ? "true" : "false");
      button.classList.toggle("is-active", isActive);
    }

    if (persist) storeLanguage(lang);
    syncThemeButtons();
  }

  /* ---------- Тема: светлая / тёмная ---------- */

  function readStoredTheme() {
    try {
      var stored = window.localStorage.getItem(THEME_KEY);
      return stored === "light" || stored === "dark" ? stored : null;
    } catch (error) {
      return null;
    }
  }

  function storeTheme(theme) {
    try {
      window.localStorage.setItem(THEME_KEY, theme);
    } catch (error) {
      /* Хранилище недоступно — тема просто не запомнится. */
    }
  }

  function systemTheme() {
    return lightSchemeQuery && lightSchemeQuery.matches ? "light" : "dark";
  }

  function syncThemeButtons() {
    var buttons = document.querySelectorAll("[data-theme-toggle]");
    if (!buttons.length) return;
    var isLight = currentTheme === "light";
    var label = translate(isLight ? "theme.toDark" : "theme.toLight", currentLang);

    for (var i = 0; i < buttons.length; i += 1) {
      var button = buttons[i];
      button.setAttribute("aria-label", label);
      button.setAttribute("title", label);
      var text = button.querySelector("[data-theme-label]");
      if (text) text.textContent = label;
    }
  }

  function applyTheme(theme, options) {
    var persist = !options || options.persist !== false;
    currentTheme = theme === "light" ? "light" : "dark";
    document.documentElement.setAttribute("data-theme", currentTheme);

    setMeta('meta[name="color-scheme"]', currentTheme === "light" ? "light dark" : "dark light");
    setMeta('meta[name="theme-color"]', THEME_COLORS[currentTheme]);

    syncThemeButtons();
    if (persist) storeTheme(currentTheme);
  }

  function initTheme() {
    applyTheme(readStoredTheme() || systemTheme(), { persist: false });

    var buttons = document.querySelectorAll("[data-theme-toggle]");
    for (var i = 0; i < buttons.length; i += 1) {
      buttons[i].addEventListener("click", function () {
        applyTheme(currentTheme === "light" ? "dark" : "light", { persist: !previewMode });
      });
    }

    /* Если пользователь не выбирал тему вручную, следуем за системной. */
    if (lightSchemeQuery) {
      var onSchemeChange = function () {
        if (previewMode) return;
        if (!readStoredTheme()) applyTheme(systemTheme(), { persist: false });
      };
      if (typeof lightSchemeQuery.addEventListener === "function") {
        lightSchemeQuery.addEventListener("change", onSchemeChange);
      } else if (typeof lightSchemeQuery.addListener === "function") {
        lightSchemeQuery.addListener(onSchemeChange);
      }
    }
  }

  function initStorageSync() {
    window.addEventListener("storage", function (event) {
      if (previewMode) return;

      if (event.key === STORAGE_KEY) {
        if (isSupported(event.newValue) && event.newValue !== currentLang) {
          applyLanguage(event.newValue, { persist: false });
        }
      } else if (event.key === THEME_KEY) {
        var next = event.newValue === "light" || event.newValue === "dark" ? event.newValue : null;
        applyTheme(next || systemTheme(), { persist: false });
      }
    });
  }

  function initLanguageSwitchers() {
    var buttons = document.querySelectorAll("button[data-lang]");
    for (var i = 0; i < buttons.length; i += 1) {
      buttons[i].addEventListener("click", function (event) {
        var lang = event.currentTarget.getAttribute("data-lang");
        if (lang && lang !== currentLang) {
          applyLanguage(lang, { persist: !previewMode });
        }
      });
    }
  }

  /* ---------- Контакты из js/config.js ---------- */

  function safeUrl(value, allowedSchemes) {
    if (typeof value !== "string") return null;
    var trimmed = value.trim();
    if (!trimmed) return null;
    try {
      var parsed = new URL(trimmed, window.location.href);
      if (!allowedSchemes[parsed.protocol]) return null;
      return trimmed;
    } catch (error) {
      return null;
    }
  }

  function applyConfig() {
    var contactTypes = ["whatsapp", "telegram", "email"];

    contactTypes.forEach(function (type) {
      var item = config[type];
      if (!item) return;

      var links = document.querySelectorAll('[data-contact-link="' + type + '"]');
      var safeHref = safeUrl(item.url, CONTACT_SCHEMES);
      if (safeHref) {
        for (var i = 0; i < links.length; i += 1) {
          links[i].setAttribute("href", safeHref);
        }
      }

      if (typeof item.label === "string" && item.label) {
        var labels = document.querySelectorAll('[data-contact-label="' + type + '"]');
        for (var j = 0; j < labels.length; j += 1) {
          labels[j].textContent = item.label;
        }
      }
    });

    /* Абсолютные ссылки для Open Graph, если указан адрес сайта */
    if (typeof config.siteUrl === "string" && config.siteUrl.trim()) {
      try {
        var siteUrl = safeUrl(config.siteUrl, SITE_SCHEMES);
        if (!siteUrl) throw new Error("unsupported-site-url");
        var pageUrl = new URL(siteUrl.replace(/\/?$/, "/")).href;
        var imageUrl = new URL(DEFAULT_OG_IMAGE, pageUrl).href;

        setMeta('meta[property="og:image"]', imageUrl);
        setMeta('meta[name="twitter:image"]', imageUrl);

        var ogUrl = document.querySelector('meta[property="og:url"]');
        if (!ogUrl) {
          ogUrl = document.createElement("meta");
          ogUrl.setAttribute("property", "og:url");
          ogUrl.setAttribute("data-generated", "true");
          document.head.appendChild(ogUrl);
        }
        ogUrl.setAttribute("content", pageUrl);

        var canonical = document.querySelector('link[rel="canonical"]');
        if (!canonical) {
          canonical = document.createElement("link");
          canonical.setAttribute("rel", "canonical");
          canonical.setAttribute("data-generated", "true");
          document.head.appendChild(canonical);
        }
        canonical.setAttribute("href", pageUrl);
        absoluteMetaApplied = true;
      } catch (error) {
        /* Некорректный адрес в конфиге не должен ломать сайт. */
      }
    } else if (absoluteMetaApplied) {
      /* Адрес сайта очистили (например, в предпросмотре настроек) — возвращаем исходные значения */
      setMeta('meta[property="og:image"]', DEFAULT_OG_IMAGE);
      setMeta('meta[name="twitter:image"]', DEFAULT_OG_IMAGE);
      var generatedUrl = document.querySelector('meta[property="og:url"][data-generated="true"]');
      if (generatedUrl) generatedUrl.parentNode.removeChild(generatedUrl);
      var generatedCanonical = document.querySelector('link[rel="canonical"][data-generated="true"]');
      if (generatedCanonical) generatedCanonical.parentNode.removeChild(generatedCanonical);
      absoluteMetaApplied = false;
    }
  }

  function initYear() {
    var year = String(new Date().getFullYear());
    var nodes = document.querySelectorAll("[data-year]");
    for (var i = 0; i < nodes.length; i += 1) {
      nodes[i].textContent = year;
    }
  }

  /* ---------- Мобильное меню ---------- */

  function initMobileMenu() {
    var header = document.getElementById("site-header");
    var nav = document.getElementById("primary-nav");
    var toggle = document.getElementById("menu-toggle");
    if (!header || !nav || !toggle) return;

    var desktopQuery = window.matchMedia("(min-width: 1080px)");

    function isOpen() {
      return nav.classList.contains("is-open");
    }

    function openMenu() {
      nav.classList.add("is-open");
      header.classList.add("is-menu-open");
      toggle.setAttribute("aria-expanded", "true");
      var firstLink = nav.querySelector("a");
      if (firstLink) {
        /* Ждём следующий кадр, чтобы панель успела стать видимой для focus() */
        window.requestAnimationFrame(function () {
          if (isOpen()) firstLink.focus({ preventScroll: true });
        });
      }
    }

    function closeMenu(returnFocus) {
      if (!isOpen()) return;
      nav.classList.remove("is-open");
      header.classList.remove("is-menu-open");
      toggle.setAttribute("aria-expanded", "false");
      if (returnFocus) toggle.focus({ preventScroll: true });
    }

    toggle.addEventListener("click", function () {
      if (isOpen()) closeMenu(true);
      else openMenu();
    });

    /* Переход по ссылке меню закрывает панель */
    nav.addEventListener("click", function (event) {
      var link = event.target.closest ? event.target.closest("a") : null;
      if (link) closeMenu(false);
    });

    document.addEventListener("pointerdown", function (event) {
      if (isOpen() && !header.contains(event.target)) closeMenu(false);
    });

    document.addEventListener("keydown", function (event) {
      if (event.key === "Escape" && isOpen()) {
        event.preventDefault();
        closeMenu(true);
      }
    });

    function handleBreakpointChange(event) {
      if (event.matches) closeMenu(false);
    }

    if (typeof desktopQuery.addEventListener === "function") {
      desktopQuery.addEventListener("change", handleBreakpointChange);
    } else if (typeof desktopQuery.addListener === "function") {
      desktopQuery.addListener(handleBreakpointChange);
    }
  }

  /* ---------- Шапка, активный пункт меню ---------- */

  function initHeaderAndNav() {
    var header = document.getElementById("site-header");
    if (!header) return;

    var navLinks = Array.prototype.slice.call(document.querySelectorAll(".nav-link[data-nav]"));
    var sectionIds = ["home", "services", "about", "contacts"];
    var sections = sectionIds.map(function (id) {
      return document.getElementById(id);
    });

    var ticking = false;

    function update() {
      ticking = false;

      header.classList.toggle("is-scrolled", window.scrollY > 12);

      var headerHeight = header.offsetHeight || 76;
      var probe = window.scrollY + headerHeight + window.innerHeight * 0.32;
      var activeId = "home";

      for (var i = 0; i < sections.length; i += 1) {
        var section = sections[i];
        if (!section) continue;
        var top = section.getBoundingClientRect().top + window.scrollY;
        if (top <= probe) activeId = section.id;
      }

      /* У самого низа страницы всегда активны «Контакты» */
      var doc = document.documentElement;
      if (window.innerHeight + window.scrollY >= doc.scrollHeight - 4) {
        activeId = "contacts";
      }

      for (var j = 0; j < navLinks.length; j += 1) {
        var link = navLinks[j];
        var active = link.getAttribute("data-nav") === activeId;
        link.classList.toggle("is-active", active);
        if (active) link.setAttribute("aria-current", "location");
        else link.removeAttribute("aria-current");
      }
    }

    function requestUpdate() {
      if (!ticking) {
        ticking = true;
        window.requestAnimationFrame(update);
      }
    }

    window.addEventListener("scroll", requestUpdate, { passive: true });
    window.addEventListener("resize", requestUpdate);
    update();
  }

  /* ---------- Появление блоков при прокрутке ---------- */

  function initReveal() {
    var elements = Array.prototype.slice.call(document.querySelectorAll(".reveal"));
    if (!elements.length) return;

    var canAnimate =
      "IntersectionObserver" in window &&
      !(reduceMotionQuery && reduceMotionQuery.matches);

    if (!canAnimate) return;

    document.documentElement.classList.add("reveal-ready");

    var observer = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-visible");
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.08, rootMargin: "0px 0px -6% 0px" }
    );

    elements.forEach(function (element) {
      observer.observe(element);
    });
  }

  /* ---------- Лёгкий 3D-наклон первого экрана ---------- */

  function initHeroTilt() {
    var visual = document.querySelector(".hero-visual");
    var stage = visual ? visual.querySelector(".hero-stage") : null;
    if (!visual || !stage) return;
    if (!finePointerQuery || !finePointerQuery.matches) return;
    if (reduceMotionQuery && reduceMotionQuery.matches) return;

    var frame = null;

    visual.addEventListener("pointermove", function (event) {
      if (frame) return;
      frame = window.requestAnimationFrame(function () {
        frame = null;
        var rect = visual.getBoundingClientRect();
        if (!rect.width || !rect.height) return;
        var px = (event.clientX - rect.left) / rect.width - 0.5;
        var py = (event.clientY - rect.top) / rect.height - 0.5;
        stage.style.setProperty("--ry", (px * 4.5).toFixed(2) + "deg");
        stage.style.setProperty("--rx", (-py * 3.5).toFixed(2) + "deg");
        /* Мягкий блик внутри «окна диагностики» следует за курсором */
        stage.style.setProperty("--hx", ((px + 0.5) * 100).toFixed(1) + "%");
        stage.style.setProperty("--hy", ((py + 0.5) * 100).toFixed(1) + "%");
      });
    });

    visual.addEventListener("pointerleave", function () {
      stage.style.setProperty("--ry", "0deg");
      stage.style.setProperty("--rx", "0deg");
      stage.style.setProperty("--hx", "50%");
      stage.style.setProperty("--hy", "0%");
    });
  }

  /* ---------- Подсветка карточек за курсором ---------- */

  function initCardSpotlight() {
    if (!finePointerQuery || !finePointerQuery.matches) return;
    if (reduceMotionQuery && reduceMotionQuery.matches) return;

    var cards = document.querySelectorAll(
      ".service-card, .why-item, .process-step, .contact-card"
    );
    for (var i = 0; i < cards.length; i += 1) {
      (function (card) {
        card.addEventListener("pointermove", function (event) {
          var rect = card.getBoundingClientRect();
          if (!rect.width || !rect.height) return;
          card.style.setProperty("--mx", (event.clientX - rect.left).toFixed(0) + "px");
          card.style.setProperty("--my", (event.clientY - rect.top).toFixed(0) + "px");
        });
      })(cards[i]);
    }
  }

  /* ---------- Предпросмотр из меню настроек (settings.html) ---------- */

  function scrollPreviewTo(selector) {
    var target = null;
    try {
      target = document.querySelector(selector);
    } catch (error) {
      target = null;
    }

    var behavior = reduceMotionQuery && reduceMotionQuery.matches ? "auto" : "smooth";

    if (!target) {
      window.scrollTo({ top: 0, behavior: behavior });
      return;
    }

    if (selector === ".site-footer") {
      window.scrollTo({ top: document.documentElement.scrollHeight, behavior: behavior });
      return;
    }

    var header = document.getElementById("site-header");
    var offset = (header ? header.offsetHeight : 76) + 10;
    var top = target.getBoundingClientRect().top + window.scrollY - offset;
    window.scrollTo({ top: Math.max(0, top), behavior: behavior });
  }

  function initPreviewBridge() {
    document.documentElement.classList.add("is-preview");

    window.addEventListener("message", function (event) {
      /* Предпросмотр слушает только сообщения от родительской страницы того же origin. */
      if (event.source !== window.parent) return;
      if (window.location.protocol !== "file:" && event.origin !== window.location.origin) return;

      var data = event.data;
      if (!data || data.type !== "dias-settings-preview") return;
      if (!data.config || typeof data.config !== "object") return;
      if (!data.translations || typeof data.translations !== "object") return;
      if (!data.translations[DEFAULT_LANG] || typeof data.translations[DEFAULT_LANG] !== "object") return;

      config = data.config;
      translations = data.translations;
      applyConfig();
      applyLanguage(isSupported(data.lang) ? data.lang : currentLang, { persist: false });
      if (data.theme === "light" || data.theme === "dark") {
        applyTheme(data.theme, { persist: false });
      }

      if (data.scrollTo) scrollPreviewTo(data.scrollTo);
    });
  }

  /* ---------- Запуск ---------- */

  function init() {
    if (previewMode) initPreviewBridge();

    applyConfig();
    initTheme();
    initStorageSync();
    initYear();
    initLanguageSwitchers();
    initMobileMenu();
    initHeaderAndNav();
    initReveal();
    initHeroTilt();
    initCardSpotlight();

    /* Сохранённый выбор пользователя важнее системного; автоопределение не записываем. */
    applyLanguage(readStoredLanguage() || detectBrowserLanguage(), { persist: false });
  }

  init();
})();
