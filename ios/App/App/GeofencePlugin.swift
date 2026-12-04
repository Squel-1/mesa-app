import Foundation
import UIKit
import CoreLocation
import UserNotifications
import Capacitor

/// Akıllı ek mesai (MESA Pro).
/// Kullanıcının kaydettiği iş yerlerine bölge (geofence) kurar. Normal mesai saatleri
/// dışında (veya pazar günü) bir iş yerine girilirse ve açık mesai yoksa
/// "Ek mesai başlatılsın mı?" bildirimi gösterir. Uygulama kapalıyken de çalışır;
/// iOS bölgeye girişte uygulamayı arka planda kısa süreliğine uyandırır.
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

    static let key = "mesa_geofence_config"

    static func load() -> GeofenceConfig {
        guard
            let raw = UserDefaults.standard.string(forKey: key),
            let data = raw.data(using: .utf8),
            let cfg = try? JSONDecoder().decode(GeofenceConfig.self, from: data)
        else { return GeofenceConfig() }
        return cfg
    }
}

final class GeofenceManager: NSObject, CLLocationManagerDelegate {
    static let shared = GeofenceManager()

    private let manager = CLLocationManager()
    private let lastNotifyKey = "mesa_geofence_last_notify"
    private let regionPrefix = "mesa-site-"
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
        else { return }

        // iOS bir uygulama için en fazla 20 bölgeye izin verir
        for site in config.sites.prefix(20) {
            let radius = min(max(site.radius, 100), manager.maximumRegionMonitoringDistance)
            let region = CLCircularRegion(
                center: CLLocationCoordinate2D(latitude: site.lat, longitude: site.lng),
                radius: radius,
                identifier: regionPrefix + site.id
            )
            region.notifyOnEntry = true
            region.notifyOnExit = false
            manager.startMonitoring(for: region)
        }
    }

    private func minutes(_ hhmm: String) -> Int? {
        let parts = hhmm.split(separator: ":").compactMap { Int($0) }
        guard parts.count == 2 else { return nil }
        return parts[0] * 60 + parts[1]
    }

    private func isOutsideNormalHours(_ config: GeofenceConfig, now: Date = Date()) -> Bool {
        let cal = Calendar.current
        if cal.component(.weekday, from: now) == 1 { return true } // Pazar: tüm gün ek mesai
        guard let start = minutes(config.normalStart), let end = minutes(config.normalEnd) else {
            return false
        }
        let comps = cal.dateComponents([.hour, .minute], from: now)
        let current = (comps.hour ?? 0) * 60 + (comps.minute ?? 0)
        if start <= end {
            return current < start || current >= end
        }
        // Gece vardiyası (ör. 22:00 - 06:00)
        return current >= end && current < start
    }

    // MARK: CLLocationManagerDelegate

    func locationManagerDidChangeAuthorization(_ manager: CLLocationManager) {
        apply(GeofenceConfig.load())
        onAuthorizationChange?(authorizationStatusString())
    }

    func locationManager(_ manager: CLLocationManager, didEnterRegion region: CLRegion) {
        guard region.identifier.hasPrefix(regionPrefix) else { return }
        let config = GeofenceConfig.load()
        guard config.enabled, !config.working, isOutsideNormalHours(config) else { return }

        let now = Date()
        let last = UserDefaults.standard.double(forKey: lastNotifyKey)
        if last > 0, now.timeIntervalSince1970 - last < minInterval { return }
        UserDefaults.standard.set(now.timeIntervalSince1970, forKey: lastNotifyKey)

        let siteId = String(region.identifier.dropFirst(regionPrefix.count))
        let siteName = config.sites.first(where: { $0.id == siteId })?.name ?? ""

        // Uygulama açılınca JavaScript soruyu gösterir (zaman damgası ile; eski sorular atlanır)
        let ts = Int(now.timeIntervalSince1970 * 1000)
        PendingAction.set("askOvertime:\(ts):\(siteName)")
        onAskOvertime?(siteName)

        let content = UNMutableNotificationContent()
        content.title = config.title
        content.body = siteName.isEmpty ? config.body : "\(siteName) · \(config.body)"
        content.sound = .default
        let request = UNNotificationRequest(identifier: "mesa-smart-overtime", content: content, trigger: nil)
        UNUserNotificationCenter.current().add(request, withCompletionHandler: nil)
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
        CAPPluginMethod(name: "openSettings", returnType: CAPPluginReturnPromise)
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
}
