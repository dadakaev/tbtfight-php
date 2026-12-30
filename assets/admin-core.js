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
      'shop.ru_section': 'Russische Fassung (optional)',
      'shop.ru_hint': 'Leer = im Shop erscheint der deutsche Text.',
      'shop.ru_name': 'Name (RU)',
      'shop.ru_subtitle': 'Untertitel (RU)',
      'shop.ru_desc': 'Beschreibung (RU)',
      'shop.ru_badge': 'Badge (RU)',
      'shop.cat_name': 'Kategoriename *',
      'shop.cat_save': 'Speichern',
      'shop.cat_saved': 'Kategorie gespeichert.',
      'shop.cat_created': 'Kategorie angelegt.',
      'shop.ru_unavailable': 'Russische Texte sind in dieser Datenbank noch nicht verfügbar. Die deutsche Pflege funktioniert weiter.',
      'task.tournament_open': 'offene Turnieranmeldungen',
      'task.orders_new': 'neue Bestellungen',
      'search.placeholder': 'Im Club suchen',
      'search.aria': 'Globale Suche: Mitglieder, Training, Turnier, Artikel, Bestellungen (Taste /)',
      'form.title': 'Teilnehmer eintragen (Mitglied oder Gast)',
      'form.intro': 'Voranmeldungen von Instagram, TikTok, WhatsApp oder spontane Walk-ins direkt erfassen.',
      'form.member_label': 'Club-Mitglied (oder leer für Gast)',
      'form.member_opt': '— Gast ohne App-Konto —',
      'form.guest_label': 'Gast-Name (falls kein Mitglied)',
      'form.guest_ph': 'z. B. Ali Kaya',
      'form.club_label': 'Club / Team',
      'form.club_ph': 'TBT Fight Club oder Gast-Gym',
      'form.contact_label': 'Kontakt (IG / WhatsApp, nur intern)',
      'form.contact_ph': '@insta oder +43…',
      'form.disc_label': 'Disziplin *',
      'form.disc_mma': 'MMA-Sparring (Jugend)',
      'form.exp_label': 'Erfahrung',
      'form.age_label': 'Altersgruppe',
      'form.age_ph': 'z. B. U14, U18, Erw.',
      'form.weight_ph': 'z. B. 64.5',
      'form.div_label': 'Klasse / Pool (optional)',
      'form.source_label': 'Quelle',
      'form.source_walkin': 'Walk-in (Halle)',
      'form.source_admin': 'Admin / App',
      'form.headgear': 'Kopfschutz OK',
      'form.shinguards': 'Schienbeinschutz OK',
      'form.guest_fallback': 'Gast',
      'form.err_unconfirmed': 'Speichern konnte nicht bestätigt werden. Prüfe zuerst die Teilnehmerliste.',
      'form.err_invalid': 'Die Eingabe ist nicht gültig. Bitte prüfen und erneut senden.',
      'form.err_invalid_reference': 'Die gewählte Klasse ist nicht gültig.',
      'form.err_forbidden': 'Keine Berechtigung für diese Aktion.',
      'form.err_conflict': 'Dieses Mitglied ist in dieser Disziplin bereits eingetragen.',
      'form.err_internal': 'Teilnehmer konnte nicht eingetragen werden. Bitte später erneut versuchen.',
      'form.err_empty': 'Bitte Club-Mitglied wählen oder Gast-Name eingeben.',
      'form.err_failed': 'Teilnehmer konnte nicht eingetragen werden.',
      'tourn.sel_label': 'Ausgewähltes Turnier',
      'tourn.sel_aria': 'Turnierauswahl',
      'tourn.tabs_aria': 'Turnier Bereiche',
      'tourn.status_planned': 'Geplant / Offen',
      'tourn.status_live': 'LIVE (Läuft)',
      'tourn.status_completed': 'Beendet',
      'tourn.status_aria': 'Turnierstatus',
      'tourn.live_page': 'Live-Seite /turnier ↗',
      'tourn.qr_btn': 'QR-Codes (Anmeldung & Live)',
      'tourn.new_btn': '+ Turnier',
      'tourn.refresh': 'Aktualisieren',
      'tourn.tab_matches': 'Kämpfe & Live',
      'tourn.tab_entries': 'Teilnehmer & Waage',
      'tourn.tab_divisions': 'Klassen & Ranking',
      'tourn.pending_title': 'Neue Anmeldungen',
      'tourn.pending_hint': 'Über den QR-Code eingereicht. Mit ✓ Annehmen wird der Teilnehmer offiziell ins Turnier aufgenommen.',
      'tourn.approve': '✓ Annehmen',
      'tourn.deny': '✕ Ablehnen',
      'tourn.pill_new_request': 'Neue Anfrage',
      'tourn.contact': 'Kontakt',
      'tourn.headgear': 'Kopfschutz',
      'tourn.shinguards': 'Schienbein',
      'tourn.notes': 'Notiz',
      'tourn.yes': 'Ja',
      'tourn.no': 'Nein',
      'tourn.class_for': 'Klasse wählen',
      'tourn.weigh_in': 'einwiegen',
      'tourn.delete_entry': 'löschen',
      'tourn.empty_entries': 'Keine Teilnehmer passend gefunden.',
      'tourn.empty_pending': 'Keine offenen Anmeldungen.',
      'tourn.msg_updated': 'Teilnehmer aktualisiert.',
      'tourn.msg_deleted': 'Teilnehmer entfernt.',
      'tourn.msg_delete_fail': 'Konnte nicht gelöscht werden.',
      'tourn.msg_created': 'Turnier erstellt.',
      'tourn.msg_status': 'Turnierstatus aktualisiert.',
      'tourn.msgs.no_winner': 'Bitte erst Sieger (Rot/Blau) oder Unentschieden antippen.',
      'tourn.msg_no_winner': 'Bitte erst Sieger (Rot/Blau) oder Unentschieden antippen.',
      'tourn.msg_class_deleted': 'Klasse gelöscht.',
      'tourn.msg_entry_added': 'Teilnehmer eingetragen.',
      'tourn.msg_class_created': 'Klasse erstellt.',
      'tourn.kpi_new.1': '{n} neue Anfrage',
      'tourn.kpi_new.n': '{n} neue Anfragen',
      'tourn.kpi_starters.1': '{n} Starter',
      'tourn.kpi_starters.n': '{n} Starter',
      'tourn.kpi_weighed.1': '{n} eingewogen',
      'tourn.kpi_weighed.n': '{n} eingewogen',
      'tourn.kpi_matches': '{a} / {b} Kämpfe',
      'tourn.badge_pending_aria': '{n} offene Anmeldungen',
      'tourn.badge_pending.1': '{n} offene Anmeldung',
      'tourn.badge_pending.n': '{n} offene Anmeldungen',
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
      'shop.ru_section': 'Русская версия (необязательно)',
      'shop.ru_hint': 'Пусто = в магазине показывается немецкий текст.',
      'shop.ru_name': 'Название (RU)',
      'shop.ru_subtitle': 'Подзаголовок (RU)',
      'shop.ru_desc': 'Описание (RU)',
      'shop.ru_badge': 'Плашка (RU)',
      'shop.cat_name': 'Название категории *',
      'shop.cat_save': 'Сохранить',
      'shop.cat_saved': 'Категория сохранена.',
      'shop.cat_created': 'Категория создана.',
      'shop.ru_unavailable': 'Русские тексты в этой базе пока недоступны. Немецкое редактирование продолжает работать.',
      'task.tournament_open': 'заявки на турнир · Открыты',
      'task.orders_new': 'заказа · Новые',
      'search.placeholder': 'Поиск по клубу',
      'search.aria': 'Общий поиск: участники, тренировки, турниры, статьи, заказы (клавиша /)',
      'form.title': 'Добавить участника (член клуба или гость)',
      'form.intro': 'Предзаявки из Instagram, TikTok, WhatsApp или спонтанные визиты — сразу в турнир.',
      'form.member_label': 'Член клуба (или пусто для гостя)',
      'form.member_opt': '— Гость без аккаунта —',
      'form.guest_label': 'Имя гостя (если не член клуба)',
      'form.guest_ph': 'напр. Ali Kaya',
      'form.club_label': 'Клуб / команда',
      'form.club_ph': 'TBT Fight Club или клуб гостя',
      'form.contact_label': 'Контакт (IG / WhatsApp, не для публикации)',
      'form.contact_ph': '@insta или +43…',
      'form.disc_label': 'Дисциплина *',
      'form.disc_mma': 'MMA-спарринг (юниоры)',
      'form.exp_label': 'Опыт',
      'form.age_label': 'Возрастная группа',
      'form.age_ph': 'напр. U14, U18, взрослые',
      'form.weight_ph': 'напр. 64,5',
      'form.div_label': 'Категория / пул (необязательно)',
      'form.source_label': 'Источник',
      'form.source_walkin': 'Визит в зал',
      'form.source_admin': 'Админ / приложение',
      'form.headgear': 'Шлем есть',
      'form.shinguards': 'Щитки есть',
      'form.guest_fallback': 'Гость',
      'form.err_unconfirmed': 'Не удалось подтвердить сохранение. Сначала проверьте список участников.',
      'form.err_invalid': 'Введённые данные некорректны. Проверьте и отправьте снова.',
      'form.err_invalid_reference': 'Выбранная категория недействительна.',
      'form.err_forbidden': 'Нет прав для этого действия.',
      'form.err_conflict': 'Этот участник уже зарегистрирован в этой дисциплине.',
      'form.err_internal': 'Не удалось добавить участника. Попробуйте позже.',
      'form.err_empty': 'Выберите члена клуба или введите имя гостя.',
      'form.err_failed': 'Не удалось добавить участника.',
      'tourn.sel_label': 'Выбранный турнир',
      'tourn.sel_aria': 'Выбор турнира',
      'tourn.tabs_aria': 'Разделы турнира',
      'tourn.status_planned': 'Запланирован / открыт',
      'tourn.status_live': 'В ЭФИРЕ (идёт)',
      'tourn.status_completed': 'Завершён',
      'tourn.status_aria': 'Статус турнира',
      'tourn.live_page': 'Публичная страница /turnier ↗',
      'tourn.qr_btn': 'QR-коды (заявка и эфир)',
      'tourn.new_btn': '+ Турнир',
      'tourn.refresh': 'Обновить',
      'tourn.tab_matches': 'Бои и эфир',
      'tourn.tab_entries': 'Участники и взвешивание',
      'tourn.tab_divisions': 'Категории и рейтинг',
      'tourn.pending_title': 'Новые заявки',
      'tourn.pending_hint': 'Подано через QR-код. Кнопка «Принять» официально добавляет участника в турнир.',
      'tourn.approve': '✓ Принять',
      'tourn.deny': '✕ Отклонить',
      'tourn.pill_new_request': 'Новая заявка',
      'tourn.contact': 'Контакт',
      'tourn.headgear': 'Шлем',
      'tourn.shinguards': 'Щитки',
      'tourn.notes': 'Заметка',
      'tourn.yes': 'Да',
      'tourn.no': 'Нет',
      'tourn.class_for': 'выбрать категорию',
      'tourn.weigh_in': 'взвесить',
      'tourn.delete_entry': 'удалить',
      'tourn.empty_entries': 'Подходящих участников нет.',
      'tourn.empty_pending': 'Открытых заявок нет.',
      'tourn.msg_updated': 'Участник обновлён.',
      'tourn.msg_deleted': 'Участник удалён.',
      'tourn.msg_delete_fail': 'Не удалось удалить.',
      'tourn.msg_created': 'Турнир создан.',
      'tourn.msg_status': 'Статус турнира обновлён.',
      'tourn.msg_no_winner': 'Сначала выберите победителя (красный/синий) или ничью.',
      'tourn.msg_class_deleted': 'Категория удалена.',
      'tourn.msg_entry_added': 'Участник добавлен.',
      'tourn.msg_class_created': 'Категория создана.',
      'tourn.kpi_new.1': '{n} заявка',
      'tourn.kpi_new.2': '{n} заявки',
      'tourn.kpi_new.5': '{n} заявок',
      'tourn.kpi_starters.1': '{n} участник',
      'tourn.kpi_starters.2': '{n} участника',
      'tourn.kpi_starters.5': '{n} участников',
      'tourn.kpi_weighed.1': '{n} взвешен',
      'tourn.kpi_weighed.2': '{n} взвешено',
      'tourn.kpi_weighed.5': '{n} взвешено',
      'tourn.kpi_matches': '{a} / {b} боёв',
      'tourn.badge_pending_aria': '{n} открытых заявок',
      'tourn.badge_pending.1': '{n} открытая заявка',
      'tourn.badge_pending.2': '{n} открытых заявки',
      'tourn.badge_pending.5': '{n} открытых заявок',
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

  // Plural-aware lookup: keys are stored as base.1 / base.2 / base.5 (ru) and
  // base.1 / base.n (de). Returns the text with {n} replaced.
  function tPlural(base, n) {
    const lang = getLang();
    const k = Math.max(0, Number(n) || 0);
    let suffix;
    if (lang === 'ru') {
      const m10 = k % 10;
      const m100 = k % 100;
      if (m10 === 1 && m100 !== 11) suffix = '1';
      else if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) suffix = '2';
      else suffix = '5';
    } else {
      suffix = k === 1 ? '1' : 'n';
    }
    let txt = t(`${base}.${suffix}`);
    if (txt === `${base}.${suffix}`) txt = t(`${base}.1`);
    return String(txt).replace('{n}', String(k));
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

  window.TBTAdminCore = { I18N, getLang, setLang, t, tPlural, applyI18n, escHtml, fmtEur, fmtDate, toast };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => applyI18n(document));
  } else {
    applyI18n(document);
  }
})();
