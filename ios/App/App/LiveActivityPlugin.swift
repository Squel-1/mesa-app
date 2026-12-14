import Foundation
import Capacitor
#if canImport(ActivityKit)
import ActivityKit
#endif

/// Açık ek mesai / sürüş için kilit ekranı ve Dynamic Island Canlı Etkinliği.
/// JS her durum değişiminde `sync` çağırır: enabled=false ise etkinlik kapatılır.
@objc(LiveActivityPlugin)
public class LiveActivityPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "LiveActivityPlugin"
    public let jsName = "LiveActivity"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "sync", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "status", returnType: CAPPluginReturnPromise)
    ]

    private struct Payload: Decodable {
        var enabled: Bool
        var workStart: Double?
        var driveStart: Double?
        var workLabel: String?
        var driveLabel: String?
        var vehicle: String?
        var driver: String?
        var accentHex: String?
    }

    @objc func status(_ call: CAPPluginCall) {
        #if canImport(ActivityKit)
        if #available(iOS 16.2, *) {
            call.resolve([
                "supported": true,
                "enabled": ActivityAuthorizationInfo().areActivitiesEnabled
            ])
            return
        }
        #endif
        call.resolve(["supported": false, "enabled": false])
    }

    @objc func sync(_ call: CAPPluginCall) {
        guard
            let raw = call.getString("data"),
            let json = raw.data(using: .utf8),
            let p = try? JSONDecoder().decode(Payload.self, from: json)
        else {
            call.reject("Veri okunamadı", "BAD_DATA")
            return
        }
        #if canImport(ActivityKit)
        if #available(iOS 16.2, *) {
            let state = MesaActivityAttributes.ContentState(
                workStart: p.workStart,
                driveStart: p.driveStart,
                workLabel: p.workLabel ?? "Mesai Aktif",
                driveLabel: p.driveLabel ?? "Sürüş Aktif",
                vehicle: p.vehicle ?? "",
                driver: p.driver ?? "",
                accentHex: p.accentHex ?? "#ff2a5f"
            )
            let active = p.enabled && (p.workStart != nil || p.driveStart != nil)
            Task {
                await self.apply(active: active, state: state)
                call.resolve(["active": active])
            }
            return
        }
        #endif
        call.resolve(["active": false])
    }

    #if canImport(ActivityKit)
    @available(iOS 16.2, *)
    private func apply(active: Bool, state: MesaActivityAttributes.ContentState) async {
        let existing = Activity<MesaActivityAttributes>.activities
        if !active {
            for activity in existing {
                await activity.end(nil, dismissalPolicy: .immediate)
            }
            return
        }
        let content = ActivityContent(state: state, staleDate: nil)
        if let first = existing.first {
            await first.update(content)
            // Fazladan kalmış etkinlikleri kapat
            for extra in existing.dropFirst() {
                await extra.end(nil, dismissalPolicy: .immediate)
            }
            return
        }
        guard ActivityAuthorizationInfo().areActivitiesEnabled else { return }
        do {
            _ = try Activity.request(
                attributes: MesaActivityAttributes(),
                content: content,
                pushType: nil
            )
        } catch {
            // Canlı Etkinlik başlatılamazsa uygulama etkilenmez
        }
    }
    #endif
}
