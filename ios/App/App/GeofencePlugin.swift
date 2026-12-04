import Foundation
import UIKit
import CoreLocation
import UserNotifications
import Capacitor

/// Akıllı ek mesai.
/// Kullanıcının kaydettiği iş yerlerine bölge (geofence) kurar ve iş yerinde olup
/// olmadığını takip eder:
/// - "Sor" modu: Normal çıkış saati + gecikme geldiğinde hâlâ iş yerindeyse
///   "ek mesai başlatılsın mı?" bildirimi gelir (iş yerine girince planlanır,
///   çıkınca iptal edilir). Normal saatler dışında iş yerine girince de sorar.
/// - "Otomatik" modu: İş yerinden çıkınca o günkü giriş-çıkış saatleri ek mesai
///   içeriyorsa kayıt hazırlanır; uygulama açılınca kayıt listeye eklenir.
/// Uygulama kapalıyken de çalışır; iOS bölge olaylarında uygulamayı kısa süre uyandırır.
struct GeofenceSite: Codable {
    var id: String
    var name: String
    var lat: Double
    var lng: Double
    var radius: Double
}

struct GeofenceConfig: Codable {
    var enabled: Bool = false
    var working: Bool = false
    var normalStart: String = "08:30"
    var normalEnd: String = "18:00"
    var title: String = "MESA"
    var body: String = "Ek mesai başlatılsın mı?"
    var sites: [GeofenceSite] = []
    // Eski kayıtlarda olmayabilir
    var mode: String? = nil            // "ask" | "auto"
    var endCheck: Bool? = nil          // çıkış saatinden sonra sor
    var endCheckDelay: Int? = nil      // dakika
    var endCheckBody: String? = nil
    var autoBody: String? = nil        // "{start}" ve "{end}" yer tutucuları

    static let key = "mesa_geofence_config"

    var isAuto: Bool { mode == "auto" }

    static func load() -> GeofenceConfig {
        guard
            let raw = UserDefaults.standard.string(forKey: key),
            let data = raw.data(using: .utf8),
            let cfg = try? JSONDecoder().decode(GeofenceConfig.self, from: data)
        else { return GeofenceConfig() }
        return cfg
    }
}

/// Şu an içinde bulunulan iş yeri
struct GeofenceInside: Codable {
    var siteId: String
    var siteName: String
    var enteredAt: Double // saniye (1970)

    static let key = "mesa_geofence_inside"

    static func load() -> GeofenceInside? {
        guard
            let raw = UserDefaults.standard.string(forKey: key),
            let data = raw.data(using: .utf8)
        else { return nil }
        return try? JSONDecoder().decode(GeofenceInside.self, from: data)
    }

    static func save(_ value: GeofenceInside?) {
        if let value = value,
           let data = try? JSONEncoder().encode(value),
           let raw = String(data: data, encoding: .utf8) {
            UserDefaults.standard.set(raw, forKey: key)
        } else {
            UserDefaults.standard.removeObject(forKey: key)
        }
    }
}

final class GeofenceManager: NSObject, CLLocationManagerDelegate {
    static let shared = GeofenceManager()

    private let manager = CLLocationManager()
    private let lastNotifyKey = "mesa_geofence_last_notify"
    private let regionPrefix = "mesa-site-"
    private let endCheckId = "mesa-end-check"
    /// Otomatik kayıtlar; JavaScript Capacitor Preferences ile okur
    private let autoRecordsKey = "CapacitorStorage.mt_auto_overtime"
    /// Aynı bildirimi kısa sürede tekrar göstermemek için (3 saat)
    private let minInterval: TimeInterval = 3 * 60 * 60

    var onAuthorizationChange: ((String) -> Void)?
    var onAskOvertime: ((String) -> Void)?

    private override init() {
        super.init()
        manager.delegate = self
    }

    /// Uygulama açılışında çağrılır (delegate'in bölge olaylarını alabilmesi için)
    func start() {
        apply(GeofenceConfig.load())
    }

    func authorizationStatusString() -> String {
        switch manager.authorizationStatus {
        case .authorizedAlways: return "always"
        case .authorizedWhenInUse: return "whenInUse"
        case .denied: return "denied"
        case .restricted: return "restricted"
        case .notDetermined: return "notDetermined"
        @unknown default: return "unknown"
        }
    }

    func requestAlways() {
        manager.requestAlwaysAuthorization()
    }

    func save(_ config: GeofenceConfig) {
        if let data = try? JSONEncoder().encode(config), let raw = String(data: data, encoding: .utf8) {
            UserDefaults.standard.set(raw, forKey: GeofenceConfig.key)
        }
        apply(config)
        refreshEndCheck(config)
    }

    /// Kayıtlı bölgeleri yapılandırmaya göre yeniden kurar
    func apply(_ config: GeofenceConfig) {
        for region in manager.monitoredRegions where region.identifier.hasPrefix(regionPrefix) {
            manager.stopMonitoring(for: region)
        }
        guard
            config.enabled,
            CLLocationManager.isMonitoringAvailable(for: CLCircularRegion.self),
            authorizationStatusString() == "always"
        else {
            GeofenceInside.save(nil)
            removeEndCheck()
            return
        }

        // iOS bir uygulama için en fazla 20 bölgeye izin verir
        for site in config.sites.prefix(20) {
            let radius = min(max(site.radius, 100), manager.maximumRegionMonitoringDistance)
            let region = CLCircularRegion(
                center: CLLocationCoordinate2D(latitude: site.lat, longitude: site.lng),
                radius: radius,
                identifier: regionPrefix + site.id
            )
            region.notifyOnEntry = true
            region.notifyOnExit = true
            manager.startMonitoring(for: region)
            // Zaten iş yerindeyse giriş olayı gelmez; durumu ayrıca sor
            manager.requestState(for: region)
        }
    }

    // MARK: Zaman yardımcıları

    private func minutes(_ hhmm: String) -> Int? {
        let parts = hhmm.split(separator: ":").compactMap { Int($0) }
        guard parts.count == 2 else { return nil }
        return parts[0] * 60 + parts[1]
    }

    private func minuteOfDay(_ date: Date) -> Int {
        let comps = Calendar.current.dateComponents([.hour, .minute], from: date)
        return (comps.hour ?? 0) * 60 + (comps.minute ?? 0)
    }

    private func isSunday(_ date: Date) -> Bool {
        Calendar.current.component(.weekday, from: date) == 1
    }

    private func isOutsideNormalHours(_ config: GeofenceConfig, now: Date = Date()) -> Bool {
        if isSunday(now) { return true } // Pazar: tüm gün ek mesai
        guard let start = minutes(config.normalStart), let end = minutes(config.normalEnd) else {
            return false
        }
        let current = minuteOfDay(now)
        if start <= end {
            return current < start || current >= end
        }
        // Gece vardiyası (ör. 22:00 - 06:00)
        return current >= end && current < start
    }

    /// Bugünkü "çıkış saati + gecikme" anı (gece vardiyasında nil)
    private func endCheckDate(_ config: GeofenceConfig, on day: Date = Date()) -> Date? {
        guard
            let start = minutes(config.normalStart),
            let end = minutes(config.normalEnd),
            start < end
        else { return nil }
        let delay = max(0, config.endCheckDelay ?? 30)
        let base = Calendar.current.startOfDay(for: day)
        return base.addingTimeInterval(TimeInterval((end + delay) * 60))
    }

    /// [giriş, çıkış] aralığının normal mesai dışında kalan dakikaları (aynı gün)
    private func overtimeMinutes(_ config: GeofenceConfig, from: Date, to: Date) -> Int {
        let s = minuteOfDay(from)
        var e = minuteOfDay(to)
        if !Calendar.current.isDate(from, inSameDayAs: to) { e = 24 * 60 - 1 }
        guard e > s else { return 0 }
        let worked = e - s
        if isSunday(from) { return worked }
        guard let ns = minutes(config.normalStart), let ne = minutes(config.normalEnd), ns < ne else {
            return 0
        }
        let overlap = max(0, min(e, ne) - max(s, ns))
        return worked - overlap
    }

    private func hhmm(_ date: Date) -> String {
        let f = DateFormatter()
        f.locale = Locale(identifier: "en_US_POSIX")
        f.dateFormat = "HH:mm"
        return f.string(from: date)
    }

    private func ymd(_ date: Date) -> String {
        let f = DateFormatter()
        f.locale = Locale(identifier: "en_US_POSIX")
        f.dateFormat = "yyyy-MM-dd"
        return f.string(from: date)
    }

    // MARK: Bildirimler

    private func notify(id: String, title: String, body: String, at date: Date? = nil) {
        let content = UNMutableNotificationContent()
        content.title = title
        content.body = body
        content.sound = .default
        var trigger: UNNotificationTrigger? = nil
        if let date = date {
            let interval = date.timeIntervalSinceNow
            guard interval > 1 else { return }
            trigger = UNTimeIntervalNotificationTrigger(timeInterval: interval, repeats: false)
        }
        let request = UNNotificationRequest(identifier: id, content: content, trigger: trigger)
        UNUserNotificationCenter.current().add(request, withCompletionHandler: nil)
    }

    private func removeEndCheck() {
        UNUserNotificationCenter.current().removePendingNotificationRequests(withIdentifiers: [endCheckId])
    }

    /// İş yerindeyken "çıkış saatinden sonra sor" bildirimini kurar ya da kaldırır
    private func refreshEndCheck(_ config: GeofenceConfig) {
        removeEndCheck()
        guard
            config.enabled,
            !config.working,
            !config.isAuto,
            config.endCheck != false,
            let inside = GeofenceInside.load(),
            !isSunday(Date()),
            let at = endCheckDate(config),
            at > Date(),
            Calendar.current.isDateInToday(Date(timeIntervalSince1970: inside.enteredAt))
        else { return }
        let body = config.endCheckBody ?? config.body
        notify(
            id: endCheckId,
            title: config.title,
            body: inside.siteName.isEmpty ? body : "\(inside.siteName) · \(body)",
            at: at
        )
    }

    // MARK: Giriş / çıkış

    private func siteName(_ config: GeofenceConfig, regionId: String) -> (String, String) {
        let siteId = String(regionId.dropFirst(regionPrefix.count))
        let name = config.sites.first(where: { $0.id == siteId })?.name ?? ""
        return (siteId, name)
    }

    private func handleEnter(regionId: String, immediateAsk: Bool) {
        let config = GeofenceConfig.load()
        guard config.enabled else { return }
        let (siteId, name) = siteName(config, regionId: regionId)
        let now = Date()

        if let current = GeofenceInside.load(),
           current.siteId == siteId,
           Calendar.current.isDateInToday(Date(timeIntervalSince1970: current.enteredAt)) {
            // Zaten içeride kayıtlı
        } else {
            GeofenceInside.save(GeofenceInside(siteId: siteId, siteName: name, enteredAt: now.timeIntervalSince1970))
        }

        refreshEndCheck(config)

        // Sor modu: normal saatler dışında (veya pazar) iş yerine gelince hemen sor
        guard immediateAsk, !config.isAuto, !config.working, isOutsideNormalHours(config, now: now) else { return }
        let last = UserDefaults.standard.double(forKey: lastNotifyKey)
        if last > 0, now.timeIntervalSince1970 - last < minInterval { return }
        UserDefaults.standard.set(now.timeIntervalSince1970, forKey: lastNotifyKey)

        // Uygulama açılınca JavaScript soruyu gösterir (zaman damgası ile; eski sorular atlanır)
        let ts = Int(now.timeIntervalSince1970 * 1000)
        PendingAction.set("askOvertime:\(ts):\(name)")
        onAskOvertime?(name)
        notify(id: "mesa-smart-overtime", title: config.title, body: name.isEmpty ? config.body : "\(name) · \(config.body)")
    }

    private func handleExit(regionId: String) {
        let config = GeofenceConfig.load()
        let (siteId, _) = siteName(config, regionId: regionId)
        guard let inside = GeofenceInside.load(), inside.siteId == siteId else { return }
        GeofenceInside.save(nil)
        removeEndCheck()

        guard config.enabled, config.isAuto, !config.working else { return }
        let entered = Date(timeIntervalSince1970: inside.enteredAt)
        let exitAt = Date()
        // Çok eski girişler (ör. kaçırılmış çıkış) kaydedilmez
        guard exitAt.timeIntervalSince(entered) < 18 * 60 * 60 else { return }
        guard overtimeMinutes(config, from: entered, to: exitAt) >= 10 else { return }

        let endDate = Calendar.current.isDate(entered, inSameDayAs: exitAt)
            ? exitAt
            : Calendar.current.startOfDay(for: entered).addingTimeInterval(24 * 60 * 60 - 60)
        let record: [String: Any] = [
            "date": ymd(entered),
            "site": inside.siteName,
            "startTime": hhmm(entered),
            "endTime": hhmm(endDate),
            "ts": Int(exitAt.timeIntervalSince1970 * 1000)
        ]
        var list: [[String: Any]] = []
        if let raw = UserDefaults.standard.string(forKey: autoRecordsKey),
           let data = raw.data(using: .utf8),
           let parsed = try? JSONSerialization.jsonObject(with: data) as? [[String: Any]] {
            list = parsed
        }
        list.append(record)
        if let data = try? JSONSerialization.data(withJSONObject: list),
           let raw = String(data: data, encoding: .utf8) {
            UserDefaults.standard.set(raw, forKey: autoRecordsKey)
        }

        let template = config.autoBody ?? "Ek mesai kaydedildi: {start} - {end}"
        let body = template
            .replacingOccurrences(of: "{start}", with: hhmm(entered))
            .replacingOccurrences(of: "{end}", with: hhmm(endDate))
        notify(id: "mesa-auto-overtime-\(Int(exitAt.timeIntervalSince1970))", title: config.title, body: body)
    }

    func insideState() -> [String: Any] {
        guard let inside = GeofenceInside.load() else { return ["inside": false] }
        return [
            "inside": true,
            "site": inside.siteName,
            "enteredAt": inside.enteredAt * 1000
        ]
    }

    // MARK: CLLocationManagerDelegate

    func locationManagerDidChangeAuthorization(_ manager: CLLocationManager) {
        apply(GeofenceConfig.load())
        onAuthorizationChange?(authorizationStatusString())
    }

    func locationManager(_ manager: CLLocationManager, didEnterRegion region: CLRegion) {
        guard region.identifier.hasPrefix(regionPrefix) else { return }
        handleEnter(regionId: region.identifier, immediateAsk: true)
    }

    func locationManager(_ manager: CLLocationManager, didExitRegion region: CLRegion) {
        guard region.identifier.hasPrefix(regionPrefix) else { return }
        handleExit(regionId: region.identifier)
    }

    func locationManager(_ manager: CLLocationManager, didDetermineState state: CLRegionState, for region: CLRegion) {
        guard region.identifier.hasPrefix(regionPrefix) else { return }
        switch state {
        case .inside:
            handleEnter(regionId: region.identifier, immediateAsk: false)
        case .outside:
            // Kaçırılmış çıkış: kayıt yapmadan temizle
            let config = GeofenceConfig.load()
            let (siteId, _) = siteName(config, regionId: region.identifier)
            if let inside = GeofenceInside.load(), inside.siteId == siteId {
                GeofenceInside.save(nil)
                removeEndCheck()
            }
        default:
            break
        }
    }
}

@objc(GeofencePlugin)
public class GeofencePlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "GeofencePlugin"
    public let jsName = "Geofence"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "configure", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "status", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "requestAlways", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "openSettings", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "getState", returnType: CAPPluginReturnPromise)
    ]

    override public func load() {
        GeofenceManager.shared.onAuthorizationChange = { [weak self] status in
            self?.notifyListeners("authorizationChanged", data: ["status": status])
        }
        GeofenceManager.shared.onAskOvertime = { [weak self] site in
            self?.notifyListeners("askOvertime", data: ["site": site])
        }
    }

    @objc func configure(_ call: CAPPluginCall) {
        guard
            let raw = call.getString("config"),
            let data = raw.data(using: .utf8),
            let config = try? JSONDecoder().decode(GeofenceConfig.self, from: data)
        else {
            call.reject("Geçersiz ayar", "BAD_CONFIG")
            return
        }
        DispatchQueue.main.async {
            GeofenceManager.shared.save(config)
            call.resolve(["status": GeofenceManager.shared.authorizationStatusString()])
        }
    }

    @objc func status(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            call.resolve(["status": GeofenceManager.shared.authorizationStatusString()])
        }
    }

    @objc func requestAlways(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            GeofenceManager.shared.requestAlways()
            call.resolve(["status": GeofenceManager.shared.authorizationStatusString()])
        }
    }

    @objc func openSettings(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            if let url = URL(string: UIApplication.openSettingsURLString) {
                UIApplication.shared.open(url)
            }
            call.resolve()
        }
    }

    @objc func getState(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            call.resolve(GeofenceManager.shared.insideState())
        }
    }
}
