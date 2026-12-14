import React, { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import {
  Home, Briefcase, Car, ClipboardList, Settings, Play, Square,
  MapPin, Navigation, Users, User, Eye, EyeOff,
  Sun, Moon, Plus, Trash2, Calendar, Clock, CheckCircle2,
  Palette, Building2, ArrowRight, Pipette, Share2, FileSpreadsheet,
  AlertTriangle, ChevronDown, ChevronUp, X, RefreshCw, ChevronRight,
  Smartphone, Pencil, Check, Globe, Database, Download, Upload,
  Filter, Route, FileText, Bell, Cloud
} from 'lucide-react';

import { Capacitor } from '@capacitor/core';
import { Filesystem, Directory, Encoding } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import { Geolocation } from '@capacitor/geolocation';
import { App as CapApp } from '@capacitor/app';
import { STORAGE_KEYS, readStorage, writeStorage } from './storage.js';
import { buildWorkReportPdf } from './pdfReport.js';
import {
  syncReminders,
  ensureNotificationPermission,
  endCheckTime,
  onReminderTapped
} from './notifications.js';
import { takeAutoOvertimeRecords } from './autoOvertime.js';
import { takePendingAction } from './quickActions.js';
import { isCloudBackupSupported, cloudStatus, cloudSave, cloudLoad } from './cloudBackup.js';
import { updateWidget, syncLiveActivity, liveActivityStatus } from './widgetBridge.js';
import TeamScreen from './team/TeamScreen.jsx';
import { useTeam } from './team/useTeam.js';
import {
  isGeofenceSupported,
  geofenceStatus,
  requestAlwaysLocation,
  openLocationSettings,
  configureGeofence,
  onGeofenceEvent,
  parseAskOvertime,
  getGeofenceState
} from './geofence.js';

const LANGUAGES = [
  { code: 'tr', label: 'Türkçe', flag: '🇹🇷' },
  { code: 'en', label: 'English', flag: '🇬🇧' },
  { code: 'de', label: 'Deutsch', flag: '🇩🇪' },
  { code: 'fr', label: 'Français', flag: '🇫🇷' },
  { code: 'es', label: 'Español', flag: '🇪🇸' },
  { code: 'ru', label: 'Русский', flag: '🇷🇺' }
];

const TRANSLATIONS = {
  tr: {
    smartOtTitle: "Akıllı Ek Mesai",
    smartOtDesc: "Kayıtlı iş yerindeyken normal çıkış saatin geçerse ya da normal saatler dışında (veya pazar) iş yerine gelirsen MESA ek mesaiyi sorar ya da otomatik kaydeder.",
    smartOtToggle: "Akıllı ek mesaiyi aç",
    smartOtSitesLabel: "İş yerleri",
    smartOtSiteName: "İş yeri adı (ör. Şantiye)",
    smartOtAddSite: "Şu anki konumu ekle",
    smartOtNoSites: "Henüz iş yeri eklenmedi. İş yerindeyken adını yazıp konumu ekle.",
    smartOtNeedAlways: "Çalışması için konum izninde \"Her Zaman\" seçili olmalı.",
    smartOtGrant: "İzin ver",
    smartOtOpenSettings: "Ayarları aç",
    smartOtIosOnly: "Bu özellik şimdilik yalnızca iPhone'da çalışır.",
    smartOtAsk: "Ek mesai başlatılsın mı?",
    smartOtAskBody: "Normal mesai saatleri dışında iş yerine vardın.",
    smartOtStart: "Mesaiyi başlat",
    smartOtLater: "Şimdi değil",
    toastSiteAdded: "İş yeri eklendi",
    toastSiteLocationFailed: "Konum alınamadı. Konum iznini kontrol et.",
    widgetWeekLabel: "Bu Hafta",
    widgetDriveLabel: "Bu Ay Km",
    statusDriveActive: "Sürüş Aktif",
    widgetLiveTitle: "Widget ve Canlı Etkinlik",
    widgetLiveDesc: "Ana ekran widget'ı ile kilit ekranı ve Dynamic Island'da gösterilecek bilgileri seç.",
    widgetShowDriveLabel: "Widget'ta aktif sürüşü göster",
    liveActivityLabel: "Canlı Etkinlik (kilit ekranı ve Dynamic Island)",
    liveActivityDisabled: "Canlı Etkinlik kapalı. iPhone Ayarlar > MESA > Canlı Etkinlikler'i aç.",
    icloudTitle: "iCloud Yedekleme",
    icloudAuto: "Verileri otomatik olarak iCloud'a yedekle",
    icloudLast: "Son yedek",
    icloudNever: "Henüz yedek yok",
    icloudUnavailable: "iCloud kullanılamıyor. iPhone Ayarlar > Apple Kimliği > iCloud'u kontrol et.",
    icloudBackupNow: "Şimdi Yedekle",
    icloudRestore: "iCloud'dan Yükle",
    toastIcloudSaved: "iCloud'a yedeklendi.",
    toastIcloudEmpty: "iCloud'da yedek bulunamadı.",
    toastIcloudError: "iCloud yedeği alınamadı.",
    toastNoOpenWork: "Açık bir mesai yok.",
    remindersTitle: "Hatırlatmalar",
    reminderEndLabel: "Çıkış saatinden sonra ek mesai sor",
    remindersDesc: "Normal çıkış saatin geçtikten sonra \"Hâlâ iş yerindeysen ek mesai başlatılsın mı?\" bildirimi gelir (yalnızca çalıştığın günlerde). Mesai açıksa sorulmaz.",
    endCheckDelayLabel: "Çıkış saatinden ne kadar sonra?",
    minutesShort: "dk",
    notifEndCheckTitle: "Ek mesai?",
    notifEndCheckBody: "Normal çıkış saatin geçti. Hâlâ iş yerindeysen dokun, ek mesaiyi başlat.",
    overtimeModeLabel: "İş yerindeyken",
    modeAsk: "Bildirimle sor",
    modeAuto: "Otomatik kaydet",
    modeAskDesc: "Çıkış saatinden sonra hâlâ iş yerindeysen bildirimle sorar. İş yerinden erken çıktıysan sormaz.",
    modeAutoDesc: "Normal saatler dışında iş yerinde geçen süre, iş yerinden ayrıldığında otomatik olarak ek mesai kaydı olur. Kayıt uygulamayı açınca listeye eklenir.",
    autoOvertimeBody: "Ek mesai kaydedildi: {start} - {end}",
    autoRecordNote: "Otomatik kayıt (konum)",
    toastAutoOvertimeAdded: "otomatik ek mesai kaydı eklendi",
    endCheckPromptBody: "Normal çıkış saatin ({time}) geçti. Hâlâ iş yerindeysen ek mesaiyi başlat.",
    startFromBtn: "{time} itibarıyla başlat",
    startNowBtn: "Şimdi başlat",
    toastNotifDenied: "Bildirim izni kapalı. Ayarlar > MESA > Bildirimler'den açabilirsin.",
    pdfBtn: "PDF Rapor",
    pdfEmployee: "Çalışan",
    pdfApprover: "Onaylayan",
    pdfSignature: "İmza",
    pdfCreatedAt: "Oluşturulma",
    pdfPeriod: "Dönem",
    pdfEstimatedPay: "Tahmini Ek Mesai Ücreti",
    toastPdfReady: "PDF rapor hazırlandı!",
    currencyLabel: 'Para Birimi',
    appSubtitle: 'Mesai & Sürüş Asistanı',
    welcomeUser: 'Hoş geldin',
    statusDriver: 'Şoför Modu',
    statusPassenger: 'Yolcu Modu',
    statusWorkActive: 'Mesai Aktif',
    statusReady: 'Hazır',
    themeToLight: 'Gündüz Moduna Geç',
    themeToDark: 'Gece Moduna Geç',
    tabHome: 'Ana Sayfa',
    tabWork: 'İş Bilgisi',
    tabVehicle: 'Araç',
    tabLog: 'Log',
    tabSettings: 'Ayarlar',
    me: 'Ben',
    unitHour: 'sa',
    unitMin: 'dk',
    unitKm: 'km',
    close: 'Kapat',
    cancel: 'Vazgeç',
    save: 'Kaydet',
    delete: 'Sil',
    reset: 'Sıfırla',
    select: 'Seç',
    active: 'Aktif',
    show: 'Göster',
    hide: 'Gizle',
    noVehicleUsed: 'Araç Kullanılmadı',
    notSpecified: 'Belirtilmedi',
    locOffline: 'Çevrimdışı Konum',
    locUnknown: 'Konum Belirlenemedi',
    thisMonthOvertime: 'Bu Ayki Mesai',
    lastVisitedSite: 'Son Yapılan Mesai',
    noSiteYet: 'Henüz mesai kaydı yok',
    waitingRecord: 'Kayıt bekleniyor',
    workControl: 'Mesai Kontrolü',
    normalShort: 'Normal',
    startWorkBtn: 'Mesaiyi Başlat (Giriş Saati)',
    statusLabel: 'Durum:',
    workActiveSaved: 'Mesai Aktif (Kayıtlı)',
    liveWorkDuration: 'Canlı Mesai Süresi:',
    clockInTime: 'İşe Giriş Saati:',
    standardClockOut: 'Standart Çıkış:',
    finishWorkBtn: 'Mesaiyi Bitir (Çıkış Saati)',
    cancelWorkBtn: 'Mesaiyi İptal Et',
    confirmCancelWork: 'Mesai kaydedilmeden silinsin mi?',
    yesCancel: 'Evet, İptal',
    clockInOutLabel: 'Giriş - Çıkış Saati:',
    totalWorkLabel: 'Toplam Çalışma:',
    calcOvertimeLabel: 'Hesaplanan Ek Mesai:',
    completeRecordBtn: 'Kaydı Tamamla',
    driveControl: 'Sürüş Kontrolü',
    fetchingLoc: 'Konum ve KM hesaplanıyor...',
    vehicleUsedLabel: 'Kullanılan Araç',
    noVehiclesOption: 'Kayıtlı araç yok (Araç sekmesinden ekleyin)',
    startDriveBtn: 'Sürüşü Başlat (A Noktası)',
    activeDriver: 'Aktif Şoför:',
    liveDriveDuration: 'Canlı Sürüş Süresi:',
    startTimeLabel: 'Başlangıç Saati:',
    pointALabel: 'A Noktası:',
    editLocHint: 'Konumu elle düzenlemek için dokunun',
    pointALocTitle: 'A Noktası Konumu (İl / İlçe)',
    locPlaceholderA: 'Örn: Ankara / Çankaya',
    handoverPointLabel: 'Devir Noktası:',
    handoverLocTitle: 'Devir Noktası Konumu (İl / İlçe)',
    locPlaceholderB: 'Örn: Bolu / Gerede',
    selectOrTypeDriver: 'Şoför Seç veya İsim Yaz',
    newDriverPlaceholder: 'Yeni şoför ismi yaz...',
    switchDriverBtn: 'Şoför Değiştir',
    finishDriveBtn: 'Bitir (B Noktası)',
    cancelDriveBtn: 'Sürüşü İptal Et',
    confirmCancelDrive: 'Sürüş kaydedilmeden silinsin mi?',
    lastCompletedDrive: 'Son Tamamlanan Sürüş',
    netShort: 'net',
    driversPrefix: 'Şoförler',
    driverPrefix: 'Sürücü',
    addWorkTitle: 'Çalışma & Saha Kaydı Ekle',
    shiftShort: 'Mesai',
    dateLabel: 'Tarih',
    siteNameLabel: 'Gidilen Saha / Yer Adı',
    sitePlaceholder: 'Örn: Ankara, Merkez Şantiye...',
    workHoursTitle: 'Mesai Saatleri',
    automaticBtn: 'Otomatik',
    manualBtn: 'Manuel',
    startWorkShortBtn: 'Mesai Başlat (Giriş Saati Al)',
    clockInShort: 'İşe Giriş:',
    cancelShort: 'İptal',
    finishWorkShortBtn: 'Mesai Bitir (Çıkış Saati Al)',
    inShort: 'Giriş:',
    outShort: 'Çıkış:',
    clockInInput: 'İşe Giriş Saati',
    clockOutInput: 'İşten Çıkış Saati',
    sundayHolidayLabel: 'Pazar / Resmi Tatil (Tamamı Mesai)',
    attachDriveTitle: 'Sürüş Bilgisi Ekle (Gidiş / Dönüş)',
    drive1Label: '1. Sürüş (Sabah / Gidiş)',
    drive2Label: '2. Sürüş (Akşam / Dönüş)',
    noCompletedDrives: 'Eklenebilecek tamamlanmış sürüş kaydı bulunmuyor.',
    waitingFinishWork: 'Mesai Bitir Bekleniyor...',
    totalShort: 'Toplam:',
    overtimeShort: 'Ek Mesai:',
    noteLabel: 'Açıklama / İş Notu (Opsiyonel)',
    notePlaceholder: 'Örn: Bakım onarım tamamlandı',
    saveWorkBtn: 'Mesaiyi Hesapla ve Kaydet',
    defaultSiteName: 'Genel Saha / Ofis',
    tripMorning: 'Sabah / Gidiş',
    tripEvening: 'Akşam / Dönüş',
    myVehicles: 'Kayıtlı Araçlarım',
    vehiclePlaceholder: 'Plaka / Araç (Örn: 06 GUR 530)',
    noVehiclesMsg: 'Henüz kayıtlı aracınız yok. Yukarıdan plaka ekleyebilirsiniz.',
    myDrivers: 'Kayıtlı Şoförler',
    driverPlaceholder: 'Şoför Adı Soyadı...',
    noDriversMsg: 'Henüz kayıtlı şoför yok. Yukarıdan isim ekleyebilirsiniz.',
    vehicleHistory: 'Araç Kullanım Geçmişi',
    filterByVehicleTitle: 'Araca Göre Filtrele',
    allVehiclesOption: 'Tüm Araçlar',
    activeFilterLabel: 'Filtre:',
    selectDateBtn: 'Tarih Seç',
    viewAllBtn: 'Tümünü Gör',
    deleteDriveTitle: 'Sürüş Kaydını Sil',
    noDrivesOnDate: 'Seçili kriterlere uygun araç kullanım kaydı bulunmuyor.',
    dayFilterTitle: 'Gün Seçimi (Log Filtresi)',
    singleDayBtn: 'Tek Gün Seç',
    allDaysBtn: 'Tüm Günler',
    drive1Short: '1. Sürüş',
    drive2Short: '2. Sürüş',
    driveDetailShort: 'Sürüş Detayı',
    noLogsOnDate: 'Seçili güne ait kayıt logu bulunamadı.',
    modalWorkTitle: 'Saha & Mesai Detayı',
    modalDriveTitle: 'Sürüş Detayı',
    modalDriveSummaryTitle: 'Sürüş Özeti',
    completedBadge: 'Tamamlandı',
    modalVisitedSite: 'Gidilen Saha:',
    modalWorkHours: 'Çalışma Saatleri:',
    modalOvertime: 'Ekstra Mesai:',
    modalVehicle: 'Kullanılan Araç:',
    modalNote: 'Açıklama / İş Notu:',
    modalNoNote: 'Açıklama girilmemiş.',
    modalViewAttachedDrive: 'Ekli Sürüş Detayını Görüntüle',
    modalNthDriveDetail: '. Sürüş Detayını Görüntüle',
    modalStartEnd: 'Başlangıç - Bitiş:',
    modalNetDrive: 'Net Sürüş Süresi:',
    modalTotalDistance: 'Toplam Mesafe:',
    distanceUnavailable: 'Hesaplanamadı',
    editKmPlaceholder: 'Örn: 123',
    toastKmUpdated: 'Mesafe (KM) güncellendi!',
    modalRoute: 'Güzergah:',
    modalLegsTitle: 'Sürüş & Şoför Detayları:',
    languageSectionTitle: 'Uygulama Dili',
    languageDesc: 'Uygulama arayüzü ve raporlar seçilen dilde görüntülenir.',
    userInfoTitle: 'Kullanıcı Bilgisi',
    phoneStorageBadge: 'Telefon Hafızası',
    fullNameLabel: 'İsim Soyisim (Sürüşlerde Görünür)',
    fullNamePlaceholder: 'Örn: Gürhan Uyar',
    driveAppearanceLabel: 'Sürüş kaydı görünümü:',
    normalHoursTitle: 'Normal Çalışma Saatleri',
    normalHoursDesc: 'Bu saatlerin dışındaki çalışmaların otomatik ekstra mesai olarak hesaplanır.',
    shiftStartLabel: 'Mesai Başlangıç',
    shiftEndLabel: 'Mesai Bitiş',
    dailyStandardLabel: 'Günlük Standart Süre:',
    overtimePayTitle: 'Ekstra Mesai Ücreti',
    hourlyRateLabel: 'Saatlik Ekstra Mesai Ücreti ({cur})',
    perHourMasked: '*** {cur} / saat',
    neonColorTitle: 'Neon Çizgi Rengi Özelleştir',
    customColorTitle: 'Özel Renk Seç',
    reportSectionTitle: 'Rapor Oluştur & Paylaş',
    reportPeriodLabel: 'Rapor Dönemi:',
    selectMonthBtn: 'Ay Seç',
    allRecordsBtn: 'Tüm Kayıtlar',
    whatsappBtn: 'WhatsApp At',
    excelBtn: 'Excel (CSV)',
    backupSectionTitle: 'Yedekleme & Geri Yükle',
    backupDesc: 'Tüm mesai, sürüş ve ayar verilerinizi (.json) dosyası olarak dışa aktarın veya önceki bir yedekten geri yükleyin.',
    exportBackupBtn: 'Yedeği Dışa Aktar (.json)',
    restoreBackupBtn: 'Yedekten Geri Yükle',
    backupConfirmTitle: 'Yedek bulundu. Mevcut verilerin üzerine yazılsın mı?',
    backupWorkLabel: 'Mesai Kaydı',
    backupDriveLabel: 'Sürüş Kaydı',
    yesRestoreBtn: 'Evet, Geri Yükle',
    toastBackupExported: 'Yedek (.json) dosyası hazırlandı!',
    toastBackupRestored: 'Yedek başarıyla geri yüklendi!',
    toastBackupInvalid: 'Geçersiz veya bozuk yedek dosyası.',
    clearSectionTitle: 'Verileri Temizle',
    clearSectionDesc: 'Sıfırlamak istediğiniz veri gruplarını işaretleyin:',
    clearWorkLogs: 'İş & Mesai Logları',
    clearDriveLogs: 'Araç Kullanım Geçmişi',
    clearCustomSettings: 'Özelleştirilen Ayarlar (Dil, İsim, Renk, Saat, Listeler)',
    recordsUnit: 'kayıt',
    clearSelectedBtn: 'Seçili Verileri Temizle',
    confirmClearWarning: 'Seçili veriler kalıcı olarak silinecek. Onaylıyor musunuz?',
    yesClearBtn: 'Evet, Temizle',
    toastInvalidLoc: 'Lütfen geçerli bir il / ilçe yazın.',
    toastPointAUpdated: 'A Noktası konumu güncellendi!',
    toastHandoverUpdated: 'Devir noktası konumu güncellendi!',
    toastAddVehicleFirst: 'Sürüş başlatmak için önce Araç sekmesinden araç ekleyin.',
    toastDriveStarted: 'Sürüş başladı',
    toastDriverChanged: 'Şoför değiştirildi',
    toastDriveCancelled: 'Aktif sürüş iptal edildi.',
    toastDriveFinished: 'Sürüş tamamlandı ve kaydedildi!',
    toastDriveDeleted: 'Sürüş kaydı silindi.',
    toastNoWorkInPeriod: 'Seçili dönemde mesai kaydı bulunamadı.',
    toastCopiedOpeningWa: 'Mesai raporu kopyalandı, WhatsApp açılıyor...',
    toastNoExportInPeriod: 'Seçili dönemde dışa aktarılacak mesai kaydı yok.',
    toastCsvDownloaded: 'Excel (CSV) mesai raporu indirildi!',
    toastDataCleared: 'Seçili veriler temizlendi!',
    toastWorkStarted: 'Mesai başladı',
    toastWorkFinished: 'Mesai bitti',
    toastWorkCancelled: 'Aktif mesai kaydı iptal edildi.',
    toastFinishWorkFirst: 'Önce "Mesai Bitir" butonuna basın veya manuel çıkış saati girin.',
    toastValidHours: 'Geçerli bir giriş-çıkış saati girin.',
    toastWorkSaved: 'Mesai ve saha bilgisi kaydedildi!',
    toastWorkSavedWithDrives: 'sürüş bilgisi kaydedildi!',
    toastLogDeleted: 'Log kaydı silindi.',
    toastVehicleAdded: 'Araç listeye eklendi!',
    toastDriverAdded: 'Şoför listeye eklendi!',
    toastLangChanged: 'Uygulama dili güncellendi!',
    reportHeader: 'MESAİ RAPORU',
    reportTotalOvertime: 'Toplam Mesai Saati',
    csvHeaders: ['Tarih', 'Mesainin Yapıldığı Yer', 'Başlangıç - Bitiş', 'Kaç Saat Mesai Yapıldığı', 'Hangi Araç Olduğu', 'Açıklama'],
    csvTotal: 'TOPLAM'
  },
  en: {
    smartOtTitle: "Smart Overtime",
    smartOtDesc: "If you're still at a saved work site after your normal end time, or arrive outside normal hours (or on Sunday), MESA asks about overtime or records it automatically.",
    smartOtToggle: "Turn on smart overtime",
    smartOtSitesLabel: "Work sites",
    smartOtSiteName: "Site name (e.g. Main site)",
    smartOtAddSite: "Add current location",
    smartOtNoSites: "No work sites yet. While at work, type a name and add your location.",
    smartOtNeedAlways: "Location access must be set to \"Always\" for this to work.",
    smartOtGrant: "Allow",
    smartOtOpenSettings: "Open Settings",
    smartOtIosOnly: "This feature currently works on iPhone only.",
    smartOtAsk: "Start overtime?",
    smartOtAskBody: "You arrived at work outside normal hours.",
    smartOtStart: "Start shift",
    smartOtLater: "Not now",
    toastSiteAdded: "Work site added",
    toastSiteLocationFailed: "Couldn't get your location. Check location access.",
    widgetWeekLabel: "This Week",
    widgetDriveLabel: "Km This Month",
    statusDriveActive: "Drive Active",
    widgetLiveTitle: "Widget & Live Activity",
    widgetLiveDesc: "Choose what the home screen widget, Lock Screen and Dynamic Island show.",
    widgetShowDriveLabel: "Show active drive on widget",
    liveActivityLabel: "Live Activity (Lock Screen & Dynamic Island)",
    liveActivityDisabled: "Live Activities are off. Turn them on in iPhone Settings > MESA > Live Activities.",
    icloudTitle: "iCloud Backup",
    icloudAuto: "Automatically back up data to iCloud",
    icloudLast: "Last backup",
    icloudNever: "No backup yet",
    icloudUnavailable: "iCloud is unavailable. Check iPhone Settings > Apple ID > iCloud.",
    icloudBackupNow: "Back Up Now",
    icloudRestore: "Restore from iCloud",
    toastIcloudSaved: "Backed up to iCloud.",
    toastIcloudEmpty: "No backup found in iCloud.",
    toastIcloudError: "iCloud backup failed.",
    toastNoOpenWork: "There is no open shift.",
    remindersTitle: "Reminders",
    reminderEndLabel: "Ask about overtime after my end time",
    remindersDesc: "After your normal end time you get \"Still at work? Start overtime?\" (only on your working days). Not sent if a shift is already running.",
    endCheckDelayLabel: "How long after the end time?",
    minutesShort: "min",
    notifEndCheckTitle: "Overtime?",
    notifEndCheckBody: "Your normal end time has passed. Still at work? Tap to start overtime.",
    overtimeModeLabel: "While at work",
    modeAsk: "Ask me",
    modeAuto: "Record automatically",
    modeAskDesc: "If you're still at work after your end time, you get a notification. Not sent if you left early.",
    modeAutoDesc: "Time spent at work outside normal hours is recorded as overtime automatically when you leave. It appears in the list when you open the app.",
    autoOvertimeBody: "Overtime recorded: {start} - {end}",
    autoRecordNote: "Recorded automatically (location)",
    toastAutoOvertimeAdded: "automatic overtime records added",
    endCheckPromptBody: "Your normal end time ({time}) has passed. Still at work? Start overtime.",
    startFromBtn: "Start from {time}",
    startNowBtn: "Start now",
    toastNotifDenied: "Notifications are off. Enable them in Settings > MESA > Notifications.",
    pdfBtn: "PDF Report",
    pdfEmployee: "Employee",
    pdfApprover: "Approved by",
    pdfSignature: "Signature",
    pdfCreatedAt: "Created",
    pdfPeriod: "Period",
    pdfEstimatedPay: "Estimated Overtime Pay",
    toastPdfReady: "PDF report ready!",
    currencyLabel: 'Currency',
    appSubtitle: 'Overtime & Driving Assistant',
    welcomeUser: 'Welcome',
    statusDriver: 'Driver Mode',
    statusPassenger: 'Passenger Mode',
    statusWorkActive: 'Shift Active',
    statusReady: 'Ready',
    themeToLight: 'Switch to Light Mode',
    themeToDark: 'Switch to Dark Mode',
    tabHome: 'Home',
    tabWork: 'Work',
    tabVehicle: 'Vehicle',
    tabLog: 'Logs',
    tabSettings: 'Settings',
    me: 'Me',
    unitHour: 'h',
    unitMin: 'm',
    unitKm: 'km',
    close: 'Close',
    cancel: 'Cancel',
    save: 'Save',
    delete: 'Delete',
    reset: 'Reset',
    select: 'Select',
    active: 'Active',
    show: 'Show',
    hide: 'Hide',
    noVehicleUsed: 'No Vehicle Used',
    notSpecified: 'Not Specified',
    locOffline: 'Offline Location',
    locUnknown: 'Location Unavailable',
    thisMonthOvertime: 'Monthly Overtime',
    lastVisitedSite: 'Last Overtime Shift',
    noSiteYet: 'No overtime record yet',
    waitingRecord: 'Waiting for record',
    workControl: 'Shift Control',
    normalShort: 'Regular',
    startWorkBtn: 'Start Shift (Clock In)',
    statusLabel: 'Status:',
    workActiveSaved: 'Shift Active (Saved)',
    liveWorkDuration: 'Live Shift Duration:',
    clockInTime: 'Clock-In Time:',
    standardClockOut: 'Regular Clock-Out:',
    finishWorkBtn: 'End Shift (Clock Out)',
    cancelWorkBtn: 'Cancel Shift',
    confirmCancelWork: 'Delete shift without saving?',
    yesCancel: 'Yes, Cancel',
    clockInOutLabel: 'In - Out Time:',
    totalWorkLabel: 'Total Worked:',
    calcOvertimeLabel: 'Calculated Overtime:',
    completeRecordBtn: 'Complete Record',
    driveControl: 'Drive Control',
    fetchingLoc: 'Fetching location & KM...',
    vehicleUsedLabel: 'Selected Vehicle',
    noVehiclesOption: 'No vehicles (Add one in Vehicle tab)',
    startDriveBtn: 'Start Drive (Point A)',
    activeDriver: 'Active Driver:',
    liveDriveDuration: 'Live Drive Duration:',
    startTimeLabel: 'Start Time:',
    pointALabel: 'Point A:',
    editLocHint: 'Tap to edit location manually',
    pointALocTitle: 'Point A Location (City / District)',
    locPlaceholderA: 'e.g. London / Westminster',
    handoverPointLabel: 'Handover Point:',
    handoverLocTitle: 'Handover Location (City / District)',
    locPlaceholderB: 'e.g. Manchester / Salford',
    selectOrTypeDriver: 'Select or Type Driver Name',
    newDriverPlaceholder: 'Enter new driver name...',
    switchDriverBtn: 'Switch Driver',
    finishDriveBtn: 'Finish (Point B)',
    cancelDriveBtn: 'Cancel Drive',
    confirmCancelDrive: 'Delete drive without saving?',
    lastCompletedDrive: 'Last Completed Drive',
    netShort: 'net',
    driversPrefix: 'Drivers',
    driverPrefix: 'Driver',
    addWorkTitle: 'Add Work & Site Record',
    shiftShort: 'Shift',
    dateLabel: 'Date',
    siteNameLabel: 'Visited Site / Location Name',
    sitePlaceholder: 'e.g. North Industrial Zone, HQ...',
    workHoursTitle: 'Working Hours',
    automaticBtn: 'Auto',
    manualBtn: 'Manual',
    startWorkShortBtn: 'Start Shift (Get Clock-In)',
    clockInShort: 'Clock-In:',
    cancelShort: 'Cancel',
    finishWorkShortBtn: 'End Shift (Get Clock-Out)',
    inShort: 'In:',
    outShort: 'Out:',
    clockInInput: 'Clock-In Time',
    clockOutInput: 'Clock-Out Time',
    sundayHolidayLabel: 'Sunday / Public Holiday (Full Overtime)',
    attachDriveTitle: 'Attach Drive Info (Outbound / Return)',
    drive1Label: '1st Drive (Morning / Outbound)',
    drive2Label: '2nd Drive (Evening / Return)',
    noCompletedDrives: 'No completed drive records available to attach.',
    waitingFinishWork: 'Waiting to End Shift...',
    totalShort: 'Total:',
    overtimeShort: 'Overtime:',
    noteLabel: 'Description / Work Note (Optional)',
    notePlaceholder: 'e.g. Maintenance completed',
    saveWorkBtn: 'Calculate & Save Overtime',
    defaultSiteName: 'General Site / Office',
    tripMorning: 'Morning / Outbound',
    tripEvening: 'Evening / Return',
    myVehicles: 'My Vehicles',
    vehiclePlaceholder: 'Plate / Vehicle (e.g. AB 123 CD)',
    noVehiclesMsg: 'No saved vehicles yet. Add one above.',
    myDrivers: 'Saved Drivers',
    driverPlaceholder: 'Driver Full Name...',
    noDriversMsg: 'No saved drivers yet. Add one above.',
    vehicleHistory: 'Vehicle Usage History',
    filterByVehicleTitle: 'Filter by Vehicle',
    allVehiclesOption: 'All Vehicles',
    activeFilterLabel: 'Filter:',
    selectDateBtn: 'Pick Date',
    viewAllBtn: 'View All',
    deleteDriveTitle: 'Delete Drive Record',
    noDrivesOnDate: 'No vehicle usage records found for these criteria.',
    dayFilterTitle: 'Select Day (Log Filter)',
    singleDayBtn: 'Single Day',
    allDaysBtn: 'All Days',
    drive1Short: '1st Drive',
    drive2Short: '2nd Drive',
    driveDetailShort: 'Drive Detail',
    noLogsOnDate: 'No work logs found for the selected day.',
    modalWorkTitle: 'Site & Overtime Detail',
    modalDriveTitle: 'Drive Detail',
    modalDriveSummaryTitle: 'Drive Summary',
    completedBadge: 'Completed',
    modalVisitedSite: 'Visited Site:',
    modalWorkHours: 'Working Hours:',
    modalOvertime: 'Overtime:',
    modalVehicle: 'Vehicle Used:',
    modalNote: 'Description / Note:',
    modalNoNote: 'No description entered.',
    modalViewAttachedDrive: 'View Attached Drive Detail',
    modalNthDriveDetail: ' Drive Detail',
    modalStartEnd: 'Start - End:',
    modalNetDrive: 'Net Drive Duration:',
    modalTotalDistance: 'Total Distance:',
    distanceUnavailable: 'Unavailable',
    editKmPlaceholder: 'e.g. 123',
    toastKmUpdated: 'Distance (KM) updated!',
    modalRoute: 'Route:',
    modalLegsTitle: 'Drive & Driver Breakdown:',
    languageSectionTitle: 'App Language',
    languageDesc: 'The app interface and exported reports are displayed in the selected language.',
    userInfoTitle: 'User Info',
    phoneStorageBadge: 'Phone Storage',
    fullNameLabel: 'Full Name (Shown in Drive Logs)',
    fullNamePlaceholder: 'e.g. John Doe',
    driveAppearanceLabel: 'Drive log display:',
    normalHoursTitle: 'Regular Working Hours',
    normalHoursDesc: 'Hours worked outside this schedule are automatically calculated as overtime.',
    shiftStartLabel: 'Shift Start',
    shiftEndLabel: 'Shift End',
    dailyStandardLabel: 'Daily Standard Duration:',
    overtimePayTitle: 'Overtime Pay Rate',
    hourlyRateLabel: 'Hourly Overtime Rate ({cur})',
    perHourMasked: '*** {cur} / hr',
    neonColorTitle: 'Customize Neon Accent Color',
    customColorTitle: 'Pick Custom Color',
    reportSectionTitle: 'Generate & Share Report',
    reportPeriodLabel: 'Report Period:',
    selectMonthBtn: 'Pick Month',
    allRecordsBtn: 'All Records',
    whatsappBtn: 'WhatsApp',
    excelBtn: 'Excel (CSV)',
    backupSectionTitle: 'Backup & Restore',
    backupDesc: 'Export all your overtime, drive, and settings data as a (.json) file or restore from a previous backup.',
    exportBackupBtn: 'Export Backup (.json)',
    restoreBackupBtn: 'Restore Backup',
    backupConfirmTitle: 'Backup found. Overwrite current data?',
    backupWorkLabel: 'Work Logs',
    backupDriveLabel: 'Drive Logs',
    yesRestoreBtn: 'Yes, Restore',
    toastBackupExported: 'Backup (.json) file ready!',
    toastBackupRestored: 'Backup restored successfully!',
    toastBackupInvalid: 'Invalid or corrupted backup file.',
    clearSectionTitle: 'Clear Data',
    clearSectionDesc: 'Select the data groups you want to reset:',
    clearWorkLogs: 'Work & Overtime Logs',
    clearDriveLogs: 'Vehicle Usage History',
    clearCustomSettings: 'Custom Settings (Language, Name, Color, Hours, Lists)',
    recordsUnit: 'records',
    clearSelectedBtn: 'Clear Selected Data',
    confirmClearWarning: 'Selected data will be permanently deleted. Confirm?',
    yesClearBtn: 'Yes, Clear',
    toastInvalidLoc: 'Please enter a valid city / district.',
    toastPointAUpdated: 'Point A location updated!',
    toastHandoverUpdated: 'Handover location updated!',
    toastAddVehicleFirst: 'Add a vehicle in the Vehicle tab before starting a drive.',
    toastDriveStarted: 'Drive started',
    toastDriverChanged: 'Driver switched',
    toastDriveCancelled: 'Active drive cancelled.',
    toastDriveFinished: 'Drive completed and saved!',
    toastDriveDeleted: 'Drive record deleted.',
    toastNoWorkInPeriod: 'No overtime records found in the selected period.',
    toastCopiedOpeningWa: 'Report copied, opening WhatsApp...',
    toastNoExportInPeriod: 'No overtime records to export in the selected period.',
    toastCsvDownloaded: 'Excel (CSV) report downloaded!',
    toastDataCleared: 'Selected data cleared!',
    toastWorkStarted: 'Shift started',
    toastWorkFinished: 'Shift ended',
    toastWorkCancelled: 'Active shift cancelled.',
    toastFinishWorkFirst: 'Press "End Shift" first or enter clock-out time manually.',
    toastValidHours: 'Please enter valid clock-in and clock-out times.',
    toastWorkSaved: 'Overtime and site record saved!',
    toastWorkSavedWithDrives: 'drive record(s) saved!',
    toastLogDeleted: 'Log record deleted.',
    toastVehicleAdded: 'Vehicle added to list!',
    toastDriverAdded: 'Driver added to list!',
    toastLangChanged: 'App language updated!',
    reportHeader: 'OVERTIME REPORT',
    reportTotalOvertime: 'Total Overtime Hours',
    csvHeaders: ['Date', 'Visited Site', 'Start - End', 'Overtime Duration', 'Vehicle Used', 'Notes'],
    csvTotal: 'TOTAL'
  },
  de: {
    smartOtTitle: "Intelligente Überstunden",
    smartOtDesc: "Bist du nach Feierabend noch an einem gespeicherten Arbeitsort oder kommst außerhalb der Arbeitszeit (oder sonntags) an, fragt MESA nach Überstunden oder erfasst sie automatisch.",
    smartOtToggle: "Intelligente Überstunden aktivieren",
    smartOtSitesLabel: "Arbeitsorte",
    smartOtSiteName: "Name des Arbeitsorts",
    smartOtAddSite: "Aktuellen Standort hinzufügen",
    smartOtNoSites: "Noch keine Arbeitsorte. Gib vor Ort einen Namen ein und füge den Standort hinzu.",
    smartOtNeedAlways: "Der Standortzugriff muss auf \"Immer\" stehen.",
    smartOtGrant: "Erlauben",
    smartOtOpenSettings: "Einstellungen öffnen",
    smartOtIosOnly: "Diese Funktion läuft derzeit nur auf dem iPhone.",
    smartOtAsk: "Überstunden starten?",
    smartOtAskBody: "Du bist außerhalb der normalen Arbeitszeit am Arbeitsort angekommen.",
    smartOtStart: "Schicht starten",
    smartOtLater: "Nicht jetzt",
    toastSiteAdded: "Arbeitsort hinzugefügt",
    toastSiteLocationFailed: "Standort nicht verfügbar. Prüfe den Standortzugriff.",
    widgetWeekLabel: "Diese Woche",
    widgetDriveLabel: "Km diesen Monat",
    statusDriveActive: "Fahrt aktiv",
    widgetLiveTitle: "Widget & Live-Aktivität",
    widgetLiveDesc: "Wähle, was Widget, Sperrbildschirm und Dynamic Island anzeigen.",
    widgetShowDriveLabel: "Aktive Fahrt im Widget zeigen",
    liveActivityLabel: "Live-Aktivität (Sperrbildschirm & Dynamic Island)",
    liveActivityDisabled: "Live-Aktivitäten sind aus. Aktiviere sie unter Einstellungen > MESA > Live-Aktivitäten.",
    icloudTitle: "iCloud-Backup",
    icloudAuto: "Daten automatisch in iCloud sichern",
    icloudLast: "Letztes Backup",
    icloudNever: "Noch kein Backup",
    icloudUnavailable: "iCloud nicht verfügbar. Prüfe Einstellungen > Apple-ID > iCloud.",
    icloudBackupNow: "Jetzt sichern",
    icloudRestore: "Aus iCloud laden",
    toastIcloudSaved: "In iCloud gesichert.",
    toastIcloudEmpty: "Kein Backup in iCloud gefunden.",
    toastIcloudError: "iCloud-Backup fehlgeschlagen.",
    toastNoOpenWork: "Keine offene Schicht.",
    remindersTitle: "Erinnerungen",
    reminderEndLabel: "Nach Feierabend nach Überstunden fragen",
    remindersDesc: "Nach dem normalen Arbeitsende kommt \"Noch bei der Arbeit? Überstunden starten?\" (nur an deinen Arbeitstagen). Nicht, wenn bereits eine Schicht läuft.",
    endCheckDelayLabel: "Wie lange nach Arbeitsende?",
    minutesShort: "Min.",
    notifEndCheckTitle: "Überstunden?",
    notifEndCheckBody: "Dein normales Arbeitsende ist vorbei. Noch bei der Arbeit? Tippe, um Überstunden zu starten.",
    overtimeModeLabel: "Am Arbeitsort",
    modeAsk: "Nachfragen",
    modeAuto: "Automatisch erfassen",
    modeAskDesc: "Bist du nach Arbeitsende noch vor Ort, kommt eine Mitteilung. Nicht, wenn du früher gegangen bist.",
    modeAutoDesc: "Zeit am Arbeitsort außerhalb der Arbeitszeit wird beim Verlassen automatisch als Überstunden erfasst und erscheint beim Öffnen der App.",
    autoOvertimeBody: "Überstunden erfasst: {start} - {end}",
    autoRecordNote: "Automatisch erfasst (Standort)",
    toastAutoOvertimeAdded: "automatische Überstunden-Einträge hinzugefügt",
    endCheckPromptBody: "Dein normales Arbeitsende ({time}) ist vorbei. Noch bei der Arbeit? Überstunden starten.",
    startFromBtn: "Ab {time} starten",
    startNowBtn: "Jetzt starten",
    toastNotifDenied: "Mitteilungen sind aus. Aktiviere sie unter Einstellungen > MESA > Mitteilungen.",
    pdfBtn: "PDF-Bericht",
    pdfEmployee: "Mitarbeiter",
    pdfApprover: "Genehmigt von",
    pdfSignature: "Unterschrift",
    pdfCreatedAt: "Erstellt",
    pdfPeriod: "Zeitraum",
    pdfEstimatedPay: "Geschätzte Überstundenvergütung",
    toastPdfReady: "PDF-Bericht erstellt!",
    currencyLabel: 'Währung',
    appSubtitle: 'Überstunden- & Fahrtenassistent',
    welcomeUser: 'Willkommen',
    statusDriver: 'Fahrermodus',
    statusPassenger: 'Beifahrermodus',
    statusWorkActive: 'Schicht aktiv',
    statusReady: 'Bereit',
    themeToLight: 'Zum Tagmodus wechseln',
    themeToDark: 'Zum Nachtmodus wechseln',
    tabHome: 'Start',
    tabWork: 'Arbeit',
    tabVehicle: 'Fahrzeug',
    tabLog: 'Protokoll',
    tabSettings: 'Einstellungen',
    me: 'Ich',
    unitHour: 'Std',
    unitMin: 'Min',
    unitKm: 'km',
    close: 'Schließen',
    cancel: 'Abbrechen',
    save: 'Speichern',
    delete: 'Löschen',
    reset: 'Zurücksetzen',
    select: 'Wählen',
    active: 'Aktiv',
    show: 'Zeigen',
    hide: 'Ausblenden',
    noVehicleUsed: 'Kein Fahrzeug genutzt',
    notSpecified: 'Nicht angegeben',
    locOffline: 'Offline-Standort',
    locUnknown: 'Standort nicht ermittelt',
    thisMonthOvertime: 'Überstunden (Monat)',
    lastVisitedSite: 'Letzte Überstunden',
    noSiteYet: 'Noch kein Schicht-Eintrag',
    waitingRecord: 'Warte auf Eintrag',
    workControl: 'Schichtsteuerung',
    normalShort: 'Regulär',
    startWorkBtn: 'Schicht starten (Einstempeln)',
    statusLabel: 'Status:',
    workActiveSaved: 'Schicht aktiv (Gespeichert)',
    liveWorkDuration: 'Live-Schichtdauer:',
    clockInTime: 'Arbeitsbeginn:',
    standardClockOut: 'Reguläres Ende:',
    finishWorkBtn: 'Schicht beenden (Ausstempeln)',
    cancelWorkBtn: 'Schicht abbrechen',
    confirmCancelWork: 'Schicht ungespeichert löschen?',
    yesCancel: 'Ja, abbrechen',
    clockInOutLabel: 'Beginn - Ende:',
    totalWorkLabel: 'Gesamtarbeitszeit:',
    calcOvertimeLabel: 'Berechnete Überstunden:',
    completeRecordBtn: 'Eintrag abschließen',
    driveControl: 'Fahrtsteuerung',
    fetchingLoc: 'Standort & KM werden berechnet...',
    vehicleUsedLabel: 'Genutztes Fahrzeug',
    noVehiclesOption: 'Keine Fahrzeuge (im Fahrzeug-Tab hinzufügen)',
    startDriveBtn: 'Fahrt starten (Punkt A)',
    activeDriver: 'Aktiver Fahrer:',
    liveDriveDuration: 'Live-Fahrtdauer:',
    startTimeLabel: 'Startzeit:',
    pointALabel: 'Punkt A:',
    editLocHint: 'Tippen, um Ort manuell zu bearbeiten',
    pointALocTitle: 'Punkt A Ort (Stadt / Bezirk)',
    locPlaceholderA: 'z.B. Berlin / Mitte',
    handoverPointLabel: 'Übergabepunkt:',
    handoverLocTitle: 'Übergabeort (Stadt / Bezirk)',
    locPlaceholderB: 'z.B. München / Schwabing',
    selectOrTypeDriver: 'Fahrer wählen oder eingeben',
    newDriverPlaceholder: 'Neuen Fahrernamen eingeben...',
    switchDriverBtn: 'Fahrer wechseln',
    finishDriveBtn: 'Beenden (Punkt B)',
    cancelDriveBtn: 'Fahrt abbrechen',
    confirmCancelDrive: 'Fahrt ungespeichert löschen?',
    lastCompletedDrive: 'Letzte abgeschlossene Fahrt',
    netShort: 'netto',
    driversPrefix: 'Fahrer',
    driverPrefix: 'Fahrer',
    addWorkTitle: 'Arbeits- & Einsatzeintrag',
    shiftShort: 'Schicht',
    dateLabel: 'Datum',
    siteNameLabel: 'Einsatzort / Baustelle',
    sitePlaceholder: 'z.B. Industriepark Nord, Zentrale...',
    workHoursTitle: 'Arbeitszeiten',
    automaticBtn: 'Auto',
    manualBtn: 'Manuell',
    startWorkShortBtn: 'Schicht starten (Beginn)',
    clockInShort: 'Beginn:',
    cancelShort: 'Abbruch',
    finishWorkShortBtn: 'Schicht beenden (Ende)',
    inShort: 'Ein:',
    outShort: 'Aus:',
    clockInInput: 'Arbeitsbeginn',
    clockOutInput: 'Arbeitsende',
    sundayHolidayLabel: 'Sonntag / Feiertag (Komplett Überstunden)',
    attachDriveTitle: 'Fahrt anhängen (Hin- / Rückfahrt)',
    drive1Label: '1. Fahrt (Morgens / Hinfahrt)',
    drive2Label: '2. Fahrt (Abends / Rückfahrt)',
    noCompletedDrives: 'Keine abgeschlossenen Fahrten verfügbar.',
    waitingFinishWork: 'Warte auf Schichtende...',
    totalShort: 'Gesamt:',
    overtimeShort: 'Überstunden:',
    noteLabel: 'Beschreibung / Notiz (Optional)',
    notePlaceholder: 'z.B. Wartung abgeschlossen',
    saveWorkBtn: 'Überstunden berechnen & speichern',
    defaultSiteName: 'Allgemeiner Einsatzort / Büro',
    tripMorning: 'Morgens / Hinfahrt',
    tripEvening: 'Abends / Rückfahrt',
    myVehicles: 'Meine Fahrzeuge',
    vehiclePlaceholder: 'Kennzeichen / Fahrzeug (z.B. B AB 123)',
    noVehiclesMsg: 'Noch keine Fahrzeuge gespeichert.',
    myDrivers: 'Gespeicherte Fahrer',
    driverPlaceholder: 'Vor- und Nachname...',
    noDriversMsg: 'Noch keine Fahrer gespeichert.',
    vehicleHistory: 'Fahrzeugnutzungshistorie',
    filterByVehicleTitle: 'Nach Fahrzeug filtern',
    allVehiclesOption: 'Alle Fahrzeuge',
    activeFilterLabel: 'Filter:',
    selectDateBtn: 'Datum wählen',
    viewAllBtn: 'Alle anzeigen',
    deleteDriveTitle: 'Fahrt löschen',
    noDrivesOnDate: 'Keine Fahrten für diese Auswahl gefunden.',
    dayFilterTitle: 'Tag auswählen (Protokollfilter)',
    singleDayBtn: 'Einzelner Tag',
    allDaysBtn: 'Alle Tage',
    drive1Short: '1. Fahrt',
    drive2Short: '2. Fahrt',
    driveDetailShort: 'Fahrtdetails',
    noLogsOnDate: 'Keine Einträge für diesen Tag gefunden.',
    modalWorkTitle: 'Einsatz- & Überstundendetails',
    modalDriveTitle: 'Fahrtdetails',
    modalDriveSummaryTitle: 'Fahrtzusammenfassung',
    completedBadge: 'Abgeschlossen',
    modalVisitedSite: 'Einsatzort:',
    modalWorkHours: 'Arbeitszeiten:',
    modalOvertime: 'Überstunden:',
    modalVehicle: 'Fahrzeug:',
    modalNote: 'Beschreibung / Notiz:',
    modalNoNote: 'Keine Beschreibung vorhanden.',
    modalViewAttachedDrive: 'Angehängte Fahrt anzeigen',
    modalNthDriveDetail: '. Fahrtdetails anzeigen',
    modalStartEnd: 'Start - Ende:',
    modalNetDrive: 'Netto-Fahrzeit:',
    modalTotalDistance: 'Gesamtstrecke:',
    distanceUnavailable: 'Nicht verfügbar',
    editKmPlaceholder: 'z.B. 123',
    toastKmUpdated: 'Strecke (KM) aktualisiert!',
    modalRoute: 'Route:',
    modalLegsTitle: 'Fahrt- & Fahrerabschnitte:',
    languageSectionTitle: 'App-Sprache',
    languageDesc: 'Oberfläche und Berichte werden in der gewählten Sprache angezeigt.',
    userInfoTitle: 'Benutzerinfo',
    phoneStorageBadge: 'Telefonspeicher',
    fullNameLabel: 'Vollständiger Name (In Fahrten sichtbar)',
    fullNamePlaceholder: 'z.B. Max Mustermann',
    driveAppearanceLabel: 'Anzeige im Fahrtenbuch:',
    normalHoursTitle: 'Reguläre Arbeitszeiten',
    normalHoursDesc: 'Zeiten außerhalb dieses Rahmens werden automatisch als Überstunden gezählt.',
    shiftStartLabel: 'Schichtbeginn',
    shiftEndLabel: 'Schichtende',
    dailyStandardLabel: 'Tägliche Regelarbeitszeit:',
    overtimePayTitle: 'Überstundenvergütung',
    hourlyRateLabel: 'Stundensatz Überstunden ({cur})',
    perHourMasked: '*** {cur} / Std',
    neonColorTitle: 'Neon-Akzentfarbe anpassen',
    customColorTitle: 'Eigene Farbe wählen',
    reportSectionTitle: 'Bericht erstellen & teilen',
    reportPeriodLabel: 'Berichtszeitraum:',
    selectMonthBtn: 'Monat wählen',
    allRecordsBtn: 'Alle Einträge',
    whatsappBtn: 'WhatsApp',
    excelBtn: 'Excel (CSV)',
    backupSectionTitle: 'Sicherung & Wiederherstellung',
    backupDesc: 'Exportieren Sie alle Arbeits-, Fahrten- und Einstellungsdaten als (.json)-Datei oder stellen Sie ein Backup wieder her.',
    exportBackupBtn: 'Backup exportieren (.json)',
    restoreBackupBtn: 'Backup wiederherstellen',
    backupConfirmTitle: 'Backup gefunden. Aktuelle Daten überschreiben?',
    backupWorkLabel: 'Arbeitseinträge',
    backupDriveLabel: 'Fahrteneinträge',
    yesRestoreBtn: 'Ja, wiederherstellen',
    toastBackupExported: 'Backup-Datei (.json) erstellt!',
    toastBackupRestored: 'Backup erfolgreich wiederhergestellt!',
    toastBackupInvalid: 'Ungültige oder beschädigte Backup-Datei.',
    clearSectionTitle: 'Daten löschen',
    clearSectionDesc: 'Wählen Sie die zu löschenden Datenbereiche:',
    clearWorkLogs: 'Arbeits- & Überstundenprotokolle',
    clearDriveLogs: 'Fahrzeugnutzungshistorie',
    clearCustomSettings: 'Einstellungen (Sprache, Name, Farbe, Zeiten, Listen)',
    recordsUnit: 'Einträge',
    clearSelectedBtn: 'Ausgewählte Daten löschen',
    confirmClearWarning: 'Ausgewählte Daten werden dauerhaft gelöscht. Bestätigen?',
    yesClearBtn: 'Ja, löschen',
    toastInvalidLoc: 'Bitte gültige Stadt / Bezirk eingeben.',
    toastPointAUpdated: 'Punkt A aktualisiert!',
    toastHandoverUpdated: 'Übergabeort aktualisiert!',
    toastAddVehicleFirst: 'Bitte zuerst im Fahrzeug-Tab ein Fahrzeug anlegen.',
    toastDriveStarted: 'Fahrt gestartet',
    toastDriverChanged: 'Fahrer gewechselt',
    toastDriveCancelled: 'Aktive Fahrt abgebrochen.',
    toastDriveFinished: 'Fahrt abgeschlossen und gespeichert!',
    toastDriveDeleted: 'Fahrt gelöscht.',
    toastNoWorkInPeriod: 'Keine Überstunden im gewählten Zeitraum.',
    toastCopiedOpeningWa: 'Bericht kopiert, WhatsApp wird geöffnet...',
    toastNoExportInPeriod: 'Keine Daten zum Exportieren im Zeitraum.',
    toastCsvDownloaded: 'Excel (CSV) Bericht heruntergeladen!',
    toastDataCleared: 'Ausgewählte Daten gelöscht!',
    toastWorkStarted: 'Schicht gestartet',
    toastWorkFinished: 'Schicht beendet',
    toastWorkCancelled: 'Aktive Schicht abgebrochen.',
    toastFinishWorkFirst: 'Bitte zuerst "Schicht beenden" drücken oder Endzeit eingeben.',
    toastValidHours: 'Bitte gültige Start- und Endzeit eingeben.',
    toastWorkSaved: 'Überstunden und Einsatz gespeichert!',
    toastWorkSavedWithDrives: 'Fahrt(en) gespeichert!',
    toastLogDeleted: 'Eintrag gelöscht.',
    toastVehicleAdded: 'Fahrzeug hinzugefügt!',
    toastDriverAdded: 'Fahrer hinzugefügt!',
    toastLangChanged: 'App-Sprache aktualisiert!',
    reportHeader: 'ÜBERSTUNDENBERICHT',
    reportTotalOvertime: 'Gesamte Überstunden',
    csvHeaders: ['Datum', 'Einsatzort', 'Beginn - Ende', 'Überstunden', 'Fahrzeug', 'Notiz'],
    csvTotal: 'GESAMT'
  },
  fr: {
    smartOtTitle: "Heures sup intelligentes",
    smartOtDesc: "Si vous êtes encore sur un lieu de travail enregistré après l'heure de fin, ou arrivez hors des heures normales (ou le dimanche), MESA propose des heures sup ou les enregistre automatiquement.",
    smartOtToggle: "Activer les heures sup intelligentes",
    smartOtSitesLabel: "Lieux de travail",
    smartOtSiteName: "Nom du lieu",
    smartOtAddSite: "Ajouter la position actuelle",
    smartOtNoSites: "Aucun lieu pour l'instant. Sur place, saisissez un nom et ajoutez la position.",
    smartOtNeedAlways: "L'accès à la position doit être réglé sur \"Toujours\".",
    smartOtGrant: "Autoriser",
    smartOtOpenSettings: "Ouvrir les réglages",
    smartOtIosOnly: "Cette fonction ne marche pour l'instant que sur iPhone.",
    smartOtAsk: "Démarrer des heures sup ?",
    smartOtAskBody: "Vous êtes arrivé au travail en dehors des heures normales.",
    smartOtStart: "Démarrer",
    smartOtLater: "Pas maintenant",
    toastSiteAdded: "Lieu ajouté",
    toastSiteLocationFailed: "Position introuvable. Vérifiez l'accès à la position.",
    widgetWeekLabel: "Cette semaine",
    widgetDriveLabel: "Km ce mois",
    statusDriveActive: "Trajet actif",
    widgetLiveTitle: "Widget et Activité en direct",
    widgetLiveDesc: "Choisis ce qu'affichent le widget, l'écran verrouillé et la Dynamic Island.",
    widgetShowDriveLabel: "Afficher le trajet actif sur le widget",
    liveActivityLabel: "Activité en direct (écran verrouillé et Dynamic Island)",
    liveActivityDisabled: "Les Activités en direct sont désactivées. Active-les dans Réglages > MESA > Activités en direct.",
    icloudTitle: "Sauvegarde iCloud",
    icloudAuto: "Sauvegarder automatiquement sur iCloud",
    icloudLast: "Dernière sauvegarde",
    icloudNever: "Aucune sauvegarde",
    icloudUnavailable: "iCloud indisponible. Vérifiez Réglages > identifiant Apple > iCloud.",
    icloudBackupNow: "Sauvegarder",
    icloudRestore: "Restaurer depuis iCloud",
    toastIcloudSaved: "Sauvegardé sur iCloud.",
    toastIcloudEmpty: "Aucune sauvegarde sur iCloud.",
    toastIcloudError: "Échec de la sauvegarde iCloud.",
    toastNoOpenWork: "Aucun service en cours.",
    remindersTitle: "Rappels",
    reminderEndLabel: "Proposer des heures sup après l'heure de fin",
    remindersDesc: "Après votre heure de fin normale, vous recevez « Encore au travail ? Démarrer des heures sup ? » (uniquement vos jours travaillés). Pas d'envoi si un service est en cours.",
    endCheckDelayLabel: "Combien de temps après la fin ?",
    minutesShort: "min",
    notifEndCheckTitle: "Heures sup ?",
    notifEndCheckBody: "Votre heure de fin est passée. Encore au travail ? Touchez pour démarrer des heures sup.",
    overtimeModeLabel: "Sur le lieu de travail",
    modeAsk: "Me demander",
    modeAuto: "Enregistrer automatiquement",
    modeAskDesc: "Si vous êtes encore au travail après l'heure de fin, une notification arrive. Rien si vous êtes parti plus tôt.",
    modeAutoDesc: "Le temps passé au travail hors des heures normales est enregistré automatiquement en heures sup quand vous partez. Il apparaît à l'ouverture de l'app.",
    autoOvertimeBody: "Heures sup enregistrées : {start} - {end}",
    autoRecordNote: "Enregistré automatiquement (position)",
    toastAutoOvertimeAdded: "enregistrements automatiques ajoutés",
    endCheckPromptBody: "Votre heure de fin ({time}) est passée. Encore au travail ? Démarrez les heures sup.",
    startFromBtn: "Démarrer à {time}",
    startNowBtn: "Démarrer maintenant",
    toastNotifDenied: "Notifications désactivées. Activez-les dans Réglages > MESA > Notifications.",
    pdfBtn: "Rapport PDF",
    pdfEmployee: "Employé",
    pdfApprover: "Approuvé par",
    pdfSignature: "Signature",
    pdfCreatedAt: "Créé le",
    pdfPeriod: "Période",
    pdfEstimatedPay: "Rémunération estimée",
    toastPdfReady: "Rapport PDF prêt !",
    currencyLabel: 'Devise',
    appSubtitle: 'Assistant Heures Sup & Conduite',
    welcomeUser: 'Bienvenue',
    statusDriver: 'Mode Conducteur',
    statusPassenger: 'Mode Passager',
    statusWorkActive: 'Service Actif',
    statusReady: 'Prêt',
    themeToLight: 'Passer en mode jour',
    themeToDark: 'Passer en mode nuit',
    tabHome: 'Accueil',
    tabWork: 'Travail',
    tabVehicle: 'Véhicule',
    tabLog: 'Journal',
    tabSettings: 'Paramètres',
    me: 'Moi',
    unitHour: 'h',
    unitMin: 'min',
    unitKm: 'km',
    close: 'Fermer',
    cancel: 'Annuler',
    save: 'Enregistrer',
    delete: 'Supprimer',
    reset: 'Réinitialiser',
    select: 'Choisir',
    active: 'Actif',
    show: 'Afficher',
    hide: 'Masquer',
    noVehicleUsed: 'Aucun véhicule utilisé',
    notSpecified: 'Non spécifié',
    locOffline: 'Position hors ligne',
    locUnknown: 'Position introuvable',
    thisMonthOvertime: 'Heures Sup (Mois)',
    lastVisitedSite: 'Dernières Heures Sup',
    noSiteYet: 'Aucun enregistrement',
    waitingRecord: 'En attente',
    workControl: 'Contrôle du Service',
    normalShort: 'Normal',
    startWorkBtn: 'Démarrer le Service (Arrivée)',
    statusLabel: 'Statut :',
    workActiveSaved: 'Service Actif (Enregistré)',
    liveWorkDuration: 'Durée en direct :',
    clockInTime: 'Heure d’arrivée :',
    standardClockOut: 'Fin normale :',
    finishWorkBtn: 'Terminer le Service (Départ)',
    cancelWorkBtn: 'Annuler le Service',
    confirmCancelWork: 'Supprimer sans enregistrer ?',
    yesCancel: 'Oui, annuler',
    clockInOutLabel: 'Arrivée - Départ :',
    totalWorkLabel: 'Temps total :',
    calcOvertimeLabel: 'Heures sup calculées :',
    completeRecordBtn: 'Finaliser la saisie',
    driveControl: 'Contrôle de Conduite',
    fetchingLoc: 'Position & KM en cours...',
    vehicleUsedLabel: 'Véhicule utilisé',
    noVehiclesOption: 'Aucun véhicule (ajoutez-en un)',
    startDriveBtn: 'Démarrer Trajet (Point A)',
    activeDriver: 'Conducteur actif :',
    liveDriveDuration: 'Durée de conduite :',
    startTimeLabel: 'Heure de départ :',
    pointALabel: 'Point A :',
    editLocHint: 'Appuyez pour modifier manuellement',
    pointALocTitle: 'Lieu Point A (Ville / Quartier)',
    locPlaceholderA: 'ex. Paris / 8e',
    handoverPointLabel: 'Point de relais :',
    handoverLocTitle: 'Lieu de relais (Ville / Quartier)',
    locPlaceholderB: 'ex. Lyon / Part-Dieu',
    selectOrTypeDriver: 'Choisir ou saisir un conducteur',
    newDriverPlaceholder: 'Nom du conducteur...',
    switchDriverBtn: 'Changer Conducteur',
    finishDriveBtn: 'Terminer (Point B)',
    cancelDriveBtn: 'Annuler le Trajet',
    confirmCancelDrive: 'Supprimer le trajet sans enregistrer ?',
    lastCompletedDrive: 'Dernier Trajet Terminé',
    netShort: 'net',
    driversPrefix: 'Conducteurs',
    driverPrefix: 'Conducteur',
    addWorkTitle: 'Ajouter Travail & Site',
    shiftShort: 'Service',
    dateLabel: 'Date',
    siteNameLabel: 'Site / Lieu visité',
    sitePlaceholder: 'ex. Zone Industrielle Nord...',
    workHoursTitle: 'Heures de Travail',
    automaticBtn: 'Auto',
    manualBtn: 'Manuel',
    startWorkShortBtn: 'Démarrer Service (Arrivée)',
    clockInShort: 'Arrivée :',
    cancelShort: 'Annuler',
    finishWorkShortBtn: 'Terminer Service (Départ)',
    inShort: 'Entrée :',
    outShort: 'Sortie :',
    clockInInput: 'Heure d’arrivée',
    clockOutInput: 'Heure de départ',
    sundayHolidayLabel: 'Dimanche / Jour férié (100% Heures Sup)',
    attachDriveTitle: 'Joindre un Trajet (Aller / Retour)',
    drive1Label: '1er Trajet (Matin / Aller)',
    drive2Label: '2e Trajet (Soir / Retour)',
    noCompletedDrives: 'Aucun trajet terminé disponible.',
    waitingFinishWork: 'En attente de fin de service...',
    totalShort: 'Total :',
    overtimeShort: 'Heures Sup :',
    noteLabel: 'Description / Note (Optionnel)',
    notePlaceholder: 'ex. Maintenance terminée',
    saveWorkBtn: 'Calculer et Enregistrer',
    defaultSiteName: 'Site Général / Bureau',
    tripMorning: 'Matin / Aller',
    tripEvening: 'Soir / Retour',
    myVehicles: 'Mes Véhicules',
    vehiclePlaceholder: 'Plaque / Véhicule (ex. AA-123-BB)',
    noVehiclesMsg: 'Aucun véhicule enregistré.',
    myDrivers: 'Conducteurs Enregistrés',
    driverPlaceholder: 'Nom complet du conducteur...',
    noDriversMsg: 'Aucun conducteur enregistré.',
    vehicleHistory: 'Historique des Trajets',
    filterByVehicleTitle: 'Filtrer par Véhicule',
    allVehiclesOption: 'Tous les Véhicules',
    activeFilterLabel: 'Filtre :',
    selectDateBtn: 'Choisir Date',
    viewAllBtn: 'Tout Voir',
    deleteDriveTitle: 'Supprimer le trajet',
    noDrivesOnDate: 'Aucun trajet trouvé pour ces critères.',
    dayFilterTitle: 'Sélection du Jour (Filtre)',
    singleDayBtn: 'Un Jour',
    allDaysBtn: 'Tous les Jours',
    drive1Short: '1er Trajet',
    drive2Short: '2e Trajet',
    driveDetailShort: 'Détail Trajet',
    noLogsOnDate: 'Aucun journal trouvé pour ce jour.',
    modalWorkTitle: 'Détail Site & Heures Sup',
    modalDriveTitle: 'Détail du Trajet',
    modalDriveSummaryTitle: 'Résumé du Trajet',
    completedBadge: 'Terminé',
    modalVisitedSite: 'Site visité :',
    modalWorkHours: 'Heures de travail :',
    modalOvertime: 'Heures sup :',
    modalVehicle: 'Véhicule :',
    modalNote: 'Description / Note :',
    modalNoNote: 'Aucune description.',
    modalViewAttachedDrive: 'Voir le trajet joint',
    modalNthDriveDetail: 'e Détail du trajet',
    modalStartEnd: 'Début - Fin :',
    modalNetDrive: 'Durée nette :',
    modalTotalDistance: 'Distance Totale :',
    distanceUnavailable: 'Non disponible',
    editKmPlaceholder: 'ex. 123',
    toastKmUpdated: 'Distance (KM) mise à jour !',
    modalRoute: 'Itinéraire :',
    modalLegsTitle: 'Détails par conducteur :',
    languageSectionTitle: 'Langue de l’application',
    languageDesc: 'L’interface et les rapports s’affichent dans la langue choisie.',
    userInfoTitle: 'Infos Utilisateur',
    phoneStorageBadge: 'Mémoire Téléphone',
    fullNameLabel: 'Nom Complet (Affiché dans les trajets)',
    fullNamePlaceholder: 'ex. Jean Dupont',
    driveAppearanceLabel: 'Affichage conduite :',
    normalHoursTitle: 'Horaires Normaux',
    normalHoursDesc: 'Les heures hors de cette plage sont comptées en heures supplémentaires.',
    shiftStartLabel: 'Début',
    shiftEndLabel: 'Fin',
    dailyStandardLabel: 'Durée quotidienne standard :',
    overtimePayTitle: 'Taux Horaire Sup',
    hourlyRateLabel: 'Taux horaire supplémentaire ({cur})',
    perHourMasked: '*** {cur} / h',
    neonColorTitle: 'Couleur Néon Personnalisée',
    customColorTitle: 'Choisir une couleur',
    reportSectionTitle: 'Générer & Partager un Rapport',
    reportPeriodLabel: 'Période :',
    selectMonthBtn: 'Choisir Mois',
    allRecordsBtn: 'Tout',
    whatsappBtn: 'WhatsApp',
    excelBtn: 'Excel (CSV)',
    backupSectionTitle: 'Sauvegarde & Restauration',
    backupDesc: 'Exportez toutes vos données (heures, trajets, paramètres) en fichier (.json) ou restaurez une sauvegarde.',
    exportBackupBtn: 'Exporter (.json)',
    restoreBackupBtn: 'Restaurer',
    backupConfirmTitle: 'Sauvegarde trouvée. Écraser les données actuelles ?',
    backupWorkLabel: 'Journaux de travail',
    backupDriveLabel: 'Trajets',
    yesRestoreBtn: 'Oui, restaurer',
    toastBackupExported: 'Fichier de sauvegarde (.json) prêt !',
    toastBackupRestored: 'Sauvegarde restaurée avec succès !',
    toastBackupInvalid: 'Fichier de sauvegarde invalide ou corrompu.',
    clearSectionTitle: 'Effacer les Données',
    clearSectionDesc: 'Cochez les données à réinitialiser :',
    clearWorkLogs: 'Journaux de Travail',
    clearDriveLogs: 'Historique de Conduite',
    clearCustomSettings: 'Paramètres (Langue, Nom, Couleur, Horaires, Listes)',
    recordsUnit: 'entrées',
    clearSelectedBtn: 'Effacer la sélection',
    confirmClearWarning: 'Les données sélectionnées seront supprimées définitivement. Confirmer ?',
    yesClearBtn: 'Oui, effacer',
    toastInvalidLoc: 'Veuillez saisir une ville valide.',
    toastPointAUpdated: 'Point A mis à jour !',
    toastHandoverUpdated: 'Point de relais mis à jour !',
    toastAddVehicleFirst: 'Ajoutez d’abord un véhicule dans l’onglet Véhicule.',
    toastDriveStarted: 'Trajet démarré',
    toastDriverChanged: 'Conducteur changé',
    toastDriveCancelled: 'Trajet annulé.',
    toastDriveFinished: 'Trajet terminé et enregistré !',
    toastDriveDeleted: 'Trajet supprimé.',
    toastNoWorkInPeriod: 'Aucun enregistrement sur cette période.',
    toastCopiedOpeningWa: 'Rapport copié, ouverture de WhatsApp...',
    toastNoExportInPeriod: 'Aucune donnée à exporter.',
    toastCsvDownloaded: 'Rapport Excel (CSV) téléchargé !',
    toastDataCleared: 'Données effacées !',
    toastWorkStarted: 'Service démarré',
    toastWorkFinished: 'Service terminé',
    toastWorkCancelled: 'Service annulé.',
    toastFinishWorkFirst: 'Appuyez d’abord sur "Terminer" ou saisissez l’heure.',
    toastValidHours: 'Veuillez saisir des heures valides.',
    toastWorkSaved: 'Heures sup et site enregistrés !',
    toastWorkSavedWithDrives: 'trajet(s) enregistré(s) !',
    toastLogDeleted: 'Entrée supprimée.',
    toastVehicleAdded: 'Véhicule ajouté !',
    toastDriverAdded: 'Conducteur ajouté !',
    toastLangChanged: 'Langue mise à jour !',
    reportHeader: 'RAPPORT D’HEURES SUPPLÉMENTAIRES',
    reportTotalOvertime: 'Total Heures Sup',
    csvHeaders: ['Date', 'Site Visité', 'Début - Fin', 'Heures Sup', 'Véhicule', 'Note'],
    csvTotal: 'TOTAL'
  },
  es: {
    smartOtTitle: "Horas extra inteligentes",
    smartOtDesc: "Si sigues en un lugar de trabajo guardado después de tu hora de salida, o llegas fuera del horario normal (o en domingo), MESA pregunta por horas extra o las registra automáticamente.",
    smartOtToggle: "Activar horas extra inteligentes",
    smartOtSitesLabel: "Lugares de trabajo",
    smartOtSiteName: "Nombre del lugar",
    smartOtAddSite: "Añadir ubicación actual",
    smartOtNoSites: "Aún no hay lugares. Estando allí, escribe un nombre y añade la ubicación.",
    smartOtNeedAlways: "El acceso a la ubicación debe estar en \"Siempre\".",
    smartOtGrant: "Permitir",
    smartOtOpenSettings: "Abrir Ajustes",
    smartOtIosOnly: "Por ahora esta función solo funciona en iPhone.",
    smartOtAsk: "¿Iniciar horas extra?",
    smartOtAskBody: "Llegaste al trabajo fuera del horario normal.",
    smartOtStart: "Iniciar turno",
    smartOtLater: "Ahora no",
    toastSiteAdded: "Lugar añadido",
    toastSiteLocationFailed: "No se pudo obtener la ubicación. Revisa el permiso.",
    widgetWeekLabel: "Esta semana",
    widgetDriveLabel: "Km este mes",
    statusDriveActive: "Viaje activo",
    widgetLiveTitle: "Widget y Actividad en vivo",
    widgetLiveDesc: "Elige qué muestran el widget, la pantalla bloqueada y la Dynamic Island.",
    widgetShowDriveLabel: "Mostrar viaje activo en el widget",
    liveActivityLabel: "Actividad en vivo (pantalla bloqueada y Dynamic Island)",
    liveActivityDisabled: "Las Actividades en vivo están desactivadas. Actívalas en Ajustes > MESA > Actividades en vivo.",
    icloudTitle: "Copia en iCloud",
    icloudAuto: "Copiar datos automáticamente en iCloud",
    icloudLast: "Última copia",
    icloudNever: "Sin copias todavía",
    icloudUnavailable: "iCloud no disponible. Revisa Ajustes > ID de Apple > iCloud.",
    icloudBackupNow: "Copiar ahora",
    icloudRestore: "Restaurar de iCloud",
    toastIcloudSaved: "Copia guardada en iCloud.",
    toastIcloudEmpty: "No hay copia en iCloud.",
    toastIcloudError: "Error en la copia de iCloud.",
    toastNoOpenWork: "No hay ningún turno abierto.",
    remindersTitle: "Recordatorios",
    reminderEndLabel: "Preguntar por horas extra tras mi hora de salida",
    remindersDesc: "Tras tu hora de salida normal recibes «¿Sigues en el trabajo? ¿Iniciar horas extra?» (solo en tus días laborables). No se envía si ya hay un turno abierto.",
    endCheckDelayLabel: "¿Cuánto después de la salida?",
    minutesShort: "min",
    notifEndCheckTitle: "¿Horas extra?",
    notifEndCheckBody: "Tu hora de salida ya pasó. ¿Sigues en el trabajo? Toca para iniciar horas extra.",
    overtimeModeLabel: "En el trabajo",
    modeAsk: "Preguntarme",
    modeAuto: "Registrar automáticamente",
    modeAskDesc: "Si sigues en el trabajo tras la hora de salida, recibes un aviso. No si saliste antes.",
    modeAutoDesc: "El tiempo en el trabajo fuera del horario normal se registra como horas extra al salir. Aparece en la lista al abrir la app.",
    autoOvertimeBody: "Horas extra registradas: {start} - {end}",
    autoRecordNote: "Registrado automáticamente (ubicación)",
    toastAutoOvertimeAdded: "registros automáticos añadidos",
    endCheckPromptBody: "Tu hora de salida ({time}) ya pasó. ¿Sigues en el trabajo? Inicia las horas extra.",
    startFromBtn: "Iniciar desde las {time}",
    startNowBtn: "Iniciar ahora",
    toastNotifDenied: "Notificaciones desactivadas. Actívalas en Ajustes > MESA > Notificaciones.",
    pdfBtn: "Informe PDF",
    pdfEmployee: "Empleado",
    pdfApprover: "Aprobado por",
    pdfSignature: "Firma",
    pdfCreatedAt: "Creado",
    pdfPeriod: "Periodo",
    pdfEstimatedPay: "Pago estimado de horas extra",
    toastPdfReady: "¡Informe PDF listo!",
    currencyLabel: 'Moneda',
    appSubtitle: 'Asistente de Horas Extra y Conducción',
    welcomeUser: 'Bienvenido',
    statusDriver: 'Modo Conductor',
    statusPassenger: 'Modo Pasajero',
    statusWorkActive: 'Turno Activo',
    statusReady: 'Listo',
    themeToLight: 'Cambiar a modo día',
    themeToDark: 'Cambiar a modo noche',
    tabHome: 'Inicio',
    tabWork: 'Trabajo',
    tabVehicle: 'Vehículo',
    tabLog: 'Registro',
    tabSettings: 'Ajustes',
    me: 'Yo',
    unitHour: 'h',
    unitMin: 'min',
    unitKm: 'km',
    close: 'Cerrar',
    cancel: 'Cancelar',
    save: 'Guardar',
    delete: 'Eliminar',
    reset: 'Reiniciar',
    select: 'Elegir',
    active: 'Activo',
    show: 'Mostrar',
    hide: 'Ocultar',
    noVehicleUsed: 'Sin vehículo',
    notSpecified: 'No especificado',
    locOffline: 'Ubicación sin conexión',
    locUnknown: 'Ubicación no disponible',
    thisMonthOvertime: 'Horas Extra (Mes)',
    lastVisitedSite: 'Último Turno Extra',
    noSiteYet: 'Sin registros aún',
    waitingRecord: 'Esperando registro',
    workControl: 'Control de Turno',
    normalShort: 'Normal',
    startWorkBtn: 'Iniciar Turno (Entrada)',
    statusLabel: 'Estado:',
    workActiveSaved: 'Turno Activo (Guardado)',
    liveWorkDuration: 'Duración en vivo:',
    clockInTime: 'Hora de entrada:',
    standardClockOut: 'Salida estándar:',
    finishWorkBtn: 'Finalizar Turno (Salida)',
    cancelWorkBtn: 'Cancelar Turno',
    confirmCancelWork: '¿Eliminar turno sin guardar?',
    yesCancel: 'Sí, cancelar',
    clockInOutLabel: 'Entrada - Salida:',
    totalWorkLabel: 'Tiempo total:',
    calcOvertimeLabel: 'Horas extra calculadas:',
    completeRecordBtn: 'Completar Registro',
    driveControl: 'Control de Conducción',
    fetchingLoc: 'Calculando ubicación y KM...',
    vehicleUsedLabel: 'Vehículo utilizado',
    noVehiclesOption: 'Sin vehículos (añade uno en Vehículo)',
    startDriveBtn: 'Iniciar Viaje (Punto A)',
    activeDriver: 'Conductor activo:',
    liveDriveDuration: 'Duración de viaje:',
    startTimeLabel: 'Hora de inicio:',
    pointALabel: 'Punto A:',
    editLocHint: 'Toca para editar ubicación manualmente',
    pointALocTitle: 'Ubicación Punto A (Ciudad / Distrito)',
    locPlaceholderA: 'ej. Madrid / Centro',
    handoverPointLabel: 'Punto de relevo:',
    handoverLocTitle: 'Ubicación de relevo (Ciudad / Distrito)',
    locPlaceholderB: 'ej. Barcelona / Eixample',
    selectOrTypeDriver: 'Elegir o escribir conductor',
    newDriverPlaceholder: 'Nombre del nuevo conductor...',
    switchDriverBtn: 'Cambiar Conductor',
    finishDriveBtn: 'Finalizar (Punto B)',
    cancelDriveBtn: 'Cancelar Viaje',
    confirmCancelDrive: '¿Eliminar viaje sin guardar?',
    lastCompletedDrive: 'Último Viaje Completado',
    netShort: 'neto',
    driversPrefix: 'Conductores',
    driverPrefix: 'Conductor',
    addWorkTitle: 'Añadir Registro de Trabajo',
    shiftShort: 'Turno',
    dateLabel: 'Fecha',
    siteNameLabel: 'Sitio / Lugar visitado',
    sitePlaceholder: 'ej. Polígono Industrial Norte...',
    workHoursTitle: 'Horas de Trabajo',
    automaticBtn: 'Auto',
    manualBtn: 'Manual',
    startWorkShortBtn: 'Iniciar Turno (Entrada)',
    clockInShort: 'Entrada:',
    cancelShort: 'Cancelar',
    finishWorkShortBtn: 'Finalizar Turno (Salida)',
    inShort: 'Entrada:',
    outShort: 'Salida:',
    clockInInput: 'Hora de entrada',
    clockOutInput: 'Hora de salida',
    sundayHolidayLabel: 'Domingo / Festivo (Todo Horas Extra)',
    attachDriveTitle: 'Adjuntar Viaje (Ida / Vuelta)',
    drive1Label: '1er Viaje (Mañana / Ida)',
    drive2Label: '2do Viaje (Tarde / Vuelta)',
    noCompletedDrives: 'No hay viajes completados disponibles.',
    waitingFinishWork: 'Esperando finalizar turno...',
    totalShort: 'Total:',
    overtimeShort: 'Horas Extra:',
    noteLabel: 'Descripción / Nota (Opcional)',
    notePlaceholder: 'ej. Mantenimiento completado',
    saveWorkBtn: 'Calcular y Guardar',
    defaultSiteName: 'Sitio General / Oficina',
    tripMorning: 'Mañana / Ida',
    tripEvening: 'Tarde / Vuelta',
    myVehicles: 'Mis Vehículos',
    vehiclePlaceholder: 'Matrícula / Vehículo (ej. 1234 ABC)',
    noVehiclesMsg: 'Aún no hay vehículos guardados.',
    myDrivers: 'Conductores Guardados',
    driverPlaceholder: 'Nombre completo...',
    noDriversMsg: 'Aún no hay conductores guardados.',
    vehicleHistory: 'Historial de Vehículos',
    filterByVehicleTitle: 'Filtrar por Vehículo',
    allVehiclesOption: 'Todos los Vehículos',
    activeFilterLabel: 'Filtro:',
    selectDateBtn: 'Elegir Fecha',
    viewAllBtn: 'Ver Todo',
    deleteDriveTitle: 'Eliminar viaje',
    noDrivesOnDate: 'No hay registros para estos criterios.',
    dayFilterTitle: 'Selección de Día (Filtro)',
    singleDayBtn: 'Un Día',
    allDaysBtn: 'Todos los Días',
    drive1Short: '1er Viaje',
    drive2Short: '2do Viaje',
    driveDetailShort: 'Detalle Viaje',
    noLogsOnDate: 'No se encontraron registros para este día.',
    modalWorkTitle: 'Detalle de Sitio y Horas Extra',
    modalDriveTitle: 'Detalle del Viaje',
    modalDriveSummaryTitle: 'Resumen del Viaje',
    completedBadge: 'Completado',
    modalVisitedSite: 'Sitio visitado:',
    modalWorkHours: 'Horario:',
    modalOvertime: 'Horas extra:',
    modalVehicle: 'Vehículo:',
    modalNote: 'Descripción / Nota:',
    modalNoNote: 'Sin descripción.',
    modalViewAttachedDrive: 'Ver detalle del viaje adjunto',
    modalNthDriveDetail: 'º Detalle del viaje',
    modalStartEnd: 'Inicio - Fin:',
    modalNetDrive: 'Conducción neta:',
    modalTotalDistance: 'Distancia Total:',
    distanceUnavailable: 'No disponible',
    editKmPlaceholder: 'ej. 123',
    toastKmUpdated: '¡Distancia (KM) actualizada!',
    modalRoute: 'Ruta:',
    modalLegsTitle: 'Desglose por conductor:',
    languageSectionTitle: 'Idioma de la aplicación',
    languageDesc: 'La interfaz y los informes se muestran en el idioma seleccionado.',
    userInfoTitle: 'Información de Usuario',
    phoneStorageBadge: 'Memoria del Teléfono',
    fullNameLabel: 'Nombre Completo (Visible en viajes)',
    fullNamePlaceholder: 'ej. Carlos Pérez',
    driveAppearanceLabel: 'Vista en registros:',
    normalHoursTitle: 'Horario Habitual',
    normalHoursDesc: 'Las horas fuera de este rango se calculan automáticamente como horas extra.',
    shiftStartLabel: 'Inicio',
    shiftEndLabel: 'Fin',
    dailyStandardLabel: 'Duración estándar diaria:',
    overtimePayTitle: 'Tarifa Hora Extra',
    hourlyRateLabel: 'Tarifa por hora extra ({cur})',
    perHourMasked: '*** {cur} / h',
    neonColorTitle: 'Color Neón Personalizado',
    customColorTitle: 'Elegir color',
    reportSectionTitle: 'Generar y Compartir Informe',
    reportPeriodLabel: 'Período:',
    selectMonthBtn: 'Elegir Mes',
    allRecordsBtn: 'Todos',
    whatsappBtn: 'WhatsApp',
    excelBtn: 'Excel (CSV)',
    backupSectionTitle: 'Copia de Seguridad y Restaurar',
    backupDesc: 'Exporta todos tus registros de trabajo, viajes y ajustes en un archivo (.json) o restaura una copia anterior.',
    exportBackupBtn: 'Exportar Copia (.json)',
    restoreBackupBtn: 'Restaurar Copia',
    backupConfirmTitle: 'Copia encontrada. ¿Sobrescribir los datos actuales?',
    backupWorkLabel: 'Registros de trabajo',
    backupDriveLabel: 'Registros de viaje',
    yesRestoreBtn: 'Sí, restaurar',
    toastBackupExported: '¡Archivo de copia (.json) listo!',
    toastBackupRestored: '¡Copia restaurada correctamente!',
    toastBackupInvalid: 'Archivo de copia inválido o dañado.',
    clearSectionTitle: 'Borrar Datos',
    clearSectionDesc: 'Marca los grupos de datos que deseas restablecer:',
    clearWorkLogs: 'Registros de Trabajo',
    clearDriveLogs: 'Historial de Conducción',
    clearCustomSettings: 'Ajustes (Idioma, Nombre, Color, Horarios, Listas)',
    recordsUnit: 'registros',
    clearSelectedBtn: 'Borrar Seleccionados',
    confirmClearWarning: 'Los datos seleccionados se eliminarán permanentemente. ¿Confirmar?',
    yesClearBtn: 'Sí, borrar',
    toastInvalidLoc: 'Por favor ingresa una ciudad válida.',
    toastPointAUpdated: '¡Punto A actualizado!',
    toastHandoverUpdated: '¡Punto de relevo actualizado!',
    toastAddVehicleFirst: 'Añade primero un vehículo en la pestaña Vehículo.',
    toastDriveStarted: 'Viaje iniciado',
    toastDriverChanged: 'Conductor cambiado',
    toastDriveCancelled: 'Viaje cancelado.',
    toastDriveFinished: '¡Viaje completado y guardado!',
    toastDriveDeleted: 'Viaje eliminado.',
    toastNoWorkInPeriod: 'No hay registros en el período seleccionado.',
    toastCopiedOpeningWa: 'Informe copiado, abriendo WhatsApp...',
    toastNoExportInPeriod: 'No hay datos para exportar.',
    toastCsvDownloaded: '¡Informe Excel (CSV) descargado!',
    toastDataCleared: '¡Datos borrados!',
    toastWorkStarted: 'Turno iniciado',
    toastWorkFinished: 'Turno finalizado',
    toastWorkCancelled: 'Turno cancelado.',
    toastFinishWorkFirst: 'Pulsa primero "Finalizar Turno" o ingresa la hora.',
    toastValidHours: 'Ingresa horas válidas.',
    toastWorkSaved: '¡Horas extra y sitio guardados!',
    toastWorkSavedWithDrives: 'viaje(s) guardado(s)!',
    toastLogDeleted: 'Registro eliminado.',
    toastVehicleAdded: '¡Vehículo añadido!',
    toastDriverAdded: '¡Conductor añadido!',
    toastLangChanged: '¡Idioma actualizado!',
    reportHeader: 'INFORME DE HORAS EXTRA',
    reportTotalOvertime: 'Total Horas Extra',
    csvHeaders: ['Fecha', 'Sitio Visitado', 'Inicio - Fin', 'Horas Extra', 'Vehículo', 'Nota'],
    csvTotal: 'TOTAL'
  },
  ru: {
    smartOtTitle: "Умные сверхурочные",
    smartOtDesc: "Если после конца рабочего дня вы ещё на сохранённом рабочем месте или пришли вне обычных часов (или в воскресенье), MESA спросит о сверхурочных или запишет их автоматически.",
    smartOtToggle: "Включить умные сверхурочные",
    smartOtSitesLabel: "Рабочие места",
    smartOtSiteName: "Название места",
    smartOtAddSite: "Добавить текущее место",
    smartOtNoSites: "Мест пока нет. На месте введите название и добавьте местоположение.",
    smartOtNeedAlways: "Доступ к геопозиции должен быть «Всегда».",
    smartOtGrant: "Разрешить",
    smartOtOpenSettings: "Открыть настройки",
    smartOtIosOnly: "Пока эта функция работает только на iPhone.",
    smartOtAsk: "Начать сверхурочные?",
    smartOtAskBody: "Вы пришли на работу вне обычных часов.",
    smartOtStart: "Начать смену",
    smartOtLater: "Не сейчас",
    toastSiteAdded: "Место добавлено",
    toastSiteLocationFailed: "Не удалось определить местоположение. Проверьте доступ.",
    widgetWeekLabel: "Эта неделя",
    widgetDriveLabel: "Км за месяц",
    statusDriveActive: "Поездка активна",
    widgetLiveTitle: "Виджет и Live Activity",
    widgetLiveDesc: "Выберите, что показывать в виджете, на экране блокировки и в Dynamic Island.",
    widgetShowDriveLabel: "Показывать активную поездку в виджете",
    liveActivityLabel: "Live Activity (экран блокировки и Dynamic Island)",
    liveActivityDisabled: "Live Activity выключены. Включите в Настройки > MESA > Live Activity.",
    icloudTitle: "Резервная копия iCloud",
    icloudAuto: "Автоматически сохранять данные в iCloud",
    icloudLast: "Последняя копия",
    icloudNever: "Копий пока нет",
    icloudUnavailable: "iCloud недоступен. Проверьте Настройки > Apple ID > iCloud.",
    icloudBackupNow: "Сохранить сейчас",
    icloudRestore: "Восстановить из iCloud",
    toastIcloudSaved: "Сохранено в iCloud.",
    toastIcloudEmpty: "В iCloud нет копии.",
    toastIcloudError: "Ошибка резервного копирования iCloud.",
    toastNoOpenWork: "Нет открытой смены.",
    remindersTitle: "Напоминания",
    reminderEndLabel: "Спрашивать о сверхурочных после конца дня",
    remindersDesc: "После обычного конца рабочего дня придёт «Всё ещё на работе? Начать сверхурочные?» (только в рабочие дни). Не придёт, если смена уже идёт.",
    endCheckDelayLabel: "Через сколько после конца дня?",
    minutesShort: "мин",
    notifEndCheckTitle: "Сверхурочные?",
    notifEndCheckBody: "Рабочий день закончился. Всё ещё на работе? Нажмите, чтобы начать сверхурочные.",
    overtimeModeLabel: "На рабочем месте",
    modeAsk: "Спрашивать",
    modeAuto: "Записывать автоматически",
    modeAskDesc: "Если после конца дня вы ещё на работе, придёт уведомление. Не придёт, если вы ушли раньше.",
    modeAutoDesc: "Время на работе вне обычных часов автоматически записывается как сверхурочные, когда вы уходите. Запись появится при открытии приложения.",
    autoOvertimeBody: "Сверхурочные записаны: {start} - {end}",
    autoRecordNote: "Записано автоматически (геопозиция)",
    toastAutoOvertimeAdded: "автоматических записей добавлено",
    endCheckPromptBody: "Обычный конец дня ({time}) прошёл. Всё ещё на работе? Начните сверхурочные.",
    startFromBtn: "Начать с {time}",
    startNowBtn: "Начать сейчас",
    toastNotifDenied: "Уведомления выключены. Включите их в Настройки > MESA > Уведомления.",
    pdfBtn: "PDF отчёт",
    pdfEmployee: "Сотрудник",
    pdfApprover: "Утвердил",
    pdfSignature: "Подпись",
    pdfCreatedAt: "Создано",
    pdfPeriod: "Период",
    pdfEstimatedPay: "Оценочная оплата переработки",
    toastPdfReady: "PDF отчёт готов!",
    currencyLabel: 'Валюта',
    appSubtitle: 'Помощник по переработкам и поездкам',
    welcomeUser: 'Добро пожаловать',
    statusDriver: 'Режим водителя',
    statusPassenger: 'Режим пассажира',
    statusWorkActive: 'Смена активна',
    statusReady: 'Готово',
    themeToLight: 'Светлая тема',
    themeToDark: 'Тёмная тема',
    tabHome: 'Главная',
    tabWork: 'Работа',
    tabVehicle: 'Авто',
    tabLog: 'Журнал',
    tabSettings: 'Настройки',
    me: 'Я',
    unitHour: 'ч',
    unitMin: 'мин',
    unitKm: 'км',
    close: 'Закрыть',
    cancel: 'Отмена',
    save: 'Сохранить',
    delete: 'Удалить',
    reset: 'Сброс',
    select: 'Выбрать',
    active: 'Активен',
    show: 'Показать',
    hide: 'Скрыть',
    noVehicleUsed: 'Без автомобиля',
    notSpecified: 'Не указано',
    locOffline: 'Офлайн-локация',
    locUnknown: 'Локация не определена',
    thisMonthOvertime: 'Переработка за месяц',
    lastVisitedSite: 'Последняя смена',
    noSiteYet: 'Записей пока нет',
    waitingRecord: 'Ожидание записи',
    workControl: 'Контроль смены',
    normalShort: 'Норма',
    startWorkBtn: 'Начать смену (Вход)',
    statusLabel: 'Статус:',
    workActiveSaved: 'Смена активна (Сохранено)',
    liveWorkDuration: 'Длительность смены:',
    clockInTime: 'Время начала:',
    standardClockOut: 'Обычный конец:',
    finishWorkBtn: 'Завершить смену (Выход)',
    cancelWorkBtn: 'Отменить смену',
    confirmCancelWork: 'Удалить смену без сохранения?',
    yesCancel: 'Да, отменить',
    clockInOutLabel: 'Начало - Конец:',
    totalWorkLabel: 'Всего отработано:',
    calcOvertimeLabel: 'Переработка:',
    completeRecordBtn: 'Завершить запись',
    driveControl: 'Контроль поездки',
    fetchingLoc: 'Определение локации и КМ...',
    vehicleUsedLabel: 'Автомобиль',
    noVehiclesOption: 'Нет авто (добавьте во вкладке Авто)',
    startDriveBtn: 'Начать поездку (Точка А)',
    activeDriver: 'Активный водитель:',
    liveDriveDuration: 'Время в пути:',
    startTimeLabel: 'Время старта:',
    pointALabel: 'Точка А:',
    editLocHint: 'Нажмите, чтобы изменить вручную',
    pointALocTitle: 'Точка А (Город / Район)',
    locPlaceholderA: 'напр. Москва / Центр',
    handoverPointLabel: 'Точка смены:',
    handoverLocTitle: 'Точка смены (Город / Район)',
    locPlaceholderB: 'напр. Санкт-Петербург',
    selectOrTypeDriver: 'Выберите или введите водителя',
    newDriverPlaceholder: 'Имя нового водителя...',
    switchDriverBtn: 'Сменить водителя',
    finishDriveBtn: 'Завершить (Точка Б)',
    cancelDriveBtn: 'Отменить поездку',
    confirmCancelDrive: 'Удалить поездку без сохранения?',
    lastCompletedDrive: 'Последняя поездка',
    netShort: 'чистыми',
    driversPrefix: 'Водители',
    driverPrefix: 'Водитель',
    addWorkTitle: 'Добавить смену и объект',
    shiftShort: 'Смена',
    dateLabel: 'Дата',
    siteNameLabel: 'Объект / Место работы',
    sitePlaceholder: 'напр. Промзона Север, Офис...',
    workHoursTitle: 'Рабочие часы',
    automaticBtn: 'Авто',
    manualBtn: 'Вручную',
    startWorkShortBtn: 'Начать смену (Вход)',
    clockInShort: 'Начало:',
    cancelShort: 'Отмена',
    finishWorkShortBtn: 'Завершить смену (Выход)',
    inShort: 'Вход:',
    outShort: 'Выход:',
    clockInInput: 'Время начала',
    clockOutInput: 'Время окончания',
    sundayHolidayLabel: 'Воскресенье / Праздник (Всё в переработку)',
    attachDriveTitle: 'Прикрепить поездку (Туда / Обратно)',
    drive1Label: '1-я поездка (Утро / Туда)',
    drive2Label: '2-я поездка (Вечер / Обратно)',
    noCompletedDrives: 'Нет завершённых поездок.',
    waitingFinishWork: 'Ожидание окончания смены...',
    totalShort: 'Всего:',
    overtimeShort: 'Переработка:',
    noteLabel: 'Примечание (Необязательно)',
    notePlaceholder: 'напр. Ремонт завершён',
    saveWorkBtn: 'Рассчитать и сохранить',
    defaultSiteName: 'Общий объект / Офис',
    tripMorning: 'Утро / Туда',
    tripEvening: 'Вечер / Обратно',
    myVehicles: 'Мои автомобили',
    vehiclePlaceholder: 'Номер / Авто (напр. А123ВС)',
    noVehiclesMsg: 'Сохранённых автомобилей нет.',
    myDrivers: 'Сохранённые водители',
    driverPlaceholder: 'Имя и фамилия водителя...',
    noDriversMsg: 'Сохранённых водителей нет.',
    vehicleHistory: 'История поездок',
    filterByVehicleTitle: 'Фильтр по авто',
    allVehiclesOption: 'Все автомобили',
    activeFilterLabel: 'Фильтр:',
    selectDateBtn: 'Выбрать дату',
    viewAllBtn: 'Показать все',
    deleteDriveTitle: 'Удалить поездку',
    noDrivesOnDate: 'Поездок по выбранным параметрам нет.',
    dayFilterTitle: 'Выбор дня (Фильтр)',
    singleDayBtn: 'Один день',
    allDaysBtn: 'Все дни',
    drive1Short: '1-я поездка',
    drive2Short: '2-я поездка',
    driveDetailShort: 'Детали поездки',
    noLogsOnDate: 'Записей за выбранный день не найдено.',
    modalWorkTitle: 'Детали смены и объекта',
    modalDriveTitle: 'Детали поездки',
    modalDriveSummaryTitle: 'Итоги поездки',
    completedBadge: 'Завершено',
    modalVisitedSite: 'Объект:',
    modalWorkHours: 'Часы работы:',
    modalOvertime: 'Переработка:',
    modalVehicle: 'Автомобиль:',
    modalNote: 'Примечание:',
    modalNoNote: 'Примечание отсутствует.',
    modalViewAttachedDrive: 'Посмотреть прикреплённую поездку',
    modalNthDriveDetail: '-я поездка (детали)',
    modalStartEnd: 'Начало - Конец:',
    modalNetDrive: 'Чистое время в пути:',
    modalTotalDistance: 'Общее расстояние:',
    distanceUnavailable: 'Не определено',
    editKmPlaceholder: 'напр. 123',
    toastKmUpdated: 'Расстояние (КМ) обновлено!',
    modalRoute: 'Маршрут:',
    modalLegsTitle: 'Участки и водители:',
    languageSectionTitle: 'Язык приложения',
    languageDesc: 'Интерфейс и отчёты отображаются на выбранном языке.',
    userInfoTitle: 'Данные пользователя',
    phoneStorageBadge: 'Память телефона',
    fullNameLabel: 'Имя и фамилия (Видно в поездках)',
    fullNamePlaceholder: 'напр. Иван Иванов',
    driveAppearanceLabel: 'Отображение в поездках:',
    normalHoursTitle: 'Обычный график работы',
    normalHoursDesc: 'Время вне этого графика автоматически считается переработкой.',
    shiftStartLabel: 'Начало смены',
    shiftEndLabel: 'Конец смены',
    dailyStandardLabel: 'Стандартная длительность:',
    overtimePayTitle: 'Ставка переработки',
    hourlyRateLabel: 'Почасовая ставка переработки ({cur})',
    perHourMasked: '*** {cur} / ч',
    neonColorTitle: 'Неоновый цвет акцента',
    customColorTitle: 'Выбрать свой цвет',
    reportSectionTitle: 'Создать и отправить отчёт',
    reportPeriodLabel: 'Период отчёта:',
    selectMonthBtn: 'Выбрать месяц',
    allRecordsBtn: 'Все записи',
    whatsappBtn: 'WhatsApp',
    excelBtn: 'Excel (CSV)',
    backupSectionTitle: 'Резервная копия и восстановление',
    backupDesc: 'Экспортируйте все смены, поездки и настройки в файл (.json) или восстановите данные из копии.',
    exportBackupBtn: 'Экспорт (.json)',
    restoreBackupBtn: 'Восстановить',
    backupConfirmTitle: 'Копия найдена. Перезаписать текущие данные?',
    backupWorkLabel: 'Записи смен',
    backupDriveLabel: 'Записи поездок',
    yesRestoreBtn: 'Да, восстановить',
    toastBackupExported: 'Файл резервной копии (.json) готов!',
    toastBackupRestored: 'Данные успешно восстановлены!',
    toastBackupInvalid: 'Неверный или повреждённый файл копии.',
    clearSectionTitle: 'Очистить данные',
    clearSectionDesc: 'Отметьте данные для сброса:',
    clearWorkLogs: 'Журнал смен и переработок',
    clearDriveLogs: 'История поездок',
    clearCustomSettings: 'Настройки (Язык, Имя, Цвет, График, Списки)',
    recordsUnit: 'записей',
    clearSelectedBtn: 'Очистить выбранное',
    confirmClearWarning: 'Выбранные данные будут удалены навсегда. Подтвердить?',
    yesClearBtn: 'Да, очистить',
    toastInvalidLoc: 'Введите корректный город / район.',
    toastPointAUpdated: 'Точка А обновлена!',
    toastHandoverUpdated: 'Точка смены обновлена!',
    toastAddVehicleFirst: 'Сначала добавьте авто во вкладке Авто.',
    toastDriveStarted: 'Поездка началась',
    toastDriverChanged: 'Водитель изменён',
    toastDriveCancelled: 'Поездка отменена.',
    toastDriveFinished: 'Поездка завершена и сохранена!',
    toastDriveDeleted: 'Запись о поездке удалена.',
    toastNoWorkInPeriod: 'Записей за выбранный период нет.',
    toastCopiedOpeningWa: 'Отчёт скопирован, открывается WhatsApp...',
    toastNoExportInPeriod: 'Нет данных для экспорта.',
    toastCsvDownloaded: 'Отчёт Excel (CSV) скачан!',
    toastDataCleared: 'Выбранные данные очищены!',
    toastWorkStarted: 'Смена началась',
    toastWorkFinished: 'Смена завершена',
    toastWorkCancelled: 'Активная смена отменена.',
    toastFinishWorkFirst: 'Сначала нажмите «Завершить смену» или введите время вручную.',
    toastValidHours: 'Введите корректное время начала и окончания.',
    toastWorkSaved: 'Смена и объект сохранены!',
    toastWorkSavedWithDrives: 'поездок сохранено!',
    toastLogDeleted: 'Запись удалена.',
    toastVehicleAdded: 'Автомобиль добавлен!',
    toastDriverAdded: 'Водитель добавлен!',
    toastLangChanged: 'Язык приложения обновлён!',
    reportHeader: 'ОТЧЁТ О ПЕРЕРАБОТКАХ',
    reportTotalOvertime: 'Итого переработка',
    csvHeaders: ['Дата', 'Объект', 'Начало - Конец', 'Переработка', 'Автомобиль', 'Примечание'],
    csvTotal: 'ИТОГО'
  }
};

const NEON_PRESETS = [
  { name: 'Kırmızı Neon', hex: '#ff2a5f' },
  { name: 'Siber Mavi', hex: '#00d2ff' },
  { name: 'Zümrüt Neon', hex: '#10b981' },
  { name: 'Mor Neon', hex: '#a855f7' },
  { name: 'Turuncu Neon', hex: '#f97316' }
];

// Para birimleri
const CURRENCIES = [
  { code: 'TRY', symbol: '₺' },
  { code: 'EUR', symbol: '€' },
  { code: 'USD', symbol: '$' },
  { code: 'GBP', symbol: '£' },
  { code: 'CHF', symbol: 'CHF' },
  { code: 'RUB', symbol: '₽' }
];

const LOCALE_BY_LANG = { tr: 'tr-TR', en: 'en-GB', de: 'de-DE', fr: 'fr-FR', es: 'es-ES', ru: 'ru-RU' };

const formatMoney = (amount, currencyCode, lang) => {
  const cur = CURRENCIES.find((c) => c.code === currencyCode) || CURRENCIES[0];
  const num = (Number(amount) || 0).toLocaleString(LOCALE_BY_LANG[lang] || 'tr-TR', {
    maximumFractionDigits: 0
  });
  return `${num} ${cur.symbol}`;
};

const DEFAULT_SETTINGS = {
  language: 'tr',
  userName: '',
  normalStart: '08:30',
  normalEnd: '18:00',
  hourlyRate: 230,
  currency: 'TRY',
  reminderEnd: true,
  endCheckDelay: 30,
  workDays: [1, 2, 3, 4, 5, 6],
  shift2Enabled: false,
  shift2Start: '20:00',
  shift2End: '06:00',
  activeShift: 1,
  overtimeMode: 'ask',
  icloudBackup: true,
  widgetShowDrive: true,
  liveActivity: false,
  smartOvertime: false,
  workSites: [],
  showSalary: false,
  darkMode: true,
  neonColor: '#ff2a5f',
  vehicles: [],
  coDrivers: []
};

// Cihaz konumunu al: telefonda yerel Capacitor eklentisi, tarayıcıda Web API
const GEO_OPTIONS = { enableHighAccuracy: true, timeout: 10000, maximumAge: 30000 };
const getDevicePosition = async () => {
  if (Capacitor.isNativePlatform()) {
    const pos = await Geolocation.getCurrentPosition(GEO_OPTIONS);
    return { latitude: pos.coords.latitude, longitude: pos.coords.longitude };
  }
  if (!navigator.geolocation) throw new Error('geolocation-unavailable');
  return new Promise((resolve, reject) => {
    navigator.geolocation.getCurrentPosition(
      (pos) => resolve({ latitude: pos.coords.latitude, longitude: pos.coords.longitude }),
      reject,
      GEO_OPTIONS
    );
  });
};

const DEFAULT_ACTIVE_WORK = {
  status: 'idle', // 'idle' | 'working' | 'finished'
  date: '',
  startTime: '',
  startTimestamp: null,
  endTime: ''
};

// Çalışma günleri, 2. çalışma saati ve sürüş saati düzenleme metinleri
const EXTRA_T = {
  tr: { workDaysLabel: 'Çalıştığım Günler', workDaysHint: 'Seçmediğin günlerde yapılan çalışmanın tamamı ek mesai sayılır.', dayNames: ['Paz', 'Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt'], shift2Toggle: '2. çalışma saati ekle (vardiya)', shift1Name: '1. Çalışma Saati', shift2Name: '2. Çalışma Saati', shiftPickLabel: 'Hangi çalışma saatindesin?', editTimesBtn: 'Saati Düzenle', toastTimesUpdated: 'Sürüş saatleri güncellendi', toastDriveTooShort: 'Sürüş çok kısa olduğu için kaydedilmedi' },
  en: { workDaysLabel: 'My Working Days', workDaysHint: 'All work on unselected days counts as overtime.', dayNames: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'], shift2Toggle: 'Add 2nd working hours (shift)', shift1Name: '1st Working Hours', shift2Name: '2nd Working Hours', shiftPickLabel: 'Which working hours are you on?', editTimesBtn: 'Edit Times', toastTimesUpdated: 'Drive times updated', toastDriveTooShort: 'Drive was too short and was not saved' },
  de: { workDaysLabel: 'Meine Arbeitstage', workDaysHint: 'Arbeit an nicht gewählten Tagen zählt komplett als Überstunden.', dayNames: ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'], shift2Toggle: '2. Arbeitszeit hinzufügen (Schicht)', shift1Name: '1. Arbeitszeit', shift2Name: '2. Arbeitszeit', shiftPickLabel: 'Welche Arbeitszeit hast du?', editTimesBtn: 'Zeiten bearbeiten', toastTimesUpdated: 'Fahrtzeiten aktualisiert', toastDriveTooShort: 'Fahrt war zu kurz und wurde nicht gespeichert' },
  fr: { workDaysLabel: 'Mes jours travaillés', workDaysHint: 'Tout travail les jours non sélectionnés compte en heures sup.', dayNames: ['Dim', 'Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam'], shift2Toggle: 'Ajouter un 2e horaire (équipe)', shift1Name: '1er horaire', shift2Name: '2e horaire', shiftPickLabel: 'Quel horaire faites-vous ?', editTimesBtn: 'Modifier les heures', toastTimesUpdated: 'Heures du trajet mises à jour', toastDriveTooShort: 'Trajet trop court, non enregistré' },
  es: { workDaysLabel: 'Mis días laborables', workDaysHint: 'Todo el trabajo en días no seleccionados cuenta como horas extra.', dayNames: ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'], shift2Toggle: 'Añadir 2º horario (turno)', shift1Name: '1er horario', shift2Name: '2º horario', shiftPickLabel: '¿En qué horario estás?', editTimesBtn: 'Editar horas', toastTimesUpdated: 'Horas del viaje actualizadas', toastDriveTooShort: 'El viaje fue demasiado corto y no se guardó' },
  ru: { workDaysLabel: 'Мои рабочие дни', workDaysHint: 'Работа в невыбранные дни полностью считается сверхурочной.', dayNames: ['Вс', 'Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб'], shift2Toggle: 'Добавить 2-й график (смена)', shift1Name: '1-й график', shift2Name: '2-й график', shiftPickLabel: 'Какой у вас график?', editTimesBtn: 'Изменить время', toastTimesUpdated: 'Время поездки обновлено', toastDriveTooShort: 'Поездка слишком короткая и не сохранена' }
};

// Çalışılan günler (0 = pazar ... 6 = cumartesi). Seçilmeyen günlerdeki çalışmanın tamamı ek mesaidir.
const DEFAULT_WORK_DAYS = [1, 2, 3, 4, 5, 6];
const isOffDayFor = (dateStr, workDays) => {
  if (!dateStr) return false;
  const [y, m, d] = dateStr.split('-').map(Number);
  if (!y || !m || !d) return false;
  const days = Array.isArray(workDays) ? workDays : DEFAULT_WORK_DAYS;
  return !days.includes(new Date(y, m - 1, d).getDay());
};

// İki GPS koordinatı arası mesafe (Haversine KM)
const calculateHaversineKm = (coords1, coords2) => {
  if (!coords1 || !coords2) return null;
  const { lat: lat1, lon: lon1 } = coords1;
  const { lat: lat2, lon: lon2 } = coords2;
  if (
    typeof lat1 !== 'number' ||
    typeof lon1 !== 'number' ||
    typeof lat2 !== 'number' ||
    typeof lon2 !== 'number'
  ) {
    return null;
  }

  const toRad = (deg) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  const dist = R * c;
  if (dist < 0.05) return 0;
  return Math.round(dist * 10) / 10;
};

// OSRM üzerinden gerçek sürüş yolu KM hesabı (çevrimdışıysa Haversine fallback)
const calculateRouteDistanceKm = async (coords1, coords2) => {
  const straightKm = calculateHaversineKm(coords1, coords2);
  if (straightKm === null) return null;
  if (straightKm === 0) return 0;

  if (navigator.onLine) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3500);
    try {
      const url = `https://router.project-osrm.org/route/v1/driving/${coords1.lon},${coords1.lat};${coords2.lon},${coords2.lat}?overview=false`;
      const res = await fetch(url, { signal: controller.signal });
      if (res.ok) {
        const data = await res.json();
        const meters = data?.routes?.[0]?.distance;
        if (typeof meters === 'number' && meters >= 0) {
          const roadKm = meters / 1000;
          return roadKm >= 10 ? Math.round(roadKm) : Math.round(roadKm * 10) / 10;
        }
      }
    } catch {
      // Haversine yedeğine düş
    } finally {
      clearTimeout(timer);
    }
  }

  return straightKm >= 10 ? Math.round(straightKm) : straightKm;
};

export default function App() {
  // --- TELEFON HAFIZASINDAN YÜKLENEN VERİLER ---
  const [workLogs, setWorkLogs] = useState(() => {
    const saved = readStorage(STORAGE_KEYS.WORK_LOGS, []);
    return Array.isArray(saved) ? saved : [];
  });

  const [driveLogs, setDriveLogs] = useState(() => {
    const saved = readStorage(STORAGE_KEYS.DRIVE_LOGS, []);
    return Array.isArray(saved) ? saved : [];
  });

  const [settings, setSettings] = useState(() => {
    const saved = readStorage(STORAGE_KEYS.SETTINGS, null);
    return saved ? { ...DEFAULT_SETTINGS, ...saved } : DEFAULT_SETTINGS;
  });

  const baseT = {
    ...(TRANSLATIONS[settings.language] || TRANSLATIONS.tr),
    ...(EXTRA_T[settings.language] || EXTRA_T.tr)
  };
  const currencySymbol =
    (CURRENCIES.find((c) => c.code === settings.currency) || CURRENCIES[0]).symbol;
  const t = {
    ...baseT,
    hourlyRateLabel: baseT.hourlyRateLabel.replace('{cur}', currencySymbol),
    perHourMasked: baseT.perHourMasked.replace('{cur}', currencySymbol)
  };

  // Seçili çalışma saati: 1. (normal) veya isteğe bağlı 2. çalışma saati (vardiya)
  const useShift2 = settings.shift2Enabled === true && Number(settings.activeShift) === 2;
  const activeHours = useShift2
    ? { start: settings.shift2Start || '20:00', end: settings.shift2End || '06:00' }
    : { start: settings.normalStart, end: settings.normalEnd };
  const workDays = Array.isArray(settings.workDays) ? settings.workDays : DEFAULT_WORK_DAYS;
  const isOffDay = (dateStr) => isOffDayFor(dateStr, workDays);
  const shiftPicker = (extraClass = '') =>
    settings.shift2Enabled === true ? (
      <div className={`grid grid-cols-2 gap-1.5 ${extraClass}`}>
        {[1, 2].map((n) => {
          const on = (useShift2 ? 2 : 1) === n;
          const hrs = n === 2
            ? `${settings.shift2Start || '20:00'}-${settings.shift2End || '06:00'}`
            : `${settings.normalStart}-${settings.normalEnd}`;
          return (
            <button
              key={n}
              type="button"
              onClick={() => updateSettings({ ...settings, activeShift: n })}
              style={on ? { backgroundColor: neon, borderColor: neon, color: '#fff' } : {}}
              className={`h-10 rounded-xl border text-[11px] font-bold leading-tight transition active:scale-95 ${
                on ? '' : settings.darkMode !== false ? 'border-slate-800 text-slate-300' : 'border-slate-200 text-slate-600'
              }`}
            >
              <span className="block">{n === 1 ? baseT.shift1Name : baseT.shift2Name}</span>
              <span className="block text-[10px] font-semibold opacity-80">{hrs}</span>
            </button>
          );
        })}
      </div>
    ) : null;
  const hoursSettings = {
    ...settings,
    normalStart: activeHours.start,
    normalEnd: activeHours.end,
    workDays
  };

  // Aktif Mesai Oturumu
  const [activeWorkShift, setActiveWorkShift] = useState(() => {
    const saved = readStorage(STORAGE_KEYS.ACTIVE_WORK, null);
    return saved ? { ...DEFAULT_ACTIVE_WORK, ...saved } : DEFAULT_ACTIVE_WORK;
  });
  const [manualTimeMode, setManualTimeMode] = useState(false);
  const [confirmCancelWork, setConfirmCancelWork] = useState(false);

  // Aktif Sürüş Oturumu
  const [driveSession, setDriveSession] = useState(() => {
    const savedSettings = readStorage(STORAGE_KEYS.SETTINGS, DEFAULT_SETTINGS);
    const initialVehicle = savedSettings?.vehicles?.[0] || '';
    const initial = {
      status: 'idle',
      vehicle: initialVehicle,
      initialStartTime: '',
      startTimestamp: null,
      initialPointA: '',
      initialCoordsA: null,
      currentDriver: 'Ben',
      currentLegStart: '',
      currentLegPointA: '',
      currentLegCoordsA: null,
      completedLegs: []
    };
    const saved = readStorage(STORAGE_KEYS.ACTIVE_DRIVE, null);
    if (!saved) return initial;
    return {
      ...initial,
      ...saved,
      status: saved.status === 'driving' ? 'driving' : 'idle'
    };
  });

  // Canlı Kronometre Tick
  const [nowTick, setNowTick] = useState(() => Date.now());

  // --- ARAYÜZ DURUMLARI ---
  const [activeTab, setActiveTab] = useState('home');
  const [toast, setToast] = useState('');
  const [locating, setLocating] = useState(false);
  const [driverSwitchOpen, setDriverSwitchOpen] = useState(false);
  const [confirmCancelDrive, setConfirmCancelDrive] = useState(false);
  const [newDriverInlineInput, setNewDriverInlineInput] = useState('');
  const [editingLocationField, setEditingLocationField] = useState(null);
  const [locationEditInput, setLocationEditInput] = useState('');
  const [detailModal, setDetailModal] = useState(null);
  const [editingKmMode, setEditingKmMode] = useState(false);
  const [kmEditInput, setKmEditInput] = useState('');
  const [timeEdit, setTimeEdit] = useState({ start: '', end: '' });
  const [languageModalOpen, setLanguageModalOpen] = useState(false);

  // İş Bilgisi Formu
  const [workForm, setWorkForm] = useState(() => {
    const savedSettings = { ...DEFAULT_SETTINGS, ...readStorage(STORAGE_KEYS.SETTINGS, {}) };
    const savedShift = { ...DEFAULT_ACTIVE_WORK, ...readStorage(STORAGE_KEYS.ACTIVE_WORK, {}) };
    const isShiftActive = savedShift.status !== 'idle' && Boolean(savedShift.startTime);
    const initialDate =
      isShiftActive && savedShift.date
        ? savedShift.date
        : new Date().toISOString().split('T')[0];

    return {
      date: initialDate,
      site: '',
      startTime: isShiftActive ? savedShift.startTime : savedSettings.normalStart,
      endTime: isShiftActive ? (savedShift.endTime || '') : savedSettings.normalEnd,
      isFullOvertime: isOffDayFor(initialDate, savedSettings.workDays),
      vehicle: savedSettings.vehicles[0] || '',
      note: '',
      attachDrive1: false,
      selectedDriveId1: '',
      attachDrive2: false,
      selectedDriveId2: ''
    };
  });

  // Araç & Log & Ayarlar Filtre ve Açılır Bölümleri
  const [vehiclesSectionOpen, setVehiclesSectionOpen] = useState(false);
  const [driversSectionOpen, setDriversSectionOpen] = useState(false);
  const [vehicleDateFilter, setVehicleDateFilter] = useState(new Date().toISOString().split('T')[0]);
  const [showAllVehicleDates, setShowAllVehicleDates] = useState(false);
  const [vehicleFilterName, setVehicleFilterName] = useState('ALL');
  const [vehicleFilterOpen, setVehicleFilterOpen] = useState(false);
  const [logDateFilter, setLogDateFilter] = useState(new Date().toISOString().split('T')[0]);
  const [showAllLogs, setShowAllLogs] = useState(true);
  const [newVehicleInput, setNewVehicleInput] = useState('');
  const [newCoDriverInput, setNewCoDriverInput] = useState('');

  const [reportSectionOpen, setReportSectionOpen] = useState(false);
  const [attachDriveOpen, setAttachDriveOpen] = useState(false);
  const [backupSectionOpen, setBackupSectionOpen] = useState(false);
  const [pendingBackupData, setPendingBackupData] = useState(null);
  const [clearSectionOpen, setClearSectionOpen] = useState(false);
  const [reportMonth, setReportMonth] = useState(new Date().toISOString().slice(0, 7));
  const [reportAllTime, setReportAllTime] = useState(false);
  const [clearSelection, setClearSelection] = useState({
    workLogs: false,
    driveLogs: false,
    customSettings: false
  });
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);

  const showToast = useCallback((msg) => {
    setToast(msg);
    setTimeout(() => setToast(''), 2800);
  }, []);

  // State değişikliklerini anında telefon hafızasına yaz
  useEffect(() => {
    writeStorage(STORAGE_KEYS.WORK_LOGS, workLogs);
  }, [workLogs]);

  useEffect(() => {
    writeStorage(STORAGE_KEYS.DRIVE_LOGS, driveLogs);
  }, [driveLogs]);

  useEffect(() => {
    writeStorage(STORAGE_KEYS.ACTIVE_WORK, activeWorkShift);
  }, [activeWorkShift]);

  useEffect(() => {
    writeStorage(STORAGE_KEYS.ACTIVE_DRIVE, driveSession);
  }, [driveSession]);

  // Widget / Canlı Etkinlik anahtarları
  const toggleWidgetOption = async (key, next) => {
    if (key === 'liveActivity' && next) {
      const st = await liveActivityStatus();
      if (!st.enabled) {
        showToast(t.liveActivityDisabled);
        return;
      }
    }
    updateSettings({ ...settings, [key]: next });
  };

  const toggleReminder = async (key) => {
    const next = settings[key] === false;
    if (next && Capacitor.isNativePlatform()) {
      const ok = await ensureNotificationPermission();
      if (!ok) {
        showToast(t.toastNotifDenied);
        return;
      }
    }
    updateSettings({ ...settings, [key]: next });
  };

  const updateSettings = (nextSettings) => {
    setSettings(nextSettings);
    writeStorage(STORAGE_KEYS.SETTINGS, nextSettings);
  };

  // --- EKİP MODU ---
  const team = useTeam({ workLogs, driveLogs, settings, updateSettings });
  const [teamOpen, setTeamOpen] = useState(false);

  // Araç listesi 1 veya altına düşerse ya da seçili araç silinirse filtreyi sıfırla
  useEffect(() => {
    if (settings.vehicles.length <= 1) {
      if (vehicleFilterName !== 'ALL') setVehicleFilterName('ALL');
      if (vehicleFilterOpen) setVehicleFilterOpen(false);
    } else if (vehicleFilterName !== 'ALL' && !settings.vehicles.includes(vehicleFilterName)) {
      setVehicleFilterName('ALL');
    }
  }, [settings.vehicles, vehicleFilterName, vehicleFilterOpen]);

  // Canlı Kronometre Interval
  useEffect(() => {
    if (driveSession.status !== 'driving' && activeWorkShift.status !== 'working') return;
    setNowTick(Date.now());
    const timer = setInterval(() => {
      setNowTick(Date.now());
    }, 1000);
    return () => clearInterval(timer);
  }, [driveSession.status, activeWorkShift.status]);

  useEffect(() => {
    if (activeWorkShift.status !== 'idle') return;
    setWorkForm((prev) => ({
      ...prev,
      startTime: activeHours.start,
      endTime: activeHours.end
    }));
  }, [activeHours.start, activeHours.end, activeWorkShift.status]);

  // Seçili tarihe veya sürüş listesine göre 1. ve 2. sürüş varsayılanlarını güncelle
  useEffect(() => {
    if (driveLogs.length === 0) {
      setWorkForm((prev) =>
        prev.selectedDriveId1 || prev.selectedDriveId2
          ? { ...prev, selectedDriveId1: '', selectedDriveId2: '' }
          : prev
      );
      return;
    }

    setWorkForm((prev) => {
      const sameDateDrives = driveLogs.filter((d) => d.date === prev.date);
      if (sameDateDrives.length >= 2) {
        const morningDrive = sameDateDrives[sameDateDrives.length - 1];
        const eveningDrive = sameDateDrives[0];
        return {
          ...prev,
          selectedDriveId1: String(morningDrive.id),
          selectedDriveId2: String(eveningDrive.id)
        };
      }

      if (sameDateDrives.length === 1) {
        const onlyDrive = sameDateDrives[0];
        const fallbackSecond =
          driveLogs.find((d) => String(d.id) !== String(onlyDrive.id)) || onlyDrive;
        return {
          ...prev,
          selectedDriveId1: String(onlyDrive.id),
          selectedDriveId2: String(fallbackSecond.id)
        };
      }

      const stillExists1 = driveLogs.some((d) => String(d.id) === String(prev.selectedDriveId1));
      const stillExists2 = driveLogs.some((d) => String(d.id) === String(prev.selectedDriveId2));
      const default1 = stillExists1 ? prev.selectedDriveId1 : String(driveLogs[0].id);
      const default2 = stillExists2
        ? prev.selectedDriveId2
        : String((driveLogs[1] || driveLogs[0]).id);

      return {
        ...prev,
        selectedDriveId1: default1,
        selectedDriveId2: default2
      };
    });
  }, [workForm.date, driveLogs]);

  // iPhone üst çentik (status bar) rengini temaya göre günceller
  useEffect(() => {
    const bgHex = settings.darkMode ? '#0f121a' : '#ffffff';
    const bodyHex = settings.darkMode ? '#0b0d12' : '#f1f5f9';
    document.body.style.backgroundColor = bodyHex;
    document.documentElement.style.backgroundColor = bgHex;
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) metaTheme.setAttribute('content', bgHex);
  }, [settings.darkMode]);

  // --- KULLANICI İSMİ BİÇİMLENDİRME ---
  const displayDriverName = (name) => {
    if (!name || name === 'Ben') {
      const trimmed = (settings.userName || '').trim();
      return trimmed ? `${trimmed} (${t.me})` : t.me;
    }
    return name;
  };

  // Konum etiketlerini seçili dile göre biçimlendir
  const isUnresolvedLocation = (val) =>
    !val ||
    val === '__OFFLINE__' ||
    val === '__UNKNOWN__' ||
    val === 'Konum Belirlenemedi' ||
    val === 'Çevrimdışı Konum';

  const formatLocationLabel = (val) => {
    if (!val || val === '__UNKNOWN__' || val === 'Konum Belirlenemedi') return t.locUnknown;
    if (val === '__OFFLINE__' || val === 'Çevrimdışı Konum') return t.locOffline;
    return val;
  };

  const formatDistanceKm = (km) => {
    if (typeof km !== 'number' || Number.isNaN(km)) return null;
    const val = km >= 10 ? Math.round(km) : Math.round(km * 10) / 10;
    return `${val} ${t.unitKm}`;
  };

  // --- ZAMAN & HESAPLAMA YARDIMCILARI ---
  const getCurrentTimeStr = () => {
    const now = new Date();
    return `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
  };

  const diffMinutes = (start, end) => {
    if (!start || !end) return 0;
    const [sh, sm] = start.split(':').map(Number);
    const [eh, em] = end.split(':').map(Number);
    let diff = (eh * 60 + em) - (sh * 60 + sm);
    if (diff < 0) diff += 24 * 60;
    return diff;
  };

  const calculateOvertimeMinutes = (
    start,
    end,
    normalStart,
    normalEnd,
    isFullOvertime = false
  ) => {
    const worked = diffMinutes(start, end);
    if (worked <= 0) return 0;
    if (isFullOvertime) return worked;
    if (!normalStart || !normalEnd) return worked;

    const [sh, sm] = start.split(':').map(Number);
    const [eh, em] = end.split(':').map(Number);
    const [nsh, nsm] = normalStart.split(':').map(Number);
    const [neh, nem] = normalEnd.split(':').map(Number);

    const wStart = sh * 60 + sm;
    let wEnd = eh * 60 + em;
    if (wEnd < wStart) wEnd += 24 * 60;

    const nStart = nsh * 60 + nsm;
    let nEnd = neh * 60 + nem;
    if (nEnd <= nStart) nEnd += 24 * 60;

    const overlapRange = (a1, a2, b1, b2) =>
      Math.max(0, Math.min(a2, b2) - Math.max(a1, b1));

    const normalOverlap =
      overlapRange(wStart, wEnd, nStart, nEnd) +
      overlapRange(wStart, wEnd, nStart + 1440, nEnd + 1440);

    return Math.max(0, worked - normalOverlap);
  };

  const formatDuration = (mins) => {
    const h = Math.floor(mins / 60);
    const m = mins % 60;
    if (h === 0) return `${m} ${t.unitMin}`;
    if (m === 0) return `${h} ${t.unitHour}`;
    return `${h} ${t.unitHour} ${m} ${t.unitMin}`;
  };

  const formatLiveChronometer = (ms) => {
    const totalSeconds = Math.max(0, Math.floor(ms / 1000));
    const hrs = Math.floor(totalSeconds / 3600);
    const mins = Math.floor((totalSeconds % 3600) / 60);
    const secs = totalSeconds % 60;
    return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  };

  // --- ŞEHİR / İLÇE FORMATINDA KONUM + KOORDİNAT ÇEKME ---
  const formatCityDistrict = (cityRaw, districtRaw) => {
    const city = (cityRaw || '').replace(/\s*(İli|Province)\s*$/i, '').trim();
    const district = (districtRaw || '').replace(/\s*(İlçesi|District)\s*$/i, '').trim();
    if (city && district && city.toLowerCase() !== district.toLowerCase()) {
      return `${city} / ${district}`;
    }
    return city || district || '';
  };

  const geocodeCityDistrict = async (queryText) => {
    if (!navigator.onLine || !queryText) return null;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 2500);
    try {
      const cleaned = queryText.replace(/\//g, ' ').trim();
      const res = await fetch(
        `https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(cleaned)}`,
        { signal: controller.signal }
      );
      if (res.ok) {
        const arr = await res.json();
        const first = arr?.[0];
        if (first?.lat && first?.lon) {
          return { lat: Number(first.lat), lon: Number(first.lon) };
        }
      }
    } catch {
      // Sessiz geç
    } finally {
      clearTimeout(timer);
    }
    return null;
  };

  const resolveCoordsToCityDistrict = async (lat, lon) => {
    const langCode = settings.language || 'tr';
    try {
      const res = await fetch(
        `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${lat}&longitude=${lon}&localityLanguage=${langCode}`
      );
      if (res.ok) {
        const data = await res.json();
        const formatted = formatCityDistrict(
          data.principalSubdivision,
          data.locality || data.city
        );
        if (formatted) return formatted;
      }
    } catch {
      // Yedek servise geç
    }

    try {
      const res = await fetch(
        `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lon}&accept-language=${langCode}`
      );
      if (res.ok) {
        const data = await res.json();
        const addr = data?.address || {};
        const formatted = formatCityDistrict(
          addr.province || addr.city || addr.state,
          addr.town || addr.county || addr.district || addr.suburb
        );
        if (formatted) return formatted;
      }
    } catch {
      // IP yedeklemeye geç
    }

    return '';
  };

  const resolveIpLocation = async () => {
    if (!navigator.onLine) return '__OFFLINE__';
    const langCode = settings.language || 'tr';
    try {
      const res = await fetch(
        `https://api.bigdatacloud.net/data/reverse-geocode-client?localityLanguage=${langCode}`
      );
      if (res.ok) {
        const data = await res.json();
        const formatted = formatCityDistrict(
          data.principalSubdivision,
          data.locality || data.city
        );
        if (formatted) return formatted;
      }
    } catch {
      // Sessiz geç
    }
    return navigator.onLine ? '__UNKNOWN__' : '__OFFLINE__';
  };

  const fetchCurrentLocationWithCoords = () => {
    return new Promise((resolve) => {
      getDevicePosition()
        .then(async ({ latitude, longitude }) => {
          const coords = { lat: latitude, lon: longitude };
          if (!navigator.onLine) {
            resolve({ label: '__OFFLINE__', coords });
            return;
          }
          const place = await resolveCoordsToCityDistrict(latitude, longitude);
          if (place) {
            resolve({ label: place, coords });
          } else {
            const ipPlace = await resolveIpLocation();
            resolve({ label: ipPlace, coords });
          }
        })
        .catch(async () => {
          if (!navigator.onLine) {
            resolve({ label: '__OFFLINE__', coords: null });
            return;
          }
          const ipPlace = await resolveIpLocation();
          resolve({ label: ipPlace, coords: null });
        });
    });
  };

  // --- AKTİF SÜRÜŞTE KONUMU ELLE DÜZENLEME ---
  const handleOpenLocationEdit = (field) => {
    const rawVal =
      field === 'initial' ? driveSession.initialPointA : driveSession.currentLegPointA;
    setLocationEditInput(isUnresolvedLocation(rawVal) ? '' : rawVal);
    setEditingLocationField(field);
  };

  const handleSaveLocationEdit = async (e) => {
    if (e) e.preventDefault();
    const trimmed = locationEditInput.trim();
    if (!trimmed) {
      showToast(t.toastInvalidLoc);
      return;
    }

    const geocoded = await geocodeCityDistrict(trimmed);

    if (editingLocationField === 'initial') {
      const nextCoords = geocoded || driveSession.initialCoordsA;
      const updatedLegs =
        driveSession.completedLegs.length > 0
          ? driveSession.completedLegs.map((leg, idx) =>
              idx === 0
                ? { ...leg, pointA: trimmed, coordsA: nextCoords || leg.coordsA }
                : leg
            )
          : driveSession.completedLegs;

      setDriveSession({
        ...driveSession,
        initialPointA: trimmed,
        initialCoordsA: nextCoords,
        currentLegPointA:
          driveSession.completedLegs.length === 0 ? trimmed : driveSession.currentLegPointA,
        currentLegCoordsA:
          driveSession.completedLegs.length === 0 ? nextCoords : driveSession.currentLegCoordsA,
        completedLegs: updatedLegs
      });
      showToast(t.toastPointAUpdated);
    } else if (editingLocationField === 'currentLeg') {
      const nextCoords = geocoded || driveSession.currentLegCoordsA;
      const updatedLegs =
        driveSession.completedLegs.length > 0
          ? driveSession.completedLegs.map((leg, idx, arr) =>
              idx === arr.length - 1
                ? { ...leg, pointB: trimmed, coordsB: nextCoords || leg.coordsB }
                : leg
            )
          : driveSession.completedLegs;

      setDriveSession({
        ...driveSession,
        currentLegPointA: trimmed,
        currentLegCoordsA: nextCoords,
        completedLegs: updatedLegs
      });
      showToast(t.toastHandoverUpdated);
    }

    setEditingLocationField(null);
    setLocationEditInput('');
  };

  // --- SÜRÜŞ KONTROLÜ ---
  const handleStartDriving = async () => {
    const selectedVehicle = settings.vehicles.includes(driveSession.vehicle)
      ? driveSession.vehicle
      : (settings.vehicles[0] || '');

    if (settings.vehicles.length === 0 || !selectedVehicle) {
      showToast(t.toastAddVehicleFirst);
      return;
    }

    const nowMs = Date.now();
    const timeNow = getCurrentTimeStr();
    setLocating(true);
    let locResult = { label: '__UNKNOWN__', coords: null };
    try {
      locResult = await fetchCurrentLocationWithCoords();
    } finally {
      setLocating(false);
    }

    setDriveSession({
      status: 'driving',
      vehicle: selectedVehicle,
      initialStartTime: timeNow,
      startTimestamp: nowMs,
      initialPointA: locResult.label,
      initialCoordsA: locResult.coords,
      currentDriver: 'Ben',
      currentLegStart: timeNow,
      currentLegPointA: locResult.label,
      currentLegCoordsA: locResult.coords,
      completedLegs: []
    });
    setNowTick(nowMs);
    setDriverSwitchOpen(false);
    setConfirmCancelDrive(false);
    setEditingLocationField(null);
    showToast(`${t.toastDriveStarted} (${timeNow}) - ${formatLocationLabel(locResult.label)}`);
  };

  const handleSwitchDriver = async (newDriverName) => {
    const trimmed = newDriverName.trim();
    if (!trimmed) return;

    if (trimmed === driveSession.currentDriver) {
      setDriverSwitchOpen(false);
      return;
    }

    const nowMs = Date.now();
    const timeNow = getCurrentTimeStr();
    setLocating(true);
    let locResult = { label: '__UNKNOWN__', coords: null };
    let legKm = null;
    try {
      locResult = await fetchCurrentLocationWithCoords();
      legKm = await calculateRouteDistanceKm(driveSession.currentLegCoordsA, locResult.coords);
    } finally {
      setLocating(false);
    }

    const legNetMins = diffMinutes(driveSession.currentLegStart, timeNow);

    const finishedLeg = {
      driver: driveSession.currentDriver,
      startTime: driveSession.currentLegStart,
      endTime: timeNow,
      pointA: driveSession.currentLegPointA,
      pointB: locResult.label,
      coordsA: driveSession.currentLegCoordsA,
      coordsB: locResult.coords,
      distanceKm: legKm,
      netMinutes: legNetMins
    };

    if (trimmed !== 'Ben' && !settings.coDrivers.includes(trimmed)) {
      updateSettings({
        ...settings,
        coDrivers: [...settings.coDrivers, trimmed]
      });
    }

    setDriveSession({
      ...driveSession,
      status: 'driving',
      currentDriver: trimmed,
      currentLegStart: timeNow,
      currentLegPointA: locResult.label,
      currentLegCoordsA: locResult.coords,
      completedLegs: [...driveSession.completedLegs, finishedLeg]
    });

    setNowTick(nowMs);
    setNewDriverInlineInput('');
    setDriverSwitchOpen(false);
    setEditingLocationField(null);
    showToast(`${t.toastDriverChanged}: ${displayDriverName(trimmed)}`);
  };

  const handleCancelDriving = () => {
    setDriveSession({
      status: 'idle',
      vehicle: driveSession.vehicle || settings.vehicles[0] || '',
      initialStartTime: '',
      startTimestamp: null,
      initialPointA: '',
      initialCoordsA: null,
      currentDriver: 'Ben',
      currentLegStart: '',
      currentLegPointA: '',
      currentLegCoordsA: null,
      completedLegs: []
    });
    setDriverSwitchOpen(false);
    setConfirmCancelDrive(false);
    setEditingLocationField(null);
    showToast(t.toastDriveCancelled);
  };

  const handleFinishDriving = async () => {
    const timeNow = getCurrentTimeStr();
    setLocating(true);
    let locResult = { label: '__UNKNOWN__', coords: null };
    let lastLegKm = null;
    try {
      locResult = await fetchCurrentLocationWithCoords();
      lastLegKm = await calculateRouteDistanceKm(driveSession.currentLegCoordsA, locResult.coords);
    } finally {
      setLocating(false);
    }

    const lastNetMins = diffMinutes(driveSession.currentLegStart, timeNow);

    const lastLeg = {
      driver: driveSession.currentDriver,
      startTime: driveSession.currentLegStart,
      endTime: timeNow,
      pointA: driveSession.currentLegPointA,
      pointB: locResult.label,
      coordsA: driveSession.currentLegCoordsA,
      coordsB: locResult.coords,
      distanceKm: lastLegKm,
      netMinutes: lastNetMins
    };

    const allLegs = [...driveSession.completedLegs, lastLeg];
    const netDriveMinutes = allLegs.reduce((acc, l) => acc + l.netMinutes, 0);

    // Toplam KM hesabı: bacakların KM toplamı, yoksa A-B direkt mesafe
    const legsWithKm = allLegs.filter((l) => typeof l.distanceKm === 'number');
    let totalDistanceKm = null;
    if (legsWithKm.length > 0) {
      const rawSum = legsWithKm.reduce((acc, l) => acc + l.distanceKm, 0);
      totalDistanceKm = rawSum >= 10 ? Math.round(rawSum) : Math.round(rawSum * 10) / 10;
    } else if (driveSession.initialCoordsA && locResult.coords) {
      totalDistanceKm = await calculateRouteDistanceKm(
        driveSession.initialCoordsA,
        locResult.coords
      );
    }

    // Hiç yol yapılmamış (0 dk veya yerinden kıpırdamamış) sürüş kaydedilmez
    const tooShort =
      netDriveMinutes < 1 ||
      (typeof totalDistanceKm === 'number' && totalDistanceKm < 0.1 && netDriveMinutes < 5);

    const newDriveRecord = {
      id: Date.now(),
      date: new Date().toISOString().split('T')[0],
      vehicle: driveSession.vehicle || settings.vehicles[0] || t.notSpecified,
      startTime: driveSession.initialStartTime,
      endTime: timeNow,
      pointA: driveSession.initialPointA,
      pointB: locResult.label,
      coordsA: driveSession.initialCoordsA,
      coordsB: locResult.coords,
      distanceKm: totalDistanceKm,
      netDriveMinutes,
      legs: allLegs
    };

    if (!tooShort) setDriveLogs((prev) => [newDriveRecord, ...prev]);

    setDriveSession({
      status: 'idle',
      vehicle: driveSession.vehicle || settings.vehicles[0] || '',
      initialStartTime: '',
      startTimestamp: null,
      initialPointA: '',
      initialCoordsA: null,
      currentDriver: 'Ben',
      currentLegStart: '',
      currentLegPointA: '',
      currentLegCoordsA: null,
      completedLegs: []
    });
    setDriverSwitchOpen(false);
    setConfirmCancelDrive(false);
    setEditingLocationField(null);
    setEditingKmMode(false);
    setKmEditInput('');
    if (tooShort) {
      showToast(t.toastDriveTooShort);
      return;
    }
    setDetailModal({ type: 'drive', data: newDriveRecord, isSummary: true });
    showToast(t.toastDriveFinished);
  };

  // Sürüş başlangıç / bitiş saatini elle düzelt (başlatmayı unutma vb.)
  const handleSaveDriveTimes = (e) => {
    if (e) e.preventDefault();
    if (!detailModal || detailModal.type !== 'drive') return;
    const { start, end } = timeEdit;
    if (!start || !end) return;
    const targetId = detailModal.data.id;
    const apply = (d) => {
      const legs =
        Array.isArray(d.legs) && d.legs.length
          ? d.legs.map((l, i, arr) => {
              const nl = { ...l };
              const changed =
                (i === 0 && l.startTime !== start) || (i === arr.length - 1 && l.endTime !== end);
              if (i === 0) nl.startTime = start;
              if (i === arr.length - 1) nl.endTime = end;
              if (changed) nl.netMinutes = diffMinutes(nl.startTime, nl.endTime);
              return nl;
            })
          : d.legs;
      const net =
        Array.isArray(legs) && legs.length
          ? legs.reduce((acc, l) => acc + (Number(l.netMinutes) || 0), 0)
          : diffMinutes(start, end);
      return { ...d, startTime: start, endTime: end, legs, netDriveMinutes: net };
    };
    setDriveLogs((prev) => prev.map((d) => (d.id === targetId ? apply(d) : d)));
    setWorkLogs((prev) =>
      prev.map((w) =>
        Array.isArray(w.attachedDrives)
          ? { ...w, attachedDrives: w.attachedDrives.map((ad) => (ad.id === targetId ? apply(ad) : ad)) }
          : w
      )
    );
    setDetailModal((prev) => (prev ? { ...prev, data: apply(prev.data) } : null));
    setEditingKmMode(false);
    showToast(t.toastTimesUpdated);
  };

  const handleSaveManualKm = (e) => {
    if (e) e.preventDefault();
    if (!detailModal || detailModal.type !== 'drive') return;
    const normalized = Number(String(kmEditInput).replace(',', '.'));
    if (Number.isNaN(normalized) || normalized < 0) return;

    const finalKm = normalized >= 10 ? Math.round(normalized) : Math.round(normalized * 10) / 10;
    const targetId = detailModal.data.id;

    setDriveLogs((prev) =>
      prev.map((d) => (d.id === targetId ? { ...d, distanceKm: finalKm } : d))
    );
    setWorkLogs((prev) =>
      prev.map((w) =>
        Array.isArray(w.attachedDrives)
          ? {
              ...w,
              attachedDrives: w.attachedDrives.map((ad) =>
                ad.id === targetId ? { ...ad, distanceKm: finalKm } : ad
              )
            }
          : w
      )
    );
    setDetailModal((prev) =>
      prev ? { ...prev, data: { ...prev.data, distanceKm: finalKm } } : null
    );
    setEditingKmMode(false);
    showToast(t.toastKmUpdated);
  };

  const handleDeleteDriveLog = (id, e) => {
    if (e) e.stopPropagation();
    setDriveLogs((prev) => prev.filter((item) => item.id !== id));
    showToast(t.toastDriveDeleted);
  };

  const getLiveDriveElapsedMs = () => {
    if (driveSession.status !== 'driving') return 0;

    let startMs = driveSession.startTimestamp;
    if (!startMs && driveSession.initialStartTime) {
      const [sh, sm] = driveSession.initialStartTime.split(':').map(Number);
      const d = new Date();
      d.setHours(sh, sm, 0, 0);
      startMs = d.getTime() > nowTick ? d.getTime() - 24 * 3600 * 1000 : d.getTime();
    }
    if (!startMs) return 0;

    return Math.max(0, nowTick - startMs);
  };

  const getLiveWorkElapsedMs = () => {
    if (activeWorkShift.status !== 'working') return 0;

    let startMs = activeWorkShift.startTimestamp;
    if (!startMs && activeWorkShift.startTime) {
      const [sh, sm] = activeWorkShift.startTime.split(':').map(Number);
      const d = new Date();
      d.setHours(sh, sm, 0, 0);
      startMs = d.getTime() > nowTick ? d.getTime() - 24 * 3600 * 1000 : d.getTime();
    }
    if (!startMs) return 0;

    return Math.max(0, nowTick - startMs);
  };

  const liveDriveElapsedMs = getLiveDriveElapsedMs();
  const liveWorkElapsedMs = getLiveWorkElapsedMs();

  // --- RAPOR OLUŞTURMA ---
  const getFilteredWorkReport = () => {
    return reportAllTime
      ? visibleWorkLogs
      : visibleWorkLogs.filter((w) => w.date.startsWith(reportMonth));
  };

  const handleShareWhatsApp = async () => {
    const filteredWork = getFilteredWorkReport();
    if (filteredWork.length === 0) {
      showToast(t.toastNoWorkInPeriod);
      return;
    }

    const totalOt = filteredWork.reduce((a, b) => a + b.overtimeMinutes, 0);
    const periodLabel = reportAllTime ? t.allRecordsBtn : reportMonth;

    const lines = [`📋 *${t.reportHeader} (${periodLabel})*`, ''];

    filteredWork.forEach((w) => {
      lines.push(
        `• *${t.dateLabel}:* ${w.date}`,
        `  *${t.overtimeShort}* ${formatDuration(w.overtimeMinutes)}`,
        `  *${t.modalVisitedSite}* ${w.site}`,
        `  *${t.modalNote}* ${w.note || '-'}`,
        ''
      );
    });

    lines.push(`⏱️ *${t.reportTotalOvertime}:* ${formatDuration(totalOt)}`);
    const reportText = lines.join('\n');

    try {
      await navigator.clipboard.writeText(reportText);
    } catch {
      // Sessiz geç
    }

    showToast(t.toastCopiedOpeningWa);
    window.open(`https://wa.me/?text=${encodeURIComponent(reportText)}`, '_blank');
  };

  // Dosyayı telefonda paylaşım menüsüyle, tarayıcıda indirme olarak sunar
  const shareGeneratedFile = async ({ fileName, base64, mime }) => {
    if (Capacitor.isNativePlatform()) {
      const result = await Filesystem.writeFile({
        path: fileName,
        data: base64,
        directory: Directory.Cache
      });
      await Share.share({ title: fileName, files: [result.uri], dialogTitle: fileName });
      return;
    }
    const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
    const blob = new Blob([bytes], { type: mime });
    if (typeof File !== 'undefined' && navigator.canShare) {
      const file = new File([blob], fileName, { type: mime });
      if (navigator.canShare({ files: [file] })) {
        await navigator.share({ title: fileName, files: [file] });
        return;
      }
    }
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const [pdfBusy, setPdfBusy] = useState(false);

  const handleExportPdf = async () => {
    const filteredWork = getFilteredWorkReport();
    if (filteredWork.length === 0) {
      showToast(t.toastNoExportInPeriod);
      return;
    }
    if (pdfBusy) return;
    setPdfBusy(true);
    try {
      const totalOt = filteredWork.reduce((a, b) => a + b.overtimeMinutes, 0);
      const rows = filteredWork.map((w) => [
        w.date,
        w.site,
        `${w.startTime} - ${w.endTime}`,
        formatDuration(w.overtimeMinutes),
        w.vehicle || t.noVehicleUsed,
        w.note || '-'
      ]);
      const payText = settings.showSalary
        ? formatMoney((totalOt / 60) * settings.hourlyRate, settings.currency, settings.language)
        : '';
      const base64 = await buildWorkReportPdf({
        t,
        rows,
        totalText: formatDuration(totalOt),
        periodLabel: reportAllTime ? t.allRecordsBtn : reportMonth,
        userName: settings.userName,
        payText,
        accentHex: neon,
        locale: LOCALE_BY_LANG[settings.language] || 'tr-TR'
      });
      const fileName = `mesa-rapor-${reportAllTime ? 'tum' : reportMonth}.pdf`;
      await shareGeneratedFile({ fileName, base64, mime: 'application/pdf' });
      showToast(t.toastPdfReady);
    } catch (err) {
      const msg = String(err?.message || '').toLowerCase();
      if (!(err?.name === 'AbortError' || msg.includes('cancel') || msg.includes('dismiss'))) {
        console.error(err);
      }
    } finally {
      setPdfBusy(false);
    }
  };

  const handleExportExcelCSV = async () => {
    const filteredWork = getFilteredWorkReport();
    if (filteredWork.length === 0) {
      showToast(t.toastNoExportInPeriod);
      return;
    }

    const totalOt = filteredWork.reduce((a, b) => a + b.overtimeMinutes, 0);
    const rows = [t.csvHeaders];

    filteredWork.forEach((w) => {
      rows.push([
        w.date,
        w.site,
        `${w.startTime} - ${w.endTime}`,
        formatDuration(w.overtimeMinutes),
        w.vehicle || t.noVehicleUsed,
        w.note || '-'
      ]);
    });

    rows.push([t.csvTotal, '', '', formatDuration(totalOt), '', '']);

    const csvContent =
      '\uFEFF' +
      rows
        .map((r) => r.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(';'))
        .join('\n');

    const fileName = `mesa-report-${reportAllTime ? 'all' : reportMonth}.csv`;

    if (Capacitor.isNativePlatform()) {
      try {
        const result = await Filesystem.writeFile({
          path: fileName,
          data: csvContent,
          directory: Directory.Cache,
          encoding: Encoding.UTF8
        });

        await Share.share({
          title: fileName,
          files: [result.uri],
          dialogTitle: fileName
        });

        showToast(t.toastCsvDownloaded);
        return;
      } catch (err) {
        const msg = String(err?.message || '').toLowerCase();
        if (msg.includes('cancel') || msg.includes('dismiss')) {
          return;
        }
      }
    }

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });

    if (typeof File !== 'undefined' && navigator.canShare) {
      try {
        const file = new File([blob], fileName, { type: 'text/csv;charset=utf-8;' });
        if (navigator.canShare({ files: [file] })) {
          await navigator.share({
            title: fileName,
            files: [file]
          });
          showToast(t.toastCsvDownloaded);
          return;
        }
      } catch (err) {
        if (err?.name === 'AbortError') return;
      }
    }

    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    showToast(t.toastCsvDownloaded);
  };

  // --- JSON YEDEKLEME & GERİ YÜKLEME ---
  const handleExportBackupJSON = async () => {
    const payload = {
      app: 'MESA',
      version: 1,
      exportedAt: new Date().toISOString(),
      workLogs,
      driveLogs,
      settings
    };

    const jsonContent = JSON.stringify(payload, null, 2);
    const todayStr = new Date().toISOString().split('T')[0];
    const fileName = `mesa-backup-${todayStr}.json`;

    if (Capacitor.isNativePlatform()) {
      try {
        const result = await Filesystem.writeFile({
          path: fileName,
          data: jsonContent,
          directory: Directory.Cache,
          encoding: Encoding.UTF8
        });

        await Share.share({
          title: fileName,
          files: [result.uri],
          dialogTitle: fileName
        });

        showToast(t.toastBackupExported);
        return;
      } catch (err) {
        const msg = String(err?.message || '').toLowerCase();
        if (msg.includes('cancel') || msg.includes('dismiss')) {
          return;
        }
      }
    }

    const blob = new Blob([jsonContent], { type: 'application/json;charset=utf-8;' });

    if (typeof File !== 'undefined' && navigator.canShare) {
      try {
        const file = new File([blob], fileName, { type: 'application/json;charset=utf-8;' });
        if (navigator.canShare({ files: [file] })) {
          await navigator.share({
            title: fileName,
            files: [file]
          });
          showToast(t.toastBackupExported);
          return;
        }
      } catch (err) {
        if (err?.name === 'AbortError') return;
      }
    }

    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    showToast(t.toastBackupExported);
  };

  const handleSelectBackupFile = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      if (!preparePendingBackup(parsed)) showToast(t.toastBackupInvalid);
    } catch {
      showToast(t.toastBackupInvalid);
    }
  };

  // Yedek dosyasını doğrulayıp onay ekranına hazırlar
  const preparePendingBackup = (parsed) => {
    const hasWork = Array.isArray(parsed?.workLogs);
    const hasDrive = Array.isArray(parsed?.driveLogs);
    const hasSettings = parsed?.settings && typeof parsed.settings === 'object';

    if (!parsed || typeof parsed !== 'object' || (!hasWork && !hasDrive && !hasSettings)) {
      return false;
    }

    setPendingBackupData({
      workLogs: hasWork ? parsed.workLogs : workLogs,
      driveLogs: hasDrive ? parsed.driveLogs : driveLogs,
      settings: hasSettings ? { ...DEFAULT_SETTINGS, ...parsed.settings } : settings,
      exportedAt: typeof parsed.exportedAt === 'string' ? parsed.exportedAt.split('T')[0] : ''
    });
    return true;
  };

  // Geçmiş sınırsız (tüm kayıtlar görünür)
  const visibleWorkLogs = workLogs;
  const visibleDriveLogs = driveLogs;

  // --- iCLOUD YEDEKLEME ---
  const [cloudInfo, setCloudInfo] = useState({ available: false, savedAt: null, checked: false });
  const cloudSupported = isCloudBackupSupported();

  const buildBackupPayload = () => ({
    app: 'MESA',
    version: 1,
    exportedAt: new Date().toISOString(),
    workLogs,
    driveLogs,
    settings
  });

  useEffect(() => {
    if (!cloudSupported) return;
    cloudStatus().then((st) =>
      setCloudInfo({ available: !!st.available, savedAt: st.savedAt || null, checked: true })
    );
  }, [cloudSupported]);

  // Veriler değiştikten 15 sn sonra otomatik iCloud yedeği
  useEffect(() => {
    if (!cloudSupported || settings.icloudBackup === false || !cloudInfo.available) return;
    const timer = setTimeout(() => {
      cloudSave(buildBackupPayload())
        .then((res) => setCloudInfo((prev) => ({ ...prev, savedAt: res?.savedAt || Date.now() })))
        .catch(() => {});
    }, 15000);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [workLogs, driveLogs, settings, cloudInfo.available, cloudSupported]);

  const handleCloudBackupNow = async () => {
    try {
      const res = await cloudSave(buildBackupPayload());
      setCloudInfo((prev) => ({ ...prev, savedAt: res?.savedAt || Date.now() }));
      showToast(t.toastIcloudSaved);
    } catch {
      showToast(t.toastIcloudError);
    }
  };

  const handleCloudRestore = async () => {
    try {
      const res = await cloudLoad();
      if (!res) {
        showToast(t.toastIcloudEmpty);
        return;
      }
      if (!preparePendingBackup(res.payload)) showToast(t.toastBackupInvalid);
    } catch {
      showToast(t.toastIcloudError);
    }
  };

  const handleConfirmRestoreBackup = () => {
    if (!pendingBackupData) return;

    const nextSettings = {
      ...DEFAULT_SETTINGS,
      ...pendingBackupData.settings,
      vehicles: Array.isArray(pendingBackupData.settings?.vehicles)
        ? pendingBackupData.settings.vehicles
        : [],
      coDrivers: Array.isArray(pendingBackupData.settings?.coDrivers)
        ? pendingBackupData.settings.coDrivers
        : []
    };

    setWorkLogs(pendingBackupData.workLogs);
    setDriveLogs(pendingBackupData.driveLogs);
    updateSettings(nextSettings);

    if (activeWorkShift.status === 'idle') {
      setWorkForm((prev) => ({
        ...prev,
        startTime: nextSettings.normalStart,
        endTime: nextSettings.normalEnd,
        vehicle: nextSettings.vehicles.includes(prev.vehicle)
          ? prev.vehicle
          : (nextSettings.vehicles[0] || '')
      }));
    }

    if (driveSession.status === 'idle') {
      setDriveSession((prev) => ({
        ...prev,
        vehicle: nextSettings.vehicles.includes(prev.vehicle)
          ? prev.vehicle
          : (nextSettings.vehicles[0] || '')
      }));
    }

    const nextT = TRANSLATIONS[nextSettings.language] || TRANSLATIONS.tr;
    setPendingBackupData(null);
    setBackupSectionOpen(false);
    showToast(nextT.toastBackupRestored);
  };

  // --- VERİ TEMİZLEME ---
  const handleExecuteClearData = () => {
    if (clearSelection.workLogs) {
      setWorkLogs([]);
      setActiveWorkShift(DEFAULT_ACTIVE_WORK);
      setWorkForm((prev) => ({
        ...prev,
        startTime: activeHours.start,
        endTime: activeHours.end
      }));
    }
    if (clearSelection.driveLogs) {
      setDriveLogs([]);
      setDriveSession({
        status: 'idle',
        vehicle: settings.vehicles[0] || '',
        initialStartTime: '',
        startTimestamp: null,
        initialPointA: '',
        initialCoordsA: null,
        currentDriver: 'Ben',
        currentLegStart: '',
        currentLegPointA: '',
        currentLegCoordsA: null,
        completedLegs: []
      });
    }
    if (clearSelection.customSettings) {
      updateSettings({ ...DEFAULT_SETTINGS });
      setDriveSession((prev) => ({ ...prev, vehicle: '' }));
      setVehicleFilterName('ALL');
    }

    setClearSelection({ workLogs: false, driveLogs: false, customSettings: false });
    setConfirmClearOpen(false);
    setClearSectionOpen(false);
    setPendingBackupData(null);
    showToast(t.toastDataCleared);
  };

  // --- OTOMATİK MESAİ BAŞLAT / BİTİR / İPTAL ET ---
  const normalShiftMinutes = diffMinutes(activeHours.start, activeHours.end);
  const formWorkedMinutes = diffMinutes(workForm.startTime, workForm.endTime);
  const formOvertimeMinutes = calculateOvertimeMinutes(
    workForm.startTime,
    workForm.endTime,
    activeHours.start,
    activeHours.end,
    isOffDay(workForm.date)
  );

  const handleStartWorkShift = (startMs) => {
    const nowMs = Date.now();
    const fromMs = typeof startMs === 'number' && startMs < nowMs ? startMs : nowMs;
    const fromDate = new Date(fromMs);
    const timeNow = `${String(fromDate.getHours()).padStart(2, '0')}:${String(fromDate.getMinutes()).padStart(2, '0')}`;
    const todayStr = fromDate.toISOString().split('T')[0];

    setConfirmCancelWork(false);
    setActiveWorkShift({
      status: 'working',
      date: todayStr,
      startTime: timeNow,
      startTimestamp: fromMs,
      endTime: ''
    });
    setNowTick(nowMs);
    setWorkForm((prev) => ({
      ...prev,
      date: todayStr,
      isFullOvertime: isOffDay(todayStr),
      startTime: timeNow,
      endTime: ''
    }));
    showToast(`${t.toastWorkStarted} (${timeNow})`);
  };

  const handleFinishWorkShift = () => {
    const timeNow = getCurrentTimeStr();
    const startT = activeWorkShift.startTime || workForm.startTime;
    const shiftDate = activeWorkShift.date || workForm.date;
    const otMins = calculateOvertimeMinutes(
      startT,
      timeNow,
      activeHours.start,
      activeHours.end,
      isOffDay(shiftDate)
    );

    setConfirmCancelWork(false);
    setActiveWorkShift((prev) => ({
      ...prev,
      status: 'finished',
      startTime: startT,
      endTime: timeNow
    }));
    setWorkForm((prev) => ({
      ...prev,
      startTime: startT,
      endTime: timeNow
    }));
    showToast(`${t.toastWorkFinished} (${timeNow}) • +${formatDuration(otMins)}`);
  };

  const handleCancelWorkShift = () => {
    setActiveWorkShift(DEFAULT_ACTIVE_WORK);
    setConfirmCancelWork(false);
    setWorkForm((prev) => ({
      ...prev,
      startTime: activeHours.start,
      endTime: activeHours.end
    }));
    showToast(t.toastWorkCancelled);
  };

  const sortedDrivesForSelect = [...driveLogs].sort((a, b) => {
    const aMatch = a.date === workForm.date ? 1 : 0;
    const bMatch = b.date === workForm.date ? 1 : 0;
    if (aMatch !== bMatch) return bMatch - aMatch;
    return 0;
  });

  const selectedDrive1ToAttach =
    driveLogs.find((d) => String(d.id) === String(workForm.selectedDriveId1)) ||
    sortedDrivesForSelect[0] ||
    null;

  const selectedDrive2ToAttach =
    driveLogs.find((d) => String(d.id) === String(workForm.selectedDriveId2)) ||
    sortedDrivesForSelect[1] ||
    sortedDrivesForSelect[0] ||
    null;

  const attachDriveSectionOpen = attachDriveOpen || workForm.attachDrive1 || workForm.attachDrive2;

  const handleSaveWorkLog = (e) => {
    e.preventDefault();

    if (!workForm.startTime || !workForm.endTime) {
      showToast(t.toastFinishWorkFirst);
      return;
    }

    if (formWorkedMinutes <= 0) {
      showToast(t.toastValidHours);
      return;
    }

    const attachedList = [];
    if (workForm.attachDrive1 && selectedDrive1ToAttach) {
      attachedList.push({ ...selectedDrive1ToAttach, tripType: 'morning' });
    }
    if (workForm.attachDrive2 && selectedDrive2ToAttach) {
      attachedList.push({ ...selectedDrive2ToAttach, tripType: 'evening' });
    }

    const newWorkRecord = {
      id: Date.now(),
      date: workForm.date,
      site: workForm.site.trim() || t.defaultSiteName,
      startTime: workForm.startTime,
      endTime: workForm.endTime,
      normalMinutes: isOffDay(workForm.date) ? 0 : normalShiftMinutes,
      overtimeMinutes: formOvertimeMinutes,
      shift: useShift2 ? 2 : 1,
      vehicle: workForm.vehicle || '',
      note: workForm.note.trim(),
      attachedDrives: attachedList
    };

    setWorkLogs((prev) => [newWorkRecord, ...prev]);
    setActiveWorkShift(DEFAULT_ACTIVE_WORK);
    setConfirmCancelWork(false);
    setWorkForm((prev) => ({
      ...prev,
      site: '',
      isFullOvertime: isOffDay(prev.date),
      startTime: activeHours.start,
      endTime: activeHours.end,
      note: '',
      attachDrive1: false,
      attachDrive2: false
    }));

    showToast(
      attachedList.length > 0
        ? `${attachedList.length} ${t.toastWorkSavedWithDrives}`
        : t.toastWorkSaved
    );
  };

  const handleDeleteWorkLog = (id) => {
    setWorkLogs((prev) => prev.filter((item) => item.id !== id));
    showToast(t.toastLogDeleted);
  };

  // --- ÖZET VERİLERİ ---
  const currentMonthKey = new Date().toISOString().slice(0, 7);
  const totalOvertimeMonth = workLogs
    .filter((item) => item.date.startsWith(currentMonthKey))
    .reduce((acc, item) => acc + item.overtimeMinutes, 0);
  const lastWorkLog = workLogs.length > 0 ? workLogs[0] : null;
  const estimatedOvertimePay = (totalOvertimeMonth / 60) * settings.hourlyRate;

  // --- ANDROID GERİ TUŞU ---
  // Açık pencereyi kapatır, değilse ana sayfaya döner, ana sayfadaysa uygulamadan çıkar
  const backStateRef = useRef({});
  useEffect(() => {
    backStateRef.current = { detailModal, languageModalOpen, activeTab };
  });
  useEffect(() => {
    if (Capacitor.getPlatform() !== 'android') return;
    const handle = CapApp.addListener('backButton', () => {
      const st = backStateRef.current;
      if (st.detailModal) {
        setDetailModal(null);
      } else if (st.languageModalOpen) {
        setLanguageModalOpen(false);
      } else if (st.activeTab !== 'home') {
        setActiveTab('home');
      } else {
        CapApp.exitApp();
      }
    });
    return () => {
      handle.then((h) => h.remove()).catch(() => {});
    };
  }, []);

  // --- SİMGE KISAYOLLARI & SİRİ ---
  // Kısayoldan gelen işlem, o anki güncel durumla çalışsın diye ref üzerinden çağrılır
  const quickActionRef = useRef(null);
  useEffect(() => {
    quickActionRef.current = (action) => {
      if (action === 'startWork') {
        setActiveTab('home');
        if (activeWorkShift.status === 'working') {
          showToast(t.statusWorkActive);
        } else {
          handleStartWorkShift();
        }
      } else if (action === 'finishWork') {
        setActiveTab('home');
        if (activeWorkShift.status === 'working') {
          handleFinishWorkShift();
        } else {
          showToast(t.toastNoOpenWork);
        }
      } else if (action === 'startDrive') {
        setActiveTab('home');
        if (driveSession.status !== 'driving') handleStartDriving();
      } else if (action.startsWith('askOvertime:')) {
        const ask = parseAskOvertime(action);
        if (ask && activeWorkShift.status !== 'working') {
          setActiveTab('home');
          setOvertimePrompt({ site: ask.site, since: ask.ts });
        }
      }
    };
  });

  useEffect(() => {
    const check = async () => {
      if (document.visibilityState !== 'visible') return;
      const action = await takePendingAction();
      if (action && quickActionRef.current) quickActionRef.current(action);
    };
    check();
    document.addEventListener('visibilitychange', check);
    // Uygulama açıkken iş yerine girilirse soru hemen gösterilir
    const removeGeofence = onGeofenceEvent('askOvertime', check);
    return () => {
      document.removeEventListener('visibilitychange', check);
      removeGeofence();
    };
  }, []);

  // --- AKILLI EK MESAİ ---
  const [overtimePrompt, setOvertimePrompt] = useState(null);
  const [siteNameInput, setSiteNameInput] = useState('');
  const [siteBusy, setSiteBusy] = useState(false);
  const [geoAuth, setGeoAuth] = useState('unknown');
  const geofenceSupported = isGeofenceSupported();
  const workSites = Array.isArray(settings.workSites) ? settings.workSites : [];
  const smartOvertimeOn = settings.smartOvertime === true;

  useEffect(() => {
    if (!geofenceSupported) return undefined;
    const refresh = () => {
      if (document.visibilityState === 'visible') geofenceStatus().then(setGeoAuth);
    };
    refresh();
    document.addEventListener('visibilitychange', refresh);
    const removeAuth = onGeofenceEvent('authorizationChanged', (e) => setGeoAuth(e?.status || 'unknown'));
    return () => {
      document.removeEventListener('visibilitychange', refresh);
      removeAuth();
    };
  }, [geofenceSupported]);

  useEffect(() => {
    configureGeofence({
      enabled: smartOvertimeOn && workSites.length > 0,
      working: activeWorkShift.status === 'working',
      normalStart: activeHours.start,
      normalEnd: activeHours.end,
      title: 'MESA',
      body: t.smartOtAsk,
      mode: settings.overtimeMode === 'auto' ? 'auto' : 'ask',
      endCheck: settings.reminderEnd !== false,
      endCheckDelay: Number(settings.endCheckDelay ?? 30),
      endCheckBody: t.notifEndCheckBody,
      autoBody: t.autoOvertimeBody,
      sites: workSites.map((w) => ({
        id: String(w.id),
        name: w.name || '',
        lat: Number(w.lat),
        lng: Number(w.lng),
        radius: Number(w.radius) || 200
      }))
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    smartOvertimeOn,
    workSites,
    activeWorkShift.status,
    activeHours.start,
    activeHours.end,
    workDays.join(','),
    settings.language,
    settings.overtimeMode,
    settings.reminderEnd,
    settings.endCheckDelay,
    geoAuth
  ]);

  // Konum kullanılıyorsa çıkış sonrası soruyu iOS tarafı yönetir
  const locationManagedReminder =
    geofenceSupported && smartOvertimeOn && workSites.length > 0 && geoAuth === 'always';

  // Hatırlatma bildirimlerini ayarlara ve aktif mesaiye göre güncel tut
  useEffect(() => {
    syncReminders({ settings: hoursSettings, activeWorkShift, t, locationManaged: locationManagedReminder });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    settings.reminderEnd,
    settings.endCheckDelay,
    activeHours.start,
    activeHours.end,
    workDays.join(','),
    settings.language,
    activeWorkShift.status,
    locationManagedReminder
  ]);

  // Normal çıkış saatinin bugünkü zaman damgası
  const normalEndTodayMs = () => {
    const [h, m] = String(activeHours.end || '').split(':').map(Number);
    const d = new Date();
    d.setHours(h || 0, m || 0, 0, 0);
    return d.getTime();
  };

  const PROMPT_DISMISS_KEY = 'mt_overtime_prompt_day';
  const todayKey = () => new Date().toDateString();
  const markPromptHandledToday = () => {
    try {
      localStorage.setItem(PROMPT_DISMISS_KEY, todayKey());
    } catch {
      // önemsiz
    }
  };
  const promptHandledToday = () => {
    try {
      return localStorage.getItem(PROMPT_DISMISS_KEY) === todayKey();
    } catch {
      return false;
    }
  };

  // Uygulama açılınca: otomatik kayıtları ekle, iş yerindeyse ve çıkış saati geçtiyse sor
  const overtimeCheckRef = useRef(null);
  useEffect(() => {
    overtimeCheckRef.current = async () => {
      const records = await takeAutoOvertimeRecords();
      if (records.length) {
        const newLogs = records
          .filter((r) => r && r.date && r.startTime && r.endTime)
          .map((r, i) => ({
            id: Date.now() + i,
            date: r.date,
            site: r.site || t.defaultSiteName,
            startTime: r.startTime,
            endTime: r.endTime,
            normalMinutes: normalShiftMinutes,
            overtimeMinutes: calculateOvertimeMinutes(
              r.startTime,
              r.endTime,
              activeHours.start,
              activeHours.end,
              isOffDay(r.date)
            ),
            vehicle: '',
            note: t.autoRecordNote,
            attachedDrives: []
          }));
        if (newLogs.length) {
          setWorkLogs((prev) => [...newLogs, ...prev]);
          showToast(`${newLogs.length} ${t.toastAutoOvertimeAdded}`);
        }
      }

      if (
        !locationManagedReminder ||
        settings.overtimeMode === 'auto' ||
        settings.reminderEnd === false ||
        activeWorkShift.status === 'working' ||
        promptHandledToday()
      ) {
        return;
      }
      const checkAt = endCheckTime(hoursSettings);
      if (!checkAt || Date.now() < checkAt.getTime() || !workDays.includes(new Date().getDay())) return;
      const state = await getGeofenceState();
      if (!state?.inside) return;
      setActiveTab('home');
      setOvertimePrompt({ site: state.site || '', since: normalEndTodayMs(), afterEnd: true });
    };
  });

  // Konum izni/ayarları yüklendikten sonra da bir kez kontrol et
  useEffect(() => {
    if (locationManagedReminder && overtimeCheckRef.current) overtimeCheckRef.current();
  }, [locationManagedReminder]);

  useEffect(() => {
    const run = () => {
      if (document.visibilityState === 'visible' && overtimeCheckRef.current) overtimeCheckRef.current();
    };
    run();
    document.addEventListener('visibilitychange', run);
    // Konumsuz hatırlatma bildirimine dokununca
    const removeTap = onReminderTapped(() => {
      setActiveTab('home');
      setOvertimePrompt({ site: '', since: normalEndTodayMs(), afterEnd: true });
    });
    return () => {
      document.removeEventListener('visibilitychange', run);
      removeTap();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const toggleSmartOvertime = async () => {
    const next = settings.smartOvertime !== true;
    updateSettings({ ...settings, smartOvertime: next });
    if (next && geofenceSupported && geoAuth !== 'always') {
      try {
        setGeoAuth(await requestAlwaysLocation());
      } catch {
        // izin istenemedi; kart üzerindeki uyarı kullanıcıyı yönlendirir
      }
    }
  };

  const handleGrantAlways = async () => {
    if (geoAuth === 'denied' || geoAuth === 'whenInUse') {
      // "Her Zaman" yükseltmesi bir kez sorulur; sonrası Ayarlar'dan yapılır
      const status = await requestAlwaysLocation().catch(() => geoAuth);
      setGeoAuth(status);
      if (status !== 'always') openLocationSettings();
    } else {
      setGeoAuth(await requestAlwaysLocation().catch(() => geoAuth));
    }
  };

  const handleAddWorkSite = async () => {
    if (siteBusy) return;
    setSiteBusy(true);
    try {
      const pos = await getDevicePosition();
      const name = siteNameInput.trim() || `${t.smartOtSitesLabel} ${workSites.length + 1}`;
      updateSettings({
        ...settings,
        workSites: [
          ...workSites,
          { id: Date.now(), name, lat: pos.latitude, lng: pos.longitude, radius: 200 }
        ]
      });
      setSiteNameInput('');
      showToast(t.toastSiteAdded);
    } catch {
      showToast(t.toastSiteLocationFailed);
    } finally {
      setSiteBusy(false);
    }
  };

  const handleRemoveWorkSite = (id) => {
    updateSettings({ ...settings, workSites: workSites.filter((w) => w.id !== id) });
  };

  const handleOvertimePromptStart = (fromSince) => {
    const site = overtimePrompt?.site;
    const since = overtimePrompt?.since;
    setOvertimePrompt(null);
    markPromptHandledToday();
    if (activeWorkShift.status === 'working') return;
    handleStartWorkShift(fromSince && since ? since : undefined);
    if (site) setWorkForm((prev) => ({ ...prev, site }));
  };

  const handleOvertimePromptDismiss = () => {
    setOvertimePrompt(null);
    markPromptHandledToday();
  };

  const formatClock = (ms) => {
    const d = new Date(ms);
    return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  };

  // --- TEMA & NEON STİL DEĞİŞKENLERİ ---
  const isDark = settings.darkMode;
  const neon = settings.neonColor;
  const isCustomColor = !NEON_PRESETS.some((p) => p.hex.toLowerCase() === neon.toLowerCase());

  // --- WIDGET ---
  // Haftanın pazartesisi (yerel)
  const weekStartKey = (() => {
    const d = new Date();
    d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
    return d.toISOString().split('T')[0];
  })();
  const totalOvertimeWeek = workLogs
    .filter((item) => item.date >= weekStartKey)
    .reduce((acc, item) => acc + item.overtimeMinutes, 0);
  const monthDriveKm = driveLogs
    .filter((d) => d.date.startsWith(currentMonthKey) && typeof d.distanceKm === 'number')
    .reduce((acc, d) => acc + d.distanceKm, 0);

  // Açık sürüş ve mesainin başlangıç anı (ms); eski kayıtlarda yalnızca saat olabilir
  const startMsFromClock = (hhmm) => {
    if (!hhmm) return null;
    const [h, m] = hhmm.split(':').map(Number);
    const d = new Date();
    d.setHours(h, m, 0, 0);
    return d.getTime() > Date.now() ? d.getTime() - 24 * 3600 * 1000 : d.getTime();
  };
  const isDrivingNow = driveSession.status === 'driving';
  const driveStartMs = isDrivingNow
    ? driveSession.startTimestamp || startMsFromClock(driveSession.initialStartTime)
    : null;
  const workStartMs =
    activeWorkShift.status === 'working'
      ? activeWorkShift.startTimestamp || startMsFromClock(activeWorkShift.startTime)
      : null;
  const showDriveOnWidget = settings.widgetShowDrive !== false;

  useEffect(() => {
    updateWidget({
      monthLabel: t.thisMonthOvertime,
      monthOvertime: formatDuration(totalOvertimeMonth),
      working: activeWorkShift.status === 'working',
      startTimestamp: activeWorkShift.status === 'working' ? activeWorkShift.startTimestamp : null,
      workingLabel: t.statusWorkActive,
      idleLabel: t.statusReady,
      accentHex: neon,
      isPro: true,
      weekLabel: t.widgetWeekLabel,
      weekOvertime: formatDuration(totalOvertimeWeek),
      driveLabel: t.widgetDriveLabel,
      monthDriveKm: formatDistanceKm(monthDriveKm) || `0 ${t.unitKm}`,
      driving: showDriveOnWidget && isDrivingNow,
      driveStartTimestamp: showDriveOnWidget && isDrivingNow ? driveStartMs : null,
      driveActiveLabel: t.statusDriveActive,
      driveVehicle: showDriveOnWidget && isDrivingNow ? driveSession.vehicle || '' : '',
      driveDriver: showDriveOnWidget && isDrivingNow ? displayDriverName(driveSession.currentDriver) : ''
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    totalOvertimeMonth,
    totalOvertimeWeek,
    monthDriveKm,
    activeWorkShift.status,
    activeWorkShift.startTimestamp,
    driveSession.status,
    driveStartMs,
    driveSession.vehicle,
    driveSession.currentDriver,
    showDriveOnWidget,
    settings.userName,
    neon,
    settings.language
  ]);

  // Canlı Etkinlik: açık ek mesai veya sürüş varken kilit ekranında ve Dynamic Island'da sayaç
  useEffect(() => {
    const workOn = activeWorkShift.status === 'working' && !!workStartMs;
    const driveOn = isDrivingNow && !!driveStartMs;
    syncLiveActivity({
      enabled: settings.liveActivity === true && (workOn || driveOn),
      workStart: workOn ? workStartMs : null,
      driveStart: driveOn ? driveStartMs : null,
      workLabel: t.statusWorkActive,
      driveLabel: t.statusDriveActive,
      vehicle: driveOn ? driveSession.vehicle || '' : '',
      driver: driveOn ? displayDriverName(driveSession.currentDriver) : '',
      accentHex: neon
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    settings.liveActivity,
    activeWorkShift.status,
    workStartMs,
    isDrivingNow,
    driveStartMs,
    driveSession.vehicle,
    driveSession.currentDriver,
    settings.userName,
    neon,
    settings.language
  ]);

  const hasAnyClearSelected =
    clearSelection.workLogs || clearSelection.driveLogs || clearSelection.customSettings;

  const neonCardStyle = {
    borderColor: `${neon}66`,
    boxShadow: isDark
      ? `0 0 14px -4px ${neon}55, inset 0 1px 0 0 ${neon}33`
      : `0 2px 12px -4px ${neon}40`
  };
  const neonLineStyle = {
    background: `linear-gradient(90deg, transparent, ${neon}, transparent)`,
    boxShadow: `0 0 8px ${neon}`
  };

  const bgMain = isDark ? 'bg-[#0b0d12] text-slate-100' : 'bg-slate-100 text-slate-900';
  const bgCard = isDark ? 'bg-[#131722]/95' : 'bg-white';
  const bgInput = isDark
    ? 'bg-[#0b0d12] border-slate-700/80 text-slate-100'
    : 'bg-slate-50 border-slate-300 text-slate-900';
  const textMuted = isDark ? 'text-slate-400' : 'text-slate-500';
  const inputBaseClass = `w-full min-w-0 h-11 rounded-xl px-3 text-xs font-semibold border focus:outline-none ${bgInput}`;

  const renderDriverSummaryLabel = (d) => {
    if (d.legs && d.legs.length > 1) {
      const names = [...new Set(d.legs.map((l) => displayDriverName(l.driver)))];
      return `${t.driversPrefix}: ${names.join(' → ')}`;
    }
    if (d.legs && d.legs.length === 1) {
      return `${t.driverPrefix}: ${displayDriverName(d.legs[0].driver)}`;
    }
    return `${t.driverPrefix}: ${displayDriverName(d.driverName || 'Ben')}`;
  };

  const getAttachedTripLabel = (drv, idx, totalCount) => {
    if (drv.tripType === 'morning') return t.tripMorning;
    if (drv.tripType === 'evening') return t.tripEvening;
    if (drv.tripLabel) return drv.tripLabel;
    return totalCount > 1 ? `${idx + 1}. ${t.driveDetailShort}` : t.driveDetailShort;
  };

  const isPointAUnresolved = isUnresolvedLocation(driveSession.initialPointA);

  const filteredVehicleDriveLogs = visibleDriveLogs.filter((d) => {
    const matchesDate = showAllVehicleDates || d.date === vehicleDateFilter;
    const matchesVehicle =
      settings.vehicles.length <= 1 ||
      vehicleFilterName === 'ALL' ||
      d.vehicle === vehicleFilterName;
    return matchesDate && matchesVehicle;
  });

  const selectedVehicleFilterIndex =
    vehicleFilterName !== 'ALL' ? settings.vehicles.indexOf(vehicleFilterName) : -1;

  // ==================== ANA UYGULAMA EKRANI ====================
  return (
    <div className={`min-h-screen ${bgMain} font-sans flex flex-col max-w-md mx-auto relative overflow-x-hidden select-none transition-colors duration-300`}>
      
      {/* BİLDİRİM TOAST */}
      {toast && (
        <div
          style={{
            top: 'calc(env(safe-area-inset-top) + 10px)',
            borderColor: `${neon}66`
          }}
          className={`fixed left-1/2 -translate-x-1/2 z-[60] backdrop-blur-md text-xs font-semibold px-4 py-2.5 rounded-full border shadow-lg flex items-center gap-2 whitespace-nowrap ${
            isDark ? 'bg-[#131722]/95 text-slate-100' : 'bg-white/95 text-slate-900'
          }`}
        >
          <CheckCircle2 size={15} style={{ color: neon }} className="shrink-0" />
          <span>{toast}</span>
        </div>
      )}

      {/* DİL SEÇİM MODALI */}
      {overtimePrompt && (
        <div
          onClick={handleOvertimePromptDismiss}
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-end sm:items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={neonCardStyle}
            className={`${bgCard} w-full max-w-md rounded-2xl border p-4 space-y-3.5`}
          >
            <div className="flex items-center gap-2">
              <Clock size={18} style={{ color: neon }} />
              <h3 className="text-sm font-bold">{t.smartOtAsk}</h3>
            </div>
            <p className={`text-xs ${textMuted}`}>
              {overtimePrompt.site ? `${overtimePrompt.site} · ` : ''}
              {overtimePrompt.afterEnd
                ? t.endCheckPromptBody.replace('{time}', activeHours.end)
                : t.smartOtAskBody}
            </p>
            <div className="space-y-2">
              {overtimePrompt.since && Date.now() - overtimePrompt.since > 5 * 60 * 1000 && (
                <button
                  type="button"
                  onClick={() => handleOvertimePromptStart(true)}
                  style={{ backgroundColor: neon, borderColor: neon }}
                  className="w-full h-11 rounded-xl border text-xs font-bold text-white active:scale-95"
                >
                  {t.startFromBtn.replace('{time}', formatClock(overtimePrompt.since))}
                </button>
              )}
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={handleOvertimePromptDismiss}
                  className={`h-11 rounded-xl border text-xs font-bold ${bgInput}`}
                >
                  {t.smartOtLater}
                </button>
                <button
                  type="button"
                  onClick={() => handleOvertimePromptStart(false)}
                  style={{ borderColor: neon, color: neon }}
                  className="h-11 rounded-xl border text-xs font-bold active:scale-95"
                >
                  {t.startNowBtn}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {languageModalOpen && (
        <div
          onClick={() => setLanguageModalOpen(false)}
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-end sm:items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={neonCardStyle}
            className={`${bgCard} w-full max-w-md rounded-2xl border p-4 space-y-3.5`}
          >
            <div className="flex items-center justify-between pb-2 border-b border-slate-800/40">
              <div className="flex items-center gap-2">
                <Globe size={17} style={{ color: neon }} />
                <h3 className="text-sm font-bold">{t.languageSectionTitle}</h3>
              </div>
              <button
                type="button"
                onClick={() => setLanguageModalOpen(false)}
                className="w-8 h-8 rounded-full flex items-center justify-center text-slate-400 hover:text-white"
              >
                <X size={18} />
              </button>
            </div>

            <p className={`text-xs ${textMuted}`}>{t.languageDesc}</p>

            <div className="grid grid-cols-3 gap-2">
              {LANGUAGES.map((lang) => {
                const isSelected = settings.language === lang.code;
                return (
                  <button
                    key={lang.code}
                    type="button"
                    onClick={() => {
                      if (settings.language !== lang.code) {
                        updateSettings({ ...settings, language: lang.code });
                        const nextT = TRANSLATIONS[lang.code] || TRANSLATIONS.tr;
                        showToast(nextT.toastLangChanged);
                      }
                      setLanguageModalOpen(false);
                    }}
                    style={
                      isSelected
                        ? {
                            borderColor: neon,
                            backgroundColor: `${neon}1F`,
                            color: neon,
                            boxShadow: `0 0 10px -2px ${neon}55`
                          }
                        : {}
                    }
                    className={`h-10 px-2 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 transition active:scale-95 ${
                      isSelected
                        ? ''
                        : isDark
                        ? 'bg-[#0b0d12] border-slate-800 text-slate-300'
                        : 'bg-slate-50 border-slate-200 text-slate-700'
                    }`}
                  >
                    <span>{lang.flag}</span>
                    <span className="truncate">{lang.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* DETAY & SÜRÜŞ ÖZETİ MODALI */}
      {detailModal && (
        <div
          onClick={() => {
            setDetailModal(null);
            setEditingKmMode(false);
          }}
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-end sm:items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={neonCardStyle}
            className={`${bgCard} w-full max-w-md rounded-2xl border p-4 space-y-3.5 animate-in fade-in duration-150`}
          >
            <div className="flex items-center justify-between pb-2 border-b border-slate-800/40">
              <div className="flex items-center gap-2">
                {detailModal.type === 'work' ? (
                  <Building2 size={17} style={{ color: neon }} />
                ) : (
                  <Route size={17} style={{ color: neon }} />
                )}
                <h3 className="text-sm font-bold">
                  {detailModal.type === 'work'
                    ? t.modalWorkTitle
                    : detailModal.isSummary
                    ? t.modalDriveSummaryTitle
                    : t.modalDriveTitle}
                </h3>
                {detailModal.type === 'drive' && detailModal.data.vehicle && (
                  <span
                    style={{ backgroundColor: `${neon}22`, color: neon }}
                    className="text-[11px] font-extrabold px-2.5 py-0.5 rounded-full"
                  >
                    {detailModal.data.vehicle}
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={() => {
                  setDetailModal(null);
                  setEditingKmMode(false);
                }}
                className="w-8 h-8 rounded-full flex items-center justify-center text-slate-400 hover:text-white"
              >
                <X size={18} />
              </button>
            </div>

            {detailModal.type === 'work' && (
              <div className="space-y-2.5 text-xs">
                <div className="flex justify-between">
                  <span className={textMuted}>{t.dateLabel}:</span>
                  <span className="font-bold">{detailModal.data.date}</span>
                </div>
                <div className="flex justify-between items-start gap-3">
                  <span className={`${textMuted} shrink-0`}>{t.modalVisitedSite}</span>
                  <span className="font-bold text-right">{detailModal.data.site}</span>
                </div>
                <div className="flex justify-between">
                  <span className={textMuted}>{t.modalWorkHours}</span>
                  <span className="font-bold">
                    {detailModal.data.startTime} - {detailModal.data.endTime}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className={textMuted}>{t.modalOvertime}</span>
                  <span className="font-extrabold" style={{ color: neon }}>
                    +{formatDuration(detailModal.data.overtimeMinutes)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className={textMuted}>{t.modalVehicle}</span>
                  <span className="font-semibold">
                    {detailModal.data.vehicle || t.noVehicleUsed}
                  </span>
                </div>
                <div className={`p-3 rounded-xl border ${isDark ? 'bg-[#0b0d12] border-slate-800' : 'bg-slate-50 border-slate-200'}`}>
                  <span className={`block text-[11px] font-semibold ${textMuted} mb-1`}>{t.modalNote}</span>
                  <p className="font-medium">{detailModal.data.note || t.modalNoNote}</p>
                </div>

                {detailModal.data.attachedDrives && detailModal.data.attachedDrives.length > 0 && (
                  <div className="space-y-2">
                    {detailModal.data.attachedDrives.map((drv, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => {
                          setEditingKmMode(false);
                          setDetailModal({ type: 'drive', data: drv });
                        }}
                        style={{ borderColor: `${neon}66`, color: neon, backgroundColor: `${neon}14` }}
                        className="w-full h-10 px-3 rounded-xl border text-xs font-bold flex items-center justify-between transition active:scale-95"
                      >
                        <span className="flex items-center gap-1.5 truncate">
                          <Navigation size={14} className="shrink-0" />
                          <span className="truncate">
                            {drv.tripType || drv.tripLabel
                              ? `${getAttachedTripLabel(drv, idx, detailModal.data.attachedDrives.length)} (${drv.startTime}-${drv.endTime})`
                              : detailModal.data.attachedDrives.length > 1
                              ? `${idx + 1}${t.modalNthDriveDetail}`
                              : t.modalViewAttachedDrive}
                          </span>
                        </span>
                        <ChevronRight size={15} className="shrink-0" />
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

            {detailModal.type === 'drive' && (
              <div className="space-y-3 text-xs">
                {/* Sürüş özeti: güzergah, toplam yol / net süre, şoför payları */}
                <div className={`text-[12px] ${textMuted} flex items-center gap-1 flex-wrap`}>
                  <MapPin size={13} style={{ color: neon }} className="shrink-0" />
                  <span>{formatLocationLabel(detailModal.data.pointA)}</span>
                  <ArrowRight size={12} />
                  <span>{formatLocationLabel(detailModal.data.pointB)}</span>
                  <span>· {detailModal.data.date}</span>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div className={`p-2.5 rounded-xl ${isDark ? 'bg-[#0b0d12]' : 'bg-slate-50 border border-slate-200'}`}>
                      <span className={`block text-[11px] font-semibold ${textMuted}`}>
                        {t.modalTotalDistance}
                      </span>
                      <span className="text-lg font-extrabold">
                        {formatDistanceKm(detailModal.data.distanceKm) || t.distanceUnavailable}
                      </span>
                  </div>
                  <div className={`p-2.5 rounded-xl ${isDark ? 'bg-[#0b0d12]' : 'bg-slate-50 border border-slate-200'}`}>
                    <span className={`block text-[11px] font-semibold ${textMuted}`}>
                      {t.modalNetDrive}
                    </span>
                    <span className="text-lg font-extrabold">
                      {formatDuration(detailModal.data.netDriveMinutes)}
                    </span>
                  </div>
                </div>

                {(() => {
                  const legs = detailModal.data.legs || [];
                  const byDriver = [];
                  legs.forEach((leg) => {
                    const key = leg.driver || 'Ben';
                    let row = byDriver.find((r) => r.driver === key);
                    if (!row) {
                      row = { driver: key, km: 0, hasKm: false, minutes: 0 };
                      byDriver.push(row);
                    }
                    if (typeof leg.distanceKm === 'number' && !Number.isNaN(leg.distanceKm)) {
                      row.km += leg.distanceKm;
                      row.hasKm = true;
                    }
                    row.minutes += Number(leg.netMinutes) || 0;
                  });
                  if (byDriver.length === 0) return null;
                  const useKm = byDriver.every((r) => r.hasKm) && byDriver.some((r) => r.km > 0);
                  const total = byDriver.reduce((sum, r) => sum + (useKm ? r.km : r.minutes), 0) || 1;
                  return (
                    <div className="space-y-2.5 pt-0.5">
                      {byDriver.map((r) => {
                        const share = Math.max(3, Math.round(((useKm ? r.km : r.minutes) / total) * 100));
                        return (
                          <div key={r.driver}>
                            <div className="flex justify-between items-baseline gap-2 text-[12px] font-bold">
                              <span className="truncate">{displayDriverName(r.driver)}</span>
                              <span className="shrink-0" style={{ color: neon }}>
                                {r.hasKm ? `${formatDistanceKm(r.km)} · ` : ''}
                                {formatDuration(r.minutes)}
                              </span>
                            </div>
                            <div className={`h-2 rounded-full mt-1.5 overflow-hidden ${isDark ? 'bg-slate-800' : 'bg-slate-200'}`}>
                              <div
                                className="h-full rounded-full"
                                style={{
                                  width: `${share}%`,
                                  background: `linear-gradient(90deg, ${neon}, ${neon}aa)`,
                                  boxShadow: isDark ? `0 0 8px ${neon}88` : 'none',
                                }}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  );
                })()}

                <div className="space-y-1.5 pt-1">
                  <div className="flex justify-between">
                    <span className={textMuted}>{t.modalStartEnd}</span>
                    {!editingKmMode && (
                      <span className="font-bold flex items-center gap-2">
                        {detailModal.data.startTime} - {detailModal.data.endTime}
                        <button
                          type="button"
                          aria-label={t.editTimesBtn}
                          onClick={() => {
                            setTimeEdit({ start: detailModal.data.startTime || '', end: detailModal.data.endTime || '' });
                            setEditingKmMode(true);
                          }}
                          className="w-6 h-6 rounded-full flex items-center justify-center"
                          style={{ backgroundColor: `${neon}1f` }}
                        >
                          <Pencil size={11} style={{ color: neon }} />
                        </button>
                      </span>
                    )}
                  </div>
                  {editingKmMode && (
                    <form onSubmit={handleSaveDriveTimes} className="flex items-center gap-1.5">
                      <input
                        type="time"
                        required
                        value={timeEdit.start}
                        onChange={(e) => setTimeEdit((p) => ({ ...p, start: e.target.value }))}
                        className={`flex-1 min-w-0 h-9 rounded-lg px-2 text-xs font-bold border focus:outline-none ${bgInput}`}
                      />
                      <span className={textMuted}>-</span>
                      <input
                        type="time"
                        required
                        value={timeEdit.end}
                        onChange={(e) => setTimeEdit((p) => ({ ...p, end: e.target.value }))}
                        className={`flex-1 min-w-0 h-9 rounded-lg px-2 text-xs font-bold border focus:outline-none ${bgInput}`}
                      />
                      <button
                        type="submit"
                        style={{ backgroundColor: neon }}
                        className="h-9 w-9 rounded-lg text-white flex items-center justify-center shrink-0"
                      >
                        <Check size={15} />
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingKmMode(false)}
                        className={`h-9 w-9 rounded-lg border flex items-center justify-center shrink-0 ${isDark ? 'border-slate-700 text-slate-400' : 'border-slate-200 text-slate-500'}`}
                      >
                        <X size={15} />
                      </button>
                    </form>
                  )}
                </div>

                {detailModal.data.legs && detailModal.data.legs.length > 0 && (
                  <div className={`p-3 rounded-xl border space-y-2 max-h-44 overflow-y-auto ${isDark ? 'bg-[#0b0d12] border-slate-800' : 'bg-slate-50 border-slate-200'}`}>
                    <span className={`block text-[11px] font-bold ${textMuted}`}>
                      {t.modalLegsTitle}
                    </span>
                    {detailModal.data.legs.map((leg, i) => (
                      <div key={i} className="text-[11px] space-y-0.5 pb-1.5 border-b last:border-b-0 last:pb-0 border-slate-800/40">
                        <div className="flex justify-between font-bold gap-2">
                          <span style={{ color: neon }} className="truncate">
                            {displayDriverName(leg.driver)}
                          </span>
                          <span className="shrink-0">
                            {leg.startTime} - {leg.endTime} ({formatDuration(leg.netMinutes)}
                            {formatDistanceKm(leg.distanceKm)
                              ? ` • ${formatDistanceKm(leg.distanceKm)}`
                              : ''}
                            )
                          </span>
                        </div>
                        <div className={textMuted}>
                          {formatLocationLabel(leg.pointA)} → {formatLocationLabel(leg.pointB)}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            <button
              type="button"
              onClick={() => {
                setDetailModal(null);
                setEditingKmMode(false);
              }}
              style={{ backgroundColor: neon }}
              className="w-full h-11 rounded-xl text-white font-bold text-xs transition active:scale-95"
            >
              {t.close}
            </button>
          </div>
        </div>
      )}

      {/* ÜST BAŞLIK + HAZIR ROZETİ + ALTINDA DİL KISALTMASI & GECE/GÜNDÜZ İKONU */}
      <header
        style={{ paddingTop: 'calc(env(safe-area-inset-top) + 18px)' }}
        className={`${isDark ? 'bg-[#0f121a]' : 'bg-white'} px-5 pb-3.5 sticky top-0 z-30 shrink-0`}
      >
        <div className="flex justify-between items-center gap-2">
          <div>
            <span
              className="text-base uppercase tracking-wider font-extrabold block leading-tight"
              style={{ color: neon }}
            >
              MESA
            </span>
            <span className={`block text-[11px] font-medium ${isDark ? 'text-white' : 'text-slate-600'}`}>
              {settings.userName.trim() ? `${t.welcomeUser}, ${settings.userName.trim()}` : t.appSubtitle}
            </span>
          </div>

          <div className="flex flex-col items-end gap-1.5 shrink-0">
            <div
              style={{ borderColor: `${neon}80`, color: neon }}
              className="h-7 px-3 rounded-full border text-[11px] font-bold flex items-center justify-center gap-1.5"
            >
              <span
                className="w-2 h-2 rounded-full animate-pulse"
                style={{ backgroundColor: neon }}
              ></span>
              <span>
                {driveSession.status === 'driving' &&
                  (driveSession.currentDriver === 'Ben' ? t.statusDriver : t.statusPassenger)}
                {driveSession.status === 'idle' &&
                  (activeWorkShift.status === 'working' ? t.statusWorkActive : t.statusReady)}
              </span>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setLanguageModalOpen(true)}
                style={{ borderColor: `${neon}66`, color: neon }}
                className={`h-7 px-2.5 rounded-full border text-[10px] font-extrabold inline-flex items-center justify-center gap-1 uppercase transition active:scale-90 ${
                  isDark ? 'bg-[#131722]' : 'bg-slate-50'
                }`}
                title={t.languageSectionTitle}
              >
                <Globe size={13} className="shrink-0" />
                <span>{settings.language}</span>
              </button>

              <button
                type="button"
                onClick={() => updateSettings({ ...settings, darkMode: !isDark })}
                style={{ borderColor: `${neon}66`, color: neon }}
                className={`w-7 h-7 rounded-full border flex items-center justify-center transition active:scale-90 ${
                  isDark ? 'bg-[#131722]' : 'bg-slate-50'
                }`}
                title={isDark ? t.themeToLight : t.themeToDark}
              >
                {isDark ? <Sun size={14} /> : <Moon size={14} />}
              </button>
            </div>
          </div>
        </div>
        <div className="h-[1.5px] w-full mt-3" style={neonLineStyle}></div>
      </header>

      {/* ANA İÇERİK */}
      <main className="flex-1 overflow-y-auto p-4 pb-28 space-y-4">

        {/* ==================== 1. ANA SAYFA ==================== */}
        {activeTab === 'home' && (
          <>
            <div className="grid grid-cols-2 gap-3">
              <div style={neonCardStyle} className={`${bgCard} p-3.5 rounded-2xl border flex flex-col justify-between min-h-[108px]`}>
                <div className={`flex items-center gap-1.5 text-xs ${textMuted}`}>
                  <Clock size={14} style={{ color: neon }} className="shrink-0" />
                  <span className="truncate">{t.thisMonthOvertime}</span>
                </div>
                <div className="text-xl font-extrabold tracking-tight my-1">
                  {formatDuration(totalOvertimeMonth)}
                </div>
                <div className="flex items-center justify-between gap-1.5">
                  <span className="text-[11px] font-bold truncate" style={{ color: neon }}>
                    {settings.showSalary
                      ? `≈ ${formatMoney(estimatedOvertimePay, settings.currency, settings.language)}`
                      : `*** ${currencySymbol}`}
                  </span>
                  <button
                    type="button"
                    onClick={() => updateSettings({ ...settings, showSalary: !settings.showSalary })}
                    style={{ borderColor: `${neon}66`, color: neon }}
                    className="h-6 px-2 rounded-lg border text-[10px] font-bold inline-flex items-center gap-1 shrink-0 transition active:scale-90"
                  >
                    {settings.showSalary ? <Eye size={11} /> : <EyeOff size={11} />}
                    <span>{settings.showSalary ? t.hide : t.show}</span>
                  </button>
                </div>
              </div>

              <div
                onClick={() => {
                  if (workLogs.length > 0) {
                    setDetailModal({ type: 'work', data: workLogs[0] });
                  }
                }}
                style={neonCardStyle}
                className={`${bgCard} p-3.5 rounded-2xl border flex flex-col justify-between min-h-[108px] ${
                  workLogs.length > 0 ? 'cursor-pointer active:scale-[0.98] transition' : ''
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <div className={`flex items-center gap-1.5 text-xs ${textMuted}`}>
                    <Building2 size={14} style={{ color: neon }} className="shrink-0" />
                    <span className="truncate">{t.lastVisitedSite}</span>
                  </div>
                  {workLogs.length > 0 && (
                    <ChevronRight size={14} style={{ color: neon }} className="shrink-0" />
                  )}
                </div>
                <div className="text-sm font-bold leading-snug line-clamp-2 my-1">
                  {lastWorkLog ? lastWorkLog.site : t.noSiteYet}
                </div>
                <div className={`text-[11px] ${textMuted}`}>
                  {lastWorkLog
                    ? `${lastWorkLog.date} · +${formatDuration(lastWorkLog.overtimeMinutes)}`
                    : t.waitingRecord}
                </div>
              </div>
            </div>

            {/* MESAİ KONTROL PANELİ (KISAYOL) */}
            <div style={neonCardStyle} className={`${bgCard} p-4 rounded-2xl border space-y-3.5`}>
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-bold flex items-center gap-2">
                  <Briefcase size={16} style={{ color: neon }} />
                  <span>{t.workControl}</span>
                </h2>
                <span className={`text-[11px] font-semibold ${textMuted}`}>
                  {t.normalShort}: {activeHours.start}-{activeHours.end}
                </span>
              </div>
              {activeWorkShift.status === 'idle' && shiftPicker()}

              {activeWorkShift.status === 'idle' && (
                <button
                  type="button"
                  onClick={handleStartWorkShift}
                  style={{ backgroundColor: neon, boxShadow: `0 0 16px ${neon}66` }}
                  className="w-full h-12 px-4 font-bold rounded-xl text-white flex items-center justify-center gap-2 text-xs tracking-wide transition active:scale-95"
                >
                  <Play size={16} fill="currentColor" className="shrink-0" />
                  <span>{t.startWorkBtn}</span>
                </button>
              )}

              {activeWorkShift.status === 'working' && (
                <div className="space-y-2.5">
                  <div
                    className={`p-3 rounded-xl border ${
                      isDark ? 'bg-[#0b0d12] border-slate-800' : 'bg-slate-50 border-slate-200'
                    } space-y-1.5 text-xs`}
                  >
                    <div className="flex justify-between">
                      <span className={textMuted}>{t.statusLabel}</span>
                      <span className="font-bold" style={{ color: neon }}>
                        {t.workActiveSaved}
                      </span>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className={textMuted}>{t.liveWorkDuration}</span>
                      <span
                        className="font-mono font-extrabold text-sm tracking-wide"
                        style={{ color: neon }}
                      >
                        {formatLiveChronometer(liveWorkElapsedMs)}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className={textMuted}>{t.clockInTime}</span>
                      <span className="font-bold">{activeWorkShift.startTime}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className={textMuted}>{t.standardClockOut}</span>
                      <span className="font-semibold">{activeHours.end}</span>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={handleFinishWorkShift}
                    style={{ backgroundColor: neon, boxShadow: `0 0 14px ${neon}55` }}
                    className="w-full h-11 px-3 rounded-xl font-bold text-xs text-white flex items-center justify-center gap-2 transition active:scale-95"
                  >
                    <Square size={14} fill="currentColor" className="shrink-0" />
                    <span>{t.finishWorkBtn}</span>
                  </button>

                  {!confirmCancelWork ? (
                    <button
                      type="button"
                      onClick={() => setConfirmCancelWork(true)}
                      className={`w-full h-9 rounded-xl text-[11px] font-bold border flex items-center justify-center gap-1.5 transition active:scale-95 ${
                        isDark
                          ? 'border-slate-800 text-slate-400 hover:text-rose-400 hover:border-rose-500/40'
                          : 'border-slate-200 text-slate-500 hover:text-rose-500 hover:border-rose-300'
                      }`}
                    >
                      <X size={13} />
                      <span>{t.cancelWorkBtn}</span>
                    </button>
                  ) : (
                    <div className="p-2.5 rounded-xl border border-rose-500/40 bg-rose-500/10 flex items-center justify-between gap-2">
                      <span className="text-[11px] font-bold text-rose-400">
                        {t.confirmCancelWork}
                      </span>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => setConfirmCancelWork(false)}
                          className={`h-7 px-2.5 rounded-lg text-[11px] font-bold border ${
                            isDark
                              ? 'border-slate-700 text-slate-300'
                              : 'border-slate-300 text-slate-700'
                          }`}
                        >
                          {t.cancel}
                        </button>
                        <button
                          type="button"
                          onClick={handleCancelWorkShift}
                          className="h-7 px-2.5 rounded-lg text-[11px] font-bold bg-rose-600 text-white active:scale-95"
                        >
                          {t.yesCancel}
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {activeWorkShift.status === 'finished' && (
                <div className="space-y-2.5">
                  <div
                    className={`p-3 rounded-xl border ${
                      isDark ? 'bg-[#0b0d12] border-slate-800' : 'bg-slate-50 border-slate-200'
                    } space-y-1.5 text-xs`}
                  >
                    <div className="flex justify-between">
                      <span className={textMuted}>{t.clockInOutLabel}</span>
                      <span className="font-bold">
                        {workForm.startTime} - {workForm.endTime}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className={textMuted}>{t.totalWorkLabel}</span>
                      <span className="font-bold">{formatDuration(formWorkedMinutes)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className={textMuted}>{t.calcOvertimeLabel}</span>
                      <span className="font-extrabold" style={{ color: neon }}>
                        +{formatDuration(formOvertimeMinutes)}
                      </span>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={handleCancelWorkShift}
                      style={{ borderColor: neon, color: neon }}
                      className="w-full h-11 px-2.5 rounded-xl font-bold text-xs border flex items-center justify-center gap-1.5 transition active:scale-95"
                    >
                      <RefreshCw size={14} className="shrink-0" />
                      <span className="truncate">{t.reset}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setActiveTab('work')}
                      style={{ backgroundColor: neon }}
                      className="w-full h-11 px-2.5 rounded-xl font-bold text-xs text-white flex items-center justify-center gap-1.5 transition active:scale-95"
                    >
                      <CheckCircle2 size={14} className="shrink-0" />
                      <span className="truncate">{t.completeRecordBtn}</span>
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* SÜRÜŞ KONTROL PANELİ */}
            <div style={neonCardStyle} className={`${bgCard} p-4 rounded-2xl border space-y-3.5`}>
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-bold flex items-center gap-2">
                  <Navigation size={16} style={{ color: neon }} />
                  <span>{t.driveControl}</span>
                </h2>
                {locating && (
                  <span className="text-[11px] animate-pulse font-semibold truncate" style={{ color: neon }}>
                    {t.fetchingLoc}
                  </span>
                )}
              </div>

              {driveSession.status === 'idle' && (
                <>
                  <div>
                    <label className={`block text-[11px] font-semibold ${textMuted} mb-1.5`}>
                      {t.vehicleUsedLabel}
                    </label>
                    <select
                      value={
                        settings.vehicles.includes(driveSession.vehicle)
                          ? driveSession.vehicle
                          : (settings.vehicles[0] || '')
                      }
                      onChange={(e) => setDriveSession({ ...driveSession, vehicle: e.target.value })}
                      className={inputBaseClass}
                    >
                      {settings.vehicles.length === 0 ? (
                        <option value="">{t.noVehiclesOption}</option>
                      ) : (
                        settings.vehicles.map((v, i) => (
                          <option key={i} value={v}>{v}</option>
                        ))
                      )}
                    </select>
                  </div>

                  <button
                    onClick={handleStartDriving}
                    disabled={locating || settings.vehicles.length === 0}
                    style={
                      settings.vehicles.length > 0
                        ? { backgroundColor: neon, boxShadow: `0 0 16px ${neon}66` }
                        : {}
                    }
                    className={`w-full h-12 px-4 font-bold rounded-xl flex items-center justify-center gap-2 text-xs tracking-wide transition ${
                      settings.vehicles.length > 0
                        ? 'text-white active:scale-95 disabled:opacity-50'
                        : 'bg-slate-700/30 text-slate-500 cursor-not-allowed'
                    }`}
                  >
                    <Play size={16} fill="currentColor" className="shrink-0" />
                    <span>{t.startDriveBtn}</span>
                  </button>
                </>
              )}

              {driveSession.status === 'driving' && (
                <div className="space-y-2.5">
                  <div className={`p-3 rounded-xl border ${isDark ? 'bg-[#0b0d12] border-slate-800' : 'bg-slate-50 border-slate-200'} space-y-1.5 text-xs`}>
                    <div className="flex justify-between">
                      <span className={textMuted}>{t.activeDriver}</span>
                      <span className="font-bold" style={{ color: neon }}>
                        {displayDriverName(driveSession.currentDriver)}
                      </span>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className={textMuted}>{t.liveDriveDuration}</span>
                      <span className="font-mono font-extrabold text-sm tracking-wide" style={{ color: neon }}>
                        {formatLiveChronometer(liveDriveElapsedMs)}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className={textMuted}>{t.startTimeLabel}</span>
                      <span className="font-bold">{driveSession.initialStartTime}</span>
                    </div>

                    {/* A NOKTASI */}
                    {editingLocationField !== 'initial' ? (
                      <div
                        onClick={() => handleOpenLocationEdit('initial')}
                        className="flex justify-between items-center gap-2 cursor-pointer group pt-0.5"
                        title={t.editLocHint}
                      >
                        <span className={`${textMuted} shrink-0`}>{t.pointALabel}</span>
                        <span
                          className={`font-semibold text-right inline-flex items-center gap-1.5 ${
                            isPointAUnresolved ? 'text-amber-400 underline decoration-dotted' : ''
                          }`}
                        >
                          <span>{formatLocationLabel(driveSession.initialPointA)}</span>
                          <Pencil size={12} style={{ color: neon }} className="shrink-0 opacity-85" />
                        </span>
                      </div>
                    ) : (
                      <form onSubmit={handleSaveLocationEdit} className="pt-1 space-y-1.5">
                        <div className="flex items-center justify-between">
                          <span className="text-[11px] font-bold" style={{ color: neon }}>
                            {t.pointALocTitle}
                          </span>
                          <button
                            type="button"
                            onClick={() => setEditingLocationField(null)}
                            className="text-slate-400 hover:text-white"
                          >
                            <X size={14} />
                          </button>
                        </div>
                        <div className="flex gap-1.5">
                          <input
                            type="text"
                            autoFocus
                            placeholder={t.locPlaceholderA}
                            value={locationEditInput}
                            onChange={(e) => setLocationEditInput(e.target.value)}
                            className={`flex-1 min-w-0 h-9 rounded-lg px-2.5 text-xs font-semibold border focus:outline-none ${bgInput}`}
                          />
                          <button
                            type="submit"
                            style={{ backgroundColor: neon }}
                            className="h-9 px-3 rounded-lg text-white text-xs font-bold flex items-center gap-1 shrink-0 transition active:scale-95"
                          >
                            <Check size={14} />
                            <span>{t.save}</span>
                          </button>
                        </div>
                      </form>
                    )}

                    {/* DEVİR NOKTASI */}
                    {driveSession.completedLegs.length > 0 &&
                      driveSession.currentLegPointA !== driveSession.initialPointA && (
                        <>
                          {editingLocationField !== 'currentLeg' ? (
                            <div
                              onClick={() => handleOpenLocationEdit('currentLeg')}
                              className="flex justify-between items-center gap-2 cursor-pointer pt-0.5"
                              title={t.editLocHint}
                            >
                              <span className={`${textMuted} shrink-0`}>{t.handoverPointLabel}</span>
                              <span
                                className={`font-semibold text-right inline-flex items-center gap-1.5 ${
                                  isUnresolvedLocation(driveSession.currentLegPointA)
                                    ? 'text-amber-400 underline decoration-dotted'
                                    : ''
                                }`}
                              >
                                <span>{formatLocationLabel(driveSession.currentLegPointA)}</span>
                                <Pencil size={12} style={{ color: neon }} className="shrink-0 opacity-85" />
                              </span>
                            </div>
                          ) : (
                            <form onSubmit={handleSaveLocationEdit} className="pt-1 space-y-1.5">
                              <div className="flex items-center justify-between">
                                <span className="text-[11px] font-bold" style={{ color: neon }}>
                                  {t.handoverLocTitle}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => setEditingLocationField(null)}
                                  className="text-slate-400 hover:text-white"
                                >
                                  <X size={14} />
                                </button>
                              </div>
                              <div className="flex gap-1.5">
                                <input
                                  type="text"
                                  autoFocus
                                  placeholder={t.locPlaceholderB}
                                  value={locationEditInput}
                                  onChange={(e) => setLocationEditInput(e.target.value)}
                                  className={`flex-1 min-w-0 h-9 rounded-lg px-2.5 text-xs font-semibold border focus:outline-none ${bgInput}`}
                                />
                                <button
                                  type="submit"
                                  style={{ backgroundColor: neon }}
                                  className="h-9 px-3 rounded-lg text-white text-xs font-bold flex items-center gap-1 shrink-0 transition active:scale-95"
                                >
                                  <Check size={14} />
                                  <span>{t.save}</span>
                                </button>
                              </div>
                            </form>
                          )}
                        </>
                      )}
                  </div>

                  {driverSwitchOpen && (
                    <div
                      style={{ borderColor: `${neon}66` }}
                      className={`p-3 rounded-xl border space-y-2 ${isDark ? 'bg-[#0b0d12]' : 'bg-slate-50'}`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold" style={{ color: neon }}>
                          {t.selectOrTypeDriver}
                        </span>
                        <button
                          type="button"
                          onClick={() => setDriverSwitchOpen(false)}
                          className="text-slate-400 hover:text-white"
                        >
                          <X size={15} />
                        </button>
                      </div>

                      <div className="space-y-1.5">
                        {['Ben', ...settings.coDrivers].map((driverName, idx) => {
                          const isCurrent = driveSession.currentDriver === driverName;
                          return (
                            <button
                              key={idx}
                              type="button"
                              disabled={locating || isCurrent}
                              onClick={() => handleSwitchDriver(driverName)}
                              style={isCurrent ? { borderColor: neon, color: neon } : {}}
                              className={`w-full h-9 px-3 rounded-lg border text-xs font-semibold flex items-center justify-between transition ${
                                isCurrent
                                  ? 'opacity-80 cursor-default'
                                  : isDark
                                  ? 'border-slate-800 hover:border-slate-600'
                                  : 'border-slate-200 hover:border-slate-400'
                              }`}
                            >
                              <span>{displayDriverName(driverName)}</span>
                              {isCurrent && <span className="text-[10px]">{t.active}</span>}
                            </button>
                          );
                        })}
                      </div>

                      <div className="flex gap-2 pt-1">
                        <input
                          type="text"
                          placeholder={t.newDriverPlaceholder}
                          value={newDriverInlineInput}
                          onChange={(e) => setNewDriverInlineInput(e.target.value)}
                          className={`flex-1 min-w-0 h-9 rounded-lg px-2.5 text-xs font-semibold border focus:outline-none ${bgInput}`}
                        />
                        <button
                          type="button"
                          disabled={locating || !newDriverInlineInput.trim()}
                          onClick={() => handleSwitchDriver(newDriverInlineInput)}
                          style={{ backgroundColor: neon }}
                          className="h-9 px-3 text-white rounded-lg text-xs font-bold shrink-0 transition active:scale-95 disabled:opacity-40"
                        >
                          {t.select}
                        </button>
                      </div>
                    </div>
                  )}

                  <div className="grid grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={() => setDriverSwitchOpen(!driverSwitchOpen)}
                      disabled={locating}
                      style={{ borderColor: neon, color: neon }}
                      className="w-full h-11 px-2.5 rounded-xl font-bold text-xs border flex items-center justify-center gap-1.5 transition active:scale-95"
                    >
                      <RefreshCw size={14} className="shrink-0" />
                      <span className="truncate">{t.switchDriverBtn}</span>
                    </button>

                    <button
                      type="button"
                      onClick={handleFinishDriving}
                      disabled={locating}
                      style={{ backgroundColor: neon }}
                      className="w-full h-11 px-2.5 rounded-xl font-bold text-xs text-white flex items-center justify-center gap-1.5 transition active:scale-95"
                    >
                      <Square size={14} fill="currentColor" className="shrink-0" />
                      <span className="truncate">{t.finishDriveBtn}</span>
                    </button>
                  </div>

                  {/* AKTİF SÜRÜŞÜ İPTAL ET */}
                  {!confirmCancelDrive ? (
                    <button
                      type="button"
                      onClick={() => setConfirmCancelDrive(true)}
                      disabled={locating}
                      className={`w-full h-9 rounded-xl text-[11px] font-bold border flex items-center justify-center gap-1.5 transition active:scale-95 ${
                        isDark
                          ? 'border-slate-800 text-slate-400 hover:text-rose-400 hover:border-rose-500/40'
                          : 'border-slate-200 text-slate-500 hover:text-rose-500 hover:border-rose-300'
                      }`}
                    >
                      <X size={13} />
                      <span>{t.cancelDriveBtn}</span>
                    </button>
                  ) : (
                    <div className="p-2.5 rounded-xl border border-rose-500/40 bg-rose-500/10 flex items-center justify-between gap-2">
                      <span className="text-[11px] font-bold text-rose-400">
                        {t.confirmCancelDrive}
                      </span>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => setConfirmCancelDrive(false)}
                          className={`h-7 px-2.5 rounded-lg text-[11px] font-bold border ${
                            isDark ? 'border-slate-700 text-slate-300' : 'border-slate-300 text-slate-700'
                          }`}
                        >
                          {t.cancel}
                        </button>
                        <button
                          type="button"
                          onClick={handleCancelDriving}
                          className="h-7 px-2.5 rounded-lg text-[11px] font-bold bg-rose-600 text-white active:scale-95"
                        >
                          {t.yesCancel}
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* SON SÜRÜŞ HAREKETİ ÖNİZLEMESİ */}
            {driveLogs.length > 0 && (
              <div
                onClick={() => {
                  setEditingKmMode(false);
                  setDetailModal({ type: 'drive', data: driveLogs[0] });
                }}
                style={neonCardStyle}
                className={`${bgCard} p-3.5 rounded-2xl border space-y-2 cursor-pointer active:scale-[0.98] transition`}
              >
                <div className="flex justify-between items-center gap-2">
                  <span className={`text-xs font-bold flex items-center gap-1 ${textMuted}`}>
                    <span>{t.lastCompletedDrive}</span>
                    <ChevronRight size={14} style={{ color: neon }} />
                  </span>
                  <div className="flex items-center gap-1.5 shrink-0">
                    {formatDistanceKm(driveLogs[0].distanceKm) && (
                      <span
                        style={{ backgroundColor: `${neon}1F`, color: neon }}
                        className="text-[11px] font-extrabold px-2 py-0.5 rounded-full"
                      >
                        {formatDistanceKm(driveLogs[0].distanceKm)}
                      </span>
                    )}
                    <span className="text-xs font-bold" style={{ color: neon }}>
                      {formatDuration(driveLogs[0].netDriveMinutes)} {t.netShort}
                    </span>
                  </div>
                </div>
                <div className="text-xs font-semibold flex items-center gap-1.5 flex-wrap">
                  <MapPin size={13} style={{ color: neon }} className="shrink-0" />
                  <span>{formatLocationLabel(driveLogs[0].pointA)}</span>
                  <ArrowRight size={12} className={textMuted} />
                  <span>{formatLocationLabel(driveLogs[0].pointB)}</span>
                </div>
                <div className={`text-[11px] ${textMuted}`}>
                  {driveLogs[0].date} • {driveLogs[0].startTime} - {driveLogs[0].endTime} •{' '}
                  {renderDriverSummaryLabel(driveLogs[0])}
                </div>
              </div>
            )}
          </>
        )}

        {/* ==================== 2. İŞ BİLGİSİ ==================== */}
        {activeTab === 'work' && (
          <div className="space-y-4">
            <form onSubmit={handleSaveWorkLog} style={neonCardStyle} className={`${bgCard} p-4 rounded-2xl border space-y-3.5`}>
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold flex items-center gap-2">
                  <Briefcase size={16} style={{ color: neon }} />
                  <span>{t.addWorkTitle}</span>
                </h2>
                <span className={`text-[11px] font-semibold ${textMuted}`}>
                  {t.shiftShort}: {activeHours.start}-{activeHours.end}
                </span>
              </div>
              {shiftPicker()}

              <div>
                <label className={`block text-[11px] font-semibold ${textMuted} mb-1`}>{t.dateLabel}</label>
                <input
                  type="date"
                  required
                  value={workForm.date}
                  onChange={(e) => {
                    const nextDate = e.target.value;
                    setWorkForm({
                      ...workForm,
                      date: nextDate,
                      isFullOvertime: isOffDay(nextDate)
                    });
                  }}
                  className={inputBaseClass}
                />
              </div>

              <div>
                <label className={`block text-[11px] font-semibold ${textMuted} mb-1`}>{t.siteNameLabel}</label>
                <input
                  type="text"
                  required
                  placeholder={t.sitePlaceholder}
                  value={workForm.site}
                  onChange={(e) => setWorkForm({ ...workForm, site: e.target.value })}
                  className={inputBaseClass}
                />
              </div>

              {/* OTOMATİK MESAİ BAŞLAT / BİTİR + KÜÇÜK MANUEL SAAT BUTONU */}
              <div
                style={activeWorkShift.status !== 'idle' ? { borderColor: `${neon}88` } : {}}
                className={`p-3 rounded-xl border space-y-2.5 transition ${
                  isDark ? 'bg-[#0b0d12] border-slate-800' : 'bg-slate-50 border-slate-200'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold flex items-center gap-1.5">
                    <Clock size={14} style={{ color: neon }} />
                    <span>{t.workHoursTitle}</span>
                    {activeWorkShift.status === 'working' && (
                      <span
                        style={{ backgroundColor: `${neon}22`, color: neon }}
                        className="text-[10px] font-bold px-2 py-0.5 rounded-full inline-flex items-center gap-1"
                      >
                        <span className="w-1.5 h-1.5 rounded-full animate-pulse" style={{ backgroundColor: neon }}></span>
                        <span>{t.active}</span>
                      </span>
                    )}
                  </span>

                  <button
                    type="button"
                    onClick={() => setManualTimeMode(!manualTimeMode)}
                    style={
                      manualTimeMode
                        ? { backgroundColor: neon, borderColor: neon, color: '#ffffff' }
                        : { borderColor: `${neon}66`, color: neon }
                    }
                    className="h-7 px-2.5 rounded-lg border text-[11px] font-bold inline-flex items-center gap-1 shrink-0 transition active:scale-95"
                  >
                    <Pencil size={11} />
                    <span>{manualTimeMode ? t.automaticBtn : t.manualBtn}</span>
                  </button>
                </div>

                {!manualTimeMode ? (
                  <>
                    {activeWorkShift.status === 'idle' && (
                      <button
                        type="button"
                        onClick={handleStartWorkShift}
                        style={{ backgroundColor: neon, boxShadow: `0 0 12px ${neon}55` }}
                        className="w-full h-11 px-3 rounded-xl text-white font-bold text-xs flex items-center justify-center gap-2 transition active:scale-95"
                      >
                        <Play size={14} fill="currentColor" className="shrink-0" />
                        <span>{t.startWorkShortBtn}</span>
                      </button>
                    )}

                    {activeWorkShift.status === 'working' && (
                      <div className="space-y-2">
                        <div className={`flex items-center justify-between text-xs px-1 ${textMuted}`}>
                          <span>
                            {t.clockInShort}{' '}
                            <strong className={isDark ? 'text-white' : 'text-slate-900'}>
                              {activeWorkShift.startTime}
                            </strong>
                          </span>

                          {!confirmCancelWork ? (
                            <button
                              type="button"
                              onClick={() => setConfirmCancelWork(true)}
                              className="text-[11px] font-bold text-slate-400 hover:text-rose-400 inline-flex items-center gap-0.5"
                            >
                              <X size={12} />
                              <span>{t.cancelShort}</span>
                            </button>
                          ) : (
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => setConfirmCancelWork(false)}
                                className="text-[10px] font-bold text-slate-400"
                              >
                                {t.cancel}
                              </button>
                              <button
                                type="button"
                                onClick={handleCancelWorkShift}
                                className="text-[10px] font-bold text-rose-400 underline"
                              >
                                {t.delete}
                              </button>
                            </div>
                          )}
                        </div>

                        <button
                          type="button"
                          onClick={handleFinishWorkShift}
                          style={{ backgroundColor: neon, boxShadow: `0 0 12px ${neon}55` }}
                          className="w-full h-11 px-3 rounded-xl text-white font-bold text-xs flex items-center justify-center gap-2 transition active:scale-95"
                        >
                          <Square size={14} fill="currentColor" className="shrink-0" />
                          <span>{t.finishWorkShortBtn}</span>
                        </button>
                      </div>
                    )}

                    {activeWorkShift.status === 'finished' && (
                      <div className="flex items-center justify-between gap-2 px-1 pt-0.5 text-xs">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span>
                            {t.inShort} <strong style={{ color: neon }}>{workForm.startTime}</strong>
                          </span>
                          <ArrowRight size={12} className={textMuted} />
                          <span>
                            {t.outShort} <strong style={{ color: neon }}>{workForm.endTime}</strong>
                          </span>
                        </div>

                        <button
                          type="button"
                          onClick={handleCancelWorkShift}
                          className={`h-7 px-2 rounded-lg border text-[10px] font-bold inline-flex items-center gap-1 shrink-0 ${
                            isDark ? 'border-slate-700 text-slate-300' : 'border-slate-300 text-slate-600'
                          }`}
                        >
                          <RefreshCw size={10} />
                          <span>{t.reset}</span>
                        </button>
                      </div>
                    )}
                  </>
                ) : (
                  <div className="grid grid-cols-2 gap-3 pt-0.5">
                    <div>
                      <label className={`block text-[11px] font-semibold ${textMuted} mb-1`}>{t.clockInInput}</label>
                      <input
                        type="time"
                        required
                        value={workForm.startTime}
                        onChange={(e) => setWorkForm({ ...workForm, startTime: e.target.value })}
                        className={inputBaseClass}
                      />
                    </div>
                    <div>
                      <label className={`block text-[11px] font-semibold ${textMuted} mb-1`}>{t.clockOutInput}</label>
                      <input
                        type="time"
                        required
                        value={workForm.endTime}
                        onChange={(e) => setWorkForm({ ...workForm, endTime: e.target.value })}
                        className={inputBaseClass}
                      />
                    </div>
                  </div>
                )}

              </div>

              <div>
                <label className={`block text-[11px] font-semibold ${textMuted} mb-1`}>{t.vehicleUsedLabel}</label>
                <select
                  value={workForm.vehicle}
                  onChange={(e) => setWorkForm({ ...workForm, vehicle: e.target.value })}
                  className={inputBaseClass}
                >
                  <option value="">{t.noVehicleUsed}</option>
                  {settings.vehicles.map((v, i) => (
                    <option key={i} value={v}>{v}</option>
                  ))}
                </select>
              </div>

              {/* Sürüş Bilgisi Ekle (1. Sabah / Gidiş & 2. Akşam / Dönüş) */}
              <div
                style={
                  (workForm.attachDrive1 && selectedDrive1ToAttach) ||
                  (workForm.attachDrive2 && selectedDrive2ToAttach)
                    ? { borderColor: `${neon}88` }
                    : {}
                }
                className={`p-3 rounded-xl border space-y-3 transition ${
                  isDark ? 'bg-[#0b0d12] border-slate-800' : 'bg-slate-50 border-slate-200'
                }`}
              >
                <button
                  type="button"
                  onClick={() => setAttachDriveOpen(!attachDriveSectionOpen)}
                  className="w-full flex items-center justify-between text-left"
                >
                  <span className="text-xs font-bold flex items-center gap-1.5">
                    <Navigation size={14} style={{ color: neon }} />
                    <span>{t.attachDriveTitle}</span>
                  </span>
                  {attachDriveSectionOpen ? (
                    <ChevronUp size={16} style={{ color: neon }} />
                  ) : (
                    <ChevronDown size={16} className={textMuted} />
                  )}
                </button>

                {!attachDriveSectionOpen ? null : driveLogs.length > 0 ? (
                  <div className="space-y-3">
                    <div className="space-y-1.5">
                      <label className="flex items-center justify-between gap-2 cursor-pointer">
                        <span className="text-[11px] font-bold" style={workForm.attachDrive1 ? { color: neon } : {}}>
                          {t.drive1Label}
                        </span>
                        <input
                          type="checkbox"
                          checked={workForm.attachDrive1 && Boolean(selectedDrive1ToAttach)}
                          onChange={(e) => setWorkForm({ ...workForm, attachDrive1: e.target.checked })}
                          style={{ accentColor: neon }}
                          className="w-4 h-4 rounded shrink-0"
                        />
                      </label>

                      <select
                        value={selectedDrive1ToAttach ? String(selectedDrive1ToAttach.id) : ''}
                        onChange={(e) =>
                          setWorkForm({
                            ...workForm,
                            selectedDriveId1: e.target.value,
                            attachDrive1: true
                          })
                        }
                        className={`w-full min-w-0 h-10 rounded-lg px-2.5 text-[11px] font-semibold border focus:outline-none ${bgInput}`}
                      >
                        {sortedDrivesForSelect.map((d) => (
                          <option key={d.id} value={String(d.id)}>
                            {d.date === workForm.date ? '★ ' : ''}
                            {d.date} ({d.startTime}-{d.endTime}) • {formatLocationLabel(d.pointA)} → {formatLocationLabel(d.pointB)}
                            {formatDistanceKm(d.distanceKm) ? ` • ${formatDistanceKm(d.distanceKm)}` : ''}
                          </option>
                        ))}
                      </select>

                      {workForm.attachDrive1 && selectedDrive1ToAttach && (
                        <div className={`text-[10px] flex items-center justify-between ${textMuted} px-1`}>
                          <span className="truncate">
                            {formatLocationLabel(selectedDrive1ToAttach.pointA)} → {formatLocationLabel(selectedDrive1ToAttach.pointB)}
                          </span>
                          <span style={{ color: neon }} className="font-bold shrink-0 ml-2">
                            {formatDuration(selectedDrive1ToAttach.netDriveMinutes)}
                            {formatDistanceKm(selectedDrive1ToAttach.distanceKm)
                              ? ` • ${formatDistanceKm(selectedDrive1ToAttach.distanceKm)}`
                              : ''}
                          </span>
                        </div>
                      )}
                    </div>

                    <div className={`border-t ${isDark ? 'border-slate-800/80' : 'border-slate-200'}`}></div>

                    <div className="space-y-1.5">
                      <label className="flex items-center justify-between gap-2 cursor-pointer">
                        <span className="text-[11px] font-bold" style={workForm.attachDrive2 ? { color: neon } : {}}>
                          {t.drive2Label}
                        </span>
                        <input
                          type="checkbox"
                          checked={workForm.attachDrive2 && Boolean(selectedDrive2ToAttach)}
                          onChange={(e) => setWorkForm({ ...workForm, attachDrive2: e.target.checked })}
                          style={{ accentColor: neon }}
                          className="w-4 h-4 rounded shrink-0"
                        />
                      </label>

                      <select
                        value={selectedDrive2ToAttach ? String(selectedDrive2ToAttach.id) : ''}
                        onChange={(e) =>
                          setWorkForm({
                            ...workForm,
                            selectedDriveId2: e.target.value,
                            attachDrive2: true
                          })
                        }
                        className={`w-full min-w-0 h-10 rounded-lg px-2.5 text-[11px] font-semibold border focus:outline-none ${bgInput}`}
                      >
                        {sortedDrivesForSelect.map((d) => (
                          <option key={d.id} value={String(d.id)}>
                            {d.date === workForm.date ? '★ ' : ''}
                            {d.date} ({d.startTime}-{d.endTime}) • {formatLocationLabel(d.pointA)} → {formatLocationLabel(d.pointB)}
                            {formatDistanceKm(d.distanceKm) ? ` • ${formatDistanceKm(d.distanceKm)}` : ''}
                          </option>
                        ))}
                      </select>

                      {workForm.attachDrive2 && selectedDrive2ToAttach && (
                        <div className={`text-[10px] flex items-center justify-between ${textMuted} px-1`}>
                          <span className="truncate">
                            {formatLocationLabel(selectedDrive2ToAttach.pointA)} → {formatLocationLabel(selectedDrive2ToAttach.pointB)}
                          </span>
                          <span style={{ color: neon }} className="font-bold shrink-0 ml-2">
                            {formatDuration(selectedDrive2ToAttach.netDriveMinutes)}
                            {formatDistanceKm(selectedDrive2ToAttach.distanceKm)
                              ? ` • ${formatDistanceKm(selectedDrive2ToAttach.distanceKm)}`
                              : ''}
                          </span>
                        </div>
                      )}
                    </div>
                  </div>
                ) : (
                  <p className={`text-[11px] ${textMuted}`}>
                    {t.noCompletedDrives}
                  </p>
                )}
              </div>

              <div
                style={{ borderColor: `${neon}66` }}
                className={`h-11 px-3.5 rounded-xl border ${isDark ? 'bg-[#0b0d12]' : 'bg-slate-50'} flex justify-between items-center`}
              >
                {activeWorkShift.status === 'working' && !manualTimeMode ? (
                  <>
                    <div className="text-xs">
                      <span className={textMuted}>{t.inShort} </span>
                      <strong>{workForm.startTime}</strong>
                    </div>
                    <div className="text-xs font-extrabold" style={{ color: neon }}>
                      {t.waitingFinishWork}
                    </div>
                  </>
                ) : (
                  <>
                    <div className="text-xs">
                      <span className={textMuted}>{t.totalShort} </span>
                      <strong>{formatDuration(formWorkedMinutes)}</strong>
                    </div>
                    <div className="text-xs font-extrabold" style={{ color: neon }}>
                      {t.overtimeShort} +{formatDuration(formOvertimeMinutes)}
                    </div>
                  </>
                )}
              </div>

              <div>
                <label className={`block text-[11px] font-semibold ${textMuted} mb-1`}>{t.noteLabel}</label>
                <input
                  type="text"
                  placeholder={t.notePlaceholder}
                  value={workForm.note}
                  onChange={(e) => setWorkForm({ ...workForm, note: e.target.value })}
                  className={inputBaseClass}
                />
              </div>

              <button
                type="submit"
                style={{ backgroundColor: neon, boxShadow: `0 0 14px ${neon}55` }}
                className="w-full h-12 px-4 text-white font-bold rounded-xl text-xs tracking-wide flex items-center justify-center transition active:scale-95"
              >
                {t.saveWorkBtn}
              </button>
            </form>
          </div>
        )}

        {/* ==================== 3. ARAÇ KULLANIMI ==================== */}
        {activeTab === 'vehicle' && (
          <div className="space-y-4">
            {/* KAYITLI ARAÇLARIM */}
            <div style={neonCardStyle} className={`${bgCard} rounded-2xl border overflow-hidden`}>
              <button
                type="button"
                onClick={() => setVehiclesSectionOpen(!vehiclesSectionOpen)}
                className="w-full p-4 flex items-center justify-between text-left"
              >
                <div className="flex items-center gap-2">
                  <Car size={16} style={{ color: neon }} />
                  <span className="text-sm font-bold">
                    {t.myVehicles} ({settings.vehicles.length})
                  </span>
                </div>
                {vehiclesSectionOpen ? (
                  <ChevronUp size={18} style={{ color: neon }} />
                ) : (
                  <ChevronDown size={18} className={textMuted} />
                )}
              </button>

              {vehiclesSectionOpen && (
                <div className="px-4 pb-4 pt-2 space-y-3 border-t border-slate-800/40">
                  <div className="flex gap-2">
                    <input
                      type="text"
                      placeholder={t.vehiclePlaceholder}
                      value={newVehicleInput}
                      onChange={(e) => setNewVehicleInput(e.target.value)}
                      className={`flex-1 min-w-0 h-11 rounded-xl px-3.5 text-xs font-semibold border focus:outline-none ${bgInput}`}
                    />
                    <button
                      type="button"
                      onClick={() => {
                        if (newVehicleInput.trim()) {
                          const trimmed = newVehicleInput.trim();
                          const updated = [...settings.vehicles, trimmed];
                          updateSettings({ ...settings, vehicles: updated });
                          if (!driveSession.vehicle) {
                            setDriveSession({ ...driveSession, vehicle: trimmed });
                          }
                          if (!workForm.vehicle) {
                            setWorkForm({ ...workForm, vehicle: trimmed });
                          }
                          setNewVehicleInput('');
                          showToast(t.toastVehicleAdded);
                        }
                      }}
                      style={{ backgroundColor: neon }}
                      className="w-11 h-11 text-white rounded-xl flex items-center justify-center shrink-0 transition active:scale-95"
                    >
                      <Plus size={18} />
                    </button>
                  </div>

                  {settings.vehicles.length === 0 ? (
                    <p className={`text-xs text-center py-2 ${textMuted}`}>
                      {t.noVehiclesMsg}
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {settings.vehicles.map((v, idx) => (
                        <div
                          key={idx}
                          className={`h-11 flex justify-between items-center px-3.5 rounded-xl border text-xs font-semibold ${
                            isDark ? 'bg-[#0b0d12] border-slate-800' : 'bg-slate-50 border-slate-200'
                          }`}
                        >
                          <span className="truncate">{v}</span>
                          <button
                            onClick={() => {
                              const remaining = settings.vehicles.filter((_, i) => i !== idx);
                              updateSettings({
                                ...settings,
                                vehicles: remaining
                              });
                              if (driveSession.vehicle === v) {
                                setDriveSession({ ...driveSession, vehicle: remaining[0] || '' });
                              }
                            }}
                            className="w-8 h-8 flex items-center justify-center text-slate-400 hover:text-rose-500 shrink-0"
                          >
                            <Trash2 size={15} />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* KAYITLI ŞOFÖRLER */}
            <div style={neonCardStyle} className={`${bgCard} rounded-2xl border overflow-hidden`}>
              <button
                type="button"
                onClick={() => setDriversSectionOpen(!driversSectionOpen)}
                className="w-full p-4 flex items-center justify-between text-left"
              >
                <div className="flex items-center gap-2">
                  <Users size={16} style={{ color: neon }} />
                  <span className="text-sm font-bold">
                    {t.myDrivers} ({settings.coDrivers.length})
                  </span>
                </div>
                {driversSectionOpen ? (
                  <ChevronUp size={18} style={{ color: neon }} />
                ) : (
                  <ChevronDown size={18} className={textMuted} />
                )}
              </button>

              {driversSectionOpen && (
                <div className="px-4 pb-4 pt-2 space-y-3 border-t border-slate-800/40">
                  <div className="flex gap-2">
                    <input
                      type="text"
                      placeholder={t.driverPlaceholder}
                      value={newCoDriverInput}
                      onChange={(e) => setNewCoDriverInput(e.target.value)}
                      className={`flex-1 min-w-0 h-11 rounded-xl px-3.5 text-xs font-semibold border focus:outline-none ${bgInput}`}
                    />
                    <button
                      type="button"
                      onClick={() => {
                        if (newCoDriverInput.trim()) {
                          const updated = [...settings.coDrivers, newCoDriverInput.trim()];
                          updateSettings({ ...settings, coDrivers: updated });
                          setNewCoDriverInput('');
                          showToast(t.toastDriverAdded);
                        }
                      }}
                      style={{ backgroundColor: neon }}
                      className="w-11 h-11 text-white rounded-xl flex items-center justify-center shrink-0 transition active:scale-95"
                    >
                      <Plus size={18} />
                    </button>
                  </div>

                  {settings.coDrivers.length === 0 ? (
                    <p className={`text-xs text-center py-2 ${textMuted}`}>
                      {t.noDriversMsg}
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {settings.coDrivers.map((driver, idx) => (
                        <div
                          key={idx}
                          className={`h-11 flex justify-between items-center px-3.5 rounded-xl border text-xs font-semibold ${
                            isDark ? 'bg-[#0b0d12] border-slate-800' : 'bg-slate-50 border-slate-200'
                          }`}
                        >
                          <span className="truncate">{driver}</span>
                          <button
                            onClick={() =>
                              updateSettings({
                                ...settings,
                                coDrivers: settings.coDrivers.filter((_, i) => i !== idx)
                              })
                            }
                            className="w-8 h-8 flex items-center justify-center text-slate-400 hover:text-rose-500 shrink-0"
                          >
                            <Trash2 size={15} />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* TAKVİM & ARAÇ FİLTRELİ KULLANIM GEÇMİŞİ */}
            <div style={neonCardStyle} className={`${bgCard} p-4 rounded-2xl border space-y-3`}>
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-bold flex items-center gap-2 min-w-0">
                  <Calendar size={16} style={{ color: neon }} className="shrink-0" />
                  <span className="truncate">{t.vehicleHistory}</span>
                </h2>

                <div className="flex items-center gap-1.5 shrink-0">
                  {settings.vehicles.length > 1 && (
                    <button
                      type="button"
                      onClick={() => setVehicleFilterOpen(!vehicleFilterOpen)}
                      style={
                        vehicleFilterName !== 'ALL' || vehicleFilterOpen
                          ? { backgroundColor: `${neon}20`, borderColor: neon, color: neon }
                          : { borderColor: `${neon}66`, color: neon }
                      }
                      className="w-8 h-8 rounded-lg border flex items-center justify-center shrink-0 transition active:scale-95 relative"
                      title={t.filterByVehicleTitle}
                    >
                      <Filter size={14} />
                      {vehicleFilterName !== 'ALL' && (
                        <span
                          style={{ backgroundColor: neon }}
                          className="w-2 h-2 rounded-full absolute -top-0.5 -right-0.5"
                        />
                      )}
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => setShowAllVehicleDates(!showAllVehicleDates)}
                    style={{ color: neon, borderColor: `${neon}66` }}
                    className="h-8 px-3 text-[11px] font-bold rounded-lg border flex items-center justify-center shrink-0"
                  >
                    {showAllVehicleDates ? t.selectDateBtn : t.viewAllBtn}
                  </button>
                </div>
              </div>

              {/* ARAÇ FİLTRELEME AÇILIR MENÜSÜ (1'DEN FAZLA ARAÇ VARSA) */}
              {settings.vehicles.length > 1 && vehicleFilterOpen && (
                <div
                  style={{ borderColor: `${neon}66` }}
                  className={`p-2.5 rounded-xl border space-y-1.5 ${
                    isDark ? 'bg-[#0b0d12]' : 'bg-slate-50'
                  }`}
                >
                  <div className="flex items-center justify-between px-1 pb-0.5">
                    <span className="text-[11px] font-bold" style={{ color: neon }}>
                      {t.filterByVehicleTitle}
                    </span>
                    <button
                      type="button"
                      onClick={() => setVehicleFilterOpen(false)}
                      className="text-slate-400 hover:text-white"
                    >
                      <X size={14} />
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      setVehicleFilterName('ALL');
                      setVehicleFilterOpen(false);
                    }}
                    style={
                      vehicleFilterName === 'ALL'
                        ? { borderColor: neon, color: neon, backgroundColor: `${neon}1A` }
                        : {}
                    }
                    className={`w-full h-9 px-3 rounded-lg border text-xs font-bold flex items-center justify-between transition ${
                      vehicleFilterName === 'ALL'
                        ? ''
                        : isDark
                        ? 'border-slate-800 text-slate-300'
                        : 'border-slate-200 text-slate-700'
                    }`}
                  >
                    <span>{t.allVehiclesOption}</span>
                    {vehicleFilterName === 'ALL' && <Check size={14} />}
                  </button>

                  {settings.vehicles.map((v, idx) => {
                    const isSelected = vehicleFilterName === v;
                    return (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => {
                          setVehicleFilterName(v);
                          setVehicleFilterOpen(false);
                        }}
                        style={
                          isSelected
                            ? { borderColor: neon, color: neon, backgroundColor: `${neon}1A` }
                            : {}
                        }
                        className={`w-full h-9 px-3 rounded-lg border text-xs font-bold flex items-center justify-between gap-2 transition ${
                          isSelected
                            ? ''
                            : isDark
                            ? 'border-slate-800 text-slate-300'
                            : 'border-slate-200 text-slate-700'
                        }`}
                      >
                        <span className="truncate">
                          {idx + 1}. {v}
                        </span>
                        {isSelected && <Check size={14} className="shrink-0" />}
                      </button>
                    );
                  })}
                </div>
              )}

              {/* AKTİF ARAÇ FİLTRESİ ETİKETİ */}
              {settings.vehicles.length > 1 && vehicleFilterName !== 'ALL' && (
                <div className="flex items-center justify-between gap-2">
                  <span
                    style={{ borderColor: `${neon}55`, backgroundColor: `${neon}14`, color: neon }}
                    className="h-7 px-2.5 rounded-lg border text-[11px] font-bold inline-flex items-center gap-1.5 truncate"
                  >
                    <Filter size={11} className="shrink-0" />
                    <span className="truncate">
                      {t.activeFilterLabel}{' '}
                      {selectedVehicleFilterIndex >= 0
                        ? `${selectedVehicleFilterIndex + 1}. ${vehicleFilterName}`
                        : vehicleFilterName}
                    </span>
                    <button
                      type="button"
                      onClick={() => setVehicleFilterName('ALL')}
                      className="ml-0.5 hover:opacity-75 shrink-0"
                    >
                      <X size={12} />
                    </button>
                  </span>
                </div>
              )}

              {!showAllVehicleDates && (
                <input
                  type="date"
                  value={vehicleDateFilter}
                  onChange={(e) => setVehicleDateFilter(e.target.value)}
                  className={inputBaseClass}
                />
              )}

              <div className="space-y-2.5 pt-1">
                {filteredVehicleDriveLogs.map((d) => (
                  <div
                    key={d.id}
                    onClick={() => {
                      setEditingKmMode(false);
                      setDetailModal({ type: 'drive', data: d });
                    }}
                    className={`p-3.5 rounded-xl border space-y-2 cursor-pointer active:scale-[0.98] transition ${
                      isDark ? 'bg-[#0b0d12] border-slate-800' : 'bg-slate-50 border-slate-200'
                    }`}
                  >
                    <div className="flex justify-between items-center gap-2">
                      <span className="text-xs font-bold truncate" style={{ color: neon }}>
                        {d.vehicle}
                      </span>
                      <div className="flex items-center gap-1 shrink-0">
                        <span className={`text-[11px] font-semibold ${textMuted}`}>{d.date}</span>
                        <ChevronRight size={14} style={{ color: neon }} />
                        <button
                          type="button"
                          onClick={(e) => handleDeleteDriveLog(d.id, e)}
                          className="w-7 h-7 flex items-center justify-center text-slate-400 hover:text-rose-500 rounded-lg"
                          title={t.deleteDriveTitle}
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </div>

                    <div className="text-xs font-semibold flex items-center gap-1.5 flex-wrap">
                      <MapPin size={13} style={{ color: neon }} className="shrink-0" />
                      <span>{formatLocationLabel(d.pointA)}</span>
                      <ArrowRight size={12} className={textMuted} />
                      <span>{formatLocationLabel(d.pointB)}</span>
                    </div>

                    <div className="flex justify-between items-center gap-2 text-[11px]">
                      <span className={`${textMuted} truncate`}>
                        {d.startTime} - {d.endTime} • {renderDriverSummaryLabel(d)}
                      </span>
                      <div className="flex items-center gap-1.5 shrink-0">
                        {formatDistanceKm(d.distanceKm) && (
                          <span
                            style={{ backgroundColor: `${neon}1F`, color: neon }}
                            className="font-extrabold px-2 py-0.5 rounded-full"
                          >
                            {formatDistanceKm(d.distanceKm)}
                          </span>
                        )}
                        <span className="font-bold" style={{ color: neon }}>
                          {formatDuration(d.netDriveMinutes)} {t.netShort}
                        </span>
                      </div>
                    </div>
                  </div>
                ))}

                {filteredVehicleDriveLogs.length === 0 && (
                  <p className={`text-center text-xs py-6 ${textMuted}`}>
                    {t.noDrivesOnDate}
                  </p>
                )}

              </div>
            </div>
          </div>
        )}

        {/* ==================== 4. GEÇMİŞ & RAPOR (SADE LOG) ==================== */}
        {activeTab === 'log' && (
          <div className="space-y-3">
            <div style={neonCardStyle} className={`${bgCard} p-3.5 rounded-2xl border space-y-2.5`}>
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold flex items-center gap-1.5">
                  <Calendar size={15} style={{ color: neon }} />
                  <span>{t.dayFilterTitle}</span>
                </span>
                <button
                  onClick={() => setShowAllLogs(!showAllLogs)}
                  style={{ color: neon, borderColor: `${neon}66` }}
                  className="h-8 px-3 text-[11px] font-bold rounded-lg border flex items-center justify-center shrink-0"
                >
                  {showAllLogs ? t.singleDayBtn : t.allDaysBtn}
                </button>
              </div>

              {!showAllLogs && (
                <input
                  type="date"
                  value={logDateFilter}
                  onChange={(e) => setLogDateFilter(e.target.value)}
                  className={inputBaseClass}
                />
              )}
            </div>

            <div className="space-y-2.5">
              {visibleWorkLogs
                .filter((w) => showAllLogs || w.date === logDateFilter)
                .map((w) => (
                  <div
                    key={w.id}
                    style={neonCardStyle}
                    className={`${bgCard} p-3.5 rounded-2xl border flex justify-between items-start gap-2`}
                  >
                    <div className="space-y-1 flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <span
                          style={{ backgroundColor: `${neon}22`, color: neon }}
                          className="text-[11px] font-bold px-2 py-0.5 rounded"
                        >
                          {w.date}
                        </span>
                        <span className={`text-xs font-semibold ${textMuted}`}>
                          {w.startTime} - {w.endTime}
                        </span>
                      </div>
                      <p className="text-sm font-bold">{w.site}</p>
                      {w.vehicle && (
                        <p className={`text-xs flex items-center gap-1.5 font-medium ${textMuted}`}>
                          <Car size={12} style={{ color: neon }} />
                          <span>{w.vehicle}</span>
                        </p>
                      )}
                      {w.note && <p className={`text-xs ${textMuted}`}>{w.note}</p>}
                      <div className="flex items-center justify-between gap-2 pt-1 flex-wrap">
                        <div className="text-xs font-semibold">
                          {t.overtimeShort} <span style={{ color: neon }}>{formatDuration(w.overtimeMinutes)}</span>
                        </div>

                        {w.attachedDrives && w.attachedDrives.length > 0 && (
                          <div className="flex items-center gap-1.5 flex-wrap">
                            {w.attachedDrives.map((drv, idx) => (
                              <button
                                key={idx}
                                type="button"
                                onClick={() => {
                                  setEditingKmMode(false);
                                  setDetailModal({ type: 'drive', data: drv });
                                }}
                                style={{ borderColor: `${neon}66`, color: neon, backgroundColor: `${neon}14` }}
                                className="h-7 px-2.5 rounded-lg border text-[11px] font-bold inline-flex items-center gap-1 transition active:scale-95"
                              >
                                <Navigation size={11} />
                                <span>
                                  {getAttachedTripLabel(drv, idx, w.attachedDrives.length)}
                                </span>
                                <ChevronRight size={12} />
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>

                    <button
                      onClick={() => handleDeleteWorkLog(w.id)}
                      className="w-8 h-8 flex items-center justify-center text-slate-400 hover:text-rose-500 shrink-0"
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                ))}

              {visibleWorkLogs.filter((w) => showAllLogs || w.date === logDateFilter).length === 0 && (
                <p className={`text-center text-xs py-10 ${textMuted}`}>
                  {t.noLogsOnDate}
                </p>
              )}
            </div>
          </div>
        )}

        {/* ==================== 5. AYARLAR ==================== */}
        {activeTab === 'settings' && (
          <div className="space-y-4">
            {/* 0. EKİP MODU */}
            <button
              type="button"
              onClick={() => setTeamOpen(true)}
              style={neonCardStyle}
              className={`${bgCard} w-full p-4 rounded-2xl border flex items-center justify-between gap-3 text-left`}
            >
              <span className="flex items-center gap-3 min-w-0">
                <Users size={18} style={{ color: neon }} />
                <span className="min-w-0">
                  <span className="block text-sm font-bold">Ekip</span>
                  <span className={`block text-[11px] ${textMuted} truncate`}>
                    {team.membership?.company
                      ? `${team.membership.company.name} · ${
                          team.membership.member?.status === 'pending'
                            ? 'onay bekliyor'
                            : team.membership.member?.role === 'owner'
                              ? 'yönetici'
                              : 'çalışan'
                        }`
                      : 'Şirket kur ya da davet koduyla ekibe katıl'}
                  </span>
                </span>
              </span>
              <ChevronRight size={18} className={textMuted} />
            </button>

            {/* 1. KULLANICI BİLGİSİ (İSİM SOYİSİM + TELEFON HAFIZASI) */}
            <div style={neonCardStyle} className={`${bgCard} p-4 rounded-2xl border space-y-3`}>
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-bold flex items-center gap-2">
                  <User size={16} style={{ color: neon }} />
                  <span>{t.userInfoTitle}</span>
                </h2>
              </div>

              <div>
                <label className={`block text-[11px] font-semibold ${textMuted} mb-1`}>
                  {t.fullNameLabel}
                </label>
                <input
                  type="text"
                  placeholder={t.fullNamePlaceholder}
                  value={settings.userName}
                  onChange={(e) => updateSettings({ ...settings, userName: e.target.value })}
                  className={inputBaseClass}
                />
              </div>

              <div className={`text-[11px] ${textMuted}`}>
                {t.driveAppearanceLabel}{' '}
                <strong style={{ color: neon }}>{displayDriverName('Ben')}</strong>
              </div>
            </div>

            {/* 2. NORMAL ÇALIŞMA SAATLERİ */}
            <div style={neonCardStyle} className={`${bgCard} p-4 rounded-2xl border space-y-3`}>
              <h2 className="text-sm font-bold flex items-center gap-2">
                <Clock size={16} style={{ color: neon }} />
                <span>{t.normalHoursTitle}</span>
              </h2>
              <p className={`text-xs ${textMuted}`}>
                {t.normalHoursDesc}
              </p>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className={`block text-[11px] font-semibold ${textMuted} mb-1`}>{t.shiftStartLabel}</label>
                  <input
                    type="time"
                    value={settings.normalStart}
                    onChange={(e) => updateSettings({ ...settings, normalStart: e.target.value })}
                    className={inputBaseClass}
                  />
                </div>
                <div>
                  <label className={`block text-[11px] font-semibold ${textMuted} mb-1`}>{t.shiftEndLabel}</label>
                  <input
                    type="time"
                    value={settings.normalEnd}
                    onChange={(e) => updateSettings({ ...settings, normalEnd: e.target.value })}
                    className={inputBaseClass}
                  />
                </div>
              </div>
              <div className={`text-xs font-semibold ${textMuted}`}>
                {t.dailyStandardLabel} <span className={isDark ? 'text-white' : 'text-slate-900'}>{formatDuration(diffMinutes(settings.normalStart, settings.normalEnd))}</span>
              </div>

              <div className="space-y-1.5 pt-1">
                <span className={`block text-[11px] font-semibold ${textMuted}`}>{t.workDaysLabel}</span>
                <div className="grid grid-cols-7 gap-1">
                  {[1, 2, 3, 4, 5, 6, 0].map((d) => {
                    const on = workDays.includes(d);
                    return (
                      <button
                        key={d}
                        type="button"
                        onClick={() =>
                          updateSettings({
                            ...settings,
                            workDays: on ? workDays.filter((x) => x !== d) : [...workDays, d].sort()
                          })
                        }
                        style={on ? { backgroundColor: neon, borderColor: neon, color: '#fff' } : {}}
                        className={`h-9 rounded-lg border text-[11px] font-bold transition active:scale-95 ${
                          on ? '' : isDark ? 'border-slate-800 text-slate-400' : 'border-slate-200 text-slate-500'
                        }`}
                      >
                        {t.dayNames[d]}
                      </button>
                    );
                  })}
                </div>
                <p className={`text-[11px] ${textMuted}`}>{t.workDaysHint}</p>
              </div>

              <div className={`pt-3 border-t space-y-3 ${isDark ? 'border-slate-800/80' : 'border-slate-200'}`}>
                <button
                  type="button"
                  onClick={() =>
                    updateSettings({
                      ...settings,
                      shift2Enabled: !settings.shift2Enabled,
                      activeShift: settings.shift2Enabled ? 1 : settings.activeShift
                    })
                  }
                  className="w-full flex items-center justify-between gap-3 text-left"
                >
                  <span className="text-xs font-semibold">{t.shift2Toggle}</span>
                  <span
                    style={{ backgroundColor: settings.shift2Enabled ? neon : undefined }}
                    className={`relative w-11 h-6 rounded-full shrink-0 transition ${settings.shift2Enabled ? '' : isDark ? 'bg-slate-700' : 'bg-slate-300'}`}
                  >
                    <span
                      className={`absolute top-0.5 w-5 h-5 rounded-full bg-white shadow transition-all ${settings.shift2Enabled ? 'left-[22px]' : 'left-0.5'}`}
                    />
                  </span>
                </button>
                {settings.shift2Enabled && (
                  <div className="grid grid-cols-2 gap-3">
                    <span className="col-span-2 text-xs font-bold -mb-1">{t.shift2Name}</span>
                    <div>
                      <label className={`block text-[11px] font-semibold ${textMuted} mb-1`}>{t.shiftStartLabel}</label>
                      <input
                        type="time"
                        value={settings.shift2Start || '20:00'}
                        onChange={(e) => updateSettings({ ...settings, shift2Start: e.target.value })}
                        className={inputBaseClass}
                      />
                    </div>
                    <div>
                      <label className={`block text-[11px] font-semibold ${textMuted} mb-1`}>{t.shiftEndLabel}</label>
                      <input
                        type="time"
                        value={settings.shift2End || '06:00'}
                        onChange={(e) => updateSettings({ ...settings, shift2End: e.target.value })}
                        className={inputBaseClass}
                      />
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* HATIRLATMALAR */}
            <div style={neonCardStyle} className={`${bgCard} p-4 rounded-2xl border space-y-3`}>
              <h2 className="text-sm font-bold flex items-center gap-2">
                <Bell size={16} style={{ color: neon }} />
                <span>{t.remindersTitle}</span>
              </h2>
              <p className={`text-xs ${textMuted}`}>{t.remindersDesc}</p>
              {[
                { key: 'reminderEnd', label: t.reminderEndLabel, on: settings.reminderEnd !== false }
              ].map((r) => (
                <button
                  key={r.key}
                  type="button"
                  onClick={() => toggleReminder(r.key)}
                  className="w-full flex items-center justify-between gap-3 text-left"
                >
                  <span className="text-xs font-semibold">{r.label}</span>
                  <span
                    style={{ backgroundColor: r.on ? neon : undefined }}
                    className={`relative w-11 h-6 rounded-full shrink-0 transition ${r.on ? '' : isDark ? 'bg-slate-700' : 'bg-slate-300'}`}
                  >
                    <span
                      className={`absolute top-0.5 w-5 h-5 rounded-full bg-white shadow transition-all ${r.on ? 'left-[22px]' : 'left-0.5'}`}
                    />
                  </span>
                </button>
              ))}
              {settings.reminderEnd !== false && (
                <div>
                  <label className={`block text-[11px] font-semibold ${textMuted} mb-1`}>{t.endCheckDelayLabel}</label>
                  <div className="grid grid-cols-4 gap-1.5">
                    {[0, 15, 30, 60].map((mins) => {
                      const selected = Number(settings.endCheckDelay ?? 30) === mins;
                      return (
                        <button
                          key={mins}
                          type="button"
                          onClick={() => updateSettings({ ...settings, endCheckDelay: mins })}
                          style={selected ? { backgroundColor: neon, borderColor: neon } : undefined}
                          className={`h-9 rounded-xl border text-[11px] font-bold transition active:scale-95 ${selected ? 'text-white' : bgInput}`}
                        >
                          +{mins} {t.minutesShort}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            {/* WIDGET VE CANLI ETKİNLİK (yalnızca iPhone) */}
            {Capacitor.getPlatform() === 'ios' && (
              <div style={neonCardStyle} className={`${bgCard} p-4 rounded-2xl border space-y-3`}>
                <h2 className="text-sm font-bold flex items-center gap-2">
                  <Smartphone size={16} style={{ color: neon }} />
                  <span>{t.widgetLiveTitle}</span>
                </h2>
                <p className={`text-xs ${textMuted}`}>{t.widgetLiveDesc}</p>
                {[
                  { key: 'widgetShowDrive', label: t.widgetShowDriveLabel, on: settings.widgetShowDrive !== false },
                  { key: 'liveActivity', label: t.liveActivityLabel, on: settings.liveActivity === true }
                ].map((r) => (
                  <button
                    key={r.key}
                    type="button"
                    onClick={() => toggleWidgetOption(r.key, !r.on)}
                    className="w-full flex items-center justify-between gap-3 text-left"
                  >
                    <span className="text-xs font-semibold">{r.label}</span>
                    <span
                      style={{ backgroundColor: r.on ? neon : undefined }}
                      className={`relative w-11 h-6 rounded-full shrink-0 transition ${r.on ? '' : isDark ? 'bg-slate-700' : 'bg-slate-300'}`}
                    >
                      <span
                        className={`absolute top-0.5 w-5 h-5 rounded-full bg-white shadow transition-all ${r.on ? 'left-[22px]' : 'left-0.5'}`}
                      />
                    </span>
                  </button>
                ))}
              </div>
            )}

            {/* AKILLI EK MESAİ (yalnızca eklenti etkinse; App Store ilk sürümünde kapalı) */}
            {geofenceSupported && (
            <div style={neonCardStyle} className={`${bgCard} p-4 rounded-2xl border space-y-3`}>
              <h2 className="text-sm font-bold flex items-center gap-2">
                <MapPin size={16} style={{ color: neon }} />
                <span>{t.smartOtTitle}</span>
              </h2>
              <p className={`text-xs ${textMuted}`}>{t.smartOtDesc}</p>

              {!geofenceSupported ? (
                <p className={`text-xs font-semibold ${textMuted}`}>{t.smartOtIosOnly}</p>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={toggleSmartOvertime}
                    className="w-full flex items-center justify-between gap-3 text-left"
                  >
                    <span className="text-xs font-semibold">{t.smartOtToggle}</span>
                    <span
                      style={{ backgroundColor: smartOvertimeOn ? neon : undefined }}
                      className={`relative w-11 h-6 rounded-full shrink-0 transition ${smartOvertimeOn ? '' : isDark ? 'bg-slate-700' : 'bg-slate-300'}`}
                    >
                      <span
                        className={`absolute top-0.5 w-5 h-5 rounded-full bg-white shadow transition-all ${smartOvertimeOn ? 'left-[22px]' : 'left-0.5'}`}
                      />
                    </span>
                  </button>

                  {smartOvertimeOn && (
                    <div className="space-y-1.5">
                      <span className={`block text-[11px] font-semibold ${textMuted}`}>{t.overtimeModeLabel}</span>
                      <div className="grid grid-cols-2 gap-1.5">
                        {[
                          { key: 'ask', label: t.modeAsk },
                          { key: 'auto', label: t.modeAuto }
                        ].map((m) => {
                          const selected = (settings.overtimeMode === 'auto' ? 'auto' : 'ask') === m.key;
                          return (
                            <button
                              key={m.key}
                              type="button"
                              onClick={() => updateSettings({ ...settings, overtimeMode: m.key })}
                              style={selected ? { backgroundColor: neon, borderColor: neon } : undefined}
                              className={`h-9 rounded-xl border text-[11px] font-bold transition active:scale-95 ${selected ? 'text-white' : bgInput}`}
                            >
                              {m.label}
                            </button>
                          );
                        })}
                      </div>
                      <p className={`text-[11px] ${textMuted}`}>
                        {settings.overtimeMode === 'auto' ? t.modeAutoDesc : t.modeAskDesc}
                      </p>
                    </div>
                  )}

                  {smartOvertimeOn && geoAuth !== 'always' && (
                    <div
                      style={{ borderColor: `${neon}66` }}
                      className="p-2.5 rounded-xl border flex items-center justify-between gap-2"
                    >
                      <span className="text-[11px] font-semibold">{t.smartOtNeedAlways}</span>
                      <button
                        type="button"
                        onClick={handleGrantAlways}
                        style={{ backgroundColor: neon }}
                        className="h-8 px-3 rounded-lg text-[11px] font-bold text-white shrink-0"
                      >
                        {geoAuth === 'denied' || geoAuth === 'whenInUse' ? t.smartOtOpenSettings : t.smartOtGrant}
                      </button>
                    </div>
                  )}

                  {smartOvertimeOn && (
                    <div className="space-y-2">
                      <span className={`block text-[11px] font-semibold ${textMuted}`}>{t.smartOtSitesLabel}</span>
                      {workSites.length === 0 && (
                        <p className={`text-[11px] ${textMuted}`}>{t.smartOtNoSites}</p>
                      )}
                      {workSites.map((site) => (
                        <div
                          key={site.id}
                          className={`flex items-center justify-between gap-2 px-3 h-10 rounded-xl border ${bgInput}`}
                        >
                          <span className="text-xs font-semibold truncate flex items-center gap-1.5">
                            <MapPin size={12} style={{ color: neon }} />
                            {site.name}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleRemoveWorkSite(site.id)}
                            className="w-8 h-8 flex items-center justify-center text-slate-400 hover:text-rose-500 shrink-0"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      ))}
                      <div className="flex gap-2">
                        <input
                          type="text"
                          value={siteNameInput}
                          onChange={(e) => setSiteNameInput(e.target.value)}
                          placeholder={t.smartOtSiteName}
                          className={`${inputBaseClass} flex-1 min-w-0`}
                        />
                        <button
                          type="button"
                          disabled={siteBusy || workSites.length >= 20}
                          onClick={handleAddWorkSite}
                          style={{ backgroundColor: neon }}
                          className="h-11 px-3 rounded-xl text-[11px] font-bold text-white shrink-0 flex items-center gap-1 active:scale-95 disabled:opacity-60"
                        >
                          <Plus size={14} />
                          <span>{t.smartOtAddSite}</span>
                        </button>
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>
            )}

            {/* 3. MESAİ ÜCRETİ & GÖSTER/GİZLE */}
            <div style={neonCardStyle} className={`${bgCard} p-4 rounded-2xl border space-y-3.5`}>
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold">{t.overtimePayTitle}</h2>
                <button
                  type="button"
                  onClick={() => updateSettings({ ...settings, showSalary: !settings.showSalary })}
                  style={{ borderColor: `${neon}66`, color: neon }}
                  className="h-8 px-3 flex items-center justify-center gap-1.5 text-xs font-bold rounded-xl border shrink-0"
                >
                  {settings.showSalary ? <Eye size={14} /> : <EyeOff size={14} />}
                  <span>{settings.showSalary ? t.hide : t.show}</span>
                </button>
              </div>

              <div>
                <label className={`block text-[11px] font-semibold ${textMuted} mb-1`}>{t.currencyLabel}</label>
                <div className="grid grid-cols-6 gap-1.5">
                  {CURRENCIES.map((c) => {
                    const selected = (settings.currency || 'TRY') === c.code;
                    return (
                      <button
                        key={c.code}
                        type="button"
                        onClick={() => updateSettings({ ...settings, currency: c.code })}
                        style={selected ? { backgroundColor: neon, borderColor: neon } : undefined}
                        className={`h-10 rounded-xl border text-[11px] font-bold flex flex-col items-center justify-center leading-tight transition active:scale-95 ${
                          selected ? 'text-white' : bgInput
                        }`}
                      >
                        <span>{c.symbol}</span>
                        <span className="text-[9px] opacity-70">{c.code}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className={`block text-[11px] font-semibold ${textMuted} mb-1`}>{t.hourlyRateLabel}</label>
                {settings.showSalary ? (
                  <input
                    type="number"
                    value={settings.hourlyRate}
                    onChange={(e) => updateSettings({ ...settings, hourlyRate: Number(e.target.value) })}
                    className={inputBaseClass}
                  />
                ) : (
                  <div className={`w-full h-11 rounded-xl px-3.5 text-xs font-bold border tracking-widest flex items-center ${bgInput}`}>
                    {t.perHourMasked}
                  </div>
                )}
              </div>
            </div>

            {/* 4. NEON ÇİZGİ RENGİ ÖZELLEŞTİRME */}
            <div style={neonCardStyle} className={`${bgCard} p-4 rounded-2xl border space-y-3`}>
              <h3 className="text-sm font-bold flex items-center gap-2">
                <Palette size={16} style={{ color: neon }} />
                <span>{t.neonColorTitle}</span>
              </h3>

              <div className="flex items-center justify-between gap-2 pt-1">
                {NEON_PRESETS.map((preset) => (
                  <button
                    key={preset.hex}
                    onClick={() => updateSettings({ ...settings, neonColor: preset.hex })}
                    style={{
                      backgroundColor: preset.hex,
                      boxShadow: neon === preset.hex ? `0 0 14px ${preset.hex}` : 'none'
                    }}
                    className={`w-9 h-9 rounded-full shrink-0 transition-transform ${
                      neon === preset.hex ? 'scale-110 ring-2 ring-white' : 'opacity-75'
                    }`}
                    title={preset.name}
                  />
                ))}

                <label
                  style={
                    isCustomColor
                      ? { backgroundColor: neon, boxShadow: `0 0 14px ${neon}`, borderColor: '#ffffff' }
                      : { borderColor: `${neon}80`, color: neon }
                  }
                  className={`w-9 h-9 rounded-full border-2 flex items-center justify-center cursor-pointer shrink-0 transition-transform relative ${
                    isCustomColor ? 'scale-110 text-white' : isDark ? 'bg-[#0b0d12]' : 'bg-slate-50'
                  }`}
                  title={t.customColorTitle}
                >
                  <Pipette size={16} />
                  <input
                    type="color"
                    value={neon}
                    onChange={(e) => updateSettings({ ...settings, neonColor: e.target.value })}
                    className="sr-only"
                  />
                </label>
              </div>
            </div>

            {/* 5. RAPOR OLUŞTUR & PAYLAŞ */}
            <div style={neonCardStyle} className={`${bgCard} rounded-2xl border overflow-hidden`}>
              <button
                type="button"
                onClick={() => setReportSectionOpen(!reportSectionOpen)}
                className="w-full p-4 flex items-center justify-between text-left"
              >
                <div className="flex items-center gap-2">
                  <Share2 size={16} style={{ color: neon }} />
                  <span className="text-sm font-bold">{t.reportSectionTitle}</span>
                </div>
                {reportSectionOpen ? (
                  <ChevronUp size={18} style={{ color: neon }} />
                ) : (
                  <ChevronDown size={18} className={textMuted} />
                )}
              </button>

              {reportSectionOpen && (
                <div className="px-4 pb-4 pt-1 space-y-3 border-t border-slate-800/40">
                  <div className="flex items-center justify-between pt-1">
                    <span className={`text-xs font-semibold ${textMuted}`}>{t.reportPeriodLabel}</span>
                    <button
                      type="button"
                      onClick={() => setReportAllTime(!reportAllTime)}
                      style={{ color: neon, borderColor: `${neon}66` }}
                      className="h-8 px-3 text-[11px] font-bold rounded-lg border flex items-center justify-center shrink-0"
                    >
                      {reportAllTime ? t.selectMonthBtn : t.allRecordsBtn}
                    </button>
                  </div>

                  {!reportAllTime && (
                    <input
                      type="month"
                      value={reportMonth}
                      onChange={(e) => setReportMonth(e.target.value)}
                      className={inputBaseClass}
                    />
                  )}

                  <button
                    type="button"
                    onClick={handleExportPdf}
                    disabled={pdfBusy}
                    style={{ backgroundColor: neon }}
                    className="w-full h-11 px-3 rounded-xl font-bold text-xs text-white flex items-center justify-center gap-1.5 transition active:scale-95 disabled:opacity-60"
                  >
                    <FileText size={15} className="shrink-0" />
                    <span className="truncate">{pdfBusy ? '...' : t.pdfBtn}</span>
                  </button>

                  <div className="grid grid-cols-2 gap-2.5 pt-1">
                    <button
                      type="button"
                      onClick={handleShareWhatsApp}
                      className="w-full h-11 px-3 rounded-xl font-bold text-xs bg-emerald-600 hover:bg-emerald-700 text-white flex items-center justify-center gap-1.5 transition active:scale-95"
                    >
                      <Share2 size={15} className="shrink-0" />
                      <span className="truncate">{t.whatsappBtn}</span>
                    </button>

                    <button
                      type="button"
                      onClick={handleExportExcelCSV}
                      style={{ borderColor: neon, color: neon }}
                      className="w-full h-11 px-3 rounded-xl font-bold text-xs border flex items-center justify-center gap-1.5 transition active:scale-95"
                    >
                      <FileSpreadsheet size={15} className="shrink-0" />
                      <span className="truncate">{t.excelBtn}</span>
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* 6. YEDEKLEME & GERİ YÜKLE (.JSON) */}
            <div style={neonCardStyle} className={`${bgCard} rounded-2xl border overflow-hidden`}>
              <button
                type="button"
                onClick={() => {
                  setBackupSectionOpen(!backupSectionOpen);
                  setPendingBackupData(null);
                }}
                className="w-full p-4 flex items-center justify-between text-left"
              >
                <div className="flex items-center gap-2">
                  <Database size={16} style={{ color: neon }} />
                  <span className="text-sm font-bold">{t.backupSectionTitle}</span>
                </div>
                {backupSectionOpen ? (
                  <ChevronUp size={18} style={{ color: neon }} />
                ) : (
                  <ChevronDown size={18} className={textMuted} />
                )}
              </button>

              {backupSectionOpen && (
                <div className="px-4 pb-4 pt-1 space-y-3 border-t border-slate-800/40">
                  <p className={`text-xs pt-1 ${textMuted}`}>{t.backupDesc}</p>

                  <div className="grid grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={handleExportBackupJSON}
                      style={{ backgroundColor: neon, boxShadow: `0 0 12px ${neon}55` }}
                      className="w-full h-11 px-2.5 rounded-xl font-bold text-xs text-white flex items-center justify-center gap-1.5 transition active:scale-95"
                    >
                      <Download size={15} className="shrink-0" />
                      <span className="truncate">{t.exportBackupBtn}</span>
                    </button>

                    <label
                      style={{ borderColor: neon, color: neon }}
                      className="w-full h-11 px-2.5 rounded-xl font-bold text-xs border flex items-center justify-center gap-1.5 cursor-pointer transition active:scale-95"
                    >
                      <Upload size={15} className="shrink-0" />
                      <span className="truncate">{t.restoreBackupBtn}</span>
                      <input
                        type="file"
                        accept=".json,application/json"
                        onChange={handleSelectBackupFile}
                        className="sr-only"
                      />
                    </label>
                  </div>

                  {cloudSupported && (
                    <div className={`p-3 rounded-xl border space-y-2.5 ${isDark ? 'border-slate-800' : 'border-slate-200'}`}>
                      <div className="flex items-center gap-2 text-xs font-bold">
                        <Cloud size={15} style={{ color: neon }} className="shrink-0" />
                        <span>{t.icloudTitle}</span>
                      </div>
                      {cloudInfo.checked && !cloudInfo.available ? (
                        <p className={`text-[11px] ${textMuted}`}>{t.icloudUnavailable}</p>
                      ) : (
                        <>
                          <button
                            type="button"
                            onClick={() =>
                              updateSettings({ ...settings, icloudBackup: settings.icloudBackup === false })
                            }
                            className="w-full flex items-center justify-between gap-3 text-left"
                          >
                            <span className="text-[11px] font-semibold">{t.icloudAuto}</span>
                            <span
                              style={{ backgroundColor: settings.icloudBackup !== false ? neon : undefined }}
                              className={`relative w-11 h-6 rounded-full shrink-0 transition ${
                                settings.icloudBackup !== false ? '' : isDark ? 'bg-slate-700' : 'bg-slate-300'
                              }`}
                            >
                              <span
                                className={`absolute top-0.5 w-5 h-5 rounded-full bg-white shadow transition-all ${
                                  settings.icloudBackup !== false ? 'left-[22px]' : 'left-0.5'
                                }`}
                              />
                            </span>
                          </button>
                          <div className={`text-[11px] ${textMuted}`}>
                            {t.icloudLast}:{' '}
                            {cloudInfo.savedAt
                              ? new Date(cloudInfo.savedAt).toLocaleString(LOCALE_BY_LANG[settings.language] || 'tr-TR')
                              : t.icloudNever}
                          </div>
                          <div className="grid grid-cols-2 gap-2">
                            <button
                              type="button"
                              onClick={handleCloudBackupNow}
                              style={{ borderColor: neon, color: neon }}
                              className="h-10 rounded-xl text-xs font-bold border active:scale-95"
                            >
                              {t.icloudBackupNow}
                            </button>
                            <button
                              type="button"
                              onClick={handleCloudRestore}
                              style={{ borderColor: neon, color: neon }}
                              className="h-10 rounded-xl text-xs font-bold border active:scale-95"
                            >
                              {t.icloudRestore}
                            </button>
                          </div>
                        </>
                      )}
                    </div>
                  )}

                  {pendingBackupData && (
                    <div
                      style={{ borderColor: `${neon}66`, backgroundColor: `${neon}12` }}
                      className="p-3 rounded-xl border space-y-2.5"
                    >
                      <div className="flex items-start gap-2 text-xs font-bold" style={{ color: neon }}>
                        <AlertTriangle size={15} className="shrink-0 mt-0.5" />
                        <span>{t.backupConfirmTitle}</span>
                      </div>
                      <div className={`text-[11px] font-semibold space-y-0.5 ${textMuted}`}>
                        <div>
                          • {t.backupWorkLabel}: {pendingBackupData.workLogs.length} {t.recordsUnit}
                        </div>
                        <div>
                          • {t.backupDriveLabel}: {pendingBackupData.driveLogs.length} {t.recordsUnit}
                        </div>
                        {pendingBackupData.exportedAt && (
                          <div>• {t.dateLabel}: {pendingBackupData.exportedAt}</div>
                        )}
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => setPendingBackupData(null)}
                          className={`h-10 rounded-xl text-xs font-bold border ${
                            isDark ? 'border-slate-700 text-slate-300' : 'border-slate-300 text-slate-700'
                          }`}
                        >
                          {t.cancel}
                        </button>
                        <button
                          type="button"
                          onClick={handleConfirmRestoreBackup}
                          style={{ backgroundColor: neon }}
                          className="h-10 rounded-xl text-xs font-bold text-white active:scale-95"
                        >
                          {t.yesRestoreBtn}
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* 7. VERİLERİ TEMİZLE */}
            <div style={neonCardStyle} className={`${bgCard} rounded-2xl border overflow-hidden`}>
              <button
                type="button"
                onClick={() => {
                  setClearSectionOpen(!clearSectionOpen);
                  setConfirmClearOpen(false);
                }}
                className="w-full p-4 flex items-center justify-between text-left"
              >
                <div className="flex items-center gap-2">
                  <Trash2 size={16} style={{ color: neon }} />
                  <span className="text-sm font-bold">{t.clearSectionTitle}</span>
                </div>
                {clearSectionOpen ? (
                  <ChevronUp size={18} style={{ color: neon }} />
                ) : (
                  <ChevronDown size={18} className={textMuted} />
                )}
              </button>

              {clearSectionOpen && (
                <div className="px-4 pb-4 pt-1 space-y-3 border-t border-slate-800/40">
                  <p className={`text-xs pt-1 ${textMuted}`}>
                    {t.clearSectionDesc}
                  </p>

                  <div className="space-y-2">
                    <label className={`h-11 px-3.5 rounded-xl border flex items-center justify-between cursor-pointer text-xs font-semibold ${isDark ? 'bg-[#0b0d12] border-slate-800' : 'bg-slate-50 border-slate-200'}`}>
                      <span>{t.clearWorkLogs} ({workLogs.length} {t.recordsUnit})</span>
                      <input
                        type="checkbox"
                        checked={clearSelection.workLogs}
                        onChange={(e) => {
                          setClearSelection({ ...clearSelection, workLogs: e.target.checked });
                          setConfirmClearOpen(false);
                        }}
                        style={{ accentColor: neon }}
                        className="w-4 h-4 rounded"
                      />
                    </label>

                    <label className={`h-11 px-3.5 rounded-xl border flex items-center justify-between cursor-pointer text-xs font-semibold ${isDark ? 'bg-[#0b0d12] border-slate-800' : 'bg-slate-50 border-slate-200'}`}>
                      <span>{t.clearDriveLogs} ({driveLogs.length} {t.recordsUnit})</span>
                      <input
                        type="checkbox"
                        checked={clearSelection.driveLogs}
                        onChange={(e) => {
                          setClearSelection({ ...clearSelection, driveLogs: e.target.checked });
                          setConfirmClearOpen(false);
                        }}
                        style={{ accentColor: neon }}
                        className="w-4 h-4 rounded"
                      />
                    </label>

                    <label className={`h-11 px-3.5 rounded-xl border flex items-center justify-between cursor-pointer text-xs font-semibold ${isDark ? 'bg-[#0b0d12] border-slate-800' : 'bg-slate-50 border-slate-200'}`}>
                      <span className="pr-2">{t.clearCustomSettings}</span>
                      <input
                        type="checkbox"
                        checked={clearSelection.customSettings}
                        onChange={(e) => {
                          setClearSelection({ ...clearSelection, customSettings: e.target.checked });
                          setConfirmClearOpen(false);
                        }}
                        style={{ accentColor: neon }}
                        className="w-4 h-4 rounded shrink-0"
                      />
                    </label>
                  </div>

                  {!confirmClearOpen ? (
                    <button
                      type="button"
                      disabled={!hasAnyClearSelected}
                      onClick={() => setConfirmClearOpen(true)}
                      style={hasAnyClearSelected ? { backgroundColor: neon } : {}}
                      className={`w-full h-11 px-4 rounded-xl font-bold text-xs flex items-center justify-center gap-2 transition ${
                        hasAnyClearSelected
                          ? 'text-white active:scale-95'
                          : 'bg-slate-700/30 text-slate-500 cursor-not-allowed'
                      }`}
                    >
                      <Trash2 size={15} />
                      <span>{t.clearSelectedBtn}</span>
                    </button>
                  ) : (
                    <div className="p-3 rounded-xl border border-rose-500/50 bg-rose-500/10 space-y-2.5">
                      <div className="flex items-center gap-2 text-xs font-bold text-rose-400">
                        <AlertTriangle size={15} className="shrink-0" />
                        <span>{t.confirmClearWarning}</span>
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => setConfirmClearOpen(false)}
                          className={`h-10 rounded-xl text-xs font-bold border ${isDark ? 'border-slate-700 text-slate-300' : 'border-slate-300 text-slate-700'}`}
                        >
                          {t.cancel}
                        </button>
                        <button
                          type="button"
                          onClick={handleExecuteClearData}
                          className="h-10 rounded-xl text-xs font-bold bg-rose-600 text-white active:scale-95"
                        >
                          {t.yesClearBtn}
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        )}
      </main>

      {/* ALT NAVİGASYON (iPhone Alt Çubuk Korumalı) */}
      {teamOpen && (
        <TeamScreen
          team={team}
          settings={settings}
          ui={{ isDark, neon, bgCard, textMuted, inputBaseClass, neonCardStyle }}
          showToast={showToast}
          shareGeneratedFile={shareGeneratedFile}
          onClose={() => setTeamOpen(false)}
        />
      )}

      <nav
        style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
        className={`${
          isDark ? 'bg-[#0f121a]/95' : 'bg-white/95'
        } backdrop-blur-md fixed bottom-0 left-0 right-0 max-w-md mx-auto z-40`}
      >
        <div className="h-[1px] w-full" style={neonLineStyle}></div>
        <div className="grid grid-cols-5 h-16 items-center px-1">
          {[
            { id: 'home', label: t.tabHome, icon: Home },
            { id: 'work', label: t.tabWork, icon: Briefcase },
            { id: 'vehicle', label: t.tabVehicle, icon: Car },
            { id: 'log', label: t.tabLog, icon: ClipboardList },
            { id: 'settings', label: t.tabSettings, icon: Settings }
          ].map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                style={active ? { color: neon } : {}}
                className={`w-full h-full flex flex-col items-center justify-center gap-1 text-[10px] font-bold transition ${
                  active ? '' : textMuted
                }`}
              >
                <Icon size={19} style={active ? { filter: `drop-shadow(0 0 6px ${neon})` } : {}} />
                <span className="truncate">{tab.label}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}