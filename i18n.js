/* Focusly translations: English, French and Arabic. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.FocuslyI18n = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var LANGS = {
    en: { name: 'English', dir: 'ltr', locale: 'en-GB' },
    fr: { name: 'Français', dir: 'ltr', locale: 'fr-FR' },
    ar: { name: 'العربية', dir: 'rtl', locale: 'ar-DZ' }
  };

  var STRINGS = {
    en: {
      tagline: 'Calm focus timer',
      skipLink: 'Skip to content',
      navTimer: 'Timer', navStats: 'Stats',
      language: 'Language', toggleTheme: 'Switch light or dark', settings: 'Settings',

      focus: 'Focus', short: 'Short break', long: 'Long break',
      start: 'Start', pause: 'Pause', resume: 'Resume', reset: 'Reset', skip: 'Skip',
      idleFocus: 'Ready when you are', idleShort: 'Time for a short break', idleLong: 'You earned a long break',
      runFocus: 'Stay with it', runShort: 'Breathe, stretch, look away', runLong: 'Step away for a while',
      paused: 'Paused',
      roundOf: 'Session {n} of {total} before a long break',
      workingOn: 'Working on', noTask: 'No task picked',
      pickHint: 'Pick a task, or just start.',
      phaseAria: 'Choose a timer',

      sound: 'Ambient sound', soundHint: 'Plays only while you focus.',
      off: 'Off', rain: 'Rain', waves: 'Waves', white: 'White', pink: 'Pink', brown: 'Brown',
      volume: 'Volume',

      today: 'Today',
      goalOf: '{done} of {goal} min',
      goalDone: 'Daily goal reached. Nice work.',
      sessionsN: { one: '{n} session', other: '{n} sessions' },

      tasks: 'Tasks', taskPh: 'What are you working on?', addTask: 'Add task',
      estimate: 'Estimated sessions', less: 'Fewer', more: 'More',
      tasksEmpty: 'Add what you plan to work on today. Pick one, and every focus session counts toward it.',
      setActive: 'Work on {title}', current: 'Current',
      markDone: 'Mark {title} as done', markUndone: 'Mark {title} as not done',
      deleteTask: 'Delete {title}', clearDone: 'Clear finished',
      finishedN: { one: '{n} finished', other: '{n} finished' },
      taskDeleted: 'Task deleted.', undo: 'Undo', overEstimate: 'Over the estimate',
      taskDone: 'Nice, {title} is done.',

      statsTitle: 'Your focus',
      statToday: 'Today', statWeek: 'This week', statStreak: 'Day streak', statAll: 'All time',
      bestN: 'Best: {n}', streakDays: { one: '{n} day', other: '{n} days' },
      minShort: '{n} min', hm: '{h} h {m} min', hOnly: '{h} h',
      last7: 'Last 7 days', heatTitle: 'Last 16 weeks', heatLess: 'Less', heatMore: 'More',
      heatCell: '{date}: {min}',
      bestHours: 'When you focus best', topTasks: 'Where the time went', noTaskLabel: 'No task',
      recent: 'Recent sessions',
      statsEmpty: 'Finish your first focus session and your stats will show up here.',

      settingsTitle: 'Settings', lengths: 'Lengths in minutes',
      longEvery: 'Long break after', longEveryUnit: 'focus sessions',
      autoBreaks: 'Start breaks by themselves', autoFocus: 'Start the next focus session by itself',
      goal: 'Daily goal in minutes',
      chime: 'Chime when a session ends', notify: 'Notification when a session ends',
      notifyDenied: 'Notifications are blocked for this page in your browser settings.',
      data: 'Your data', exportData: 'Download backup', importData: 'Restore backup', clearData: 'Erase everything',
      clearConfirm: 'Erase all tasks, sessions and settings? This can’t be undone.',
      imported: 'Backup restored.', importFail: 'That file isn’t a Focusly backup.', cleared: 'Everything erased.',
      save: 'Save', cancel: 'Cancel', close: 'Close', settingsSaved: 'Settings saved.',
      errRange: 'Use a whole number from {min} to {max}.',

      focusDone: 'Focus session done. {min} min logged.', breakDone: 'Break over. Back to it when you’re ready.',
      nFocusTitle: 'Focus session done', nFocusBody: 'Time for a break.',
      nBreakTitle: 'Break over', nBreakBody: 'Ready for the next focus session?',

      privacy: 'Everything stays in this browser. No account, no tracking, works offline.',
      keysHint: 'Space start or pause · R reset · S skip · N new task',
      docTitle: '{time} · {phase}'
    },

    fr: {
      tagline: 'Minuteur de concentration',
      skipLink: 'Aller au contenu',
      navTimer: 'Minuteur', navStats: 'Statistiques',
      language: 'Langue', toggleTheme: 'Passer en clair ou en sombre', settings: 'Réglages',

      focus: 'Concentration', short: 'Pause courte', long: 'Pause longue',
      start: 'Démarrer', pause: 'Pause', resume: 'Reprendre', reset: 'Recommencer', skip: 'Passer',
      idleFocus: 'Prêt quand vous l’êtes', idleShort: 'C’est l’heure d’une petite pause', idleLong: 'Vous avez mérité une longue pause',
      runFocus: 'Restez concentré', runShort: 'Respirez, étirez-vous, regardez au loin', runLong: 'Éloignez-vous un moment',
      paused: 'En pause',
      roundOf: 'Session {n} sur {total} avant la longue pause',
      workingOn: 'En cours', noTask: 'Aucune tâche choisie',
      pickHint: 'Choisissez une tâche, ou lancez-vous.',
      phaseAria: 'Choisir un minuteur',

      sound: 'Ambiance sonore', soundHint: 'Joue seulement pendant la concentration.',
      off: 'Aucun', rain: 'Pluie', waves: 'Vagues', white: 'Blanc', pink: 'Rose', brown: 'Brun',
      volume: 'Volume',

      today: 'Aujourd’hui',
      goalOf: '{done} sur {goal} min',
      goalDone: 'Objectif du jour atteint. Bravo.',
      sessionsN: { one: '{n} session', other: '{n} sessions' },

      tasks: 'Tâches', taskPh: 'Sur quoi travaillez-vous ?', addTask: 'Ajouter',
      estimate: 'Sessions prévues', less: 'Moins', more: 'Plus',
      tasksEmpty: 'Ajoutez ce que vous comptez faire aujourd’hui. Choisissez une tâche, et chaque session de concentration compte pour elle.',
      setActive: 'Travailler sur {title}', current: 'En cours',
      markDone: 'Marquer {title} comme terminée', markUndone: 'Marquer {title} comme non terminée',
      deleteTask: 'Supprimer {title}', clearDone: 'Retirer les terminées',
      finishedN: { one: '{n} terminée', other: '{n} terminées' },
      taskDeleted: 'Tâche supprimée.', undo: 'Annuler', overEstimate: 'Au-delà de l’estimation',
      taskDone: 'Bravo, {title} est terminée.',

      statsTitle: 'Votre concentration',
      statToday: 'Aujourd’hui', statWeek: 'Cette semaine', statStreak: 'Jours d’affilée', statAll: 'Au total',
      bestN: 'Record : {n}', streakDays: { one: '{n} jour', other: '{n} jours' },
      minShort: '{n} min', hm: '{h} h {m} min', hOnly: '{h} h',
      last7: '7 derniers jours', heatTitle: '16 dernières semaines', heatLess: 'Moins', heatMore: 'Plus',
      heatCell: '{date} : {min}',
      bestHours: 'Quand vous êtes le plus concentré', topTasks: 'Où le temps est passé', noTaskLabel: 'Sans tâche',
      recent: 'Sessions récentes',
      statsEmpty: 'Terminez votre première session de concentration et vos statistiques apparaîtront ici.',

      settingsTitle: 'Réglages', lengths: 'Durées en minutes',
      longEvery: 'Longue pause après', longEveryUnit: 'sessions',
      autoBreaks: 'Lancer les pauses automatiquement', autoFocus: 'Lancer la session suivante automatiquement',
      goal: 'Objectif quotidien en minutes',
      chime: 'Carillon à la fin d’une session', notify: 'Notification à la fin d’une session',
      notifyDenied: 'Les notifications sont bloquées pour cette page dans les réglages du navigateur.',
      data: 'Vos données', exportData: 'Télécharger une sauvegarde', importData: 'Restaurer une sauvegarde', clearData: 'Tout effacer',
      clearConfirm: 'Effacer toutes les tâches, sessions et réglages ? C’est définitif.',
      imported: 'Sauvegarde restaurée.', importFail: 'Ce fichier n’est pas une sauvegarde Focusly.', cleared: 'Tout a été effacé.',
      save: 'Enregistrer', cancel: 'Annuler', close: 'Fermer', settingsSaved: 'Réglages enregistrés.',
      errRange: 'Entrez un nombre entier de {min} à {max}.',

      focusDone: 'Session terminée. {min} min enregistrées.', breakDone: 'Fin de la pause. Reprenez quand vous voulez.',
      nFocusTitle: 'Session terminée', nFocusBody: 'C’est l’heure de la pause.',
      nBreakTitle: 'Fin de la pause', nBreakBody: 'Prêt pour la prochaine session ?',

      privacy: 'Tout reste dans ce navigateur. Sans compte, sans pistage, fonctionne hors ligne.',
      keysHint: 'Espace démarrer ou pause · R recommencer · S passer · N nouvelle tâche',
      docTitle: '{time} · {phase}'
    },

    ar: {
      tagline: 'مؤقّت تركيز هادئ',
      skipLink: 'انتقل إلى المحتوى',
      navTimer: 'المؤقّت', navStats: 'الإحصاءات',
      language: 'اللغة', toggleTheme: 'التبديل بين الفاتح والداكن', settings: 'الإعدادات',

      focus: 'تركيز', short: 'استراحة قصيرة', long: 'استراحة طويلة',
      start: 'ابدأ', pause: 'إيقاف مؤقّت', resume: 'تابع', reset: 'إعادة', skip: 'تخطَّ',
      idleFocus: 'جاهز متى شئت', idleShort: 'حان وقت استراحة قصيرة', idleLong: 'تستحق استراحة طويلة',
      runFocus: 'ابقَ مركّزًا', runShort: 'تنفّس، تمدّد، وأرح عينيك', runLong: 'ابتعد قليلًا',
      paused: 'متوقّف مؤقّتًا',
      roundOf: 'الجلسة {n} من {total} قبل الاستراحة الطويلة',
      workingOn: 'تعمل على', noTask: 'لم تختر مهمة',
      pickHint: 'اختر مهمة، أو ابدأ مباشرة.',
      phaseAria: 'اختر مؤقّتًا',

      sound: 'صوت محيط', soundHint: 'يعمل فقط أثناء التركيز.',
      off: 'بدون', rain: 'مطر', waves: 'أمواج', white: 'أبيض', pink: 'وردي', brown: 'بنّي',
      volume: 'مستوى الصوت',

      today: 'اليوم',
      goalOf: '{done} من {goal} دقيقة',
      goalDone: 'بلغت هدف اليوم. أحسنت.',
      sessionsN: { zero: 'لا جلسات', one: 'جلسة واحدة', two: 'جلستان', few: '{n} جلسات', many: '{n} جلسة', other: '{n} جلسة' },

      tasks: 'المهام', taskPh: 'على ماذا تعمل؟', addTask: 'أضف',
      estimate: 'الجلسات المتوقّعة', less: 'أقل', more: 'أكثر',
      tasksEmpty: 'أضف ما تنوي العمل عليه اليوم. اختر مهمة، وستُحسب لها كل جلسة تركيز.',
      setActive: 'اعمل على {title}', current: 'الحالية',
      markDone: 'علّم {title} كمنجزة', markUndone: 'علّم {title} كغير منجزة',
      deleteTask: 'احذف {title}', clearDone: 'أزل المنجزة',
      finishedN: { zero: 'لا مهام منجزة', one: 'مهمة منجزة', two: 'مهمتان منجزتان', few: '{n} مهام منجزة', many: '{n} مهمة منجزة', other: '{n} مهمة منجزة' },
      taskDeleted: 'حُذفت المهمة.', undo: 'تراجع', overEstimate: 'تجاوزت التقدير',
      taskDone: 'رائع، أنجزت {title}.',

      statsTitle: 'تركيزك',
      statToday: 'اليوم', statWeek: 'هذا الأسبوع', statStreak: 'أيام متتالية', statAll: 'المجموع',
      bestN: 'الأفضل: {n}', streakDays: { zero: '0 يوم', one: 'يوم واحد', two: 'يومان', few: '{n} أيام', many: '{n} يومًا', other: '{n} يوم' },
      minShort: '{n} د', hm: '{h} س {m} د', hOnly: '{h} س',
      last7: 'آخر 7 أيام', heatTitle: 'آخر 16 أسبوعًا', heatLess: 'أقل', heatMore: 'أكثر',
      heatCell: '{date}: {min}',
      bestHours: 'متى تركّز أكثر', topTasks: 'أين ذهب الوقت', noTaskLabel: 'بدون مهمة',
      recent: 'آخر الجلسات',
      statsEmpty: 'أنهِ أول جلسة تركيز وستظهر إحصاءاتك هنا.',

      settingsTitle: 'الإعدادات', lengths: 'المدد بالدقائق',
      longEvery: 'استراحة طويلة بعد', longEveryUnit: 'جلسات تركيز',
      autoBreaks: 'ابدأ الاستراحات تلقائيًا', autoFocus: 'ابدأ جلسة التركيز التالية تلقائيًا',
      goal: 'الهدف اليومي بالدقائق',
      chime: 'رنين عند انتهاء الجلسة', notify: 'إشعار عند انتهاء الجلسة',
      notifyDenied: 'الإشعارات محظورة لهذه الصفحة في إعدادات المتصفح.',
      data: 'بياناتك', exportData: 'نزّل نسخة احتياطية', importData: 'استعد نسخة احتياطية', clearData: 'امسح كل شيء',
      clearConfirm: 'مسح كل المهام والجلسات والإعدادات؟ لا يمكن التراجع عن ذلك.',
      imported: 'استُعيدت النسخة الاحتياطية.', importFail: 'هذا الملف ليس نسخة احتياطية من Focusly.', cleared: 'مُسح كل شيء.',
      save: 'احفظ', cancel: 'إلغاء', close: 'إغلاق', settingsSaved: 'حُفظت الإعدادات.',
      errRange: 'أدخل عددًا صحيحًا من {min} إلى {max}.',

      focusDone: 'انتهت جلسة التركيز. سُجّلت {min} دقيقة.', breakDone: 'انتهت الاستراحة. عد متى كنت جاهزًا.',
      nFocusTitle: 'انتهت جلسة التركيز', nFocusBody: 'حان وقت الاستراحة.',
      nBreakTitle: 'انتهت الاستراحة', nBreakBody: 'جاهز للجلسة التالية؟',

      privacy: 'كل شيء يبقى في هذا المتصفح. بلا حساب ولا تتبّع، ويعمل دون اتصال.',
      keysHint: 'المسافة: ابدأ أو أوقف · R إعادة · S تخطٍّ · N مهمة جديدة',
      docTitle: '{time} · {phase}'
    }
  };

  function pluralCategory(lang, n) {
    try { return new Intl.PluralRules(LANGS[lang] ? LANGS[lang].locale : 'en').select(n); }
    catch (e) { return n === 1 ? 'one' : 'other'; }
  }

  function interpolate(str, vars) {
    return String(str).replace(/\{(\w+)\}/g, function (m, k) {
      return vars && vars[k] != null ? String(vars[k]) : m;
    });
  }

  /** t(lang, key, vars). A plural entry is picked with vars.n. Falls back to English, then to the key. */
  function t(lang, key, vars) {
    var table = STRINGS[lang] || STRINGS.en;
    var v = table[key];
    if (v == null) v = STRINGS.en[key];
    if (v == null) return key;
    if (typeof v === 'object') {
      var n = vars && vars.n != null ? Number(vars.n) : 0;
      var cat = pluralCategory(lang, n);
      v = v[cat] != null ? v[cat] : v.other;
    }
    return interpolate(v, vars);
  }

  function detect(navLangs) {
    var list = navLangs || [];
    for (var i = 0; i < list.length; i++) {
      var code = String(list[i] || '').slice(0, 2).toLowerCase();
      if (STRINGS[code]) return code;
    }
    return 'en';
  }

  return { LANGS: LANGS, STRINGS: STRINGS, t: t, detect: detect, pluralCategory: pluralCategory };
});
