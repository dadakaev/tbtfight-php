/* TBT Fight Club — Shared Admin Core Utilities (CORE-001) & DE/RU Labels (I18N-001) */
(function () {
  const I18N = {
    de: {
      'nav.dashboard': 'Dashboard',
      'nav.members': 'Mitglieder',
      'nav.training': 'Training & Check-In',
      'nav.team': 'Team & Trainer',
      'nav.finance': 'Finanzen',
      'nav.shop': 'Shop',
      'nav.tournaments': 'Turniere',
      'nav.communication': 'Kommunikation',
      'nav.settings': 'Einstellungen',
      'nav.more': 'Mehr',
      'nav.logout': 'Abmelden',
      'tourn.entries_title': 'Abwaage & Teilnehmer-Checkliste',
      'tourn.disc_all': 'Alle Disziplinen',
      'tourn.no_class_opt': '— Ohne Klasse —',
      'tourn.exp_beginner': 'Anfänger',
      'tourn.exp_advanced': 'Fortgeschritten',
      'tourn.action_no_show': 'No-Show',
      'tourn.weight_kg_aria': 'Gewicht in kg',
      'tourn.weight_label': 'Gewicht Abwaage (kg)',
      'unit.kg': 'kg',
      'dock.training_aria': 'Trainingsplan',
      'qa.qr_checkin': 'QR Check-In',
      'kpi.checkins_7d': 'Check-ins (7 Tage)',
      'method.transfer': 'Überweisung',
      'shop.pickup': 'Abholung im Gym',
      'task.tournament_open': 'offene Turnieranmeldungen',
      'task.orders_new': 'neue Bestellungen',
      'search.placeholder': 'Suchen: Mitglied, Training, Artikel… (/)',
      'search.empty': 'Keine Treffer.',
      'search.loading': 'Suche…',
      'dash.today': 'Heute im Club',
      'dash.tasks': 'Offene Aufgaben & Prüfungen',
      'dash.members_status': 'Mitglieder-Status (Echtdaten)',
      'mp.title': 'Digitale Mitgliederakte',
      'mp.overview': 'Übersicht',
      'mp.membership': 'Mitgliedschaft',
      'mp.training': 'Training',
      'mp.progress': 'Entwicklung',
      'mp.finance': 'Finanzen',
      'mp.tournaments': 'Wettkämpfe',
      'mp.docs': 'Dokumente',
      'mp.notes': 'Notizen',
      'status.active': 'Aktiv',
      'status.paused': 'Pausiert',
      'status.overdue': 'Überfällig',
      'status.paid': 'Bezahlt',
      'status.pending': 'Offen',
      'status.awaiting_confirmation': 'Zur Prüfung',
      'status.cancelled': 'Storniert',
      'role.owner': 'Inhaber',
      'role.developer': 'Entwickler',
      'role.manager': 'Manager',
      'role.coach': 'Coach',
      'role.trainer': 'Trainer',
      'role.member': 'Mitglied',
      'nav.analytics': 'Statistiken',
      'nav.overview': 'Übersicht',
      'nav.checkin_short': 'Check-In',
      'nav.training_short': 'Training',
      'nav.team_short': 'Team',
      'search.members_ph': 'Mitglied suchen',
      'search.members_aria': 'Mitglied suchen (Name, Telefon oder Code)',
      'search.attendees_ph': 'Teilnehmer suchen',
      'search.attendees_aria': 'Teilnehmer suchen (Name oder Telefon)',
      'search.tourn_ph': 'Name oder Club suchen…',
      'kpi.checkins_all': 'Check-Ins (gesamt)',
      'ck.checkins_all': 'Check-Ins gesamt',
      'ck.checkins_all_tpl': '{n} Check-Ins gesamt',
      'ck.checkout': 'Check-Out',
      'ck.recheckin': 'Wieder einchecken',
      'ck.note': 'Notiz',
      'ck.note_add': '+ Notiz',
      'ck.save': 'Speichern',
      'ck.cancel': 'Abbrechen',
      'ck.pill_in': '✓ Eingecheckt',
      'ck.pill_out': '✓ Gezählt · Ausgecheckt',
      'ck.pill_pending': 'Offen',
      'ck.pill_rejected': 'Abgelehnt',
      'ck.other_day_in': 'Check-in an einem anderen Tag',
      'ck.other_day_out': 'Check-Out an einem anderen Tag',
      'tourn.ready': '✓ Bereit',
      'tourn.status_checked_in': 'Eingecheckt',
      'tourn.status_approved': 'Gemeldet',
      'tourn.status_no_show': 'No-Show',
      'tourn.state.loading': 'Turnier-Board wird geladen …',
      'tourn.state.empty': 'Kein Turnier vorhanden',
      'tourn.state.forbidden': 'Keine Berechtigung für Turniere.',
      'tourn.state.error': 'Turnier konnte nicht geladen werden.',
      'tourn.state.retry': 'Erneut versuchen',
      'tourn.weighed_in': 'Eingewogen',
      'tourn.not_weighed': 'Nicht eingewogen',
      'tourn.no_class': 'Ohne Klasse',
      'tourn.entry_search_aria': 'Turnier-Teilnehmer suchen',
      'tourn.enter_btn': 'Teilnehmer eintragen',
    },
    ru: {
      'nav.dashboard': 'Обзор',
      'nav.members': 'Участники',
      'nav.training': 'Тренировки',
      'nav.team': 'Команда и тренеры',
      'nav.finance': 'Финансы',
      'nav.shop': 'Магазин',
      'nav.tournaments': 'Турниры',
      'nav.communication': 'Коммуникации',
      'nav.settings': 'Настройки',
      'nav.more': 'Ещё',
      'nav.logout': 'Выйти',
      'tourn.entries_title': 'Взвешивание и проверка участников',
      'tourn.disc_all': 'Все дисциплины',
      'tourn.no_class_opt': '— Без класса —',
      'tourn.exp_beginner': 'Начинающие',
      'tourn.exp_advanced': 'Продвинутые',
      'tourn.action_no_show': 'Отметить неявку',
      'tourn.weight_kg_aria': 'Вес в кг',
      'tourn.weight_label': 'Вес при взвешивании (кг)',
      'unit.kg': 'кг',
      'dock.training_aria': 'Расписание тренировок',
      'qa.qr_checkin': 'Отметить по QR-коду',
      'kpi.checkins_7d': 'Посещения за 7 дней',
      'method.transfer': 'Банковский перевод',
      'shop.pickup': 'Самовывоз из клуба',
      'task.tournament_open': 'заявки на турнир · Открыты',
      'task.orders_new': 'заказа · Новые',
      'search.placeholder': 'Поиск: участник, тренировка, статья… (/)',
      'search.empty': 'Ничего не найдено.',
      'search.loading': 'Поиск…',
      'dash.today': 'Сегодня в клубе',
      'dash.tasks': 'Открытые задачи и проверки',
      'dash.members_status': 'Статус участников (реальные данные)',
      'mp.title': 'Цифровая карточка участника',
      'mp.overview': 'Обзор',
      'mp.membership': 'Абонемент',
      'mp.training': 'Тренировки',
      'mp.progress': 'Развитие',
      'mp.finance': 'Финансы',
      'mp.tournaments': 'Турниры',
      'mp.docs': 'Документы',
      'mp.notes': 'Заметки',
      'status.active': 'Активен',
      'status.paused': 'Пауза',
      'status.overdue': 'Просрочен',
      'status.paid': 'Оплачено',
      'status.pending': 'Ожидает',
      'status.awaiting_confirmation': 'На проверке',
      'status.cancelled': 'Отменено',
      'role.owner': 'Владелец',
      'role.developer': 'Разработчик',
      'role.manager': 'Менеджер',
      'role.coach': 'Тренер',
      'role.trainer': 'Тренер',
      'role.member': 'Участник',
      'nav.analytics': 'Статистика',
      'nav.overview': 'Обзор',
      'nav.checkin_short': 'Отметка',
      'nav.training_short': 'Тренировки',
      'nav.team_short': 'Команда',
      'search.members_ph': 'Поиск участника',
      'search.members_aria': 'Поиск участника (имя, телефон или код)',
      'search.attendees_ph': 'Поиск участника',
      'search.attendees_aria': 'Поиск участника (имя или телефон)',
      'search.tourn_ph': 'Имя или клуб…',
      'kpi.checkins_all': 'Посещения (всего)',
      'ck.checkins_all': 'Посещения всего',
      'ck.checkins_all_tpl': '{n} посещений всего',
      'ck.checkout': 'Выход',
      'ck.recheckin': 'Отметить снова',
      'ck.note': 'Заметка',
      'ck.note_add': '+ Заметка',
      'ck.save': 'Сохранить',
      'ck.cancel': 'Отмена',
      'ck.pill_in': '✓ Отмечен',
      'ck.pill_out': '✓ Учтён · Вышел',
      'ck.pill_pending': 'Ожидает',
      'ck.pill_rejected': 'Отклонён',
      'ck.other_day_in': 'Отметка в другой день',
      'ck.other_day_out': 'Выход в другой день',
      'tourn.ready': '✓ Готов',
      'tourn.status_checked_in': 'Регистрация на месте пройдена',
      'tourn.status_approved': 'Заявлен',
      'tourn.status_no_show': 'Неявка',
      'tourn.state.loading': 'Загрузка турнирной сетки …',
      'tourn.state.empty': 'Турниров пока нет',
      'tourn.state.forbidden': 'Нет прав на турниры.',
      'tourn.state.error': 'Не удалось загрузить турнир.',
      'tourn.state.retry': 'Повторить',
      'tourn.weighed_in': 'Взвешен',
      'tourn.not_weighed': 'Не взвешен',
      'tourn.no_class': 'Без класса',
      'tourn.entry_search_aria': 'Поиск участника турнира',
      'tourn.enter_btn': 'Добавить участника',
    },
  };

  function getLang() {
    try {
      const saved = (localStorage.getItem('tbt_lang')
        || localStorage.getItem('tbt_lang_v1')
        || document.documentElement.lang || 'de').toLowerCase();
      return saved.startsWith('ru') ? 'ru' : 'de';
    } catch {
      return 'de';
    }
  }

  function t(key) {
    const lang = getLang();
    return (I18N[lang] && I18N[lang][key]) || (I18N.de && I18N.de[key]) || key;
  }

  function escHtml(s) {
    return String(s ?? '').replace(/[&<>"']/g, (c) => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
    }[c]));
  }

  function fmtEur(val) {
    const n = Number(val || 0);
    return Number.isFinite(n) ? `${n.toFixed(2).replace('.', ',')} €` : '0,00 €';
  }

  function fmtDate(iso) {
    if (!iso) return '–';
    try {
      return new Date(iso).toLocaleDateString(getLang() === 'ru' ? 'ru-RU' : 'de-AT');
    } catch {
      return String(iso).slice(0, 10);
    }
  }

  function applyI18n(root) {
    const scope = root || document;
    if (!scope || !scope.querySelectorAll) return;
    scope.querySelectorAll('[data-i18n]').forEach((el) => {
      const v = t(el.getAttribute('data-i18n'));
      if (v && v !== el.getAttribute('data-i18n')) el.textContent = v;
    });
    scope.querySelectorAll('[data-i18n-ph]').forEach((el) => {
      const v = t(el.getAttribute('data-i18n-ph'));
      if (v) el.setAttribute('placeholder', v);
    });
    scope.querySelectorAll('[data-i18n-aria]').forEach((el) => {
      const v = t(el.getAttribute('data-i18n-aria'));
      if (v) el.setAttribute('aria-label', v);
    });
    scope.querySelectorAll('[data-i18n-title]').forEach((el) => {
      const v = t(el.getAttribute('data-i18n-title'));
      if (v) el.setAttribute('title', v);
    });
  }

  function setLang(lang) {
    const next = String(lang || 'de').toLowerCase().startsWith('ru') ? 'ru' : 'de';
    try {
      localStorage.setItem('tbt_lang', next);
      // keep the public site's switcher (LANG_KEY in assets/i18n.js) in sync
      localStorage.setItem('tbt_lang_v1', next);
      document.documentElement.lang = next;
    } catch { /* ignore */ }
    applyI18n(document);
    if (typeof window.renderAdminDock === 'function') {
      try { window.renderAdminDock(); } catch { /* ignore */ }
    }
    try { window.dispatchEvent(new CustomEvent('tbt:langchange', { detail: { lang: next } })); } catch { /* ignore */ }
    return next;
  }

  function toast(msg, type = 'ok') {
    if (typeof window.showStatus === 'function') {
      window.showStatus(msg, type);
    }
  }

  window.TBTAdminCore = { I18N, getLang, setLang, t, applyI18n, escHtml, fmtEur, fmtDate, toast };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => applyI18n(document));
  } else {
    applyI18n(document);
  }
})();
