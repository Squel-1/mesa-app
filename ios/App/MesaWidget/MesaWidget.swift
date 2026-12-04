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
    // Pro widget alanları (eski kayıtlarda olmayabilir)
    var isPro: Bool? = nil
    var weekLabel: String? = nil
    var weekOvertime: String? = nil
    var driveLabel: String? = nil
    var monthDriveKm: String? = nil
    var proLockedLabel: String? = nil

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

// MARK: - Pro: Detay widget'ı (orta boy)

struct MesaDetailView: View {
    let entry: MesaEntry

    var snap: MesaSnapshot { entry.snapshot }
    var accent: Color { Color(hex: snap.accentHex) }

    var startDate: Date? {
        guard snap.working, let ts = snap.startTimestamp else { return nil }
        return Date(timeIntervalSince1970: ts / 1000)
    }

    func stat(_ label: String, _ value: String) -> some View {
        VStack(alignment: .leading, spacing: 2) {
            Text(label).font(.caption2).foregroundColor(.secondary).lineLimit(1)
            Text(value).font(.headline).bold().lineLimit(1).minimumScaleFactor(0.7)
        }
        .frame(maxWidth: .infinity, alignment: .leading)
    }

    var body: some View {
        VStack(alignment: .leading, spacing: 8) {
            HStack {
                Text("MESA").font(.headline).bold().foregroundColor(accent)
                Text("PRO").font(.caption2).bold().foregroundColor(accent)
                Spacer()
                if let start = startDate {
                    Circle().fill(accent).frame(width: 8, height: 8)
                    Text(start, style: .timer).font(.subheadline).bold().monospacedDigit()
                        .multilineTextAlignment(.trailing)
                } else {
                    Text(snap.idleLabel).font(.caption).foregroundColor(.secondary)
                }
            }
            if snap.isPro == true {
                HStack(alignment: .top, spacing: 8) {
                    stat(snap.weekLabel ?? "Bu Hafta", snap.weekOvertime ?? "-")
                    stat(snap.monthLabel, snap.monthOvertime)
                    stat(snap.driveLabel ?? "Bu Ay Km", snap.monthDriveKm ?? "-")
                }
            } else {
                Spacer(minLength: 0)
                Text(snap.proLockedLabel ?? "Bu widget MESA Pro ile açılır.")
                    .font(.caption).foregroundColor(.secondary)
            }
            Spacer(minLength: 0)
        }
        .padding(2)
    }
}

struct MesaDetailEntryView: View {
    let entry: MesaEntry
    var body: some View {
        if #available(iOS 17.0, *) {
            MesaDetailView(entry: entry)
                .containerBackground(.fill.tertiary, for: .widget)
        } else {
            MesaDetailView(entry: entry).padding()
        }
    }
}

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

struct MesaDetailWidget: Widget {
    let kind = "MesaDetailWidget"

    var body: some WidgetConfiguration {
        StaticConfiguration(kind: kind, provider: MesaProvider()) { entry in
            MesaDetailEntryView(entry: entry)
        }
        .configurationDisplayName("MESA Detay (Pro)")
        .description("Haftalık ve aylık ek mesai, bu ayki km ve aktif mesai.")
        .supportedFamilies([.systemMedium])
    }
}

@main
struct MesaWidgets: WidgetBundle {
    var body: some Widget {
        MesaWidget()
        MesaDetailWidget()
    }
}
