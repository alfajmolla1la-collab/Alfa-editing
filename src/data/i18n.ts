import { AppLanguage } from '../types/media';

export interface TranslationStrings {
  appTitle: string;
  searchPlaceholder: string;
  navHome: string;
  navDiscover: string;
  navDownloads: string;
  navMusic: string;
  navSettings: string;
  homeTitle: string;
  homeSubtitle: string;
  watchNow: string;
  trendingVideos: string;
  openLicenseDownloads: string;
  musicMixes: string;
  discoverTitle: string;
  discoverNote: string;
  streamViaYoutube: string;
  openYoutube: string;
  downloadsTitle: string;
  pasteUrlPlaceholder: string;
  inspectAndDownload: string;
  legalNote: string;
  activeQueue: string;
  offlineLibrary: string;
  pause: string;
  resume: string;
  cancel: string;
  retry: string;
  playOffline: string;
  saveToGallery: string;
  deleteItem: string;
  musicTitle: string;
  playlists: string;
  createPlaylist: string;
  allTracks: string;
  nowPlaying: string;
  historySection: string;
  searchHistory: string;
  watchHistory: string;
  clearAll: string;
  settingsTitle: string;
  appearance: string;
  darkMode: string;
  lightMode: string;
  languageLabel: string;
  downloadPrefs: string;
  privacyPolicy: string;
  aboutSection: string;
  pipButton: string;
  fullscreen: string;
}

export const TRANSLATIONS: Record<AppLanguage, TranslationStrings> = {
  en: {
    appTitle: 'ALFA VIDEO PRO',
    searchPlaceholder: 'Search YouTube videos, music, or legal downloads...',
    navHome: 'Home',
    navDiscover: 'YouTube',
    navDownloads: 'Downloads',
    navMusic: 'Music',
    navSettings: 'Settings',
    homeTitle: 'Stream Cinema, Open Films & Music',
    homeSubtitle: 'Authorized YouTube playback, legal range-resumable downloads, and offline playlists in one fast player.',
    watchNow: 'Watch Featured',
    trendingVideos: 'Trending on YouTube',
    openLicenseDownloads: 'Legally Downloadable HD Videos',
    musicMixes: 'Featured Music Tracks',
    discoverTitle: 'YouTube Discovery & Official Streaming',
    discoverNote: 'YouTube videos stream strictly through the official YouTube player in compliance with YouTube Terms of Service.',
    streamViaYoutube: 'Watch Player',
    openYoutube: 'Open on YouTube',
    downloadsTitle: 'Download Manager & Offline Vault',
    pasteUrlPlaceholder: 'Paste direct MP4, WebM, or MP3 URL (open-license / permitted sites)...',
    inspectAndDownload: 'Download',
    legalNote: 'Supports direct legal MP4/WebM/MP3 URLs and open-license media. Unauthorized YouTube or DRM downloads are blocked.',
    activeQueue: 'Download Queue',
    offlineLibrary: 'Offline Media Library',
    pause: 'Pause',
    resume: 'Resume',
    cancel: 'Cancel',
    retry: 'Retry',
    playOffline: 'Play Offline',
    saveToGallery: 'Save to Device',
    deleteItem: 'Delete',
    musicTitle: 'Music Player & Playlists',
    playlists: 'Playlists',
    createPlaylist: 'New Playlist',
    allTracks: 'All Tracks',
    nowPlaying: 'Now Playing',
    historySection: 'Search & Watch History',
    searchHistory: 'Search History',
    watchHistory: 'Browsing & Watch History',
    clearAll: 'Clear All',
    settingsTitle: 'Settings, Privacy & History',
    appearance: 'Theme Mode',
    darkMode: 'Dark Mode',
    lightMode: 'Light Mode',
    languageLabel: 'App Language',
    downloadPrefs: 'Download Preferences',
    privacyPolicy: 'Privacy Policy',
    aboutSection: 'About ALFA VIDEO PRO',
    pipButton: 'Mini PiP',
    fullscreen: 'Fullscreen',
  },
  hi: {
    appTitle: 'ALFA VIDEO PRO',
    searchPlaceholder: 'YouTube वीडियो, संगीत या डाउनलोड खोजें...',
    navHome: 'होम',
    navDiscover: 'YouTube',
    navDownloads: 'डाउनलोड',
    navMusic: 'म्यूज़िक',
    navSettings: 'सेटिंग्स',
    homeTitle: 'वीडियो स्ट्रीमिंग, डाउनलोड और म्यूज़िक प्लेयर',
    homeSubtitle: 'आधिकारिक YouTube प्लेबैक, पॉज़/रिज़्यूम डाउनलोड मैनेजर और ऑफलाइन म्यूज़िक प्लेलिस्ट।',
    watchNow: 'अभी देखें',
    trendingVideos: 'YouTube पर ट्रेंडिंग',
    openLicenseDownloads: 'कानूनी रूप से डाउनलोड करने योग्य वीडियो',
    musicMixes: 'लोकप्रिय म्यूज़िक ट्रैक',
    discoverTitle: 'YouTube वीडियो ब्राउज़र',
    discoverNote: 'YouTube सेवा की शर्तों के अनुसार वीडियो केवल आधिकारिक YouTube प्लेयर से स्ट्रीम होते हैं।',
    streamViaYoutube: 'प्लेयर में देखें',
    openYoutube: 'YouTube पर खोलें',
    downloadsTitle: 'डाउनलोड मैनेजर और ऑफलाइन लाइब्रेरी',
    pasteUrlPlaceholder: 'अनुमत MP4, WebM या MP3 लिंक पेस्ट करें...',
    inspectAndDownload: 'डाउनलोड करें',
    legalNote: 'केवल अनुमत और ओपन-लाइसेंस मीडिया लिंक समर्थित हैं। अनधिकृत YouTube डाउनलोड ब्लॉक हैं।',
    activeQueue: 'डाउनलोड कतार',
    offlineLibrary: 'ऑफलाइन मीडिया लाइब्रेरी',
    pause: 'रोकें',
    resume: 'फिर शुरू करें',
    cancel: 'रद्द करें',
    retry: 'पुनः प्रयास करें',
    playOffline: 'ऑफलाइन चलाएं',
    saveToGallery: 'डिवाइस में सहेजें',
    deleteItem: 'हटाएं',
    musicTitle: 'म्यूज़िक प्लेयर और प्लेलिस्ट',
    playlists: 'प्लेलिस्ट',
    createPlaylist: 'नई प्लेलिस्ट',
    allTracks: 'सभी गाने',
    nowPlaying: 'अभी चल रहा है',
    historySection: 'खोज और देखने का इतिहास',
    searchHistory: 'खोज इतिहास',
    watchHistory: 'देखे गए वीडियो',
    clearAll: 'सभी साफ करें',
    settingsTitle: 'सेटिंग्स, गोपनीयता और इतिहास',
    appearance: 'थीम मोड',
    darkMode: 'डार्क मोड',
    lightMode: 'लाइट मोड',
    languageLabel: 'ऐप भाषा',
    downloadPrefs: 'डाउनलोड प्राथमिकताएं',
    privacyPolicy: 'गोपनीयता नीति',
    aboutSection: 'ALFA VIDEO PRO के बारे में',
    pipButton: 'मिनी PiP',
    fullscreen: 'फुलस्क्रीन',
  },
  bn: {
    appTitle: 'ALFA VIDEO PRO',
    searchPlaceholder: 'YouTube ভিডিও, মিউজিক বা ডাউনলোড খুঁজুন...',
    navHome: 'হোম',
    navDiscover: 'YouTube',
    navDownloads: 'ডাউনলোড',
    navMusic: 'মিউজিক',
    navSettings: 'সেটিংস',
    homeTitle: 'ভিডিও স্ট্রিমিং, ডাউনলোড ও মিউজিক প্লেয়ার',
    homeSubtitle: 'অফিশিয়াল YouTube স্ট্রিমিং, পজ/রিজিউম ডাউনলোড এবং অফলাইন প্লেলিস্ট।',
    watchNow: 'এখনই দেখুন',
    trendingVideos: 'YouTube ট্রেন্ডিং',
    openLicenseDownloads: 'বৈধভাবে ডাউনলোডযোগ্য ভিডিও',
    musicMixes: 'ফিচার্ড মিউজিক',
    discoverTitle: 'YouTube ভিডিও ও স্ট্রিমিং',
    discoverNote: 'YouTube নীতিমালা মেনে ভিডিওগুলো শুধুমাত্র অফিশিয়াল প্লেয়ারে স্ট্রিম করা হয়।',
    streamViaYoutube: 'প্লেয়ারে দেখুন',
    openYoutube: 'YouTube-এ খুলুন',
    downloadsTitle: 'ডাউনলোড ম্যানেজার ও অফলাইন লাইব্রেরি',
    pasteUrlPlaceholder: 'বৈধ MP4, WebM বা MP3 লিংক পেস্ট করুন...',
    inspectAndDownload: 'ডাউনলোড',
    legalNote: 'শুধুমাত্র ওপেন-লাইসেন্স ও অনুমোদিত মিডিয়া ডাউনলোড সমর্থিত।',
    activeQueue: 'ডাউনলোড কিউ',
    offlineLibrary: 'অফলাইন মিডিয়া',
    pause: 'বিরতি',
    resume: 'চালু করুন',
    cancel: 'বাতিল',
    retry: 'আবার চেষ্টা',
    playOffline: 'অফলাইনে চালান',
    saveToGallery: 'গ্যালারিতে সেভ',
    deleteItem: 'মুছুন',
    musicTitle: 'মিউজিক প্লেয়ার ও প্লেলিস্ট',
    playlists: 'প্লেলিস্ট',
    createPlaylist: 'নতুন প্লেলিস্ট',
    allTracks: 'সব গান',
    nowPlaying: 'এখন চলছে',
    historySection: 'সার্চ ও দেখার ইতিহাস',
    searchHistory: 'সার্চ হিস্ট্রি',
    watchHistory: 'ভিডিও হিস্ট্রি',
    clearAll: 'সব মুছুন',
    settingsTitle: 'সেটিংস, প্রাইভেসি ও ইতিহাস',
    appearance: 'থিম মোড',
    darkMode: 'ডার্ক মোড',
    lightMode: 'লাইট মোড',
    languageLabel: 'অ্যাপের ভাষা',
    downloadPrefs: 'ডাউনলোড সেটিংস',
    privacyPolicy: 'প্রাইভেসি পলিসি',
    aboutSection: 'ALFA VIDEO PRO সম্পর্কে',
    pipButton: 'মিনি PiP',
    fullscreen: 'ফুলস্ক্রিন',
  },
  es: {
    appTitle: 'ALFA VIDEO PRO',
    searchPlaceholder: 'Buscar videos de YouTube, música o descargas...',
    navHome: 'Inicio',
    navDiscover: 'YouTube',
    navDownloads: 'Descargas',
    navMusic: 'Música',
    navSettings: 'Ajustes',
    homeTitle: 'Streaming de Video, Descargas y Música',
    homeSubtitle: 'Reproducción oficial de YouTube, descargas pausables legales y listas de música sin conexión.',
    watchNow: 'Ver Ahora',
    trendingVideos: 'Tendencias en YouTube',
    openLicenseDownloads: 'Videos con Descarga Legal',
    musicMixes: 'Pistas Musicales Destacadas',
    discoverTitle: 'Explorar YouTube',
    discoverNote: 'Los videos de YouTube se reproducen únicamente con el reproductor oficial según los términos de YouTube.',
    streamViaYoutube: 'Reproducir',
    openYoutube: 'Abrir en YouTube',
    downloadsTitle: 'Gestor de Descargas y Biblioteca Offline',
    pasteUrlPlaceholder: 'Pega URL directa MP4, WebM o MP3 permitida...',
    inspectAndDownload: 'Descargar',
    legalNote: 'Solo se permiten descargas de contenido libre o autorizado. Bloquea descargas no autorizadas de YouTube.',
    activeQueue: 'Cola de Descargas',
    offlineLibrary: 'Biblioteca Sin Conexión',
    pause: 'Pausar',
    resume: 'Reanudar',
    cancel: 'Cancelar',
    retry: 'Reintentar',
    playOffline: 'Ver Offline',
    saveToGallery: 'Guardar',
    deleteItem: 'Eliminar',
    musicTitle: 'Reproductor de Música y Listas',
    playlists: 'Listas',
    createPlaylist: 'Nueva Lista',
    allTracks: 'Todas las Pistas',
    nowPlaying: 'Reproduciendo',
    historySection: 'Historial de Búsqueda y Reproducción',
    searchHistory: 'Historial de Búsqueda',
    watchHistory: 'Historial de Videos',
    clearAll: 'Borrar Todo',
    settingsTitle: 'Ajustes, Privacidad e Historial',
    appearance: 'Apariencia',
    darkMode: 'Modo Oscuro',
    lightMode: 'Modo Claro',
    languageLabel: 'Idioma',
    downloadPrefs: 'Preferencias de Descarga',
    privacyPolicy: 'Política de Privacidad',
    aboutSection: 'Acerca de ALFA VIDEO PRO',
    pipButton: 'Mini PiP',
    fullscreen: 'Pantalla Completa',
  },
  ar: {
    appTitle: 'ALFA VIDEO PRO',
    searchPlaceholder: 'ابحث في فيديو يوتيوب، الموسيقى، أو التنزيلات...',
    navHome: 'الرئيسية',
    navDiscover: 'YouTube',
    navDownloads: 'التنزيلات',
    navMusic: 'الموسيقى',
    navSettings: 'الإعدادات',
    homeTitle: 'بث الفيديو، التنزيلات ومشغل الموسيقى',
    homeSubtitle: 'مشاهدة رسمية ليوتيوب، تنزيلات قانونية مع إيقاف مؤقت واستئناف، ومكتبة صوتية.',
    watchNow: 'شاهد الآن',
    trendingVideos: 'الأكثر رواجاً على يوتيوب',
    openLicenseDownloads: 'مقاطع فيديو متاحة للتنزيل القانوني',
    musicMixes: 'مقاطع موسيقية مميزة',
    discoverTitle: 'تصفح وبث يوتيوب الرسمي',
    discoverNote: 'يتم بث مقاطع يوتيوب عبر المشغل الرسمي فقط التزاماً بشروط خدمة يوتيوب.',
    streamViaYoutube: 'تشغيل',
    openYoutube: 'فتح في يوتيوب',
    downloadsTitle: 'مدير التنزيلات والمكتبة المحلية',
    pasteUrlPlaceholder: 'الصق رابط MP4 أو WebM أو MP3 مباشر ومصرح به...',
    inspectAndDownload: 'تنزيل',
    legalNote: 'يدعم فقط الروابط المباشرة المصرح بها. تم حظر تنزيلات يوتيوب غير المصرح بها.',
    activeQueue: 'قائمة التنزيل',
    offlineLibrary: 'مكتبة الوسائط المحفوظة',
    pause: 'إيقاف مؤقت',
    resume: 'استئناف',
    cancel: 'إلغاء',
    retry: 'إعادة المحاولة',
    playOffline: 'تشغيل محلي',
    saveToGallery: 'حفظ في الجهاز',
    deleteItem: 'حذف',
    musicTitle: 'مشغل الموسيقى والقوائم',
    playlists: 'قوائم التشغيل',
    createPlaylist: 'قائمة جديدة',
    allTracks: 'جميع المقاطع',
    nowPlaying: 'يعمل الآن',
    historySection: 'سجل البحث والمشاهدة',
    searchHistory: 'سجل البحث',
    watchHistory: 'سجل المشاهدة',
    clearAll: 'مسح الكل',
    settingsTitle: 'الإعدادات والخصوصية والسجل',
    appearance: 'المظهر',
    darkMode: 'الوضع الداكن',
    lightMode: 'الوضع الفاتح',
    languageLabel: 'لغة التطبيق',
    downloadPrefs: 'تفضيلات التنزيل',
    privacyPolicy: 'سياسة الخصوصية',
    aboutSection: 'حول ALFA VIDEO PRO',
    pipButton: 'صورة داخل صورة',
    fullscreen: 'ملء الشاشة',
  },
};

export const LANGUAGE_OPTIONS: Array<{ code: AppLanguage; label: string }> = [
  { code: 'en', label: 'English' },
  { code: 'hi', label: 'हिन्दी (Hindi)' },
  { code: 'bn', label: 'বাংলা (Bengali)' },
  { code: 'es', label: 'Español' },
  { code: 'ar', label: 'العربية (Arabic)' },
];
