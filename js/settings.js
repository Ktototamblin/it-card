/*
 * Меню настроек сайта (settings.html).
 * Работает полностью в браузере: редактирует контакты и тексты, показывает
 * предпросмотр и готовит обновлённые js/config.js и js/translations.js.
 * Без сборщика, backend и внешних библиотек.
 */
(function () {
  "use strict";

  var DRAFT_KEY = "dias-help-settings-draft";
  var DRAFT_VERSION = 1;
  var THEME_KEY = "dias-help-theme";
  var THEME_COLORS = { dark: "#060913", light: "#f3f6fd" };
  var LANGS = ["kz", "ru", "en"];
  var LANG_NAMES = { kz: "Қазақша", ru: "Русский", en: "English" };
  var CONTACT_TYPES = ["whatsapp", "telegram", "email"];
  var CONTACT_AUTO_HINTS = {
    whatsapp: "В номере не найдено цифр — введите номер, например +7 700 123 45 67.",
    telegram: "Введите имя пользователя, например @username.",
    email: "Введите адрес почты, например you@example.com."
  };

  /* ---------- Утилиты ---------- */

  function clone(value) {
    return JSON.parse(JSON.stringify(value));
  }

  function byId(id) {
    return document.getElementById(id);
  }

  function escapeHtml(value) {
    return String(value == null ? "" : value).replace(/[&<>"']/g, function (ch) {
      if (ch === "&") return "&amp;";
      if (ch === "<") return "&lt;";
      if (ch === ">") return "&gt;";
      if (ch === '"') return "&quot;";
      return "&#39;";
    });
  }

  function trimValue(value) {
    return String(value == null ? "" : value).trim();
  }

  function getPath(obj, path) {
    return path.split(".").reduce(function (value, part) {
      if (value && typeof value === "object" && part in value) return value[part];
      return undefined;
    }, obj);
  }

  function setPath(obj, path, value) {
    var parts = path.split(".");
    var target = obj;
    for (var i = 0; i < parts.length - 1; i += 1) {
      var part = parts[i];
      if (!target[part] || typeof target[part] !== "object") target[part] = {};
      target = target[part];
    }
    target[parts[parts.length - 1]] = value;
  }

  function flattenKeys(obj, prefix, out) {
    Object.keys(obj || {}).forEach(function (key) {
      if (!prefix && key === "htmlLang") return;
      var value = obj[key];
      var path = prefix ? prefix + "." + key : key;
      if (value && typeof value === "object" && !Array.isArray(value)) flattenKeys(value, path, out);
      else if (typeof value === "string") out.push(path);
    });
    return out;
  }

  function pluralFields(n) {
    var abs = Math.abs(n) % 100;
    var last = abs % 10;
    if (abs > 10 && abs < 20) return "полей";
    if (last > 1 && last < 5) return "поля";
    if (last === 1) return "поле";
    return "полей";
  }

  /* ---------- Исходные данные из файлов сайта ---------- */

  function normalizeConfig(raw) {
    raw = raw && typeof raw === "object" ? raw : {};

    function part(name, defaultUrl, defaultLabel) {
      var item = raw[name] && typeof raw[name] === "object" ? raw[name] : {};
      return {
        url: typeof item.url === "string" ? item.url : defaultUrl,
        label: typeof item.label === "string" ? item.label : defaultLabel
      };
    }

    return {
      whatsapp: part("whatsapp", "https://wa.me/77000000000", "+7 700 000 00 00"),
      telegram: part("telegram", "https://t.me/dias_help", "@dias_help"),
      email: part("email", "mailto:hello@example.com", "hello@example.com"),
      siteUrl: typeof raw.siteUrl === "string" ? raw.siteUrl : ""
    };
  }

  function normalizeTranslations(raw) {
    raw = raw && typeof raw === "object" ? raw : {};
    var out = clone(raw);
    LANGS.forEach(function (lang) {
      if (!out[lang] || typeof out[lang] !== "object") out[lang] = {};
      if (typeof out[lang].htmlLang !== "string") out[lang].htmlLang = lang === "kz" ? "kk" : lang;
    });
    return out;
  }

  function collectAllKeys(translations) {
    var ordered = [];
    var seen = {};
    function add(list) {
      list.forEach(function (key) {
        if (!seen[key]) {
          seen[key] = true;
          ordered.push(key);
        }
      });
    }
    LANGS.forEach(function (lang) {
      add(flattenKeys(translations[lang] || {}, "", []));
    });
    return ordered;
  }

  /* ---------- Схема разделов и полей редактора ---------- */

  var SCHEMA = [
    {
      id: "seo",
      title: "Заголовок и описание",
      intro: "Показываются во вкладке браузера, в поисковой выдаче и при отправке ссылки в мессенджерах.",
      preview: "#home",
      groups: [
        {
          fields: [
            { key: "meta.title", label: "Заголовок вкладки (title)", hint: "Короткое название страницы. Оптимально — 50–60 символов." },
            { key: "meta.description", label: "Описание для поиска (description)", hint: "1–2 предложения о сайте. Оптимально — 120–160 символов.", type: "area" }
          ]
        }
      ]
    },
    {
      id: "brand",
      title: "Имя, шапка и меню",
      intro: "Имя и подпись в шапке и подвале, пункты навигации и служебные подписи для скринридеров.",
      preview: "#home",
      groups: [
        {
          title: "Имя и подпись",
          fields: [
            { key: "brand.name", label: "Имя специалиста", hint: "Показывается в шапке, подвале и заголовке вкладки. При изменении автоматически заменяется в остальных текстах этого языка." },
            { key: "brand.tagline", label: "Подпись под именем", hint: "Например: «IT-помощник»." },
            { key: "brand.homeLabel", label: "Подпись ссылки-логотипа", hint: "Читается скринридером: «Имя — перейти на главную»." }
          ]
        },
        {
          title: "Пункты меню",
          fields: [
            { key: "nav.home", label: "Пункт меню «Главная»" },
            { key: "nav.services", label: "Пункт меню «Услуги»" },
            { key: "nav.about", label: "Пункт меню «Обо мне»" },
            { key: "nav.contacts", label: "Пункт меню «Контакты»" },
            { key: "nav.menu", label: "Подпись кнопки мобильного меню" },
            { key: "nav.primaryLabel", label: "Название главного меню (для доступности)" }
          ]
        },
        {
          title: "Служебные подписи",
          fields: [
            { key: "a11y.skip", label: "Ссылка «Перейти к содержанию»", hint: "Появляется при нажатии Tab в самом начале страницы." },
            { key: "a11y.newTab", label: "Пометка «Откроется в новой вкладке»", hint: "Дополняет внешние ссылки для скринридеров." }
          ]
        }
      ]
    },
    {
      id: "hero",
      title: "Первый экран",
      intro: "Заголовок, подзаголовок, кнопки и подписи в окне «Проверка системы».",
      preview: "#home",
      groups: [
        {
          title: "Главные тексты",
          fields: [
            { key: "hero.badge", label: "Плашка над заголовком" },
            { key: "hero.titleTop", label: "Заголовок — первая строка" },
            { key: "hero.titleAccent", label: "Заголовок — вторая строка (с градиентом)" },
            { key: "hero.subtitle", label: "Подзаголовок", type: "area" },
            { key: "hero.ctaContact", label: "Кнопка «Связаться»" },
            { key: "hero.ctaServices", label: "Кнопка «Посмотреть услуги»" }
          ]
        },
        {
          title: "Преимущества под кнопками",
          fields: [
            { key: "hero.points.plain", label: "Пункт 1" },
            { key: "hero.points.cost", label: "Пункт 2" },
            { key: "hero.points.everyday", label: "Пункт 3" }
          ]
        },
        {
          title: "Окно «Проверка системы»",
          fields: [
            { key: "hero.visual.windowTitle", label: "Заголовок окна" },
            { key: "hero.visual.online", label: "Статус «на связи»" },
            { key: "hero.visual.checkSystem", label: "Строка «Система»" },
            { key: "hero.visual.checkDrivers", label: "Строка «Драйверы»" },
            { key: "hero.visual.checkNetwork", label: "Строка «Сеть»" },
            { key: "hero.visual.checkApps", label: "Строка «Программы»" },
            { key: "hero.visual.statusOk", label: "Статус готовности" },
            { key: "hero.visual.progressLabel", label: "Подпись прогресс-бара" },
            { key: "hero.visual.floatTuned", label: "Плавающая карточка 1" },
            { key: "hero.visual.floatPlain", label: "Плавающая карточка 2" }
          ]
        }
      ]
    },
    {
      id: "services",
      title: "Услуги",
      intro: "Заголовок раздела и девять карточек: название и описание каждой услуги.",
      preview: "#services",
      groups: [
        {
          title: "Заголовок раздела",
          fields: [
            { key: "services.eyebrow", label: "Надзаголовок" },
            { key: "services.title", label: "Заголовок раздела" },
            { key: "services.subtitle", label: "Подзаголовок", type: "area" }
          ]
        },
        {
          title: "Услуга 1 · Диагностика",
          fields: [
            { key: "services.items.diagnostics.title", label: "Название услуги" },
            { key: "services.items.diagnostics.desc", label: "Описание услуги", type: "area" }
          ]
        },
        {
          title: "Услуга 2 · Драйверы",
          fields: [
            { key: "services.items.drivers.title", label: "Название услуги" },
            { key: "services.items.drivers.desc", label: "Описание услуги", type: "area" }
          ]
        },
        {
          title: "Услуга 3 · Программы",
          fields: [
            { key: "services.items.software.title", label: "Название услуги" },
            { key: "services.items.software.desc", label: "Описание услуги", type: "area" }
          ]
        },
        {
          title: "Услуга 4 · Windows",
          fields: [
            { key: "services.items.windows.title", label: "Название услуги" },
            { key: "services.items.windows.desc", label: "Описание услуги", type: "area" }
          ]
        },
        {
          title: "Услуга 5 · Ускорение",
          fields: [
            { key: "services.items.speed.title", label: "Название услуги" },
            { key: "services.items.speed.desc", label: "Описание услуги", type: "area" }
          ]
        },
        {
          title: "Услуга 6 · Вирусы и лишние программы",
          fields: [
            { key: "services.items.security.title", label: "Название услуги" },
            { key: "services.items.security.desc", label: "Описание услуги", type: "area" }
          ]
        },
        {
          title: "Услуга 7 · Интернет и Wi-Fi",
          fields: [
            { key: "services.items.wifi.title", label: "Название услуги" },
            { key: "services.items.wifi.desc", label: "Описание услуги", type: "area" }
          ]
        },
        {
          title: "Услуга 8 · Периферия",
          fields: [
            { key: "services.items.peripherals.title", label: "Название услуги" },
            { key: "services.items.peripherals.desc", label: "Описание услуги", type: "area" }
          ]
        },
        {
          title: "Услуга 9 · Компьютерная помощь",
          fields: [
            { key: "services.items.help.title", label: "Название услуги" },
            { key: "services.items.help.desc", label: "Описание услуги", type: "area" }
          ]
        }
      ]
    },
    {
      id: "why",
      title: "Преимущества",
      intro: "Блок «Почему стоит обратиться»: заголовок, карточка подхода и пять преимуществ.",
      preview: "#why",
      groups: [
        {
          title: "Заголовок раздела",
          fields: [
            { key: "why.eyebrow", label: "Надзаголовок" },
            { key: "why.title", label: "Заголовок раздела" },
            { key: "why.subtitle", label: "Подзаголовок", type: "area" }
          ]
        },
        {
          title: "Карточка «Мой подход»",
          fields: [
            { key: "why.card.label", label: "Подпись карточки" },
            { key: "why.card.line1", label: "Строка 1" },
            { key: "why.card.line2", label: "Строка 2" },
            { key: "why.card.line3", label: "Строка 3" },
            { key: "why.card.note", label: "Примечание", type: "area" }
          ]
        },
        {
          title: "Преимущество 1 · Что именно сделано",
          fields: [
            { key: "why.items.plain.title", label: "Заголовок" },
            { key: "why.items.plain.desc", label: "Описание", type: "area" }
          ]
        },
        {
          title: "Преимущество 2 · Внимательность",
          fields: [
            { key: "why.items.attentive.title", label: "Заголовок" },
            { key: "why.items.attentive.desc", label: "Описание", type: "area" }
          ]
        },
        {
          title: "Преимущество 3 · Без лишних услуг",
          fields: [
            { key: "why.items.honest.title", label: "Заголовок" },
            { key: "why.items.honest.desc", label: "Описание", type: "area" }
          ]
        },
        {
          title: "Преимущество 4 · Стоимость заранее",
          fields: [
            { key: "why.items.price.title", label: "Заголовок" },
            { key: "why.items.price.desc", label: "Описание", type: "area" }
          ]
        },
        {
          title: "Преимущество 5 · Повседневные задачи",
          fields: [
            { key: "why.items.everyday.title", label: "Заголовок" },
            { key: "why.items.everyday.desc", label: "Описание", type: "area" }
          ]
        }
      ]
    },
    {
      id: "process",
      title: "Этапы работы",
      intro: "Заголовок раздела и три шага: как проходит работа от сообщения до результата.",
      preview: "#process",
      groups: [
        {
          title: "Заголовок раздела",
          fields: [
            { key: "process.eyebrow", label: "Надзаголовок" },
            { key: "process.title", label: "Заголовок раздела" },
            { key: "process.subtitle", label: "Подзаголовок", type: "area" },
            { key: "process.stepLabel", label: "Слово «шаг» рядом с номером", hint: "Например: «шаг»." }
          ]
        },
        {
          title: "Шаг 1",
          fields: [
            { key: "process.steps.one.title", label: "Заголовок шага" },
            { key: "process.steps.one.desc", label: "Описание шага", type: "area" }
          ]
        },
        {
          title: "Шаг 2",
          fields: [
            { key: "process.steps.two.title", label: "Заголовок шага" },
            { key: "process.steps.two.desc", label: "Описание шага", type: "area" }
          ]
        },
        {
          title: "Шаг 3",
          fields: [
            { key: "process.steps.three.title", label: "Заголовок шага" },
            { key: "process.steps.three.desc", label: "Описание шага", type: "area" }
          ]
        }
      ]
    },
    {
      id: "about",
      title: "Обо мне",
      intro: "Текст блока «Немного обо мне» и подписи в карточке-профиле.",
      preview: "#about",
      groups: [
        {
          title: "Текст блока",
          fields: [
            { key: "about.eyebrow", label: "Надзаголовок" },
            { key: "about.title", label: "Заголовок раздела" },
            { key: "about.text", label: "Основной текст", type: "area" },
            { key: "about.cta", label: "Кнопка «Связаться»" }
          ]
        },
        {
          title: "Карточка-профиль",
          fields: [
            { key: "about.card.status", label: "Статус (зелёная плашка)" },
            { key: "about.card.role", label: "Роль / специализация" },
            { key: "about.card.tags.hardware", label: "Тег 1 · Техника" },
            { key: "about.card.tags.software", label: "Тег 2 · Программы" },
            { key: "about.card.tags.help", label: "Тег 3 · Помощь" },
            { key: "about.card.tags.solutions", label: "Тег 4 · Решения" }
          ]
        }
      ]
    },
    {
      id: "contact",
      title: "Блок контактов",
      intro: "Заголовок блока и подписи к карточкам связи. Сами ссылки и контакты меняются во вкладке «Контакты и имя».",
      preview: "#contacts",
      groups: [
        {
          title: "Заголовок и текст",
          fields: [
            { key: "contact.eyebrow", label: "Надзаголовок" },
            { key: "contact.title", label: "Заголовок блока" },
            { key: "contact.text", label: "Текст блока", type: "area" },
            { key: "contact.kicker", label: "Подпись над карточками" }
          ]
        },
        {
          title: "Карточки способов связи",
          fields: [
            { key: "contact.cards.whatsapp.name", label: "WhatsApp — название карточки" },
            { key: "contact.cards.whatsapp.desc", label: "WhatsApp — подпись" },
            { key: "contact.cards.telegram.name", label: "Telegram — название карточки" },
            { key: "contact.cards.telegram.desc", label: "Telegram — подпись" },
            { key: "contact.cards.email.name", label: "Email — название карточки" },
            { key: "contact.cards.email.desc", label: "Email — подпись" }
          ]
        }
      ]
    },
    {
      id: "footer",
      title: "Подвал сайта",
      intro: "Описание под логотипом, заголовки колонок и служебные подписи внизу страницы.",
      preview: ".site-footer",
      groups: [
        {
          fields: [
            { key: "footer.desc", label: "Описание под логотипом", type: "area" },
            { key: "footer.navTitle", label: "Заголовок колонки «Разделы»" },
            { key: "footer.contactsTitle", label: "Заголовок колонки «Контакты»" },
            { key: "footer.langTitle", label: "Заголовок колонки «Язык»" },
            { key: "footer.rights", label: "Строка об авторских правах" },
            { key: "footer.backToTop", label: "Кнопка «Наверх»" },
            { key: "footer.settings", label: "Ссылка «Настройки»", hint: "Ведёт на эту страницу настроек. В предпросмотре скрыта, чтобы не мешать." }
          ]
        }
      ]
    }
  ];

  function buildSchema(allKeys) {
    var sections = SCHEMA;
    var keyMeta = {};
    var covered = {};

    sections.forEach(function (section) {
      section.groups.forEach(function (group) {
        group.fields.forEach(function (field) {
          covered[field.key] = true;
          keyMeta[field.key] = { sectionId: section.id, label: field.label, type: field.type || "text" };
        });
      });
    });

    var extras = allKeys.filter(function (key) {
      return !covered[key];
    });

    if (extras.length) {
      var extraFields = extras.map(function (key) {
        var isArea = /(desc|text|subtitle|note|description)$/i.test(key);
        return { key: key, label: key, type: isArea ? "area" : "text" };
      });
      var extraSection = {
        id: "extra",
        title: "Дополнительные поля",
        intro: "Поля, добавленные в translations.js вручную. Названия взяты из ключей словаря.",
        preview: "#home",
        groups: [{ fields: extraFields }]
      };
      sections = sections.concat([extraSection]);
      extraFields.forEach(function (field) {
        keyMeta[field.key] = { sectionId: "extra", label: field.label, type: field.type };
      });
    }

    return { sections: sections, keyMeta: keyMeta };
  }

  function fieldsOfSection(section) {
    var list = [];
    section.groups.forEach(function (group) {
      group.fields.forEach(function (field) {
        list.push(field);
      });
    });
    return list;
  }

  function sectionById(id) {
    for (var i = 0; i < schema.length; i += 1) {
      if (schema[i].id === id) return schema[i];
    }
    return null;
  }

  /* ---------- Состояние ---------- */

  var baseConfig = normalizeConfig(window.SITE_CONFIG || {});
  var baseTranslations = normalizeTranslations(window.TRANSLATIONS || {});
  var ALL_KEYS = collectAllKeys(baseTranslations);
  var built = buildSchema(ALL_KEYS);
  var schema = built.sections;
  var keyMeta = built.keyMeta;

  var currentTheme = "dark";
  var lightSchemeQuery = window.matchMedia("(prefers-color-scheme: light)");

  /* ---------- Тема страницы настроек ---------- */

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
      /* Хранилище недоступно — тема не запомнится. */
    }
  }

  function systemTheme() {
    return lightSchemeQuery && lightSchemeQuery.matches ? "light" : "dark";
  }

  function syncThemeToggle() {
    var buttons = document.querySelectorAll("[data-settings-theme-toggle]");
    var isLight = currentTheme === "light";
    var label = isLight ? "Включить тёмную тему" : "Включить светлую тему";
    for (var i = 0; i < buttons.length; i += 1) {
      buttons[i].setAttribute("aria-label", label);
      buttons[i].setAttribute("title", label);
    }
  }

  function applySettingsTheme(theme, persist) {
    currentTheme = theme === "light" ? "light" : "dark";
    document.documentElement.setAttribute("data-theme", currentTheme);

    var scheme = document.querySelector('meta[name="color-scheme"]');
    if (scheme) scheme.setAttribute("content", currentTheme === "light" ? "light dark" : "dark light");
    var themeColor = document.querySelector('meta[name="theme-color"]');
    if (themeColor) themeColor.setAttribute("content", THEME_COLORS[currentTheme]);

    syncThemeToggle();
    if (persist) storeTheme(currentTheme);
  }

  function notifyPreviewTheme() {
    if (previewFrameLoaded) sendPreview(false);
  }

  function initTheme() {
    applySettingsTheme(readStoredTheme() || systemTheme(), false);

    var buttons = document.querySelectorAll("[data-settings-theme-toggle]");
    for (var i = 0; i < buttons.length; i += 1) {
      buttons[i].addEventListener("click", function () {
        applySettingsTheme(currentTheme === "light" ? "dark" : "light", true);
        notifyPreviewTheme();
      });
    }

    if (lightSchemeQuery) {
      var onSchemeChange = function () {
        if (readStoredTheme()) return;
        applySettingsTheme(systemTheme(), false);
        notifyPreviewTheme();
      };
      if (typeof lightSchemeQuery.addEventListener === "function") {
        lightSchemeQuery.addEventListener("change", onSchemeChange);
      } else if (typeof lightSchemeQuery.addListener === "function") {
        lightSchemeQuery.addListener(onSchemeChange);
      }
    }

    window.addEventListener("storage", function (event) {
      if (event.key !== THEME_KEY) return;
      var next = event.newValue === "light" || event.newValue === "dark" ? event.newValue : systemTheme();
      applySettingsTheme(next, false);
      notifyPreviewTheme();
    });
  }

  var state = {
    config: clone(baseConfig),
    translations: clone(baseTranslations),
    uiLang: "ru",
    previewLang: "ru",
    previewDevice: "desktop",
    previewExpanded: false,
    activeTab: "contacts",
    activeSection: "seo",
    search: "",
    onlyChanged: false
  };

  var linkAuto = { whatsapp: true, telegram: true, email: true };
  var committedNames = { kz: "", ru: "", en: "" };
  var nameCommitTimers = { kz: null, ru: null, en: null };
  var draftSaveTimer = null;
  var previewTimer = null;
  var queuedScroll = "";
  var previewReady = false;
  var toastTimer = null;
  var storageAvailable = true;

  /* ---------- Контакты: ссылки и проверки ---------- */

  function buildContactUrl(type, label) {
    var value = trimValue(label);
    if (type === "whatsapp") {
      var digits = value.replace(/\D/g, "");
      return digits ? "https://wa.me/" + digits : "";
    }
    if (type === "telegram") {
      var username = value
        .replace(/^@+/, "")
        .replace(/^https?:\/\/(t\.me|telegram\.me)\//i, "")
        .replace(/\/+$/, "");
      return username ? "https://t.me/" + username : "";
    }
    if (type === "email") {
      var address = value.replace(/^mailto:/i, "").trim();
      return address ? "mailto:" + address : "";
    }
    return "";
  }

  function contactLabelError(type, label) {
    if (trimValue(label)) return "";
    if (type === "whatsapp") return "Укажите номер или подпись для кнопки.";
    if (type === "telegram") return "Укажите имя пользователя или подпись для кнопки.";
    return "Укажите адрес почты или подпись для кнопки.";
  }

  function contactUrlError(type, url, auto) {
    var value = trimValue(url);
    if (!value) {
      if (auto) return CONTACT_AUTO_HINTS[type];
      return "Укажите ссылку.";
    }
    if (type === "whatsapp") {
      if (!/^https:\/\/wa\.me\/\d{7,15}(\?.*)?$/i.test(value)) {
        return "Ссылка должна быть вида https://wa.me/77001234567 (только цифры номера).";
      }
    } else if (type === "telegram") {
      if (!/^https:\/\/(t\.me|telegram\.me)\/[A-Za-z0-9_]{3,64}\/?(\?.*)?$/i.test(value)) {
        return "Ссылка должна быть вида https://t.me/username (без «@»).";
      }
    } else if (type === "email") {
      if (!/^mailto:[^\s@]+@[^\s@]+\.[^\s@]{2,}$/i.test(value)) {
        return "Ссылка должна быть вида mailto:you@example.com.";
      }
    }
    return "";
  }

  function siteUrlError(value) {
    var url = trimValue(value);
    if (!url) return "";
    try {
      var parsed = new URL(url);
      if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
        return "Адрес должен начинаться с https://";
      }
    } catch (error) {
      return "Некорректный адрес. Пример: https://username.github.io/it-card/";
    }
    return "";
  }

  function setFieldError(input, errorEl, message) {
    if (!input) return;
    if (message) {
      input.setAttribute("aria-invalid", "true");
      if (errorEl) {
        errorEl.textContent = message;
        errorEl.hidden = false;
      }
    } else {
      input.removeAttribute("aria-invalid");
      if (errorEl) {
        errorEl.hidden = true;
        errorEl.textContent = "";
      }
    }
  }

  function validateContactsUi() {
    var firstInvalid = null;

    CONTACT_TYPES.forEach(function (type) {
      var labelInput = byId("contact-" + type + "-label");
      var urlInput = byId("contact-" + type + "-url");
      var labelError = contactLabelError(type, state.config[type].label);
      var urlError = contactUrlError(type, state.config[type].url, linkAuto[type]);

      setFieldError(labelInput, byId("contact-" + type + "-label-error"), labelError);
      setFieldError(urlInput, byId("contact-" + type + "-url-error"), urlError);

      if (!firstInvalid) {
        if (labelError) firstInvalid = labelInput;
        else if (urlError) firstInvalid = urlInput;
      }

      var autoBtn = document.querySelector('[data-contact-auto="' + type + '"]');
      if (autoBtn) autoBtn.hidden = !!linkAuto[type];
    });

    var siteInput = byId("contact-site-url");
    var siteError = siteUrlError(state.config.siteUrl);
    setFieldError(siteInput, byId("contact-site-url-error"), siteError);
    if (!firstInvalid && siteError) firstInvalid = siteInput;

    LANGS.forEach(function (lang) {
      var nameInput = byId("name-" + lang);
      var nameValue = getPath(state.translations[lang], "brand.name");
      var nameError = trimValue(nameValue) ? "" : "Имя не должно быть пустым.";
      setFieldError(nameInput, byId("name-" + lang + "-error"), nameError);
      if (!firstInvalid && nameError) firstInvalid = nameInput;
    });

    return firstInvalid;
  }

  function populateContactsUi() {
    LANGS.forEach(function (lang) {
      var input = byId("name-" + lang);
      if (!input) return;
      var value = getPath(state.translations[lang], "brand.name");
      input.value = typeof value === "string" ? value : "";
    });

    CONTACT_TYPES.forEach(function (type) {
      var labelInput = byId("contact-" + type + "-label");
      var urlInput = byId("contact-" + type + "-url");
      if (labelInput) labelInput.value = state.config[type].label;
      if (urlInput) urlInput.value = state.config[type].url;
    });

    var siteInput = byId("contact-site-url");
    if (siteInput) siteInput.value = state.config.siteUrl;

    CONTACT_TYPES.forEach(function (type) {
      var autoBtn = document.querySelector('[data-contact-auto="' + type + '"]');
      if (autoBtn) autoBtn.hidden = !!linkAuto[type];
    });

    validateContactsUi();
  }

  function onContactInput(input) {
    var path = input.getAttribute("data-contact-field");
    if (path === "siteUrl") {
      state.config.siteUrl = input.value;
    } else if (path) {
      var parts = path.split(".");
      var type = parts[0];
      var prop = parts[1];
      if (!state.config[type]) return;
      state.config[type][prop] = input.value;

      if (prop === "label" && linkAuto[type]) {
        var generated = buildContactUrl(type, input.value);
        state.config[type].url = generated;
        var urlInput = byId("contact-" + type + "-url");
        if (urlInput && document.activeElement !== urlInput) urlInput.value = generated;
      } else if (prop === "url") {
        linkAuto[type] = trimValue(input.value) === buildContactUrl(type, state.config[type].label);
      }
    }

    validateContactsUi();
    refreshChrome();
    saveDraftSoon();
    sendPreview();
    updateCodeIfOpen();
  }

  function onContactAuto(type) {
    linkAuto[type] = true;
    state.config[type].url = buildContactUrl(type, state.config[type].label);
    var urlInput = byId("contact-" + type + "-url");
    if (urlInput) urlInput.value = state.config[type].url;
    validateContactsUi();
    refreshChrome();
    saveDraftSoon();
    sendPreview();
    updateCodeIfOpen();
  }

  /* ---------- Имя: автозамена в текстах языка ---------- */

  var WORD_CHAR_RE;
  try {
    WORD_CHAR_RE = new RegExp("[\\p{L}\\p{N}_]", "u");
  } catch (error) {
    WORD_CHAR_RE = /[A-Za-z0-9_\u00C0-\u024F\u0400-\u04FF]/;
  }

  function isWordChar(ch) {
    return !!ch && WORD_CHAR_RE.test(ch);
  }

  function replaceNameInString(str, from, to) {
    if (!from || typeof str !== "string" || str.indexOf(from) === -1) return str;
    var result = "";
    var index = 0;
    while (index <= str.length) {
      var pos = str.indexOf(from, index);
      if (pos === -1) break;
      var before = pos > 0 ? str.charAt(pos - 1) : "";
      var after = str.charAt(pos + from.length);
      result += str.slice(index, pos);
      if (!isWordChar(before) && !isWordChar(after)) result += to;
      else result += from;
      index = pos + from.length;
    }
    return result + str.slice(index);
  }

  function replaceNamesInDict(dict, from, to) {
    Object.keys(dict).forEach(function (key) {
      if (key === "htmlLang") return;
      var value = dict[key];
      if (typeof value === "string") dict[key] = replaceNameInString(value, from, to);
      else if (value && typeof value === "object") replaceNamesInDict(value, from, to);
    });
  }

  function scheduleNameCommit(lang) {
    if (nameCommitTimers[lang]) clearTimeout(nameCommitTimers[lang]);
    nameCommitTimers[lang] = setTimeout(function () {
      commitPendingName(lang);
    }, 800);
  }

  function commitPendingName(lang) {
    if (nameCommitTimers[lang]) {
      clearTimeout(nameCommitTimers[lang]);
      nameCommitTimers[lang] = null;
    }
    var dict = state.translations[lang];
    if (!dict) return false;
    if (!dict.brand || typeof dict.brand !== "object") dict.brand = {};
    var currentRaw = dict.brand.name;
    var current = typeof currentRaw === "string" ? currentRaw : "";
    var next = current.trim();
    var prev = committedNames[lang] || "";

    if (!next || next === prev) return false;

    if (prev) replaceNamesInDict(dict, prev, next);
    dict.brand.name = current;
    committedNames[lang] = next;

    syncRenderedFields(lang);
    syncNameControls(lang, current, document.activeElement);
    updateFieldChrome(lang, "brand.name");
    refreshChrome();
    saveDraftSoon();
    sendPreview();
    updateCodeIfOpen();
    return true;
  }

  function commitAllNames() {
    LANGS.forEach(function (lang) {
      commitPendingName(lang);
    });
  }

  function syncNameControls(lang, value, sourceEl) {
    var nameInput = byId("name-" + lang);
    if (nameInput && nameInput !== sourceEl) nameInput.value = value;

    var fields = document.querySelectorAll('[data-text-field][data-lang="' + lang + '"][data-key="brand.name"]');
    for (var i = 0; i < fields.length; i += 1) {
      if (fields[i] === sourceEl) continue;
      fields[i].value = value;
      if (fields[i].tagName === "TEXTAREA") autoResize(fields[i]);
    }
  }

  function syncRenderedFields(lang) {
    var fields = document.querySelectorAll('[data-text-field][data-lang="' + lang + '"]');
    for (var i = 0; i < fields.length; i += 1) {
      var key = fields[i].getAttribute("data-key");
      var value = getPath(state.translations[lang], key);
      if (typeof value !== "string") value = "";
      if (fields[i] !== document.activeElement) {
        fields[i].value = value;
        if (fields[i].tagName === "TEXTAREA") autoResize(fields[i]);
      }
      updateFieldChrome(lang, key);
    }
    var nameInput = byId("name-" + lang);
    if (nameInput && nameInput !== document.activeElement) {
      var nameValue = getPath(state.translations[lang], "brand.name");
      nameInput.value = typeof nameValue === "string" ? nameValue : "";
    }
  }

  function syncRenderedValue(lang, key) {
    var raw = getPath(state.translations[lang], key);
    var value = typeof raw === "string" ? raw : "";
    var fields = document.querySelectorAll('[data-text-field][data-lang="' + lang + '"][data-key="' + key + '"]');
    for (var i = 0; i < fields.length; i += 1) {
      if (fields[i] === document.activeElement) continue;
      fields[i].value = value;
      if (fields[i].tagName === "TEXTAREA") autoResize(fields[i]);
    }
    if (key === "brand.name") {
      var nameInput = byId("name-" + lang);
      if (nameInput && nameInput !== document.activeElement) nameInput.value = value;
    }
    updateFieldChrome(lang, key);
  }

  function applyNameValue(lang, value, sourceEl) {
    setPath(state.translations[lang], "brand.name", value);
    syncNameControls(lang, value, sourceEl);
    updateFieldChrome(lang, "brand.name");
    validateContactsUi();
    scheduleNameCommit(lang);
    refreshChrome();
    saveDraftSoon();
    sendPreview();
    updateCodeIfOpen();
  }

  /* ---------- Черновик ---------- */

  function readDraft() {
    var raw = null;
    try {
      raw = window.localStorage.getItem(DRAFT_KEY);
    } catch (error) {
      storageAvailable = false;
      return null;
    }
    if (!raw) return null;
    try {
      var parsed = JSON.parse(raw);
      if (!parsed || parsed.version !== DRAFT_VERSION) return null;
      return parsed;
    } catch (error) {
      return null;
    }
  }

  function mergeDraft(draft) {
    var cfg = clone(baseConfig);
    var tr = clone(baseTranslations);
    if (!draft || typeof draft !== "object") return { config: cfg, translations: tr, applied: false };

    var draftConfig = draft.config;
    if (draftConfig && typeof draftConfig === "object") {
      CONTACT_TYPES.forEach(function (type) {
        var source = draftConfig[type];
        if (!source || typeof source !== "object") return;
        if (typeof source.label === "string") cfg[type].label = source.label;
        if (typeof source.url === "string") cfg[type].url = source.url;
      });
      if (typeof draftConfig.siteUrl === "string") cfg.siteUrl = draftConfig.siteUrl;
    }

    var draftTranslations = draft.translations;
    if (draftTranslations && typeof draftTranslations === "object") {
      LANGS.forEach(function (lang) {
        if (!draftTranslations[lang] || typeof draftTranslations[lang] !== "object") return;
        ALL_KEYS.forEach(function (key) {
          var value = getPath(draftTranslations[lang], key);
          if (typeof value === "string") setPath(tr[lang], key, value);
        });
      });
    }

    return { config: cfg, translations: tr, applied: true };
  }

  /* ---------- Поля текстов ---------- */

  function valueOf(lang, key) {
    var raw = getPath(state.translations[lang], key);
    return typeof raw === "string" ? raw : "";
  }

  function baseValueOf(lang, key) {
    var raw = getPath(baseTranslations[lang], key);
    return typeof raw === "string" ? raw : "";
  }

  function isFieldChanged(lang, key) {
    return valueOf(lang, key) !== baseValueOf(lang, key);
  }

  function autoResize(el) {
    if (!el || el.tagName !== "TEXTAREA") return;
    el.style.height = "auto";
    var next = el.scrollHeight;
    if (next > 0) el.style.height = next + 2 + "px";
  }

  function updateFieldChrome(lang, key) {
    var value = valueOf(lang, key);
    var changed = value !== baseValueOf(lang, key);
    var empty = !value.trim();

    var wraps = document.querySelectorAll(
      '[data-field-wrap][data-field-lang="' + lang + '"][data-field-key="' + key + '"]'
    );
    for (var i = 0; i < wraps.length; i += 1) {
      var wrap = wraps[i];
      wrap.classList.toggle("is-changed", changed);

      var foot = wrap.querySelector("[data-field-foot]");
      if (foot) foot.hidden = !changed;

      var control = wrap.querySelector("[data-text-field]");
      if (control) {
        if (empty) control.setAttribute("aria-invalid", "true");
        else control.removeAttribute("aria-invalid");
      }

      var errorEl = wrap.querySelector(".field-error");
      if (errorEl) errorEl.hidden = !empty;
    }
  }

  function decorateFields(root) {
    var areas = root.querySelectorAll("textarea[data-text-field]");
    for (var i = 0; i < areas.length; i += 1) autoResize(areas[i]);
    var wraps = root.querySelectorAll("[data-field-wrap]");
    for (var j = 0; j < wraps.length; j += 1) {
      updateFieldChrome(wraps[j].getAttribute("data-field-lang"), wraps[j].getAttribute("data-field-key"));
    }
  }

  function buildFieldHtml(lang, field) {
    var value = valueOf(lang, field.key);
    var id = "f-" + lang + "-" + field.key.replace(/[^A-Za-z0-9_-]/g, "-");
    var isArea = field.type === "area";
    var describedBy = [];
    if (field.hint) describedBy.push(id + "-hint");
    describedBy.push(id + "-error");

    var attrs =
      'id="' + id + '" data-text-field data-lang="' + lang + '" data-key="' + escapeHtml(field.key) + '"' +
      ' aria-describedby="' + describedBy.join(" ") + '"';

    var control = isArea
      ? '<textarea ' + attrs + ' rows="3" spellcheck="true">' + escapeHtml(value) + "</textarea>"
      : '<input type="text" ' + attrs + ' value="' + escapeHtml(value) + '" autocomplete="off" spellcheck="true">';

    return (
      '<div class="field-card" data-field-wrap data-field-lang="' + lang + '" data-field-key="' + escapeHtml(field.key) + '">' +
        '<div class="field-head">' +
          '<label class="field-label" for="' + id + '">' + escapeHtml(field.label) + "</label>" +
          '<span class="field-key" title="Ключ в translations.js">' + escapeHtml(field.key) + "</span>" +
        "</div>" +
        control +
        (field.hint ? '<p class="field-hint" id="' + id + '-hint">' + escapeHtml(field.hint) + "</p>" : "") +
        '<p class="field-error" id="' + id + '-error" hidden>Заполните поле — текст не должен быть пустым.</p>' +
        '<div class="field-foot" data-field-foot hidden>' +
          '<span class="changed-flag">Изменено</span>' +
          '<button type="button" class="link-btn" data-reset-field data-lang="' + lang + '" data-key="' + escapeHtml(field.key) + '">Вернуть исходный</button>' +
        "</div>" +
      "</div>"
    );
  }

  function buildGroupHtml(lang, group, fields) {
    var html = '<div class="text-group">';
    if (group.title) html += '<h4 class="text-group-title">' + escapeHtml(group.title) + "</h4>";
    fields.forEach(function (field) {
      html += buildFieldHtml(lang, field);
    });
    html += "</div>";
    return html;
  }

  function buildSectionHtml(section) {
    var lang = state.uiLang;
    var index = schema.indexOf(section) + 1;
    var changedInSection = fieldsOfSection(section).filter(function (field) {
      return isFieldChanged(lang, field.key);
    }).length;

    var html =
      '<div class="view-head">' +
        '<div class="view-head-copy">' +
          '<p class="eyebrow">' + escapeHtml(LANG_NAMES[lang]) + " · Раздел " + index + " из " + schema.length + "</p>" +
          '<h3 class="text-section-title">' + escapeHtml(section.title) + "</h3>" +
          '<p class="text-section-intro">' + escapeHtml(section.intro) + "</p>" +
        "</div>" +
        (changedInSection
          ? '<button type="button" class="btn btn--soft" data-reset-section="' + escapeHtml(section.id) + '">Вернуть раздел целиком</button>'
          : "") +
      "</div>";

    if (section.id === "contact") {
      html +=
        '<div class="note-box">' +
          '<svg class="s-icon" aria-hidden="true"><use href="#s-info"></use></svg>' +
          "<p>Ссылки и номера WhatsApp, Telegram и Email меняются во вкладке <strong>«Контакты и имя»</strong>. Здесь — только подписи к карточкам.</p>" +
        "</div>";
    }

    section.groups.forEach(function (group) {
      html += buildGroupHtml(lang, group, group.fields);
    });

    return html;
  }

  function matchesFilter(section, group, field, query) {
    if (state.onlyChanged && !isFieldChanged(state.uiLang, field.key)) return false;
    if (!query) return true;
    var value = valueOf(state.uiLang, field.key);
    var haystack = [
      field.label,
      field.key,
      field.hint || "",
      group.title || "",
      section.title,
      value
    ].join(" ").toLowerCase();
    return query.split(/\s+/).every(function (word) {
      return haystack.indexOf(word) !== -1;
    });
  }

  function buildSearchHtml(query) {
    var parts = [];
    var total = 0;

    schema.forEach(function (section) {
      var matchedGroups = [];
      var sectionCount = 0;

      section.groups.forEach(function (group) {
        var fields = group.fields.filter(function (field) {
          return matchesFilter(section, group, field, query);
        });
        if (fields.length) {
          matchedGroups.push({ group: group, fields: fields });
          sectionCount += fields.length;
        }
      });

      if (!matchedGroups.length) return;
      total += sectionCount;

      parts.push(
        '<section class="search-section" aria-label="' + escapeHtml(section.title) + '">' +
          '<div class="search-section-head">' +
            '<h4 class="search-section-title">' + escapeHtml(section.title) + "</h4>" +
            '<span class="search-section-meta">' + sectionCount + " " + pluralFields(sectionCount) + "</span>" +
          "</div>" +
          matchedGroups.map(function (item) {
            return buildGroupHtml(state.uiLang, item.group, item.fields);
          }).join("") +
        "</section>"
      );
    });

    var modeLabel = state.onlyChanged && !query ? "Изменённые поля" : (state.onlyChanged ? "Изменённые поля по запросу" : "Результаты поиска");
    var heading = query ? "По запросу «" + escapeHtml(trimValue(state.search)) + "»" : "Изменённые поля";

    var html =
      '<div class="view-head"><div class="view-head-copy">' +
        '<p class="eyebrow">' + escapeHtml(LANG_NAMES[state.uiLang]) + " · " + escapeHtml(modeLabel) + "</p>" +
        '<h3 class="text-section-title">' + heading + "</h3>" +
        (total
          ? '<p class="text-section-intro">Найдено ' + total + " " + pluralFields(total) + ". Изменения сразу видны в предпросмотре.</p>"
          : "") +
      "</div></div>";

    if (!total) {
      var emptyTitle = state.onlyChanged && !query ? "Пока ничего не изменено" : "Ничего не найдено";
      var emptyText = state.onlyChanged && !query
        ? "Измените любой текст на вкладке «Тексты сайта» — он появится в этом списке."
        : "Попробуйте изменить запрос или сбросить фильтр.";
      return (
        html +
        '<div class="empty-state">' +
          "<h3>" + emptyTitle + "</h3>" +
          "<p>" + emptyText + "</p>" +
          '<button type="button" class="btn btn--soft" data-clear-search>Сбросить поиск и фильтр</button>' +
        "</div>"
      );
    }

    return html + parts.join("");
  }

  function renderTextsView() {
    var view = byId("texts-view");
    if (!view) return;
    var query = trimValue(state.search).toLowerCase();
    var filtering = !!query || state.onlyChanged;

    if (filtering) {
      view.innerHTML = buildSearchHtml(query);
    } else {
      var section = sectionById(state.activeSection) || schema[0];
      view.innerHTML = buildSectionHtml(section);
    }

    decorateFields(view);
    renderSectionNav();
  }

  function handleTextInput(el) {
    var lang = el.getAttribute("data-lang");
    var key = el.getAttribute("data-key");
    var value = el.value;

    if (el.tagName === "TEXTAREA") autoResize(el);

    if (key === "brand.name") {
      applyNameValue(lang, value, el);
      return;
    }

    setPath(state.translations[lang], key, value);
    updateFieldChrome(lang, key);
    refreshChrome();
    saveDraftSoon();
    sendPreview();
    updateCodeIfOpen();
  }

  function handleResetField(lang, key) {
    setPath(state.translations[lang], key, baseValueOf(lang, key));
    if (key === "brand.name") {
      if (nameCommitTimers[lang]) {
        clearTimeout(nameCommitTimers[lang]);
        nameCommitTimers[lang] = null;
      }
      committedNames[lang] = trimValue(baseValueOf(lang, "brand.name"));
    }
    syncRenderedValue(lang, key);
    validateContactsUi();
    refreshChrome();
    saveDraftSoon();
    sendPreview();
    updateCodeIfOpen();
  }

  function handleResetSection(sectionId) {
    var section = sectionById(sectionId);
    if (!section) return;
    var lang = state.uiLang;

    fieldsOfSection(section).forEach(function (field) {
      setPath(state.translations[lang], field.key, baseValueOf(lang, field.key));
      if (field.key === "brand.name") {
        if (nameCommitTimers[lang]) {
          clearTimeout(nameCommitTimers[lang]);
          nameCommitTimers[lang] = null;
        }
        committedNames[lang] = trimValue(baseValueOf(lang, "brand.name"));
      }
    });

    validateContactsUi();
    renderTextsView();
    refreshChrome();
    saveDraftSoon();
    sendPreview();
    updateCodeIfOpen();
  }

  /* ---------- Подсчёт изменений и ошибок ---------- */

  function changedLangCount(lang) {
    var count = 0;
    ALL_KEYS.forEach(function (key) {
      if (isFieldChanged(lang, key)) count += 1;
    });
    return count;
  }

  function countTextChanges() {
    return LANGS.reduce(function (sum, lang) {
      return sum + changedLangCount(lang);
    }, 0);
  }

  function contactChangedCount() {
    var count = 0;
    CONTACT_TYPES.forEach(function (type) {
      if (state.config[type].label !== baseConfig[type].label) count += 1;
      if (state.config[type].url !== baseConfig[type].url) count += 1;
    });
    if (state.config.siteUrl !== baseConfig.siteUrl) count += 1;
    return count;
  }

  function countChanges() {
    return contactChangedCount() + countTextChanges();
  }

  function hasAnyChanges() {
    return countChanges() > 0;
  }

  function countTextErrors() {
    var count = 0;
    LANGS.forEach(function (lang) {
      ALL_KEYS.forEach(function (key) {
        if (!valueOf(lang, key).trim()) count += 1;
      });
    });
    return count;
  }

  function countContactErrorsFor(type) {
    var count = 0;
    if (contactLabelError(type, state.config[type].label)) count += 1;
    if (contactUrlError(type, state.config[type].url, linkAuto[type])) count += 1;
    return count;
  }

  function countErrors() {
    var count = 0;
    CONTACT_TYPES.forEach(function (type) {
      count += countContactErrorsFor(type);
    });
    if (siteUrlError(state.config.siteUrl)) count += 1;
    count += countTextErrors();
    return count;
  }

  /* ---------- Черновик в localStorage ---------- */

  var lastSavedAt = null;
  var draftRestored = false;

  function formatTime(timestamp) {
    try {
      return new Date(timestamp).toLocaleTimeString("ru-RU", { hour: "2-digit", minute: "2-digit" });
    } catch (error) {
      return "";
    }
  }

  function setDraftStatus(text, tone) {
    var status = byId("draft-status");
    var textEl = byId("draft-status-text");
    if (textEl) textEl.textContent = text;
    if (!status) return;
    status.classList.toggle("is-saving", tone === "saving");
    status.classList.toggle("is-error", tone === "error");
  }

  function updateDraftInfo() {
    var el = byId("draft-info");
    if (!el) return;
    if (!storageAvailable) {
      el.textContent = "не сохраняется — браузер блокирует локальное хранилище";
      return;
    }
    var changes = countChanges();
    if (!changes) {
      el.textContent = "изменений нет";
      return;
    }
    var tail = draftSaveTimer ? "сохранение…" : (lastSavedAt ? "сохранён в " + formatTime(lastSavedAt) : "ещё не сохранён");
    el.textContent = changes + " " + pluralFields(changes) + " · " + tail;
  }

  function updateDraftStatus() {
    if (!storageAvailable) {
      setDraftStatus("Черновик не сохраняется: хранилище недоступно", "error");
    } else if (draftSaveTimer) {
      setDraftStatus("Сохранение…", "saving");
    } else if (hasAnyChanges()) {
      if (lastSavedAt) setDraftStatus("Черновик сохранён · " + formatTime(lastSavedAt), "");
      else setDraftStatus("Есть несохранённые изменения", "saving");
    } else {
      setDraftStatus("Изменений нет — черновик пуст", "");
    }
    updateDraftInfo();
  }

  function saveDraftNow() {
    if (draftSaveTimer) {
      clearTimeout(draftSaveTimer);
      draftSaveTimer = null;
    }
    if (!storageAvailable) {
      updateDraftStatus();
      return;
    }
    try {
      if (!hasAnyChanges()) {
        window.localStorage.removeItem(DRAFT_KEY);
        lastSavedAt = null;
      } else {
        lastSavedAt = Date.now();
        window.localStorage.setItem(
          DRAFT_KEY,
          JSON.stringify({
            version: DRAFT_VERSION,
            savedAt: lastSavedAt,
            config: state.config,
            translations: state.translations
          })
        );
      }
    } catch (error) {
      storageAvailable = false;
    }
    updateDraftStatus();
  }

  function saveDraftSoon() {
    if (!storageAvailable) {
      updateDraftStatus();
      return;
    }
    if (draftSaveTimer) clearTimeout(draftSaveTimer);
    setDraftStatus("Сохранение…", "saving");
    updateDraftInfo();
    draftSaveTimer = setTimeout(saveDraftNow, 320);
  }

  function removeDraft() {
    if (draftSaveTimer) {
      clearTimeout(draftSaveTimer);
      draftSaveTimer = null;
    }
    lastSavedAt = null;
    try {
      window.localStorage.removeItem(DRAFT_KEY);
    } catch (error) {
      storageAvailable = false;
    }
  }

  /* ---------- Обновление интерфейса ---------- */

  function renderSectionNav() {
    var list = byId("section-list");
    if (!list) return;
    var lang = state.uiLang;
    var html = "";
    schema.forEach(function (section) {
      var count = fieldsOfSection(section).filter(function (field) {
        return isFieldChanged(lang, field.key);
      }).length;
      var active = section.id === state.activeSection;
      html +=
        '<button type="button" class="section-btn' + (active ? " is-active" : "") + '" data-section="' + escapeHtml(section.id) + '"' +
        (active ? ' aria-current="true"' : "") + ">" +
          '<span class="section-btn-text">' + escapeHtml(section.title) + "</span>" +
          (count ? '<span class="section-count" title="Изменённых полей: ' + count + '">' + count + "</span>" : "") +
        "</button>";
    });
    list.innerHTML = html;
  }

  function setPressedGroup(selector, attr, activeValue) {
    var buttons = document.querySelectorAll(selector);
    for (var i = 0; i < buttons.length; i += 1) {
      var on = buttons[i].getAttribute(attr) === activeValue;
      buttons[i].classList.toggle("is-active", on);
      buttons[i].setAttribute("aria-pressed", on ? "true" : "false");
    }
  }

  function updateLangControls() {
    LANGS.forEach(function (lang) {
      var count = changedLangCount(lang);
      var badges = document.querySelectorAll('[data-lang-count="' + lang + '"]');
      for (var i = 0; i < badges.length; i += 1) {
        badges[i].hidden = !count;
        badges[i].textContent = count ? String(count) : "";
      }
      var editBtn = document.querySelector('[data-edit-lang="' + lang + '"]');
      if (editBtn) editBtn.classList.toggle("has-error", !valueOf(lang, "brand.name").trim());
    });
    setPressedGroup("[data-edit-lang]", "data-edit-lang", state.uiLang);
    setPressedGroup("[data-preview-lang]", "data-preview-lang", state.previewLang);
  }

  function updateTabBadges() {
    var contacts = contactChangedCount();
    var texts = countTextChanges();
    var map = { contacts: contacts, texts: texts };
    Object.keys(map).forEach(function (tab) {
      var badge = document.querySelector('[data-tab-count="' + tab + '"]');
      if (!badge) return;
      badge.hidden = !map[tab];
      badge.textContent = map[tab] ? String(map[tab]) : "";
    });
  }

  function updateExportStats() {
    var changes = countChanges();
    var errors = countErrors();
    var changedEl = byId("stat-changed");
    var langsEl = byId("stat-langs");
    var errorsEl = byId("stat-errors");
    if (changedEl) changedEl.textContent = String(changes);
    if (langsEl) {
      langsEl.textContent = LANGS.map(function (lang) { return changedLangCount(lang); }).join(" / ");
    }
    if (errorsEl) {
      errorsEl.textContent = String(errors);
      errorsEl.classList.toggle("is-bad", errors > 0);
      errorsEl.classList.toggle("is-good", errors === 0 && changes > 0);
    }
  }

  function refreshChrome() {
    updateLangControls();
    updateTabBadges();
    renderSectionNav();
    updateExportStats();
    if (countErrors() === 0) hideExportError();
    updateDraftInfo();
    syncPreviewChrome();
    updateCodeIfOpen();
  }

  function syncPreviewChrome() {
    setPressedGroup("[data-preview-lang]", "data-preview-lang", state.previewLang);
    setPressedGroup("[data-preview-device]", "data-preview-device", state.previewDevice);
    layoutPreviewFrame();
  }

  /* ---------- Вкладки ---------- */

  function activateTab(tab) {
    if (["contacts", "texts", "export"].indexOf(tab) === -1) tab = "contacts";
    state.activeTab = tab;

    var tabs = document.querySelectorAll(".rail-tab[data-tab]");
    for (var i = 0; i < tabs.length; i += 1) {
      var on = tabs[i].getAttribute("data-tab") === tab;
      tabs[i].classList.toggle("is-active", on);
      if (on) tabs[i].setAttribute("aria-current", "true");
      else tabs[i].removeAttribute("aria-current");
    }

    ["contacts", "texts", "export"].forEach(function (name) {
      var panel = byId("panel-" + name);
      if (panel) panel.hidden = name !== tab;
    });

    var railSections = byId("rail-sections");
    if (railSections) railSections.hidden = tab !== "texts";
  }

  function switchTab(tab) {
    commitAllNames();
    activateTab(tab);
    if (tab === "texts") {
      renderTextsView();
      sendPreview(true);
    } else if (tab === "export") {
      updateCode();
    }
    refreshChrome();
  }

  /* ---------- Предпросмотр ---------- */

  var previewFrameLoaded = false;
  var desktopPreviewQuery = window.matchMedia("(min-width: 1280px)");

  function isDesktopPreview() {
    return desktopPreviewQuery.matches;
  }

  function previewDefaultSelector() {
    if (state.activeTab === "export") return ".site-footer";
    if (state.activeTab === "texts") {
      var section = sectionById(state.activeSection);
      return section ? section.preview : "#home";
    }
    return "#home";
  }

  function ensurePreviewLoaded() {
    var iframe = byId("preview-frame");
    if (!iframe) return;
    if (!iframe.getAttribute("src")) {
      iframe.setAttribute("src", iframe.getAttribute("data-src") || "index.html?preview=1");
    }
  }

  function flushPreview() {
    previewTimer = null;
    var iframe = byId("preview-frame");
    if (!iframe || !previewFrameLoaded) return;
    var win = iframe.contentWindow;
    if (!win) return;
    if (!iframe.getAttribute("src")) return;

    var payload = {
      type: "dias-settings-preview",
      config: clone(state.config),
      translations: clone(state.translations),
      lang: state.previewLang,
      theme: currentTheme
    };
    if (queuedScroll) {
      payload.scrollTo = queuedScroll;
      queuedScroll = "";
    }
    /* На http(s) отправляем только своему origin; file:// имеет непрозрачный origin. */
    var targetOrigin = window.location.protocol === "file:" ? "*" : window.location.origin;
    try {
      win.postMessage(payload, targetOrigin);
    } catch (error) {
      /* Если браузер запретил сообщение, предпросмотр просто останется прежним. */
    }
  }

  function sendPreview(withScroll) {
    if (withScroll) queuedScroll = previewDefaultSelector();
    if (previewTimer) clearTimeout(previewTimer);
    previewTimer = setTimeout(flushPreview, 90);
  }

  function setDrawerInert(pane, closed) {
    if (!pane) return;
    if (closed) {
      pane.setAttribute("aria-hidden", "true");
      pane.inert = true;
    } else {
      pane.removeAttribute("aria-hidden");
      pane.inert = false;
    }
  }

  /*
   * В узкой колонке предпросмотр «как на компьютере» показывается уменьшенной
   * копией страницы шириной 1280 px, а «как на телефоне» — шириной 390 px.
   * Кнопка «Развернуть» открывает предпросмотр почти на весь экран.
   */
  function layoutPreviewFrame() {
    var wrap = byId("preview-frame-wrap");
    var iframe = byId("preview-frame");
    if (!wrap || !iframe) return;

    if (state.previewDevice === "mobile") {
      wrap.classList.add("is-mobile");
      iframe.style.width = "390px";
      iframe.style.height = "100%";
      iframe.style.transform = "none";
      wrap.style.overflowX = wrap.clientWidth && wrap.clientWidth < 390 ? "auto" : "hidden";
      return;
    }

    wrap.classList.remove("is-mobile");
    wrap.style.overflowX = "hidden";

    var width = wrap.clientWidth;
    var height = wrap.clientHeight;
    if (!width || !height) return;

    var virtualWidth = 1280;
    if (width >= virtualWidth) {
      iframe.style.width = "100%";
      iframe.style.height = "100%";
      iframe.style.transform = "none";
      return;
    }

    var scale = width / virtualWidth;
    iframe.style.width = virtualWidth + "px";
    iframe.style.height = Math.ceil(height / scale) + "px";
    iframe.style.transform = "scale(" + scale + ")";
  }

  function updateExpandUi() {
    var btn = byId("preview-expand");
    if (!btn) return;
    var expanded = !!state.previewExpanded;
    var label = expanded ? "Свернуть предпросмотр" : "Развернуть предпросмотр";
    btn.setAttribute("aria-pressed", expanded ? "true" : "false");
    btn.setAttribute("aria-label", label);
    btn.setAttribute("title", label);
    var use = btn.querySelector("use");
    if (use) use.setAttribute("href", expanded ? "#s-collapse" : "#s-expand");
  }

  function openPreviewExpanded() {
    if (state.previewExpanded) return;
    state.previewExpanded = true;
    document.body.classList.add("preview-expanded");
    updateExpandUi();
    ensurePreviewLoaded();
    queuedScroll = previewDefaultSelector();
    layoutPreviewFrame();
    if (previewFrameLoaded) flushPreview();
  }

  function collapsePreviewExpanded(returnFocus) {
    if (!state.previewExpanded) return;
    state.previewExpanded = false;
    document.body.classList.remove("preview-expanded");
    updateExpandUi();
    layoutPreviewFrame();
    if (returnFocus) {
      var btn = byId("preview-expand");
      if (btn) btn.focus();
    }
  }

  function setDrawerOpen(open) {
    var pane = byId("preview-pane");
    var toggle = byId("preview-toggle");
    var activeBefore = document.activeElement;
    if (open && isDesktopPreview()) open = false;

    if (!open) collapsePreviewExpanded(false);

    document.body.classList.toggle("preview-open", open);
    if (toggle) toggle.setAttribute("aria-expanded", open ? "true" : "false");

    if (isDesktopPreview()) {
      setDrawerInert(pane, false);
      return;
    }

    setDrawerInert(pane, !open);

    if (open) {
      ensurePreviewLoaded();
      queuedScroll = previewDefaultSelector();
      layoutPreviewFrame();
      if (previewFrameLoaded) flushPreview();
      var closeBtn = byId("preview-close");
      if (closeBtn) closeBtn.focus();
    } else if (toggle && pane && activeBefore && pane.contains(activeBefore)) {
      toggle.focus();
    }
  }

  function syncPreviewLayout() {
    var pane = byId("preview-pane");
    if (isDesktopPreview()) {
      document.body.classList.remove("preview-open");
      var toggle = byId("preview-toggle");
      if (toggle) toggle.setAttribute("aria-expanded", "false");
      setDrawerInert(pane, false);
      ensurePreviewLoaded();
      if (!queuedScroll) queuedScroll = previewDefaultSelector();
      layoutPreviewFrame();
      if (previewFrameLoaded) {
        if (previewTimer) clearTimeout(previewTimer);
        flushPreview();
      }
    } else {
      if (state.previewExpanded && !document.body.classList.contains("preview-open")) {
        collapsePreviewExpanded(false);
      }
      setDrawerInert(pane, !document.body.classList.contains("preview-open"));
      layoutPreviewFrame();
    }
  }

  function initPreview() {
    if (!isDesktopPreview()) state.previewDevice = "mobile";

    var iframe = byId("preview-frame");
    if (iframe) {
      iframe.addEventListener("load", function () {
        var src = iframe.getAttribute("src") || "";
        if (src.indexOf("preview=1") === -1) return;
        previewFrameLoaded = true;
        layoutPreviewFrame();
        if (!queuedScroll) queuedScroll = previewDefaultSelector();
        if (previewTimer) {
          clearTimeout(previewTimer);
          previewTimer = null;
        }
        flushPreview();
      });
    }

    var toggle = byId("preview-toggle");
    if (toggle) {
      toggle.addEventListener("click", function () {
        setDrawerOpen(!document.body.classList.contains("preview-open"));
      });
    }

    var expandBtn = byId("preview-expand");
    if (expandBtn) {
      expandBtn.addEventListener("click", function () {
        if (state.previewExpanded) collapsePreviewExpanded(true);
        else openPreviewExpanded();
      });
    }

    var closeBtn = byId("preview-close");
    if (closeBtn) {
      closeBtn.addEventListener("click", function () {
        if (document.body.classList.contains("preview-open")) setDrawerOpen(false);
        else if (state.previewExpanded) collapsePreviewExpanded(true);
      });
    }

    var backdrop = byId("preview-backdrop");
    if (backdrop) {
      backdrop.addEventListener("click", function () {
        if (document.body.classList.contains("preview-open")) setDrawerOpen(false);
        else if (state.previewExpanded) collapsePreviewExpanded(true);
      });
    }

    var langButtons = document.querySelectorAll("[data-preview-lang]");
    for (var i = 0; i < langButtons.length; i += 1) {
      langButtons[i].addEventListener("click", function () {
        var lang = this.getAttribute("data-preview-lang");
        if (LANGS.indexOf(lang) === -1) return;
        state.previewLang = lang;
        syncPreviewChrome();
        sendPreview(false);
      });
    }

    var deviceButtons = document.querySelectorAll("[data-preview-device]");
    for (var j = 0; j < deviceButtons.length; j += 1) {
      deviceButtons[j].addEventListener("click", function () {
        state.previewDevice = this.getAttribute("data-preview-device") === "mobile" ? "mobile" : "desktop";
        syncPreviewChrome();
      });
    }

    document.addEventListener("keydown", function (event) {
      if (event.key !== "Escape") return;
      if (document.body.classList.contains("preview-open")) {
        event.preventDefault();
        setDrawerOpen(false);
      } else if (state.previewExpanded) {
        event.preventDefault();
        collapsePreviewExpanded(true);
      }
    });

    var handleDesktopChange = function () { syncPreviewLayout(); };
    if (desktopPreviewQuery.addEventListener) desktopPreviewQuery.addEventListener("change", handleDesktopChange);
    else if (desktopPreviewQuery.addListener) desktopPreviewQuery.addListener(handleDesktopChange);

    var wrap = byId("preview-frame-wrap");
    if (wrap && typeof ResizeObserver !== "undefined") {
      var resizeObserver = new ResizeObserver(function () {
        layoutPreviewFrame();
      });
      resizeObserver.observe(wrap);
    }
    window.addEventListener("resize", layoutPreviewFrame);

    updateExpandUi();
    syncPreviewLayout();
  }

  /* ---------- Формирование файлов ---------- */

  var CONFIG_HEADER =
    "/*\n" +
    " * Контакты и ссылки сайта.\n" +
    " * Файл создан в меню настроек settings.html.\n" +
    " * Замените этим файлом js/config.js на сайте.\n" +
    " */\n";

  var TRANSLATIONS_HEADER =
    "/*\n" +
    " * Тексты сайта на трёх языках: kz, ru, en.\n" +
    " * Файл создан в меню настроек settings.html.\n" +
    " * Замените этим файлом js/translations.js на сайте.\n" +
    " */\n";

  function buildExportConfig() {
    var out = {};
    CONTACT_TYPES.forEach(function (type) {
      out[type] = {
        url: trimValue(state.config[type].url),
        label: trimValue(state.config[type].label)
      };
    });
    out.siteUrl = trimValue(state.config.siteUrl);
    return out;
  }

  function buildConfigText() {
    return CONFIG_HEADER + "window.SITE_CONFIG = " + JSON.stringify(buildExportConfig(), null, 2) + ";\n";
  }

  function buildTranslationsText() {
    var out = clone(state.translations);
    LANGS.forEach(function (lang) {
      if (!out[lang] || typeof out[lang] !== "object") out[lang] = {};
      if (!out[lang].brand || typeof out[lang].brand !== "object") out[lang].brand = {};
      var name = trimValue(getPath(out[lang], "brand.name"));
      if (name) out[lang].brand.name = name;
    });
    var json = JSON.stringify(out, null, 2).replace(/\u2028/g, "\\u2028").replace(/\u2029/g, "\\u2029");
    return TRANSLATIONS_HEADER + "window.TRANSLATIONS = " + json + ";\n";
  }

  function buildMemoText() {
    return [
      "КУДА ПОЛОЖИТЬ ФАЙЛЫ",
      "",
      "В архиве два файла:",
      "  • config.js — контакты и адрес сайта;",
      "  • translations.js — тексты на казахском, русском и английском языках.",
      "",
      "1. Откройте папку js вашего сайта.",
      "2. Замените в ней файлы config.js и translations.js скачанными (с заменой).",
      "3. Если сайт на GitHub: откройте репозиторий → папку js → Add file → Upload files,",
      "   перетащите оба файла и нажмите Commit changes.",
      "4. Подождите 1–2 минуты, пока GitHub Pages обновится, и обновите сайт: Ctrl + F5.",
      "",
      "Важно: файлы должны лежать именно в папке js, а не в корне сайта. Имена файлов менять не нужно.",
      "Файлы index.html, стили и скрипты менять не требуется.",
      "Исключение: статические резервные значения в index.html для посетителей с отключённым",
      "JavaScript меню настроек не обновляет — при необходимости их правят вручную.",
      ""
    ].join("\r\n");
  }

  function updateCode() {
    var configEl = byId("code-config");
    var translationsEl = byId("code-translations");
    if (configEl) configEl.textContent = buildConfigText();
    if (translationsEl) translationsEl.textContent = buildTranslationsText();
  }

  function updateCodeIfOpen() {
    var details = byId("code-details");
    if (details && details.open) updateCode();
  }

  /* ---------- Проверка перед экспортом ---------- */

  function pluralErrors(n) {
    var abs = Math.abs(n) % 100;
    var last = abs % 10;
    if (abs > 10 && abs < 20) return "ошибок";
    if (last > 1 && last < 5) return "ошибки";
    if (last === 1) return "ошибка";
    return "ошибок";
  }

  function showExportError(message) {
    var el = byId("export-error");
    if (!el) return;
    el.textContent = message;
    el.hidden = false;
  }

  function hideExportError() {
    var el = byId("export-error");
    if (!el) return;
    el.hidden = true;
    el.textContent = "";
  }

  function focusControl(el) {
    if (!el) return;
    try {
      el.scrollIntoView({ block: "center", behavior: "auto" });
    } catch (error) {
      /* ignore */
    }
    try {
      el.focus({ preventScroll: true });
    } catch (error) {
      el.focus();
    }
  }

  function focusFirstProblem() {
    var firstInvalid = validateContactsUi();
    if (firstInvalid) {
      activateTab("contacts");
      refreshChrome();
      focusControl(firstInvalid);
      return true;
    }

    for (var l = 0; l < LANGS.length; l += 1) {
      var lang = LANGS[l];
      for (var k = 0; k < ALL_KEYS.length; k += 1) {
        var key = ALL_KEYS[k];
        if (valueOf(lang, key).trim()) continue;

        state.uiLang = lang;
        state.previewLang = lang;
        state.search = "";
        state.onlyChanged = false;
        var searchInput = byId("text-search");
        if (searchInput) searchInput.value = "";
        var onlyChanged = byId("only-changed");
        if (onlyChanged) onlyChanged.checked = false;

        var meta = keyMeta[key];
        state.activeSection = meta && meta.sectionId ? meta.sectionId : schema[0].id;
        activateTab("texts");
        syncPreviewChrome();
        renderTextsView();
        refreshChrome();
        sendPreview(true);

        var fieldId = "f-" + lang + "-" + key.replace(/[^A-Za-z0-9_-]/g, "-");
        focusControl(byId(fieldId));
        return true;
      }
    }
    return false;
  }

  function prepareExport() {
    commitAllNames();
    var errors = countErrors();
    refreshChrome();

    if (errors) {
      showExportError(
        "Найдено " + errors + " " + pluralErrors(errors) + ": заполните пустые поля и исправьте ссылки. " +
        "Редактор перешёл к первому проблемному полю — после исправления скачайте файлы снова."
      );
      toast("Файлы не созданы: сначала исправьте ошибки в выделенных полях.", true);
      focusFirstProblem();
      return null;
    }

    hideExportError();
    return {
      config: buildConfigText(),
      translations: buildTranslationsText()
    };
  }

  /* ---------- Скачивание и копирование ---------- */

  function triggerDownload(filename, blob) {
    var url = null;
    try {
      url = URL.createObjectURL(blob);
      var link = document.createElement("a");
      link.href = url;
      link.download = filename;
      link.rel = "noopener";
      link.style.display = "none";
      document.body.appendChild(link);
      link.click();
      link.remove();
    } catch (error) {
      toast("Браузер не дал скачать файл. Попробуйте открыть страницу настроек в другом браузере.", true);
      if (url) URL.revokeObjectURL(url);
      return false;
    }
    setTimeout(function () {
      if (url) URL.revokeObjectURL(url);
    }, 2500);
    return true;
  }

  var CRC_TABLE = (function () {
    var table = new Uint32Array(256);
    for (var n = 0; n < 256; n += 1) {
      var c = n;
      for (var k = 0; k < 8; k += 1) {
        c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
      }
      table[n] = c >>> 0;
    }
    return table;
  })();

  function crc32(bytes) {
    var crc = 0xffffffff;
    for (var i = 0; i < bytes.length; i += 1) {
      crc = CRC_TABLE[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
    }
    return (crc ^ 0xffffffff) >>> 0;
  }

  function encodeUtf8(text) {
    if (typeof TextEncoder !== "undefined") return new TextEncoder().encode(text);
    var binary = unescape(encodeURIComponent(text));
    var bytes = new Uint8Array(binary.length);
    for (var i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
    return bytes;
  }

  function buildZipBytes(files) {
    var now = new Date();
    var dosTime = ((now.getHours() & 31) << 11) | ((now.getMinutes() & 63) << 5) | ((now.getSeconds() >> 1) & 31);
    var dosDate = (((Math.max(1980, now.getFullYear()) - 1980) & 127) << 9) | (((now.getMonth() + 1) & 15) << 5) | (now.getDate() & 31);

    var localParts = [];
    var centralParts = [];
    var offset = 0;
    var centralSize = 0;

    files.forEach(function (file) {
      var nameBytes = encodeUtf8(file.name);
      var dataBytes = encodeUtf8(file.text);
      var crc = crc32(dataBytes);

      var local = new Uint8Array(30 + nameBytes.length);
      var lv = new DataView(local.buffer);
      lv.setUint32(0, 0x04034b50, true);
      lv.setUint16(4, 20, true);
      lv.setUint16(6, 0x0800, true);
      lv.setUint16(8, 0, true);
      lv.setUint16(10, dosTime, true);
      lv.setUint16(12, dosDate, true);
      lv.setUint32(14, crc, true);
      lv.setUint32(18, dataBytes.length, true);
      lv.setUint32(22, dataBytes.length, true);
      lv.setUint16(26, nameBytes.length, true);
      lv.setUint16(28, 0, true);
      local.set(nameBytes, 30);

      var central = new Uint8Array(46 + nameBytes.length);
      var cv = new DataView(central.buffer);
      cv.setUint32(0, 0x02014b50, true);
      cv.setUint16(4, 20, true);
      cv.setUint16(6, 20, true);
      cv.setUint16(8, 0x0800, true);
      cv.setUint16(10, 0, true);
      cv.setUint16(12, dosTime, true);
      cv.setUint16(14, dosDate, true);
      cv.setUint32(16, crc, true);
      cv.setUint32(20, dataBytes.length, true);
      cv.setUint32(24, dataBytes.length, true);
      cv.setUint16(28, nameBytes.length, true);
      cv.setUint16(30, 0, true);
      cv.setUint16(32, 0, true);
      cv.setUint16(34, 0, true);
      cv.setUint16(36, 0, true);
      cv.setUint32(38, 0, true);
      cv.setUint32(42, offset, true);
      central.set(nameBytes, 46);

      localParts.push(local, dataBytes);
      centralParts.push(central);
      offset += local.length + dataBytes.length;
      centralSize += central.length;
    });

    var end = new Uint8Array(22);
    var ev = new DataView(end.buffer);
    ev.setUint32(0, 0x06054b50, true);
    ev.setUint16(4, 0, true);
    ev.setUint16(6, 0, true);
    ev.setUint16(8, files.length, true);
    ev.setUint16(10, files.length, true);
    ev.setUint32(12, centralSize, true);
    ev.setUint32(16, offset, true);
    ev.setUint16(20, 0, true);

    var total = offset + centralSize + end.length;
    var result = new Uint8Array(total);
    var cursor = 0;
    localParts.concat(centralParts, [end]).forEach(function (part) {
      result.set(part, cursor);
      cursor += part.length;
    });
    return result;
  }

  function handleDownloadZip() {
    var files = prepareExport();
    if (!files) return;
    var zipBytes = buildZipBytes([
      { name: "config.js", text: files.config },
      { name: "translations.js", text: files.translations },
      { name: "КУДА-ПОЛОЖИТЬ.txt", text: buildMemoText() }
    ]);
    var blob = new Blob([zipBytes], { type: "application/zip" });
    if (triggerDownload("dias-site-files.zip", blob)) {
      toast("Архив скачан. Распакуйте его и замените файлы в папке js.");
    }
  }

  function handleDownloadSingle(kind) {
    var files = prepareExport();
    if (!files) return;
    var isConfig = kind === "config";
    var filename = isConfig ? "config.js" : "translations.js";
    var text = isConfig ? files.config : files.translations;
    var blob = new Blob([text], { type: "text/javascript;charset=utf-8" });
    if (triggerDownload(filename, blob)) {
      toast("Файл " + filename + " скачан. Замените им файл в папке js.");
    }
  }

  function copyText(text, okMessage) {
    function fallback() {
      var area = document.createElement("textarea");
      area.value = text;
      area.setAttribute("readonly", "");
      area.style.position = "fixed";
      area.style.top = "-2000px";
      area.style.opacity = "0";
      document.body.appendChild(area);
      area.select();
      var ok = false;
      try {
        ok = document.execCommand("copy");
      } catch (error) {
        ok = false;
      }
      area.remove();
      if (ok) toast(okMessage);
      else toast("Не удалось скопировать автоматически. Выделите код в блоке и нажмите Ctrl + C.", true);
    }

    if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
      navigator.clipboard.writeText(text).then(function () {
        toast(okMessage);
      }, fallback);
    } else {
      fallback();
    }
  }

  /* ---------- Сброс и завершение ввода имени ---------- */

  function finalizeName(lang) {
    commitPendingName(lang);
    var dict = state.translations[lang];
    if (!dict || !dict.brand) return;
    var raw = typeof dict.brand.name === "string" ? dict.brand.name : "";
    var next = raw.trim();
    if (next && raw !== next) {
      dict.brand.name = next;
      syncRenderedValue(lang, "brand.name");
      refreshChrome();
      saveDraftSoon();
      sendPreview(false);
      updateCodeIfOpen();
    }
  }

  function resetAllChanges() {
    var ok = window.confirm(
      "Сбросить все изменения? Контакты и тексты вернутся к значениям из файлов config.js и translations.js, " +
      "а черновик в этом браузере будет удалён."
    );
    if (!ok) return;

    LANGS.forEach(function (lang) {
      if (nameCommitTimers[lang]) {
        clearTimeout(nameCommitTimers[lang]);
        nameCommitTimers[lang] = null;
      }
    });

    state.config = clone(baseConfig);
    state.translations = clone(baseTranslations);
    LANGS.forEach(function (lang) {
      committedNames[lang] = trimValue(getPath(state.translations[lang], "brand.name"));
    });
    CONTACT_TYPES.forEach(function (type) {
      linkAuto[type] = baseConfig[type].url === buildContactUrl(type, baseConfig[type].label);
    });

    state.search = "";
    state.onlyChanged = false;
    var searchInput = byId("text-search");
    if (searchInput) searchInput.value = "";
    var onlyChanged = byId("only-changed");
    if (onlyChanged) onlyChanged.checked = false;

    removeDraft();
    hideExportError();
    populateContactsUi();
    if (state.activeTab === "texts") renderTextsView();
    if (state.activeTab === "export") updateCode();
    refreshChrome();
    updateDraftStatus();
    sendPreview(true);
    toast("Все изменения сброшены. Загружены значения из файлов сайта.");
  }

  /* ---------- Уведомления ---------- */

  function toast(message, isError) {
    var el = byId("toast");
    if (!el) return;
    el.textContent = message;
    el.classList.toggle("is-error", !!isError);
    el.classList.add("is-visible");
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      el.classList.remove("is-visible");
    }, 3600);
  }

  /* ---------- Запуск и обработчики ---------- */

  function pickInitialPreviewLang() {
    try {
      var stored = window.localStorage.getItem("dias-help-language");
      if (LANGS.indexOf(stored) !== -1) return stored;
    } catch (error) {
      storageAvailable = false;
    }
    return "ru";
  }

  function clearFilterInputs() {
    state.search = "";
    state.onlyChanged = false;
    var searchInput = byId("text-search");
    if (searchInput) searchInput.value = "";
    var onlyChanged = byId("only-changed");
    if (onlyChanged) onlyChanged.checked = false;
  }

  function bindEvents() {
    /* Вкладки */
    var tabButtons = document.querySelectorAll("[data-tab]");
    for (var i = 0; i < tabButtons.length; i += 1) {
      tabButtons[i].addEventListener("click", function () {
        switchTab(this.getAttribute("data-tab"));
      });
    }
    var gotoButtons = document.querySelectorAll("[data-goto-tab]");
    for (var g = 0; g < gotoButtons.length; g += 1) {
      gotoButtons[g].addEventListener("click", function () {
        switchTab(this.getAttribute("data-goto-tab"));
      });
    }

    /* Разделы текстов */
    var sectionList = byId("section-list");
    if (sectionList) {
      sectionList.addEventListener("click", function (event) {
        var target = event.target && event.target.closest ? event.target.closest("[data-section]") : null;
        if (!target || !sectionList.contains(target)) return;
        var id = target.getAttribute("data-section");
        if (!sectionById(id)) return;
        state.activeSection = id;
        clearFilterInputs();
        renderTextsView();
        refreshChrome();
        sendPreview(true);
      });
    }

    /* Язык редактирования */
    var editLangButtons = document.querySelectorAll("[data-edit-lang]");
    for (var e = 0; e < editLangButtons.length; e += 1) {
      editLangButtons[e].addEventListener("click", function () {
        var lang = this.getAttribute("data-edit-lang");
        if (LANGS.indexOf(lang) === -1) return;
        commitAllNames();
        state.uiLang = lang;
        state.previewLang = lang;
        syncPreviewChrome();
        renderTextsView();
        refreshChrome();
        sendPreview(false);
      });
    }

    /* Контакты */
    var contactInputs = document.querySelectorAll("[data-contact-field]");
    for (var c = 0; c < contactInputs.length; c += 1) {
      contactInputs[c].addEventListener("input", function () {
        onContactInput(this);
      });
    }
    var autoButtons = document.querySelectorAll("[data-contact-auto]");
    for (var a = 0; a < autoButtons.length; a += 1) {
      autoButtons[a].addEventListener("click", function () {
        onContactAuto(this.getAttribute("data-contact-auto"));
      });
    }

    /* Имя специалиста */
    var nameInputs = document.querySelectorAll("[data-name-lang]");
    for (var n = 0; n < nameInputs.length; n += 1) {
      nameInputs[n].addEventListener("input", function () {
        applyNameValue(this.getAttribute("data-name-lang"), this.value, this);
      });
      nameInputs[n].addEventListener("blur", function () {
        finalizeName(this.getAttribute("data-name-lang"));
      });
      nameInputs[n].addEventListener("keydown", function (event) {
        if (event.key === "Enter") {
          event.preventDefault();
          this.blur();
        }
      });
    }

    /* Поиск и фильтр */
    var searchInput = byId("text-search");
    if (searchInput) {
      searchInput.addEventListener("input", function () {
        state.search = this.value;
        renderTextsView();
      });
    }
    var onlyChanged = byId("only-changed");
    if (onlyChanged) {
      onlyChanged.addEventListener("change", function () {
        state.onlyChanged = this.checked;
        renderTextsView();
      });
    }

    /* Поля текстов */
    var textsView = byId("texts-view");
    if (textsView) {
      textsView.addEventListener("input", function (event) {
        var target = event.target;
        if (!target || !target.matches || !target.matches("[data-text-field]")) return;
        handleTextInput(target);
      });

      textsView.addEventListener("focusout", function (event) {
        var target = event.target;
        if (!target || !target.matches || !target.matches('[data-text-field][data-key="brand.name"]')) return;
        finalizeName(target.getAttribute("data-lang"));
      });

      textsView.addEventListener("click", function (event) {
        var target = event.target;
        if (!target || !target.closest) return;

        var clearBtn = target.closest("[data-clear-search]");
        if (clearBtn) {
          clearFilterInputs();
          renderTextsView();
          if (searchInput) searchInput.focus();
          return;
        }

        var resetSectionBtn = target.closest("[data-reset-section]");
        if (resetSectionBtn) {
          handleResetSection(resetSectionBtn.getAttribute("data-reset-section"));
          return;
        }

        var resetFieldBtn = target.closest("[data-reset-field]");
        if (resetFieldBtn) {
          handleResetField(resetFieldBtn.getAttribute("data-lang"), resetFieldBtn.getAttribute("data-key"));
          if (state.onlyChanged || trimValue(state.search)) renderTextsView();
        }
      });
    }

    /* Экспорт */
    var downloadZip = byId("download-zip");
    if (downloadZip) downloadZip.addEventListener("click", handleDownloadZip);
    var downloadConfig = byId("download-config");
    if (downloadConfig) downloadConfig.addEventListener("click", function () { handleDownloadSingle("config"); });
    var downloadTranslations = byId("download-translations");
    if (downloadTranslations) downloadTranslations.addEventListener("click", function () { handleDownloadSingle("translations"); });

    var copyConfig = byId("copy-config");
    if (copyConfig) {
      copyConfig.addEventListener("click", function () {
        copyText(buildConfigText(), "Код config.js скопирован в буфер обмена.");
      });
    }
    var copyTranslations = byId("copy-translations");
    if (copyTranslations) {
      copyTranslations.addEventListener("click", function () {
        copyText(buildTranslationsText(), "Код translations.js скопирован в буфер обмена.");
      });
    }

    var codeDetails = byId("code-details");
    if (codeDetails) {
      codeDetails.addEventListener("toggle", function () {
        if (codeDetails.open) updateCode();
      });
    }

    var resetAll = byId("reset-all");
    if (resetAll) resetAll.addEventListener("click", resetAllChanges);

    /* Сохранение черновика при закрытии страницы */
    window.addEventListener("pagehide", function () {
      commitAllNames();
      saveDraftNow();
    });
  }

  function init() {
    initTheme();
    state.previewLang = pickInitialPreviewLang();

    var draft = readDraft();
    if (draft) {
      var merged = mergeDraft(draft);
      if (merged.applied) {
        state.config = merged.config;
        state.translations = merged.translations;
        lastSavedAt = typeof draft.savedAt === "number" ? draft.savedAt : null;
      }
    }

    CONTACT_TYPES.forEach(function (type) {
      linkAuto[type] = state.config[type].url === buildContactUrl(type, state.config[type].label);
    });
    LANGS.forEach(function (lang) {
      committedNames[lang] = trimValue(getPath(state.translations[lang], "brand.name"));
    });

    if (!hasAnyChanges()) {
      lastSavedAt = null;
      if (draft && storageAvailable) {
        try {
          window.localStorage.removeItem(DRAFT_KEY);
        } catch (error) {
          storageAvailable = false;
        }
      }
    } else if (draft) {
      draftRestored = true;
    }

    populateContactsUi();
    bindEvents();
    activateTab("contacts");
    renderSectionNav();
    initPreview();
    refreshChrome();
    updateDraftStatus();

    if (draftRestored) {
      setTimeout(function () {
        toast("Черновик из этого браузера восстановлен. Изменения на сайте появятся после замены файлов в папке js.");
      }, 350);
    }
  }

  init();
})();
