import UIKit
import Capacitor

/// Uygulamaya özel (npm paketi olmayan) Capacitor eklentileri burada kaydedilir.
class MainViewController: CAPBridgeViewController {
    override open func capacitorDidLoad() {
        // Widget ve iCloud yedek, Apple Developer'da App Group / iCloud ayarı yapılınca açılacak:
        // bridge?.registerPluginInstance(CloudBackupPlugin())
        // bridge?.registerPluginInstance(WidgetBridgePlugin())
        // bridge?.registerPluginInstance(GeofencePlugin())  // akıllı ek mesai: sonraki sürüm
    }
}
