import Foundation
import UIKit
import AppIntents

/// Uygulama simgesi kısayolları ve Siri komutları buradan web tarafına iletilir.
/// İstenen işlem, Capacitor Preferences'ın okuduğu anahtara yazılır;
/// uygulama açılınca/öne gelince JavaScript bu anahtarı okuyup işlemi yapar.
enum PendingAction {
    static let key = "CapacitorStorage.mt_pending_action"

    static func set(_ action: String) {
        UserDefaults.standard.set(action, forKey: key)
    }

    static func handle(_ shortcutItem: UIApplicationShortcutItem) {
        set(shortcutItem.type)
    }
}

// MARK: - Siri / Kısayollar (iOS 16+)

@available(iOS 16.0, *)
struct StartWorkIntent: AppIntent {
    static var title: LocalizedStringResource = "Mesaiyi Başlat"
    static var description = IntentDescription("MESA'da mesaiyi başlatır.")
    static var openAppWhenRun: Bool = true

    @MainActor
    func perform() async throws -> some IntentResult {
        PendingAction.set("startWork")
        return .result()
    }
}

@available(iOS 16.0, *)
struct FinishWorkIntent: AppIntent {
    static var title: LocalizedStringResource = "Mesaiyi Bitir"
    static var description = IntentDescription("MESA'da açık mesaiyi bitirir.")
    static var openAppWhenRun: Bool = true

    @MainActor
    func perform() async throws -> some IntentResult {
        PendingAction.set("finishWork")
        return .result()
    }
}

@available(iOS 16.0, *)
struct StartDriveIntent: AppIntent {
    static var title: LocalizedStringResource = "Sürüşü Başlat"
    static var description = IntentDescription("MESA'da yeni sürüş kaydı başlatır.")
    static var openAppWhenRun: Bool = true

    @MainActor
    func perform() async throws -> some IntentResult {
        PendingAction.set("startDrive")
        return .result()
    }
}

@available(iOS 16.0, *)
struct MesaShortcuts: AppShortcutsProvider {
    static var appShortcuts: [AppShortcut] {
        AppShortcut(
            intent: StartWorkIntent(),
            phrases: [
                "\(.applicationName) mesaiyi başlat",
                "\(.applicationName) ile mesaiyi başlat",
                "Start shift in \(.applicationName)"
            ],
            shortTitle: "Mesaiyi Başlat",
            systemImageName: "play.circle"
        )
        AppShortcut(
            intent: FinishWorkIntent(),
            phrases: [
                "\(.applicationName) mesaiyi bitir",
                "\(.applicationName) ile mesaiyi bitir",
                "End shift in \(.applicationName)"
            ],
            shortTitle: "Mesaiyi Bitir",
            systemImageName: "stop.circle"
        )
        AppShortcut(
            intent: StartDriveIntent(),
            phrases: [
                "\(.applicationName) sürüşü başlat",
                "\(.applicationName) ile sürüşü başlat",
                "Start drive in \(.applicationName)"
            ],
            shortTitle: "Sürüşü Başlat",
            systemImageName: "car"
        )
    }
}
