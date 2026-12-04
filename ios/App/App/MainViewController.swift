import UIKit
import Capacitor

/// Uygulamaya özel (npm paketi olmayan) Capacitor eklentileri burada kaydedilir.
class MainViewController: CAPBridgeViewController {
    override open func capacitorDidLoad() {
        bridge?.registerPluginInstance(CloudBackupPlugin())
        bridge?.registerPluginInstance(WidgetBridgePlugin())
        bridge?.registerPluginInstance(StorePlugin())
        bridge?.registerPluginInstance(GeofencePlugin())
    }
}
