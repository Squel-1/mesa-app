import Foundation
#if canImport(ActivityKit)
import ActivityKit

/// Canlı Etkinlik verisi. Hem uygulama hem widget hedefinde derlenir.
@available(iOS 16.1, *)
struct MesaActivityAttributes: ActivityAttributes {
    public struct ContentState: Codable, Hashable {
        /// Açık ek mesainin başlangıcı (ms, Unix). Yoksa nil.
        var workStart: Double?
        /// Açık sürüşün başlangıcı (ms, Unix). Yoksa nil.
        var driveStart: Double?
        var workLabel: String
        var driveLabel: String
        var vehicle: String
        var driver: String
        var accentHex: String
    }

    var name: String = "MESA"
}
#endif
