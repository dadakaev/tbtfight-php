// Lightweight DE / RU language switcher for TBT Fight Club
window.TBTI18n = (function () {
  const LANG_KEY = 'tbt_lang_v1';
  const listeners = new Set();

  const DICT = {
    de: {
      // Common / Nav
      'nav.training': 'Training',
      'nav.schedule': 'Trainingsplan',
      'nav.pricing': 'Preise',
      'nav.shop': 'Shop',
      'nav.contact': 'Kontakt',
      'nav.login': 'Login / Kabinett',
      'nav.cart': 'Warenkorb',
      'nav.trial': 'Probetraining',
      'nav.home': '← Startseite',
      'nav.dashboard': 'Mein Kabinett',
      'nav.admin': 'Trainer-Panel',
      'nav.shopInfo': 'Shop & Info',
      'nav.logout': 'Abmelden',
      'brand.sub': '1160 Wien · Hasnerstraße 76',
      'brand.authSub': 'Mitglieder & QR Check-In',
      'brand.dashSub': 'Mein Kabinett',
      'brand.adminSub': 'Trainer-Panel · QR Check-In',

      // Event strip
      'event.badge': 'TBT Turnier',
      'event.date': 'Sa, 19.12.2026',
      'event.short': 'Kampfsport-Turnier · Eintritt frei',
      'event.cta': 'Anmelden →',

      // Hero
      'hero.eyebrow': 'Wien · 16. Bezirk · U3 / U6',
      'hero.title': 'Disziplin.<br />Gemeinschaft.<br /><span class="accent-red">Kampfgeist.</span>',
      'hero.lead': 'TBT Fight Club in der Hasnerstraße 76 — ehrliches Kampfsporttraining für <strong>Kinder ab 4 Jahren</strong>, Jugendliche und Erwachsene unter der Leitung von Gründer & Cheftrainer <strong>Bekhan Bachaev</strong>.',
      'hero.ctaTrial': 'Probetraining anfragen',
      'hero.ctaShop': 'Zum Team-Shop',
      'hero.stat1': 'Kinder · Mo–Fr 18:00',
      'hero.stat2': 'Erwachsene · Mo–Fr 19:00',
      'hero.stat3': 'Faire Monatspreise',
      'hero.cardBadge': 'Live im Club',
      'hero.cardTitle': 'Alles unter einem Dach.',
      'hero.li1': 'Strukturiertes Kindertraining (4–13 Jahre)',
      'hero.li2': 'Jugendliche & Erwachsene (14+ Jahre)',
      'hero.li3': 'Klare Zeiten: Montag bis Freitag',
      'hero.li4': 'Team-Gear direkt per WhatsApp bestellen',
      'hero.waBtn': 'Direkt auf WhatsApp schreiben',

      // Training
      'train.eyebrow': 'Für wen ist TBT?',
      'train.title': 'Klarer Aufbau für jedes Alter.',
      'train.sub': 'Vom ersten Training bis zum Wettkampf — Ordnung auf der Matte, Respekt im Team.',
      'train.kidsBadge': 'Kinder · 4–13 Jahre',
      'train.kidsTitle': 'Stark aufwachsen mit Sport & Respekt',
      'train.kidsDesc': 'Koordination, Disziplin, Selbstvertrauen und erste Grundlagen im Kampfsport in einer sicheren, motivierenden Gruppe.',
      'train.kidsTime': 'Mo–Fr · 18:00 Uhr',
      'train.kidsPrice': '50 € / Monat',
      'train.adultsBadge': 'Jugend & Erwachsene · 14+',
      'train.adultsTitle': 'Technik, Kondition & echtes Team',
      'train.adultsDesc': 'Egal ob Einsteiger oder erfahrener Kämpfer: fokussierte Einheiten, Sparring mit Verstand und direkte Begleitung durch den Trainer.',
      'train.adultsTime': 'Mo–Fr · 19:00 Uhr',
      'train.adultsPrice': '60 € / Monat',

      // Coach
      'coach.eyebrow': 'Gründer & Cheftrainer',
      'coach.desc': 'Persönliche Leitung, klare Struktur in jeder Einheit und echtes sportliches Vorbild. Bei Fragen zu Einstieg, Gruppen, Turnier oder Team-Ausrüstung erreichst du Bekhan direkt telefonisch oder per WhatsApp.',

      // Schedule
      'sched.eyebrow': 'Trainingsplan',
      'sched.title': 'Einfach. Verlässlich. Mo–Fr.',
      'sched.thGroup': 'Gruppe',
      'sched.thDays': 'Tage',
      'sched.thTime': 'Uhrzeit',
      'sched.thNote': 'Hinweis',
      'sched.kidsName': 'Kinder (4–13 Jahre)',
      'sched.kidsDays': 'Montag – Freitag',
      'sched.kidsTime': '18:00 Uhr',
      'sched.kidsNote': 'Einstieg jederzeit nach kurzer Anmeldung',
      'sched.adultsName': 'Jugend & Erwachsene (14+)',
      'sched.adultsDays': 'Montag – Freitag',
      'sched.adultsTime': '19:00 Uhr',
      'sched.adultsNote': 'Anfänger & Fortgeschrittene willkommen',

      // Pricing
      'price.eyebrow': 'Preise',
      'price.title': 'Ehrliche Beiträge ohne Überraschungen.',
      'price.perMonth': ' / Monat',
      'price.kidsBadge': 'Kinder (4–13)',
      'price.kids1': 'Training Montag bis Freitag um 18:00 Uhr',
      'price.kids2': 'Altersgerechter Aufbau & Disziplin',
      'price.kids3': 'Kostenloses Kennenlernen beim Probetraining',
      'price.kidsBtn': 'Kinder-Probetraining',
      'price.adultsBadge': 'Jugend & Erwachsene (14+)',
      'price.adults1': 'Training Montag bis Freitag um 19:00 Uhr',
      'price.adults2': 'Technik, Fitness & kontrolliertes Sparring',
      'price.adults3': 'Eigene Club-Turniere & starke Community',
      'price.adultsBtn': 'Jetzt Probetraining sichern',

      // Shop
      'shop.eyebrow': 'TBT Team-Shop · MVP',
      'shop.title': 'Ausrüstung direkt vom Club.',
      'shop.sub': 'Größe wählen, in den Warenkorb legen und unkompliziert per WhatsApp direkt bei Bekhan bestellen.',
      'shop.all': 'Alle',
      'shop.gear': 'Fight Gear',
      'shop.apparel': 'Team Wear',
      'shop.accessories': 'Zubehör',
      'shop.add': 'In den Warenkorb',
      'shop.added': '{name} ({size}) hinzugefügt',
      'shop.cartTitle': 'Warenkorb',
      'shop.cartEmpty': 'Dein Warenkorb ist noch leer. Wähle im Shop einfach ein Produkt und eine Größe aus.',
      'shop.cartTotal': 'Gesamt (Abholung im Club)',
      'shop.cartWa': 'Per WhatsApp bestellen',
      'shop.cartClear': 'Warenkorb leeren',
      'shop.cartCleared': 'Warenkorb geleert',
      'shop.cartNote': 'MVP ohne Online-Zahlung. Verfügbarkeit & Übergabe werden direkt per WhatsApp mit Bekhan abgestimmt.',

      // Trial Banner
      'trial.eyebrow': 'Probetraining',
      'trial.title': 'Komm vorbei. Trainiere mit.<br />Entscheide danach.',
      'trial.sub': 'Sportkleidung reicht für den Start. Schreib kurz auf WhatsApp und wir sagen dir direkt, wann du vorbeikommen kannst.',
      'trial.wa': 'Per WhatsApp anmelden',
      'trial.call': 'Anrufen: 0676 571 28 25',

      // Contact
      'contact.eyebrow': 'Standort',
      'contact.sub': '16. Bezirk · Gut erreichbar mit den Linien:',
      'contact.hours': 'Öffnungszeiten Training: Montag – Freitag, 18:00 & 19:00 Uhr',
      'contact.dirEyebrow': 'Direktkontakt',
      'contact.phone': 'WhatsApp / Telefon',
      'contact.coach': 'Cheftrainer',
      'footer.right': 'MVP · Bestellung per WhatsApp · Keine Online-Zahlung',

      // Login
      'login.eyebrow': 'TBT Kabinett',
      'login.tabLogin': 'Login',
      'login.tabSignup': 'Registrieren',
      'login.title': 'Anmelden',
      'login.titleSignup': 'Konto erstellen',
      'login.sub': 'Melde dich an, um per QR-Code einzuchecken und deine Trainings zu verfolgen.',
      'login.subSignup': 'Erstelle dein eigenes TBT-Kabinett für QR Check-In und Trainingsübersicht.',
      'login.nameLabel': 'Vollständiger Name',
      'login.phoneLabel': 'Telefon / WhatsApp (optional)',
      'login.emailLabel': 'E-Mail',
      'login.pwLabel': 'Passwort',
      'login.submit': 'Anmelden',
      'login.submitSignup': 'Konto erstellen',
      'login.wait': 'Bitte warten…',

      // Dashboard
      'dash.eyebrow': 'Mitglieder-Bereich',
      'dash.hello': 'Hallo, {name}',
      'dash.sub': 'Scanne beim Training den QR-Code vom Trainer — dein Besuch wird automatisch hier gezählt.',
      'dash.totalLabel': 'Trainings gesamt',
      'dash.totalSub': 'Alle erfassten QR-Check-Ins',
      'dash.monthLabel': 'Diesen Monat',
      'dash.monthSub': 'Besuche im laufenden Monat',
      'dash.histEyebrow': 'Check-In Historie',
      'dash.histTitle': 'Deine letzten Trainings',
      'dash.scanBtn': 'QR-Code öffnen',
      'dash.thDate': 'Datum & Zeit',
      'dash.thSession': 'Training',
      'dash.thLocation': 'Standort',
      'dash.empty': 'Noch keine Check-Ins erfasst. Scanne beim nächsten Training einfach den QR-Code vom Trainer!',

      // Scan
      'scan.checking': 'Check-In wird geprüft…',
      'scan.wait': 'Einen kurzen Moment bitte.',
      'scan.noTokenTitle': 'QR-Code scannen',
      'scan.noTokenSub': 'Öffne einfach die Kamera-App deines Handys und scanne den aktuellen QR-Code beim Trainer im TBT Fight Club.',
      'scan.okTitle': 'Eingecheckt!',
      'scan.pendingTitle': 'Check-In vorgemerkt',
      'scan.pendingSub': 'Bitte melde dich kurz beim Trainer oder am Empfang.',
      'scan.totalText': 'Gesamtzahl deiner Trainings',
      'scan.alreadyTitle': 'Bereits eingecheckt',
      'scan.alreadySub': '{name} · Du bist für heute schon erfasst.',
      'scan.expiredTitle': 'Code abgelaufen oder ungültig',
      'scan.expiredSub': 'Bitte scanne den aktuellen QR-Code direkt beim Trainer.',
      'scan.toDash': 'Zu meinen Trainings',
      'scan.toHome': 'Startseite',

      // Admin
      'admin.eyebrow': 'Owner & Trainer',
      'admin.title': 'Live QR-Check-In & Übersicht',
      'admin.sub': 'Wähle eine Trainingseinheit — der QR-Code erneuert sich automatisch alle 2 Minuten (Schutz vor Weiterleitung).',
      'admin.choose': 'Training wählen',
      'admin.pickRight': 'Wähle rechts eine Session',
      'admin.nextQr': 'Neuer QR-Code in {s}s',
      'admin.testLink': 'Check-In-Link testen',
      'admin.planEyebrow': 'Trainingsplan',
      'admin.sessionsTitle': 'Sessions (heute & kommend)',
      'admin.here': 'da',
      'admin.noSessions': 'Keine kommenden Sessions gefunden.',
      'admin.newEyebrow': 'Schnell anlegen',
      'admin.newTitle': 'Neue Trainingseinheit erstellen',
      'admin.group': 'Gruppe',
      'admin.datetime': 'Datum & Uhrzeit',
      'admin.duration': 'Dauer (Min.)',
      'admin.addBtn': 'Session hinzufügen',
      'admin.memEyebrow': 'Anwesenheits-Übersicht',
      'admin.memTitle': 'Mitglieder & Besuche',
      'admin.thName': 'Name',
      'admin.thEmail': 'E-Mail',
      'admin.thRole': 'Rolle',
      'admin.thCount': 'Trainings',
      'admin.thLast': 'Letzter Check-In',
    },
    ru: {
      // Common / Nav
      'nav.training': 'Тренировки',
      'nav.schedule': 'Расписание',
      'nav.pricing': 'Цены',
      'nav.shop': 'Магазин',
      'nav.contact': 'Контакты',
      'nav.login': 'Вход / Кабинет',
      'nav.cart': 'Корзина',
      'nav.trial': 'Пробная',
      'nav.home': '← Главная',
      'nav.dashboard': 'Мой кабинет',
      'nav.admin': 'Панель тренера',
      'nav.shopInfo': 'Магазин и инфо',
      'nav.logout': 'Выйти',
      'brand.sub': '1160 Вена · Hasnerstraße 76',
      'brand.authSub': 'Кабинет и QR чекин',
      'brand.dashSub': 'Мой кабинет',
      'brand.adminSub': 'Панель тренера · QR чекин',

      // Event strip
      'event.badge': 'Турнир TBT',
      'event.date': 'Сб, 19.12.2026',
      'event.short': 'Турнир · Вход свободный',
      'event.cta': 'Записаться →',

      // Hero
      'hero.eyebrow': 'Вена · 16-й район · U3 / U6',
      'hero.title': 'Дисциплина.<br />Братство.<br /><span class="accent-red">Характер.</span>',
      'hero.lead': 'TBT Fight Club на Hasnerstraße 76 — честные тренировки по единоборствам для <strong>детей от 4 лет</strong>, подростков и взрослых под руководством основателя и главного тренера <strong>Бекхана Бачаева</strong>.',
      'hero.ctaTrial': 'Записаться на пробную',
      'hero.ctaShop': 'В магазин клуба',
      'hero.stat1': 'Дети · Пн–Пт 18:00',
      'hero.stat2': 'Взрослые · Пн–Пт 19:00',
      'hero.stat3': 'Честные абонементы',
      'hero.cardBadge': 'В клубе',
      'hero.cardTitle': 'Всё в одном месте.',
      'hero.li1': 'Системные тренировки для детей (4–13 лет)',
      'hero.li2': 'Подростки и взрослые (14+ лет)',
      'hero.li3': 'Чёткий график: с понедельника по пятницу',
      'hero.li4': 'Экипировка клуба с заказом в WhatsApp',
      'hero.waBtn': 'Написать в WhatsApp',

      // Training
      'train.eyebrow': 'Для кого клуб?',
      'train.title': 'Понятная программа для каждого возраста.',
      'train.sub': 'От первой тренировки до соревнований — порядок на татами и уважение в команде.',
      'train.kidsBadge': 'Дети · 4–13 лет',
      'train.kidsTitle': 'Сильный характер через спорт и уважение',
      'train.kidsDesc': 'Координация, дисциплина, уверенность в себе и основы единоборств в безопасной и сильной группе.',
      'train.kidsTime': 'Пн–Пт · 18:00',
      'train.kidsPrice': '50 € / мес',
      'train.adultsBadge': 'Подростки и взрослые · 14+',
      'train.adultsTitle': 'Техника, форма и настоящая команда',
      'train.adultsDesc': 'Для новичков и опытных бойцов: сфокусированные тренировки, грамотный спарринг и личное ведение тренером.',
      'train.adultsTime': 'Пн–Пт · 19:00',
      'train.adultsPrice': '60 € / мес',

      // Coach
      'coach.eyebrow': 'Основатель и главный тренер',
      'coach.desc': 'Личное руководство, порядок на каждой тренировке и настоящий спортивный пример. По вопросам записи, групп, турнира и экипировки пишите или звоните Бекхану напрямую.',

      // Schedule
      'sched.eyebrow': 'Расписание',
      'sched.title': 'Просто. Стабильно. Пн–Пт.',
      'sched.thGroup': 'Группа',
      'sched.thDays': 'Дни',
      'sched.thTime': 'Время',
      'sched.thNote': 'Примечание',
      'sched.kidsName': 'Дети (4–13 лет)',
      'sched.kidsDays': 'Понедельник – Пятница',
      'sched.kidsTime': '18:00',
      'sched.kidsNote': 'Можно присоединиться после короткой записи',
      'sched.adultsName': 'Подростки и взрослые (14+)',
      'sched.adultsDays': 'Понедельник – Пятница',
      'sched.adultsTime': '19:00',
      'sched.adultsNote': 'Новички и опытные приветствуются',

      // Pricing
      'price.eyebrow': 'Цены',
      'price.title': 'Честные взносы без скрытых доплат.',
      'price.perMonth': ' / мес',
      'price.kidsBadge': 'Дети (4–13)',
      'price.kids1': 'Тренировки Пн–Пт в 18:00',
      'price.kids2': 'Возрастная подготовка и дисциплина',
      'price.kids3': 'Бесплатное знакомство на пробной тренировке',
      'price.kidsBtn': 'Пробная для ребёнка',
      'price.adultsBadge': 'Подростки и взрослые (14+)',
      'price.adults1': 'Тренировки Пн–Пт в 19:00',
      'price.adults2': 'Техника, выносливость и безопасный спарринг',
      'price.adults3': 'Собственные турниры и сильное комьюнити',
      'price.adultsBtn': 'Записаться на пробную',

      // Shop
      'shop.eyebrow': 'Магазин TBT · MVP',
      'shop.title': 'Экипировка напрямую из клуба.',
      'shop.sub': 'Выберите размер, добавьте в корзину и закажите напрямую у Бекхана через WhatsApp.',
      'shop.all': 'Все',
      'shop.gear': 'Экипировка',
      'shop.apparel': 'Одежда',
      'shop.accessories': 'Аксессуары',
      'shop.add': 'В корзину',
      'shop.added': '{name} ({size}) добавлено',
      'shop.cartTitle': 'Корзина',
      'shop.cartEmpty': 'Корзина пока пуста. Выберите товар и размер в магазине.',
      'shop.cartTotal': 'Итого (самовывоз в клубе)',
      'shop.cartWa': 'Заказать через WhatsApp',
      'shop.cartClear': 'Очистить корзину',
      'shop.cartCleared': 'Корзина очищена',
      'shop.cartNote': 'MVP без онлайн-оплаты. Наличие и выдача согласовываются напрямую с Бекханом в WhatsApp.',

      // Trial Banner
      'trial.eyebrow': 'Пробная тренировка',
      'trial.title': 'Приходи. Потренируйся.<br />Потом решишь.',
      'trial.sub': 'Для старта хватит обычной спортивной одежды. Напиши в WhatsApp, и мы подскажем, когда можно прийти.',
      'trial.wa': 'Записаться в WhatsApp',
      'trial.call': 'Позвонить: 0676 571 28 25',

      // Contact
      'contact.eyebrow': 'Адрес',
      'contact.sub': '16-й район · Удобно добраться на метро:',
      'contact.hours': 'График тренировок: Понедельник – Пятница, 18:00 и 19:00',
      'contact.dirEyebrow': 'Прямой контакт',
      'contact.phone': 'WhatsApp / Телефон',
      'contact.coach': 'Главный тренер',
      'footer.right': 'MVP · Заказ через WhatsApp · Без онлайн-оплаты',

      // Login
      'login.eyebrow': 'Кабинет TBT',
      'login.tabLogin': 'Вход',
      'login.tabSignup': 'Регистрация',
      'login.title': 'Вход',
      'login.titleSignup': 'Создать аккаунт',
      'login.sub': 'Войдите, чтобы отмечаться по QR-коду и видеть количество своих тренировок.',
      'login.subSignup': 'Создайте личный кабинет TBT для QR чекина и статистики посещений.',
      'login.nameLabel': 'Имя и фамилия',
      'login.phoneLabel': 'Телефон / WhatsApp (необязательно)',
      'login.emailLabel': 'E-mail',
      'login.pwLabel': 'Пароль',
      'login.submit': 'Войти',
      'login.submitSignup': 'Создать аккаунт',
      'login.wait': 'Подождите…',

      // Dashboard
      'dash.eyebrow': 'Личный кабинет',
      'dash.hello': 'Привет, {name}',
      'dash.sub': 'Сканируйте QR-код у тренера на тренировке — посещение автоматически запишется здесь.',
      'dash.totalLabel': 'Всего тренировок',
      'dash.totalSub': 'Все отметки по QR-коду',
      'dash.monthLabel': 'В этом месяце',
      'dash.monthSub': 'Посещения за текущий месяц',
      'dash.histEyebrow': 'История чекинов',
      'dash.histTitle': 'Ваши последние тренировки',
      'dash.scanBtn': 'Открыть QR чекин',
      'dash.thDate': 'Дата и время',
      'dash.thSession': 'Тренировка',
      'dash.thLocation': 'Адрес',
      'dash.empty': 'Отметок пока нет. На следующей тренировке просто отсканируйте QR-код у тренера!',

      // Scan
      'scan.checking': 'Проверяем чекин…',
      'scan.wait': 'Подождите секунду.',
      'scan.noTokenTitle': 'Сканируйте QR-код',
      'scan.noTokenSub': 'Просто откройте камеру телефона и наведите на текущий QR-код у тренера в TBT Fight Club.',
      'scan.okTitle': 'Отметка принята!',
      'scan.pendingTitle': 'Отметка ожидает подтверждения',
      'scan.pendingSub': 'Пожалуйста, подойдите к тренеру или администратору.',
      'scan.totalText': 'Всего ваших тренировок',
      'scan.alreadyTitle': 'Вы уже отмечены',
      'scan.alreadySub': '{name} · Посещение на сегодня уже записано.',
      'scan.expiredTitle': 'Код истёк или недействителен',
      'scan.expiredSub': 'Пожалуйста, отсканируйте свежий QR-код напрямую у тренера.',
      'scan.toDash': 'К моим тренировкам',
      'scan.toHome': 'На главную',

      // Admin
      'admin.eyebrow': 'Владелец и тренер',
      'admin.title': 'Живой QR-чекин и статистика',
      'admin.sub': 'Выберите тренировку — QR-код автоматически обновляется каждые 2 минуты (защита от пересылки).',
      'admin.choose': 'Выберите тренировку',
      'admin.pickRight': 'Выберите занятие справа',
      'admin.nextQr': 'Новый QR-код через {s}с',
      'admin.testLink': 'Проверить ссылку чекина',
      'admin.planEyebrow': 'Расписание',
      'admin.sessionsTitle': 'Занятия (сегодня и далее)',
      'admin.here': 'пришли',
      'admin.noSessions': 'Предстоящих занятий нет.',
      'admin.newEyebrow': 'Быстрое добавление',
      'admin.newTitle': 'Создать новую тренировку',
      'admin.group': 'Группа',
      'admin.datetime': 'Дата и время',
      'admin.duration': 'Длительность (мин)',
      'admin.addBtn': 'Добавить занятие',
      'admin.memEyebrow': 'Посещаемость',
      'admin.memTitle': 'Участники и посещения',
      'admin.thName': 'Имя',
      'admin.thEmail': 'E-mail',
      'admin.thRole': 'Роль',
      'admin.thCount': 'Тренировок',
      'admin.thLast': 'Последний чекин',
    },
  };

  function getLang() {
    try {
      const q = new URLSearchParams(window.location.search).get('lang');
      const norm = q ? q.trim().toLowerCase() : '';
      if (norm === 'ru' || norm === 'de') {
        localStorage.setItem(LANG_KEY, norm);
        return norm;
      }
      const saved = localStorage.getItem(LANG_KEY);
      if (saved === 'ru' || saved === 'de') return saved;
    } catch {}
    return 'de';
  }

  let current = getLang();

  function t(key, vars = {}) {
    let str = (DICT[current] && DICT[current][key]) || DICT.de[key] || key;
    for (const [k, v] of Object.entries(vars)) {
      str = str.replace(new RegExp(`\\{${k}\\}`, 'g'), String(v));
    }
    return str;
  }

  function applyDOM() {
    document.documentElement.lang = current;
    document.querySelectorAll('[data-i18n]').forEach((el) => {
      el.textContent = t(el.getAttribute('data-i18n'));
    });
    document.querySelectorAll('[data-i18n-html]').forEach((el) => {
      el.innerHTML = t(el.getAttribute('data-i18n-html'));
    });
    document.querySelectorAll('[data-lang-btn]').forEach((btn) => {
      btn.classList.toggle('active', btn.getAttribute('data-lang-btn') === current);
    });
  }

  function setLang(lang) {
    if (lang !== 'de' && lang !== 'ru') return;
  current = lang;
    try { localStorage.setItem(LANG_KEY, lang); } catch {}
    applyDOM();
    listeners.forEach((fn) => fn(current));
  }

  function onChange(fn) {
    listeners.add(fn);
  }

  function injectSwitcher() {
    if (document.querySelector('.lang-switch')) return;
    const host = document.querySelector('.header-actions') || document.querySelector('.header-inner');
    if (!host) return;
    const wrap = document.createElement('div');
    wrap.className = 'lang-switch';
    wrap.setAttribute('role', 'group');
    wrap.setAttribute('aria-label', 'Language switcher');
    wrap.innerHTML = `
      <button type="button" data-lang-btn="de">DE</button>
      <button type="button" data-lang-btn="ru">RU</button>
    `;
    wrap.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-lang-btn]');
      if (btn) setLang(btn.getAttribute('data-lang-btn'));
    });
    host.insertBefore(wrap, host.firstChild);
  }

  function init() {
    injectSwitcher();
    document.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-lang-btn]');
      if (btn) setLang(btn.getAttribute('data-lang-btn'));
    });
    applyDOM();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

  return { getLang, setLang, t, applyDOM, onChange };
})();
