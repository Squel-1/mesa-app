import Foundation
import Capacitor

/// iCloud yedekleme (iCloud Key-Value Store).
/// Kullanıcının tüm MESA verisi tek bir JSON olarak iCloud hesabına yazılır;
/// aynı Apple kimliğiyle giriş yapılmış yeni bir telefonda geri yüklenebilir.
/// Not: Apple bu depo için toplam 1 MB sınır koyar.
@objc(CloudBackupPlugin)
public class CloudBackupPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "CloudBackupPlugin"
    public let jsName = "CloudBackup"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "status", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "save", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "load", returnType: CAPPluginReturnPromise)
    ]

    private let store = NSUbiquitousKeyValueStore.default
    private let dataKey = "mesa_backup_v1"
    private let dateKey = "mesa_backup_v1_at"
    private let maxBytes = 1_000_000

    private var isAvailable: Bool {
        FileManager.default.ubiquityIdentityToken != nil
    }

    @objc func status(_ call: CAPPluginCall) {
        store.synchronize()
        var result: [String: Any] = ["available": isAvailable]
        let savedAt = store.double(forKey: dateKey)
        if savedAt > 0 { result["savedAt"] = savedAt }
        call.resolve(result)
    }

    @objc func save(_ call: CAPPluginCall) {
        guard isAvailable else {
            call.reject("iCloud kullanılamıyor", "ICLOUD_UNAVAILABLE")
            return
        }
        guard let data = call.getString("data") else {
            call.reject("Veri yok", "NO_DATA")
            return
        }
        guard data.utf8.count < maxBytes else {
            call.reject("Yedek iCloud sınırını aşıyor", "TOO_LARGE")
            return
        }
        let now = Date().timeIntervalSince1970 * 1000
        store.set(data, forKey: dataKey)
        store.set(now, forKey: dateKey)
        store.synchronize()
        call.resolve(["savedAt": now])
    }

    @objc func load(_ call: CAPPluginCall) {
        guard isAvailable else {
            call.reject("iCloud kullanılamıyor", "ICLOUD_UNAVAILABLE")
            return
        }
        store.synchronize()
        var result: [String: Any] = [:]
        if let data = store.string(forKey: dataKey) { result["data"] = data }
        let savedAt = store.double(forKey: dateKey)
        if savedAt > 0 { result["savedAt"] = savedAt }
        call.resolve(result)
    }
}
