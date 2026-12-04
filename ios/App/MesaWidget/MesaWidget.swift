import WidgetKit
import SwiftUI

// Ana uygulamanın App Group içine yazdığı özet bilgisi
struct MesaSnapshot: Codable {
    var monthLabel: String = "Bu Ayki Mesai"
    var monthOvertime: String = "0 dk"
    var working: Bool = false
    var startTimestamp: Double? = nil
    var workingLabel: String = "Mesai Aktif"
    var idleLabel: String = "Hazır"
    var accentHex: String = "#ff2a5f"

    static let appGroup = "group.com.guruyar.mesa"
    static let key = "widget_snapshot"

    static func load() -> MesaSnapshot {
        guard
            let defaults = UserDefaults(suiteName: appGroup),
            let raw = defaults.string(forKey: key),
            let data = raw.data(using: .utf8),
            let snap = try? JSONDecoder().decode(MesaSnapshot.self, from: data)
        else { return MesaSnapshot() }
        return snap
    }
}

struct MesaEntry: TimelineEntry {
    let date: Date
    let snapshot: MesaSnapshot
}

struct MesaProvider: TimelineProvider {
    func placeholder(in context: Context) -> MesaEntry {
        MesaEntry(date: Date(), snapshot: MesaSnapshot())
    }

    func getSnapshot(in context: Context, completion: @escaping (MesaEntry) -> Void) {
        completion(MesaEntry(date: Date(), snapshot: MesaSnapshot.load()))
    }

    func getTimeline(in context: Context, completion: @escaping (Timeline<MesaEntry>) -> Void) {
        // Uygulama veriyi her değiştirdiğinde widget'ı yeniler; ayrıca 30 dk'da bir tazele
        let entry = MesaEntry(date: Date(), snapshot: MesaSnapshot.load())
        let next = Calendar.current.date(byAdding: .minute, value: 30, to: Date()) ?? Date()
        completion(Timeline(entries: [entry], policy: .after(next)))
    }
}

extension Color {
    init(hex: String) {
        var s = hex.trimmingCharacters(in: .whitespacesAndNewlines)
        if s.hasPrefix("#") { s.removeFirst() }
        var v: UInt64 = 0
        Scanner(string: s).scanHexInt64(&v)
        self.init(
            red: Double((v >> 16) & 0xFF) / 255,
            green: Double((v >> 8) & 0xFF) / 255,
            blue: Double(v & 0xFF) / 255
        )
    }
}

struct MesaWidgetView: View {
    @Environment(\.widgetFamily) var family
    let entry: MesaEntry

    var accent: Color { Color(hex: entry.snapshot.accentHex) }

    var startDate: Date? {
        guard entry.snapshot.working, let ts = entry.snapshot.startTimestamp else { return nil }
        return Date(timeIntervalSince1970: ts / 1000)
    }

    var body: some View {
        switch family {
        case .accessoryRectangular:
            VStack(alignment: .leading, spacing: 2) {
                Text("MESA").font(.caption2).bold()
                if let start = startDate {
                    Text(start, style: .timer).font(.headline).monospacedDigit()
                } else {
                    Text(entry.snapshot.idleLabel).font(.headline)
                }
                Text(entry.snapshot.monthOvertime).font(.caption2)
            }
        case .accessoryInline:
            if let start = startDate {
                Text("MESA ") + Text(start, style: .timer)
            } else {
                Text("MESA · \(entry.snapshot.monthOvertime)")
            }
        default:
            VStack(alignment: .leading, spacing: 6) {
                HStack {
                    Text("MESA").font(.headline).bold().foregroundColor(accent)
                    Spacer()
                    Circle()
                        .fill(entry.snapshot.working ? accent : Color.gray)
                        .frame(width: 8, height: 8)
                }
                Text(entry.snapshot.monthLabel).font(.caption).foregroundColor(.secondary)
                Text(entry.snapshot.monthOvertime).font(.title3).bold()
                Spacer(minLength: 0)
                if let start = startDate {
                    Text(entry.snapshot.workingLabel).font(.caption2).foregroundColor(accent)
                    Text(start, style: .timer).font(.headline).monospacedDigit()
                } else {
                    Text(entry.snapshot.idleLabel).font(.caption).foregroundColor(.secondary)
                }
            }
            .padding(2)
        }
    }
}

struct MesaWidgetEntryView: View {
    let entry: MesaEntry
    var body: some View {
        if #available(iOS 17.0, *) {
            MesaWidgetView(entry: entry)
                .containerBackground(.fill.tertiary, for: .widget)
        } else {
            MesaWidgetView(entry: entry).padding()
        }
    }
}

@main
struct MesaWidget: Widget {
    let kind = "MesaWidget"

    var body: some WidgetConfiguration {
        StaticConfiguration(kind: kind, provider: MesaProvider()) { entry in
            MesaWidgetEntryView(entry: entry)
        }
        .configurationDisplayName("MESA")
        .description("Bu ayki ek mesai ve aktif mesai süresi.")
        .supportedFamilies([.systemSmall, .accessoryRectangular, .accessoryInline])
    }
}
