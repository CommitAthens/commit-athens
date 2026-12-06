// frayme-helper: reports window rects, pointer and screen size; can move the pointer.
// Protocol: one command per stdin line, one JSON object per stdout line.
// It never synthesises clicks or key presses and never touches files.
import Foundation
import CoreGraphics

setvbuf(stdout, nil, _IOLBF, 0)
signal(SIGPIPE, SIG_IGN)

let excludedPid: Int = CommandLine.arguments.count > 1 ? (Int(CommandLine.arguments[1]) ?? -1) : -1

func emit(_ obj: Any) {
    if let data = try? JSONSerialization.data(withJSONObject: obj, options: []),
       let s = String(data: data, encoding: .utf8) {
        print(s)
    } else {
        print("{\"error\":\"encode failed\"}")
    }
    fflush(stdout)
}

func num(_ v: Any?) -> Double {
    if let n = v as? NSNumber { return n.doubleValue }
    if let d = v as? Double { return d }
    return 0
}

func windows() -> [[String: Any]] {
    let opts: CGWindowListOption = [.optionOnScreenOnly, .excludeDesktopElements]
    guard let list = CGWindowListCopyWindowInfo(opts, kCGNullWindowID) as? [[String: Any]] else { return [] }
    var out: [[String: Any]] = []
    for w in list {
        let layer = Int(num(w[kCGWindowLayer as String]))
        if layer != 0 { continue }
        let pid = Int(num(w[kCGWindowOwnerPID as String]))
        if pid == excludedPid { continue }
        if let a = w[kCGWindowAlpha as String], num(a) <= 0.01 { continue }
        guard let b = w[kCGWindowBounds as String] as? [String: Any] else { continue }
        let x = num(b["X"]), y = num(b["Y"]), ww = num(b["Width"]), hh = num(b["Height"])
        if ww < 60 || hh < 60 { continue }
        out.append([
            "id": Int(num(w[kCGWindowNumber as String])),
            "app": (w[kCGWindowOwnerName as String] as? String) ?? "",
            "title": (w[kCGWindowName as String] as? String) ?? "",
            "x": Int(x.rounded()), "y": Int(y.rounded()), "w": Int(ww.rounded()), "h": Int(hh.rounded()),
        ])
    }
    return out
}

func cursor() -> [String: Any] {
    // CGEvent(source:) with no type creates an empty event only to read the location; nothing is posted.
    let p = CGEvent(source: nil)?.location ?? .zero
    return ["x": Int(p.x.rounded()), "y": Int(p.y.rounded())]
}

func mouseDown() -> Bool {
    return CGEventSource.buttonState(.combinedSessionState, button: .left)
}

func screen() -> [String: Any] {
    let b = CGDisplayBounds(CGMainDisplayID())
    return ["w": Int(b.width.rounded()), "h": Int(b.height.rounded())]
}

func handle(_ raw: String) {
    let parts = raw.trimmingCharacters(in: .whitespacesAndNewlines).split(separator: " ").map(String.init)
    guard let cmd = parts.first else { return }
    switch cmd {
    case "state":
        emit(["windows": windows(), "cursor": cursor(), "mouseDown": mouseDown(), "screen": screen()])
    case "cursor":
        emit(["cursor": cursor()])
    case "mouseDown":
        emit(["mouseDown": mouseDown()])
    case "screen":
        emit(["screen": screen()])
    case "warp":
        guard parts.count >= 3, let x = Double(parts[1]), let y = Double(parts[2]), x.isFinite, y.isFinite else {
            emit(["error": "usage: warp <x> <y>"]); return
        }
        let b = CGDisplayBounds(CGMainDisplayID())
        let cx = min(max(x, b.minX), b.maxX - 1), cy = min(max(y, b.minY), b.maxY - 1)
        CGWarpMouseCursorPosition(CGPoint(x: cx, y: cy))
        CGAssociateMouseAndMouseCursorPosition(1)
        emit(["ok": true])
    case "ping":
        emit(["ok": true])
    default:
        emit(["error": "unknown command: \(cmd)"])
    }
}

while let line = readLine(strippingNewline: true) {
    autoreleasepool { handle(line) }
}
exit(0)
