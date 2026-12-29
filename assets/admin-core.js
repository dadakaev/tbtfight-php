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
    },
  };

  function getLang() {
    try {
      const saved = (localStorage.getItem('tbt_lang') || document.documentElement.lang || 'de').toLowerCase();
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

  function toast(msg, type = 'ok') {
    if (typeof window.showStatus === 'function') {
      window.showStatus(msg, type);
    }
  }

  window.TBTAdminCore = { I18N, getLang, t, escHtml, fmtEur, fmtDate, toast };
})();
