import WidgetKit
import SwiftUI
import ActivityKit

// Ana uygulamanın App Group içine yazdığı özet bilgisi
struct MesaSnapshot: Codable {
    var monthLabel: String = "Bu Ayki Mesai"
    var monthOvertime: String = "0 dk"
    var working: Bool = false
    var startTimestamp: Double? = nil
    var workingLabel: String = "Mesai Aktif"
    var idleLabel: String = "Hazır"
    var accentHex: String = "#ff2a5f"
    // Detay widget alanları (eski kayıtlarda olmayabilir)
    var isPro: Bool? = nil
    var weekLabel: String? = nil
    var weekOvertime: String? = nil
    var driveLabel: String? = nil
    var monthDriveKm: String? = nil
    var proLockedLabel: String? = nil
    // Aktif sürüş (eski kayıtlarda olmayabilir)
    var driving: Bool? = nil
    var driveStartTimestamp: Double? = nil
    var driveActiveLabel: String? = nil
    var driveVehicle: String? = nil
    var driveDriver: String? = nil

    var workStartDate: Date? {
        guard working, let ts = startTimestamp else { return nil }
        return Date(timeIntervalSince1970: ts / 1000)
    }

    var driveStartDate: Date? {
        guard driving == true, let ts = driveStartTimestamp else { return nil }
        return Date(timeIntervalSince1970: ts / 1000)
    }

    /// Plaka · şoför (boş olanlar atlanır)
    var driveDetail: String {
        [driveVehicle ?? "", driveDriver ?? ""].filter { !$0.isEmpty }.joined(separator: " · ")
    }

    static let appGroup = "group.com.guruyar.mesa.test"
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

/// Açık mesai ya da sürüş için tek satır: simge, başlık, canlı sayaç
struct LiveRow: View {
    let icon: String
    let label: String
    let detail: String
    let start: Date
    let accent: Color
    var compact: Bool = false

    var body: some View {
        HStack(spacing: 6) {
            Image(systemName: icon).font(.caption).foregroundColor(accent)
            VStack(alignment: .leading, spacing: 0) {
                Text(label).font(.caption2).foregroundColor(accent).lineLimit(1)
                if !compact && !detail.isEmpty {
                    Text(detail).font(.caption2).foregroundColor(.secondary).lineLimit(1)
                }
            }
            Spacer(minLength: 4)
            Text(start, style: .timer)
                .font(compact ? .subheadline : .headline).bold().monospacedDigit()
                .multilineTextAlignment(.trailing)
                .lineLimit(1).minimumScaleFactor(0.7)
        }
    }
}

struct MesaWidgetView: View {
    @Environment(\.widgetFamily) var family
    let entry: MesaEntry

    var accent: Color { Color(hex: entry.snapshot.accentHex) }

    var workStart: Date? { entry.snapshot.workStartDate }
    var driveStart: Date? { entry.snapshot.driveStartDate }
    var driveLabel: String { entry.snapshot.driveActiveLabel ?? "Sürüş Aktif" }

    var body: some View {
        switch family {
        case .accessoryRectangular:
            VStack(alignment: .leading, spacing: 2) {
                Text("MESA").font(.caption2).bold()
                if workStart == nil && driveStart == nil {
                    Text(entry.snapshot.idleLabel).font(.headline)
                    Text(entry.snapshot.monthOvertime).font(.caption2)
                } else {
                    if let start = workStart {
                        HStack(spacing: 4) {
                            Image(systemName: "briefcase.fill").font(.caption2)
                            Text(start, style: .timer).font(.headline).monospacedDigit()
                        }
                    }
                    if let start = driveStart {
                        HStack(spacing: 4) {
                            Image(systemName: "car.fill").font(.caption2)
                            Text(start, style: .timer).font(.headline).monospacedDigit()
                        }
                    }
                    if workStart == nil || driveStart == nil {
                        Text(entry.snapshot.monthOvertime).font(.caption2)
                    }
                }
            }
        case .accessoryInline:
            if let start = driveStart {
                Text(Image(systemName: "car.fill")) + Text(" ") + Text(start, style: .timer)
            } else if let start = workStart {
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
                        .fill(workStart != nil || driveStart != nil ? accent : Color.gray)
                        .frame(width: 8, height: 8)
                }
                if let ws = workStart, let ds = driveStart {
                    // İkisi de açık: iki canlı sayaç
                    Spacer(minLength: 0)
                    LiveRow(icon: "briefcase.fill", label: entry.snapshot.workingLabel, detail: "",
                            start: ws, accent: accent, compact: true)
                    LiveRow(icon: "car.fill", label: driveLabel, detail: "",
                            start: ds, accent: accent, compact: true)
                } else {
                    Text(entry.snapshot.monthLabel).font(.caption).foregroundColor(.secondary)
                    Text(entry.snapshot.monthOvertime).font(.title3).bold()
                    Spacer(minLength: 0)
                    if let start = driveStart {
                        Text(driveLabel).font(.caption2).foregroundColor(accent)
                        Text(start, style: .timer).font(.headline).monospacedDigit()
                    } else if let start = workStart {
                        Text(entry.snapshot.workingLabel).font(.caption2).foregroundColor(accent)
                        Text(start, style: .timer).font(.headline).monospacedDigit()
                    } else {
                        Text(entry.snapshot.idleLabel).font(.caption).foregroundColor(.secondary)
                    }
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

// MARK: - Detay widget'ı (orta boy)

struct MesaDetailView: View {
    let entry: MesaEntry

    var snap: MesaSnapshot { entry.snapshot }
    var accent: Color { Color(hex: snap.accentHex) }

    var workStart: Date? { snap.workStartDate }
    var driveStart: Date? { snap.driveStartDate }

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
                Spacer()
                if workStart != nil || driveStart != nil {
                    Circle().fill(accent).frame(width: 8, height: 8)
                } else {
                    Text(snap.idleLabel).font(.caption).foregroundColor(.secondary)
                }
            }
            HStack(alignment: .top, spacing: 8) {
                stat(snap.weekLabel ?? "Bu Hafta", snap.weekOvertime ?? "-")
                stat(snap.monthLabel, snap.monthOvertime)
                stat(snap.driveLabel ?? "Bu Ay Km", snap.monthDriveKm ?? "-")
            }
            Spacer(minLength: 0)
            let both = workStart != nil && driveStart != nil
            if let start = workStart {
                LiveRow(icon: "briefcase.fill", label: snap.workingLabel, detail: "",
                        start: start, accent: accent, compact: both)
            }
            if let start = driveStart {
                LiveRow(icon: "car.fill", label: snap.driveActiveLabel ?? "Sürüş Aktif",
                        detail: snap.driveDetail, start: start, accent: accent, compact: both)
            }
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
        .description("Bu ayki ek mesai, aktif mesai ve aktif sürüş.")
        .supportedFamilies([.systemSmall, .accessoryRectangular, .accessoryInline])
    }
}

struct MesaDetailWidget: Widget {
    let kind = "MesaDetailWidget"

    var body: some WidgetConfiguration {
        StaticConfiguration(kind: kind, provider: MesaProvider()) { entry in
            MesaDetailEntryView(entry: entry)
        }
        .configurationDisplayName("MESA Detay")
        .description("Haftalık ve aylık ek mesai, bu ayki km, aktif mesai ve sürüş.")
        .supportedFamilies([.systemMedium])
    }
}

@main
struct MesaWidgets: WidgetBundle {
    var body: some Widget {
        MesaWidget()
        MesaDetailWidget()
        MesaLiveActivity()
    }
}

// MARK: - Canlı Etkinlik (kilit ekranı + Dynamic Island)

struct MesaLiveActivity: Widget {
    var body: some WidgetConfiguration {
        ActivityConfiguration(for: MesaActivityAttributes.self) { context in
            MesaLiveLockView(state: context.state)
                .padding(14)
                .activityBackgroundTint(Color.black.opacity(0.75))
                .activitySystemActionForegroundColor(Color.white)
        } dynamicIsland: { context in
            let s = context.state
            let accent = Color(hex: s.accentHex)
            let work = s.workStart.map { Date(timeIntervalSince1970: $0 / 1000) }
            let drive = s.driveStart.map { Date(timeIntervalSince1970: $0 / 1000) }
            return DynamicIsland {
                DynamicIslandExpandedRegion(.leading) {
                    Text("MESA").font(.headline).bold().foregroundColor(accent)
                }
                DynamicIslandExpandedRegion(.bottom) {
                    VStack(spacing: 6) {
                        if let w = work {
                            LiveRow(icon: "briefcase.fill", label: s.workLabel, detail: "",
                                    start: w, accent: accent)
                        }
                        if let d = drive {
                            LiveRow(icon: "car.fill", label: s.driveLabel, detail: liveDetail(s),
                                    start: d, accent: accent)
                        }
                    }
                }
            } compactLeading: {
                HStack(spacing: 2) {
                    if work != nil { Image(systemName: "briefcase.fill") }
                    if drive != nil { Image(systemName: "car.fill") }
                }
                .foregroundColor(accent)
            } compactTrailing: {
                if let start = drive ?? work {
                    Text(start, style: .timer)
                        .monospacedDigit()
                        .frame(maxWidth: 56)
                        .foregroundColor(accent)
                }
            } minimal: {
                Image(systemName: drive != nil ? "car.fill" : "briefcase.fill")
                    .foregroundColor(accent)
            }
        }
    }
}

private func liveDetail(_ s: MesaActivityAttributes.ContentState) -> String {
    [s.vehicle, s.driver].filter { !$0.isEmpty }.joined(separator: " · ")
}

struct MesaLiveLockView: View {
    let state: MesaActivityAttributes.ContentState

    var body: some View {
        let accent = Color(hex: state.accentHex)
        VStack(alignment: .leading, spacing: 8) {
            Text("MESA").font(.headline).bold().foregroundColor(accent)
            if let ts = state.workStart {
                LiveRow(icon: "briefcase.fill", label: state.workLabel, detail: "",
                        start: Date(timeIntervalSince1970: ts / 1000), accent: accent)
            }
            if let ts = state.driveStart {
                LiveRow(icon: "car.fill", label: state.driveLabel, detail: liveDetail(state),
                        start: Date(timeIntervalSince1970: ts / 1000), accent: accent)
            }
        }
        .foregroundColor(.white)
    }
}
