import Foundation
import Capacitor
import WidgetKit

/// Ana ekran / kilit ekranı widget'ına özet bilgi gönderir (App Group üzerinden).
@objc(WidgetBridgePlugin)
public class WidgetBridgePlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "WidgetBridgePlugin"
    public let jsName = "WidgetBridge"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "update", returnType: CAPPluginReturnPromise)
    ]

    private let appGroup = "group.com.guruyar.mesa.test"
    private let key = "widget_snapshot"

    @objc func update(_ call: CAPPluginCall) {
        guard let data = call.getString("data") else {
            call.reject("Veri yok", "NO_DATA")
            return
        }
        guard let defaults = UserDefaults(suiteName: appGroup) else {
            call.reject("App Group kullanılamıyor", "NO_APP_GROUP")
            return
        }
        defaults.set(data, forKey: key)
        if #available(iOS 14.0, *) {
            WidgetCenter.shared.reloadAllTimelines()
        }
        call.resolve()
    }
}
