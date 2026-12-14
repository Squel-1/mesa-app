import UIKit
import Capacitor

/// Uygulamaya özel (npm paketi olmayan) Capacitor eklentileri burada kaydedilir.
class MainViewController: CAPBridgeViewController {
    override open func capacitorDidLoad() {
        // Test kopyası: tüm özellikler açık
        bridge?.registerPluginInstance(CloudBackupPlugin())
        bridge?.registerPluginInstance(WidgetBridgePlugin())
        bridge?.registerPluginInstance(LiveActivityPlugin())
        bridge?.registerPluginInstance(GeofencePlugin())
    }
}
