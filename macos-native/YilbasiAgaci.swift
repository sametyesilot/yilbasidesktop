// Yılbaşı Sahnesi — Dock'un üstünde: sağda küçük yılbaşı ağacı, solda bacalı ev,
// arada hediye çuvalıyla koşan minyon Noel Baba. Ağaçtan eve 30 sn koşar,
// çuvalı bacaya fırlatır, geri döner ve döngü baştan başlar.
//
// Tıkla: ağaç → ışık modu, yıldız → havai fişek, Noel Baba → zıplar, ev → ışıklar yanar.
// Sağ tık / menü çubuğundaki 🎄: ayarlar ve çıkış.
import Cocoa
import ApplicationServices

// ---- Ayarlanabilir değerler ----
let RUN_SECONDS: Double = 10      // ağaçtan eve gidiş süresi
let BACK_SECONDS: Double = 5      // evden ağaca dönüş süresi
let AUTO_WAIT: Double = 15        // ağaca tıklanmazsa ağaçta bekleyip kendiliğinden yola çıkma süresi
let TREE_SCALE: CGFloat = 0.6     // ağaç boyutu (1 = eski boyut)
let SCENE_H: CGFloat = 235        // şeridin yüksekliği
let SANTA_SCALE: CGFloat = 1.0

// Ağacın kendi (ölçeksiz) koordinatları
let TW: CGFloat = 240, TH: CGFloat = 330
let aboveDock = NSWindow.Level(rawValue: Int(CGWindowLevelForKey(.dockWindow)) + 1)   // kar Dock’un üstüne sarkabilsin

struct Light { var p: CGPoint; var c: Int; var phase: CGFloat; var row: Int }
struct Flake { var p: CGPoint; var v: CGFloat; var r: CGFloat; var drift: CGFloat }
struct Spark { var p: CGPoint; var v: CGVector; var life: CGFloat; var color: NSColor; var size: CGFloat }
struct Puff { var p: CGPoint; var r: CGFloat; var life: CGFloat; var drift: CGFloat }

enum Phase { case pick, run, toss, cheer, back, idle }

func ellipse(_ x: CGFloat, _ y: CGFloat, _ w: CGFloat, _ h: CGFloat) -> NSBezierPath {
    NSBezierPath(ovalIn: NSRect(x: x, y: y, width: w, height: h))
}
func rgb(_ r: CGFloat, _ g: CGFloat, _ b: CGFloat, _ a: CGFloat = 1) -> NSColor {
    NSColor(calibratedRed: r, green: g, blue: b, alpha: a)
}

final class SceneView: NSView {
    var t: CGFloat = 0
    var lights: [Light] = []
    var flakes: [Flake] = []
    var sparks: [Spark] = []
    var puffs: [Puff] = []
    var mode = 0
    let modeNames = ["Pırıltı", "Kovalamaca", "Gökkuşağı", "Nefes"]
    var snowOn = true
    var soundOn = true
    var hoverTree = false
    var shake: CGFloat = 0
    var starBoost: CGFloat = 0
    var treeToast: (String, CGFloat)? = nil
    var santaBubble: (String, CGFloat)? = nil
    var houseBubble: (String, CGFloat)? = nil
    var houseGlow: CGFloat = 0
    var santaJump: CGFloat = 0     // tıklanınca zıplama zamanlayıcısı
    var puffTimer: CGFloat = 0

    // sahne yerleşimi (pencere koordinatları)
    let ground: CGFloat = 26         // karın üst yüzeyi: ev, ağaç ve kızak burada durur
    var dockL: CGFloat = 40, dockR: CGFloat = 1000
    var houseX: CGFloat { dockL + 14 }
    var treeX: CGFloat { dockR - TW * TREE_SCALE - 6 }
    var chimneyTop: CGPoint { CGPoint(x: houseX + 80, y: ground + 110) }
    var santaStart: CGFloat { treeX + 30 }
    var santaEnd: CGFloat { houseX + 180 }

    // bacadaki hediye + dilek kartı
    var giftReady = false
    var wish: (text: String, k: CGFloat)? = nil
    var giftIconPos: CGPoint { CGPoint(x: chimneyTop.x, y: chimneyTop.y + 22 + sin(t * 3) * 3) }
    var wishRect: NSRect { NSRect(x: houseX + 130, y: ground + 58, width: 290, height: 135) }
    let wishes = [
        "Yeni yılda sağlık, huzur ve bol kahkaha seninle olsun! 🎉",
        "Bu yıl hayallerinin hepsi bir bir gerçek olsun. ✨",
        "2027 sana yeni kapılar, yeni dostluklar ve güzel sürprizler getirsin. 🚪",
        "Kalbin hep sıcak, sofran hep kalabalık olsun. 🍲",
        "Başladığın her işte bereket, bitirdiğin her işte gurur olsun. 💪",
        "Yeni yıl, eski dertleri kapının önüne bıraksın! 🧹",
        "Bu yıl kendine daha çok zaman ayır, daha çok gül. 😊",
        "Her sabah güzel bir haberle uyanacağın bir yıl dilerim. ☀️",
        "Sevdiklerinle bol bol anı biriktireceğin bir yıl olsun. 📸",
        "Cebin dolu, aklın rahat, yüzün gülsün! 💸",
        "Kodun derlensin, testlerin geçsin, bug'ların az olsun! 💻",
        "Yeni yılda seni mutlu eden her şey çoğalsın. 🌟",
    ]

    // döngü
    var cycle: Double = 0
    let tPick = 1.0, tToss = 1.6, tCheer = 1.6
    var total: Double { tPick + RUN_SECONDS + tToss + tCheer + BACK_SECONDS }
    var lastPhase: Phase = .pick
    var idle = false          // ağacın yanında bekliyor
    var idleTime: Double = 0
    var pending = 0           // ağaca tıklanarak sıraya alınan hediyeler

    let palette: [NSColor] = [rgb(1, 0.25, 0.3), rgb(1, 0.8, 0.2), rgb(0.3, 0.7, 1), rgb(1, 0.45, 0.9), rgb(0.6, 1, 0.5)]
    let layers: [(CGFloat, CGFloat, CGFloat)] = [(62, 170, 100), (125, 235, 80), (185, 285, 58)]
    let cx: CGFloat = TW / 2
    let starLocal = CGPoint(x: TW / 2, y: 290)

    init(frame: NSRect, dockL: CGFloat, dockR: CGFloat) {
        self.dockL = dockL; self.dockR = dockR
        super.init(frame: frame)
        buildLights()
        for _ in 0..<70 { flakes.append(newFlake(anywhere: true)) }
        Timer.scheduledTimer(withTimeInterval: 1.0 / 60, repeats: true) { [weak self] _ in self?.tick() }
    }
    required init?(coder: NSCoder) { fatalError() }

    // MARK: ağaç yardımcıları
    func halfWidth(_ y: CGFloat) -> CGFloat {
        var hw: CGFloat = 0
        for (b, top, hb) in layers where y >= b && y <= top { hw = max(hw, hb * (top - y) / (top - b)) }
        return hw
    }
    func buildLights() {
        var row = 0, idx = 0
        var y: CGFloat = 72
        while y < 272 {
            let hw = halfWidth(y) - 10
            if hw > 4 {
                let n = max(1, Int(hw / 18))
                for i in 0...n {
                    let x = cx - hw + CGFloat(i) / CGFloat(n) * 2 * hw + (row % 2 == 0 ? 0 : 6)
                    lights.append(Light(p: CGPoint(x: min(x, cx + hw), y: y), c: idx % palette.count, phase: .random(in: 0...6.28), row: row))
                    idx += 1
                }
            }
            y += 21; row += 1
        }
    }
    func toWorld(_ p: CGPoint) -> CGPoint {
        CGPoint(x: treeX + p.x * TREE_SCALE, y: ground - 8 * TREE_SCALE + p.y * TREE_SCALE)
    }
    var starWorld: CGPoint { toWorld(starLocal) }
    var treeRect: NSRect { NSRect(x: treeX + 15, y: ground, width: (TW - 30) * TREE_SCALE, height: 285 * TREE_SCALE) }
    var houseRect: NSRect { NSRect(x: houseX - 10, y: ground, width: 125, height: 112) }

    func newFlake(anywhere: Bool) -> Flake {
        Flake(p: CGPoint(x: .random(in: 0...bounds.width), y: anywhere ? .random(in: 0...SCENE_H) : SCENE_H + 5),
              v: .random(in: 0.25...0.7), r: .random(in: 0.8...2.0), drift: .random(in: 0...6.28))
    }
    func burst(at p: CGPoint, count: Int, speed: CGFloat, colors: [NSColor]? = nil) {
        for _ in 0..<count {
            let a = CGFloat.random(in: 0...(2 * .pi)), s = CGFloat.random(in: 0.4...speed)
            sparks.append(Spark(p: p, v: CGVector(dx: cos(a) * s, dy: sin(a) * s), life: 1,
                                color: (colors ?? palette).randomElement()!, size: .random(in: 1.3...2.8)))
        }
    }
    func play(_ name: String, _ vol: Float = 0.5) {
        guard soundOn, let s = NSSound(named: name) else { return }
        s.volume = vol; s.play()
    }

    // MARK: Noel Baba durumu
    struct SantaState { var x: CGFloat; var y: CGFloat; var dir: CGFloat; var running: Bool; var sack: CGFloat; var arm: CGFloat }
    var phase: (Phase, Double) {
        if idle { return (.idle, 0) }
        var c = cycle
        if c < tPick { return (.pick, c / tPick) }; c -= tPick
        if c < RUN_SECONDS { return (.run, c / RUN_SECONDS) }; c -= RUN_SECONDS
        if c < tToss { return (.toss, c / tToss) }; c -= tToss
        if c < tCheer { return (.cheer, c / tCheer) }; c -= tCheer
        return (.back, min(1, c / BACK_SECONDS))
    }
    var santa: SantaState {
        let (ph, u) = phase
        let uu = CGFloat(u)
        var s: SantaState
        switch ph {
        case .pick:  s = SantaState(x: santaStart, y: 0, dir: -1, running: false, sack: uu, arm: 0)
                     s.y = sin(uu * .pi) * 5
        case .run:   s = SantaState(x: santaStart + (santaEnd - santaStart) * uu, y: 0, dir: -1, running: true, sack: 1, arm: 0)
        case .toss:  s = SantaState(x: santaEnd, y: 0, dir: -1, running: false, sack: uu < 0.3 ? 1 : 0, arm: min(1, uu / 0.3))
        case .cheer: s = SantaState(x: santaEnd, y: abs(sin(uu * .pi * 2)) * 8, dir: -1, running: false, sack: 0, arm: 1)
        case .back:  s = SantaState(x: santaEnd + (santaStart - santaEnd) * uu, y: 0, dir: 1, running: uu < 1, sack: 0, arm: 0)
        case .idle:  s = SantaState(x: santaStart, y: 0, dir: -1, running: false, sack: 0, arm: 0)
        }
        if s.running { s.y += abs(sin(t * 12)) * 2 }
        if santaJump > 0 { s.y += sin(santaJump * .pi) * 22 }
        return s
    }
    // Uçan çuval (fırlatma sırasında)
    var flyingSack: (CGPoint, CGFloat)? {
        let (ph, u) = phase
        guard ph == .toss, u >= 0.3 else { return nil }
        let k = CGFloat((u - 0.3) / 0.7)
        let a = CGPoint(x: santaEnd - 6, y: ground + 34), b = CGPoint(x: chimneyTop.x, y: chimneyTop.y + 2)
        let x = a.x + (b.x - a.x) * k
        let y = a.y + (b.y - a.y) * k + sin(k * .pi) * 70
        return (CGPoint(x: x, y: y), k)
    }

    // Ağaca tıklanınca: Noel Baba bekliyorsa hemen yola çıkar, yoldaysa sıraya alınır.
    func requestDelivery() {
        shake = 1
        burst(at: toWorld(CGPoint(x: cx, y: 150)), count: 30, speed: 2.4)
        if idle {
            pending += 1
            treeToast = ("🎁 Yeni hediye yolda!", 1)
            santaBubble = ("Ho ho ho! Gidiyorum!", 1)
        } else if pending < 3 {
            pending += 1
            treeToast = ("🎁 Sıraya alındı (\(pending))", 1)
        } else {
            treeToast = ("Noel Baba'nın elleri dolu! 😅", 1)
        }
        play("Tink")
    }
    func startDelivery() {
        if pending > 0 { pending -= 1 }
        idle = false; idleTime = 0; cycle = 0
    }

    // MARK: animasyon döngüsü
    func tick() {
        let dt = 1.0 / 60.0
        t += CGFloat(dt)
        if idle {
            idleTime += dt
            if pending > 0 || idleTime >= AUTO_WAIT { startDelivery() }
        } else {
            cycle += dt
            if cycle >= total { idle = true; idleTime = 0; cycle = 0 }
        }
        let ph = phase.0
        if ph != lastPhase {
            if ph == .cheer {   // çuval bacaya girdi!
                houseGlow = 1
                giftReady = true
                burst(at: chimneyTop, count: 70, speed: 3.5)
                santaBubble = ("Ho ho ho! 🎁", 1)
                houseBubble = ("Bacaya hediye geldi, tıkla! 🎁", 1)
                play("Glass", 0.35)
            }
            if ph == .toss { play("Pop", 0.3) }
            lastPhase = ph
        }
        shake *= 0.92; starBoost *= 0.95; houseGlow *= 0.985
        if let w = wish, w.k < 1 { wish = (w.text, min(1, w.k + 0.06)) }
        if santaJump > 0 { santaJump = max(0, santaJump - 0.03) }

        if snowOn {
            for i in flakes.indices {
                flakes[i].p.y -= flakes[i].v
                flakes[i].p.x += sin(t * 1.5 + flakes[i].drift) * 0.3
                if flakes[i].p.y < ground - 2 { flakes[i] = newFlake(anywhere: false) }
            }
        }
        // bacadan duman
        puffTimer += CGFloat(dt)
        if puffTimer > 0.35 && !giftReady {
            puffTimer = 0
            puffs.append(Puff(p: CGPoint(x: chimneyTop.x, y: chimneyTop.y + 3), r: .random(in: 3...5), life: 1, drift: .random(in: -0.2...0.2)))
        }
        for i in puffs.indices {
            puffs[i].p.y += 0.45; puffs[i].p.x += puffs[i].drift + sin(t + CGFloat(i)) * 0.1
            puffs[i].r += 0.06; puffs[i].life -= 0.007
        }
        puffs.removeAll { $0.life <= 0 || $0.p.y > SCENE_H }
        for i in sparks.indices {
            sparks[i].p.x += sparks[i].v.dx; sparks[i].p.y += sparks[i].v.dy
            sparks[i].v.dy -= 0.05; sparks[i].life -= 0.015
        }
        sparks.removeAll { $0.life <= 0 }
        func fade(_ b: inout (String, CGFloat)?, _ k: CGFloat) { if let (m, l) = b { b = l > 0 ? (m, l - k) : nil } }
        fade(&treeToast, 0.012); fade(&santaBubble, 0.008); fade(&houseBubble, 0.006)

        // ağacın üstüne gelme (fare konumunu doğrudan oku)
        if let w = window {
            let m = NSEvent.mouseLocation
            let p = CGPoint(x: m.x - w.frame.minX, y: m.y - w.frame.minY)
            hoverTree = treeRect.insetBy(dx: -5, dy: -5).contains(p)
        }
        needsDisplay = true
    }

    // MARK: çizim
    func glow(_ p: CGPoint, _ color: NSColor, radius: CGFloat, alpha: CGFloat) {
        NSGradient(colors: [color.withAlphaComponent(alpha), color.withAlphaComponent(0)])!
            .draw(fromCenter: p, radius: 0, toCenter: p, radius: radius, options: [])
    }
    func starPath(center c: CGPoint, r: CGFloat, rot: CGFloat) -> NSBezierPath {
        let p = NSBezierPath()
        for i in 0..<10 {
            let rr = i % 2 == 0 ? r : r * 0.45
            let a = rot + CGFloat(i) * .pi / 5 + .pi / 2
            let pt = CGPoint(x: c.x + cos(a) * rr, y: c.y + sin(a) * rr)
            i == 0 ? p.move(to: pt) : p.line(to: pt)
        }
        p.close(); return p
    }
    func bubble(_ text: String, at p: CGPoint, alpha: CGFloat, size: CGFloat = 11) {
        let attrs: [NSAttributedString.Key: Any] = [.font: NSFont.systemFont(ofSize: size, weight: .semibold),
                                                    .foregroundColor: NSColor.white.withAlphaComponent(alpha)]
        let s = NSAttributedString(string: text, attributes: attrs)
        let sz = s.size()
        var r = NSRect(x: p.x - sz.width / 2 - 8, y: p.y, width: sz.width + 16, height: sz.height + 6)
        r.origin.x = max(2, min(bounds.width - r.width - 2, r.origin.x))
        rgb(0, 0, 0, 0.6 * alpha).setFill()
        NSBezierPath(roundedRect: r, xRadius: 9, yRadius: 9).fill()
        s.draw(at: CGPoint(x: r.minX + 8, y: r.minY + 3))
    }

    override func draw(_ dirtyRect: NSRect) {
        NSColor.clear.set(); bounds.fill()
        let ctx = NSGraphicsContext.current!.cgContext
        drawSnowLayer()
        drawHouse(ctx)
        drawGifts()
        drawTree(ctx)
        drawSnowDrifts()
        drawSleigh(ctx)
        if let (p, k) = flyingSack { drawGiftBox(at: p, size: 10 * (1 - k * 0.3), rot: k * 7) }
        if giftReady {
            let g = giftIconPos
            glow(g, rgb(1, 0.85, 0.3), radius: 22 + 3 * sin(t * 5), alpha: 0.55)
            drawGiftBox(at: g, size: 15, rot: sin(t * 2.5) * 0.12)
            for i in 0..<3 {   // etrafında dönen pırıltılar
                let a = t * 2 + CGFloat(i) * 2.09
                let sp = CGPoint(x: g.x + cos(a) * 15, y: g.y + sin(a) * 11)
                rgb(1, 1, 0.8, 0.9).setFill(); starPath(center: sp, r: 2.6, rot: t).fill()
            }
        }

        for pf in puffs { rgb(0.9, 0.9, 0.95, 0.45 * pf.life).setFill(); ellipse(pf.p.x - pf.r, pf.p.y - pf.r, pf.r * 2, pf.r * 2).fill() }
        if snowOn {
            rgb(1, 1, 1, 0.8).setFill()
            for f in flakes { ellipse(f.p.x - f.r, f.p.y - f.r, f.r * 2, f.r * 2).fill() }
        }
        for s in sparks {
            glow(s.p, s.color, radius: s.size * 3, alpha: s.life * 0.7)
            s.color.withAlphaComponent(s.life).setFill()
            ellipse(s.p.x - s.size / 2, s.p.y - s.size / 2, s.size, s.size).fill()
        }

        // yazılar
        let treeLabelY = starWorld.y + 18
        if let (m, l) = treeToast { bubble(m, at: CGPoint(x: starWorld.x, y: treeLabelY), alpha: min(1, l * 3)) }
        else if hoverTree { bubble(countdown(), at: CGPoint(x: starWorld.x, y: treeLabelY), alpha: 1) }
        let s = santa
        if let (m, l) = santaBubble { bubble(m, at: CGPoint(x: s.x, y: ground + s.y + 50), alpha: min(1, l * 3)) }
        if let (m, l) = houseBubble { bubble(m, at: CGPoint(x: houseX + 55, y: ground + 160), alpha: min(1, l * 3)) }
        if let w = wish { drawWishCard(w.text, k: w.k) }
    }

    // MARK: Dock'un üstündeki kar örtüsü
    // Dock: yuvarlak köşeli bir cam. Kar üst yüzeyde birikir, köşelerden aşağı kıvrılır,
    // ön yüze düzensiz kıvrımlarla sarkar; bazı kıvrımların altında buz sarkıtları olur.
    let pillTop: CGFloat = 21          // Dock'un üst kenarı (pencere koordinatı)
    let pillR: CGFloat = 16            // Dock'un köşe yarıçapı
    struct SnowGeo {
        var sags: [(x: CGFloat, w: CGFloat, d: CGFloat)] = []
        var icicles: [(x: CGFloat, len: CGFloat, w: CGFloat, ph: CGFloat)] = []
        var grains: [(x: CGFloat, f: CGFloat, r: CGFloat)] = []
        var glints: [(x: CGFloat, ph: CGFloat)] = []
    }
    lazy var snowGeo: SnowGeo = {
        var g = SnowGeo()
        var seed: UInt64 = 20261213
        func rnd() -> CGFloat { seed = seed &* 6364136223846793005 &+ 1442695040888963407; return CGFloat(seed >> 33) / CGFloat(1 << 31) }
        var x = dockL + pillR + 14
        while x < dockR - pillR - 14 {
            let big = rnd() < 0.3
            let s = (x: x, w: big ? 9 + rnd() * 10 : 5 + rnd() * 7, d: big ? 3.5 + rnd() * 3 : 1.2 + rnd() * 2.2)
            g.sags.append(s)
            if big && rnd() < 0.55 { g.icicles.append((x + (rnd() - 0.5) * s.w * 0.6, 4 + rnd() * 6, 2.2 + rnd() * 1.6, rnd() * 10)) }
            x += 18 + rnd() * 46
        }
        for _ in 0..<Int((dockR - dockL) / 3) { g.grains.append((dockL + rnd() * (dockR - dockL), rnd(), 0.35 + rnd() * 0.5)) }
        for _ in 0..<Int((dockR - dockL) / 60) { g.glints.append((dockL + 20 + rnd() * (dockR - dockL - 40), rnd() * 6.28)) }
        return g
    }()

    // Kar kalınlığı (üst yüzeyin cam üstündeki yüksekliği): yumuşak, düzensiz tepecikler
    func snowThick(_ x: CGFloat) -> CGFloat {
        4.6 + sin(x * 0.041 + 0.7) * 0.9 + sin(x * 0.013 + 2.1) * 0.8 + sin(x * 0.17) * 0.25
    }
    // Ön yüze sarkma derinliği (cam kenarının altına ne kadar indiği)
    func snowDrop(_ x: CGFloat) -> CGFloat {
        var d = 1.8 + sin(x * 0.09 + 1.3) * 0.45 + sin(x * 0.23) * 0.2
        for s in snowGeo.sags {
            let u = (x - s.x) / s.w
            if abs(u) < 3 { d += s.d * exp(-u * u) }
        }
        return d
    }

    func snowPath() -> NSBezierPath {
        let r = pillR
        let cL = CGPoint(x: dockL + r, y: pillTop - r), cR = CGPoint(x: dockR - r, y: pillTop - r)
        let thL = snowThick(cL.x), thR = snowThick(cR.x)
        let dL = snowDrop(cL.x), dR = snowDrop(cR.x)
        let endA: CGFloat = 150 * .pi / 180     // kar köşeden aşağı bu açıya kadar iner
        func smooth(_ k: CGFloat) -> CGFloat { k * k * (3 - 2 * k) }
        var top: [CGPoint] = [], bottom: [CGPoint] = []
        // sol köşe (dıştan içe): kalınlık uca doğru incelir
        for i in 0...24 {
            let k = CGFloat(i) / 24, a = endA + (.pi / 2 - endA) * k
            top.append(CGPoint(x: cL.x + (r + 0.8 + (thL - 0.8) * smooth(k)) * cos(a), y: cL.y + (r + 0.8 + (thL - 0.8) * smooth(k)) * sin(a)))
            bottom.append(CGPoint(x: cL.x + (r - 0.6 - (dL - 0.6) * smooth(k)) * cos(a), y: cL.y + (r - 0.6 - (dL - 0.6) * smooth(k)) * sin(a)))
        }
        var x = cL.x + 1.5
        while x < cR.x {
            top.append(CGPoint(x: x, y: pillTop + snowThick(x)))
            bottom.append(CGPoint(x: x, y: pillTop - snowDrop(x)))
            x += 1.5
        }
        for i in 0...24 {
            let k = CGFloat(i) / 24, a = .pi / 2 - (.pi / 2 - (.pi - endA)) * k
            top.append(CGPoint(x: cR.x + (r + thR - (thR - 0.8) * smooth(k)) * cos(a), y: cR.y + (r + thR - (thR - 0.8) * smooth(k)) * sin(a)))
            bottom.append(CGPoint(x: cR.x + (r - dR + (dR - 0.6) * smooth(k)) * cos(a), y: cR.y + (r - dR + (dR - 0.6) * smooth(k)) * sin(a)))
        }
        let p = NSBezierPath()
        p.move(to: top[0])
        for q in top.dropFirst() { p.line(to: q) }
        // sağ uç: yuvarlak kar ucu
        let te = top.last!, be = bottom.last!
        p.curve(to: be, controlPoint1: CGPoint(x: te.x + 1.2, y: te.y - 1.5), controlPoint2: CGPoint(x: be.x + 1.2, y: be.y - 0.5))
        for q in bottom.reversed().dropFirst() { p.line(to: q) }
        let ts = top[0], bs = bottom[0]
        p.curve(to: ts, controlPoint1: CGPoint(x: bs.x - 1.2, y: bs.y - 0.5), controlPoint2: CGPoint(x: ts.x - 1.2, y: ts.y - 1.5))
        p.close()
        return p
    }
    lazy var cachedSnowPath: NSBezierPath = snowPath()

    func drawSnowLayer() {
        let ctx = NSGraphicsContext.current!.cgContext
        let p = cachedSnowPath
        let b = p.bounds
        // 1) camın üstüne düşen yumuşak gölge
        ctx.saveGState()
        ctx.setShadow(offset: CGSize(width: 0, height: -1.5), blur: 3.5, color: rgb(0.1, 0.18, 0.35, 0.45).cgColor)
        rgb(0.95, 0.97, 1).setFill(); p.fill()
        ctx.restoreGState()
        // 2) gövde: üstte bembeyaz, kenarı dönüp sarkan kısımda mavimsi gölgeli
        let edge = (pillTop - b.minY) / b.height
        NSGradient(colors: [rgb(0.74, 0.81, 0.93), rgb(0.86, 0.9, 0.97), rgb(0.97, 0.98, 1), rgb(1, 1, 1)],
                   atLocations: [0, max(0.05, edge * 0.7), min(0.95, edge + 0.06), 1], colorSpace: .sRGB)!
            .draw(in: p, angle: 90)
        ctx.saveGState()
        p.addClip()
        // 3) kenarın döndüğü yerde ince yumuşak kıvrım gölgesi
        NSGradient(colors: [rgb(0.7, 0.78, 0.92, 0), rgb(0.7, 0.78, 0.92, 0.35), rgb(0.7, 0.78, 0.92, 0)])!
            .draw(in: NSRect(x: b.minX, y: pillTop - 2.2, width: b.width, height: 3.4), angle: 90)
        // 4) kar dokusu: minik mavi-gri taneler
        for gr in snowGeo.grains {
            let top = pillTop + snowThick(gr.x), bot = pillTop - snowDrop(gr.x)
            let y = bot + (top - bot) * gr.f
            rgb(0.6, 0.7, 0.88, 0.22).setFill()
            ellipse(gr.x - gr.r, y - gr.r, gr.r * 2, gr.r * 2).fill()
        }
        ctx.restoreGState()
        // 5) üst yüzeyde parlayan kar kristalleri
        for gl in snowGeo.glints {
            let tw = sin(t * 1.6 + gl.ph)
            guard tw > 0.75 else { continue }
            let k = (tw - 0.75) / 0.25
            let c = CGPoint(x: gl.x, y: pillTop + snowThick(gl.x) - 1.2)
            glow(c, .white, radius: 4 * k, alpha: 0.9 * k)
            rgb(1, 1, 1, k).setFill(); starPath(center: c, r: 2.4 * k, rot: 0.3).fill()
        }
        // 6) buz sarkıtları + uçlarından damlayan su
        for ic in snowGeo.icicles {
            let y0 = pillTop - snowDrop(ic.x) + 1.2
            let tip = CGPoint(x: ic.x + 0.4, y: y0 - 1.2 - ic.len)
            let s = NSBezierPath()
            s.move(to: CGPoint(x: ic.x - ic.w / 2, y: y0))
            s.curve(to: tip, controlPoint1: CGPoint(x: ic.x - ic.w * 0.35, y: y0 - ic.len * 0.45), controlPoint2: CGPoint(x: tip.x - 0.35, y: tip.y + ic.len * 0.25))
            s.curve(to: CGPoint(x: ic.x + ic.w / 2, y: y0), controlPoint1: CGPoint(x: tip.x + 0.35, y: tip.y + ic.len * 0.25), controlPoint2: CGPoint(x: ic.x + ic.w * 0.35, y: y0 - ic.len * 0.45))
            s.close()
            NSGradient(colors: [rgb(0.93, 0.97, 1, 0.95), rgb(0.75, 0.88, 1, 0.7), rgb(0.7, 0.85, 1, 0.35)])!.draw(in: s, angle: -90)
            let hl = NSBezierPath(); hl.lineWidth = 0.5
            hl.move(to: CGPoint(x: ic.x - ic.w * 0.18, y: y0 - 0.5)); hl.line(to: CGPoint(x: ic.x - ic.w * 0.05, y: y0 - ic.len * 0.6))
            rgb(1, 1, 1, 0.85).setStroke(); hl.stroke()
            // su damlası: uçta büyür, sonra düşüp kaybolur
            let k = (t * 0.22 + ic.ph).truncatingRemainder(dividingBy: 1)
            let dropC: CGPoint, dr: CGFloat, da: CGFloat
            if k < 0.75 { let g = k / 0.75; dr = 0.4 + 0.75 * g; dropC = CGPoint(x: tip.x, y: tip.y - dr * 0.6); da = 0.4 + 0.4 * g }
            else { let f = (k - 0.75) / 0.25; dr = 1.1; dropC = CGPoint(x: tip.x, y: tip.y - 1 - f * f * 16); da = 0.8 * (1 - f) }
            rgb(0.75, 0.88, 1, da).setFill(); ellipse(dropC.x - dr, dropC.y - dr * 1.25, dr * 2, dr * 2.5).fill()
            rgb(1, 1, 1, da).setFill(); ellipse(dropC.x - dr * 0.45, dropC.y, dr * 0.6, dr * 0.6).fill()
        }
    }

    // Ev ve ağacın dibine birikmiş kar kümeleri (nesnelerin önünde)
    func drawSnowDrifts() {
        func drift(_ cx: CGFloat, _ w: CGFloat, _ h: CGFloat) {
            let p = NSBezierPath()
            p.move(to: CGPoint(x: cx - w / 2, y: ground - 0.5))
            p.curve(to: CGPoint(x: cx - w * 0.15, y: ground + h), controlPoint1: CGPoint(x: cx - w * 0.42, y: ground + h * 0.2), controlPoint2: CGPoint(x: cx - w * 0.33, y: ground + h))
            p.curve(to: CGPoint(x: cx + w * 0.2, y: ground + h * 0.75), controlPoint1: CGPoint(x: cx, y: ground + h), controlPoint2: CGPoint(x: cx + w * 0.08, y: ground + h * 0.7))
            p.curve(to: CGPoint(x: cx + w / 2, y: ground - 0.5), controlPoint1: CGPoint(x: cx + w * 0.35, y: ground + h * 0.8), controlPoint2: CGPoint(x: cx + w * 0.44, y: ground + h * 0.15))
            p.close()
            NSGradient(starting: rgb(1, 1, 1), ending: rgb(0.88, 0.92, 0.99))!.draw(in: p, angle: -90)
        }
        drift(houseX + 50, 150, 4.5)
        drift(treeX + TW * TREE_SCALE / 2, 120, 3.5)
    }

    func drawGiftBox(at p: CGPoint, size s: CGFloat, rot: CGFloat) {
        let ctx = NSGraphicsContext.current!.cgContext
        ctx.saveGState()
        ctx.translateBy(x: p.x, y: p.y); ctx.rotate(by: rot)
        let box = NSRect(x: -s / 2, y: -s / 2, width: s, height: s * 0.8)
        NSGradient(starting: rgb(0.95, 0.2, 0.3), ending: rgb(0.7, 0.05, 0.15))!.draw(in: box, angle: -90)
        rgb(0.85, 0.1, 0.2).setFill()
        NSBezierPath(rect: NSRect(x: -s / 2 - 1, y: s * 0.3 - s / 2, width: s + 2, height: s * 0.22)).fill()   // kapak
        rgb(1, 0.85, 0.3).setFill()
        NSBezierPath(rect: NSRect(x: -s * 0.08, y: -s / 2, width: s * 0.16, height: s * 0.8)).fill()
        ellipse(-s * 0.38, s * 0.28, s * 0.36, s * 0.26).fill()   // fiyonk
        ellipse(s * 0.02, s * 0.28, s * 0.36, s * 0.26).fill()
        ctx.restoreGState()
    }

    func drawWishCard(_ text: String, k: CGFloat) {
        let ctx = NSGraphicsContext.current!.cgContext
        let r = wishRect
        // easeOutBack büyüme
        let c1: CGFloat = 1.7, e = 1 + (c1 + 1) * pow(k - 1, 3) + c1 * pow(k - 1, 2)
        ctx.saveGState()
        ctx.setAlpha(min(1, k * 2))
        ctx.translateBy(x: r.midX, y: r.midY); ctx.scaleBy(x: 0.6 + 0.4 * e, y: 0.6 + 0.4 * e); ctx.translateBy(x: -r.midX, y: -r.midY)
        let card = NSBezierPath(roundedRect: r, xRadius: 16, yRadius: 16)
        ctx.setShadow(offset: CGSize(width: 0, height: -3), blur: 12, color: NSColor.black.withAlphaComponent(0.5).cgColor)
        NSGradient(starting: rgb(0.62, 0.06, 0.14), ending: rgb(0.32, 0.02, 0.08))!.draw(in: card, angle: -90)
        ctx.setShadow(offset: .zero, blur: 0, color: nil)
        card.lineWidth = 2; rgb(1, 0.82, 0.3).setStroke(); card.stroke()
        // köşe kar taneleri
        rgb(1, 1, 1, 0.25).setFill()
        for (dx, dy) in [(14.0, 14.0), (r.width - 14, 14.0), (14.0, r.height - 14), (r.width - 14, r.height - 14)] {
            starPath(center: CGPoint(x: r.minX + dx, y: r.minY + dy), r: 5, rot: t * 0.5).fill()
        }
        let para = NSMutableParagraphStyle(); para.alignment = .center; para.lineBreakMode = .byWordWrapping
        NSAttributedString(string: "🎁 Yeni Yıl Dileğin", attributes: [
            .font: NSFont.systemFont(ofSize: 14, weight: .bold), .foregroundColor: rgb(1, 0.85, 0.35), .paragraphStyle: para])
            .draw(in: NSRect(x: r.minX + 14, y: r.maxY - 30, width: r.width - 28, height: 20))
        NSAttributedString(string: text, attributes: [
            .font: NSFont.systemFont(ofSize: 13, weight: .medium), .foregroundColor: NSColor.white, .paragraphStyle: para])
            .draw(in: NSRect(x: r.minX + 18, y: r.minY + 24, width: r.width - 36, height: r.height - 60))
        NSAttributedString(string: "kapatmak için tıkla", attributes: [
            .font: NSFont.systemFont(ofSize: 9), .foregroundColor: NSColor.white.withAlphaComponent(0.5), .paragraphStyle: para])
            .draw(in: NSRect(x: r.minX, y: r.minY + 7, width: r.width, height: 12))
        ctx.restoreGState()
    }

    func drawHouse(_ ctx: CGContext) {
        let x = houseX, g = ground
        // gölge
        rgb(0, 0, 0, 0.25).setFill(); ellipse(x - 12, g - 2, 134, 10).fill()
        // baca (çatının arkasında)
        let ch = NSRect(x: chimneyTop.x - 9, y: g + 70, width: 18, height: chimneyTop.y - g - 70)
        rgb(0.62, 0.22, 0.18).setFill(); NSBezierPath(rect: ch).fill()
        rgb(0.45, 0.14, 0.12).setStroke()
        for yy in stride(from: ch.minY + 6, to: ch.maxY, by: 6) {
            let l = NSBezierPath(); l.lineWidth = 0.7
            l.move(to: CGPoint(x: ch.minX, y: yy)); l.line(to: CGPoint(x: ch.maxX, y: yy)); l.stroke()
        }
        rgb(0.97, 0.97, 1).setFill()
        NSBezierPath(roundedRect: NSRect(x: ch.minX - 2, y: ch.maxY - 3, width: ch.width + 4, height: 5), xRadius: 2.5, yRadius: 2.5).fill()
        // duvar
        let wall = NSRect(x: x, y: g, width: 100, height: 58)
        NSGradient(starting: rgb(0.85, 0.62, 0.38), ending: rgb(0.66, 0.44, 0.25))!.draw(in: wall, angle: -90)
        // çatı
        let roof = NSBezierPath()
        roof.move(to: CGPoint(x: x - 12, y: g + 56)); roof.line(to: CGPoint(x: x + 112, y: g + 56))
        roof.line(to: CGPoint(x: x + 50, y: g + 100)); roof.close()
        NSGradient(starting: rgb(0.7, 0.12, 0.15), ending: rgb(0.45, 0.06, 0.1))!.draw(in: roof, angle: -90)
        // çatıdaki kar
        let snow = NSBezierPath()
        snow.move(to: CGPoint(x: x - 12, y: g + 56)); snow.line(to: CGPoint(x: x + 50, y: g + 100))
        snow.line(to: CGPoint(x: x + 112, y: g + 56))
        snow.curve(to: CGPoint(x: x + 50, y: g + 92), controlPoint1: CGPoint(x: x + 90, y: g + 64), controlPoint2: CGPoint(x: x + 70, y: g + 82))
        snow.curve(to: CGPoint(x: x - 12, y: g + 56), controlPoint1: CGPoint(x: x + 30, y: g + 84), controlPoint2: CGPoint(x: x + 5, y: g + 62))
        rgb(0.97, 0.97, 1).setFill(); snow.fill()
        // pencereler
        let warm = rgb(1, 0.8, 0.35)
        let wa: CGFloat = 0.55 + 0.45 * houseGlow + 0.08 * sin(t * 3)
        for wx in [x + 12, x + 66] {
            let r = NSRect(x: wx, y: g + 24, width: 22, height: 20)
            glow(CGPoint(x: r.midX, y: r.midY), warm, radius: 22 + 25 * houseGlow, alpha: 0.35 + 0.4 * houseGlow)
            warm.blended(withFraction: 1 - wa, of: rgb(0.3, 0.2, 0.1))!.setFill(); NSBezierPath(rect: r).fill()
            rgb(0.4, 0.22, 0.1).setStroke()
            let f = NSBezierPath(rect: r); f.lineWidth = 1.5; f.stroke()
            let c = NSBezierPath(); c.lineWidth = 1.2
            c.move(to: CGPoint(x: r.midX, y: r.minY)); c.line(to: CGPoint(x: r.midX, y: r.maxY))
            c.move(to: CGPoint(x: r.minX, y: r.midY)); c.line(to: CGPoint(x: r.maxX, y: r.midY)); c.stroke()
        }
        // kapı + çelenk
        rgb(0.38, 0.2, 0.1).setFill()
        NSBezierPath(roundedRect: NSRect(x: x + 41, y: g, width: 18, height: 30), xRadius: 3, yRadius: 3).fill()
        rgb(1, 0.85, 0.3).setFill(); ellipse(x + 54, g + 13, 2.5, 2.5).fill()
        let wreath = NSBezierPath(ovalIn: NSRect(x: x + 45, y: g + 18, width: 10, height: 10)); wreath.lineWidth = 2.5
        rgb(0.1, 0.5, 0.2).setStroke(); wreath.stroke()
        rgb(0.9, 0.1, 0.15).setFill(); ellipse(x + 48.5, g + 16.5, 3, 3).fill()
        // çatı kenarı ışıkları
        for i in 0..<9 {
            let k = CGFloat(i) / 8
            let p = CGPoint(x: x - 8 + k * 116, y: g + 54)
            let on = (Int(t * 4) + i) % 3 != 0 || houseGlow > 0.3
            let col = palette[i % palette.count]
            if on { glow(p, col, radius: 6, alpha: 0.7) }
            (on ? col : col.blended(withFraction: 0.7, of: .darkGray)!).setFill()
            ellipse(p.x - 2, p.y - 2, 4, 4).fill()
        }
    }

    func drawGifts() {
        let base = treeX + TW * TREE_SCALE / 2
        let gifts: [(CGFloat, CGFloat, CGFloat, NSColor, NSColor)] = [
            (-40, 13, 11, rgb(0.2, 0.5, 0.9), rgb(1, 0.85, 0.3)),
            (-27, 10, 9, rgb(0.9, 0.2, 0.3), rgb(1, 1, 1)),
            (27, 12, 12, rgb(0.6, 0.3, 0.8), rgb(1, 0.85, 0.3)),
            (41, 9, 8, rgb(0.2, 0.7, 0.4), rgb(0.95, 0.2, 0.25)),
        ]
        for (dx, w, h, c, rib) in gifts {
            let r = NSRect(x: base + dx - w / 2, y: ground, width: w, height: h)
            c.setFill(); NSBezierPath(rect: r).fill()
            rib.setFill()
            NSBezierPath(rect: NSRect(x: r.midX - 1, y: r.minY, width: 2, height: h)).fill()
            NSBezierPath(rect: NSRect(x: r.minX, y: r.midY - 1, width: w, height: 2)).fill()
            ellipse(r.midX - 3, r.maxY - 1, 3, 3).fill(); ellipse(r.midX, r.maxY - 1, 3, 3).fill()
        }
    }

    func drawTree(_ ctx: CGContext) {
        ctx.saveGState()
        ctx.translateBy(x: treeX, y: ground - 8 * TREE_SCALE)
        ctx.scaleBy(x: TREE_SCALE, y: TREE_SCALE)
        let sway = sin(t * 30) * shake * 4
        ctx.translateBy(x: cx, y: 30); ctx.rotate(by: sway * .pi / 180); ctx.translateBy(x: -cx, y: -30)

        rgb(0, 0, 0, 0.25).setFill(); ellipse(cx - 70, 8, 140, 16).fill()
        rgb(0.4, 0.25, 0.13).setFill(); NSBezierPath(rect: NSRect(x: cx - 13, y: 40, width: 26, height: 30)).fill()
        let pot = NSBezierPath()
        pot.move(to: CGPoint(x: cx - 34, y: 46)); pot.line(to: CGPoint(x: cx + 34, y: 46))
        pot.line(to: CGPoint(x: cx + 26, y: 14)); pot.line(to: CGPoint(x: cx - 26, y: 14)); pot.close()
        NSGradient(starting: rgb(0.85, 0.15, 0.2), ending: rgb(0.55, 0.05, 0.1))!.draw(in: pot, angle: -90)
        rgb(1, 0.82, 0.3).setFill(); NSBezierPath(rect: NSRect(x: cx - 33, y: 38, width: 66, height: 4)).fill()

        for (b, top, hb) in layers {
            let p = NSBezierPath()
            p.move(to: CGPoint(x: cx - hb, y: b))
            let n = 6
            for i in 1...n {
                let x0 = cx - hb + CGFloat(i) * 2 * hb / CGFloat(n)
                let c = CGPoint(x: x0 - hb / CGFloat(n), y: b - 9)
                p.curve(to: CGPoint(x: x0, y: b), controlPoint1: c, controlPoint2: c)
            }
            p.line(to: CGPoint(x: cx, y: top)); p.close()
            NSGradient(starting: rgb(0.1, 0.45, 0.22), ending: rgb(0.03, 0.25, 0.12))!.draw(in: p, angle: 0)
            rgb(1, 1, 1, 0.12).setFill()
            let snow = NSBezierPath()
            snow.move(to: CGPoint(x: cx, y: top)); snow.line(to: CGPoint(x: cx - hb * 0.25, y: top - (top - b) * 0.25))
            snow.line(to: CGPoint(x: cx + hb * 0.25, y: top - (top - b) * 0.25)); snow.close(); snow.fill()
        }
        rgb(1, 0.84, 0.35, 0.75).setStroke()
        for (b, top, hb) in layers {
            let g = NSBezierPath(); g.lineWidth = 2
            let y1 = b + (top - b) * 0.3, y2 = b + (top - b) * 0.08
            let w1 = hb * (top - y1) / (top - b), w2 = hb * (top - y2) / (top - b)
            g.move(to: CGPoint(x: cx - w1 + 4, y: y1))
            g.curve(to: CGPoint(x: cx + w2 - 4, y: y2), controlPoint1: CGPoint(x: cx - w1 * 0.3, y: y1 - 18),
                    controlPoint2: CGPoint(x: cx + w2 * 0.3, y: y2 - 8))
            g.stroke()
        }
        let boost: CGFloat = hoverTree ? 1.25 : 1
        for (i, l) in lights.enumerated() {
            let br = min(1, brightness(l) * boost)
            let col = lightColor(l, i)
            glow(l.p, col, radius: 13 * br + 2, alpha: 0.55 * br)
            col.blended(withFraction: 1 - br, of: NSColor(white: 0.2, alpha: 1))!.setFill()
            ellipse(l.p.x - 4, l.p.y - 4, 8, 8).fill()
        }
        let sp = starLocal
        let pulse = 1 + 0.08 * sin(t * 4) + starBoost * 0.4
        let gold = rgb(1, 0.85, 0.25)
        glow(sp, gold, radius: 34 * pulse + 10 * starBoost, alpha: 0.6)
        rgb(1, 0.95, 0.6, 0.35).setStroke()
        for i in 0..<8 {
            let a = t * 0.6 + CGFloat(i) * .pi / 4
            let r = NSBezierPath(); r.lineWidth = 1.5
            r.move(to: CGPoint(x: sp.x + cos(a) * 18, y: sp.y + sin(a) * 18))
            r.line(to: CGPoint(x: sp.x + cos(a) * (30 * pulse), y: sp.y + sin(a) * (30 * pulse)))
            r.stroke()
        }
        gold.setFill(); starPath(center: sp, r: 17 * pulse, rot: sin(t) * 0.1).fill()
        rgb(1, 1, 0.85, 0.9).setFill(); starPath(center: sp, r: 7 * pulse, rot: sin(t) * 0.1).fill()
        ctx.restoreGState()
    }
    func brightness(_ l: Light) -> CGFloat {
        switch mode {
        case 0: return 0.35 + 0.65 * max(0, sin(t * 3 + l.phase))
        case 1: return (Int(t * 8) - l.row + 100) % 4 == 0 ? 1 : 0.2
        case 2: return 0.9
        default: return 0.3 + 0.7 * (0.5 + 0.5 * sin(t * 2))
        }
    }
    func lightColor(_ l: Light, _ i: Int) -> NSColor {
        if mode == 2 {
            return NSColor(calibratedHue: (t * 0.25 + CGFloat(i) * 0.04).truncatingRemainder(dividingBy: 1), saturation: 0.85, brightness: 1, alpha: 1)
        }
        return palette[l.c]
    }

    func drawSack(at p: CGPoint, r: CGFloat, rot: CGFloat) {
        let ctx = NSGraphicsContext.current!.cgContext
        ctx.saveGState()
        ctx.translateBy(x: p.x, y: p.y); ctx.rotate(by: rot)
        let body = NSBezierPath()
        body.move(to: CGPoint(x: -r * 0.35, y: r * 0.8))
        body.curve(to: CGPoint(x: r * 0.35, y: r * 0.8), controlPoint1: CGPoint(x: -r * 1.5, y: -r * 1.4), controlPoint2: CGPoint(x: r * 1.5, y: -r * 1.4))
        body.close()
        NSGradient(starting: rgb(0.62, 0.42, 0.22), ending: rgb(0.42, 0.26, 0.12))!.draw(in: body, angle: -60)
        rgb(0.9, 0.15, 0.2).setFill()
        NSBezierPath(rect: NSRect(x: -r * 0.4, y: r * 0.55, width: r * 0.8, height: r * 0.22)).fill()
        // tepeden görünen hediyeler
        rgb(0.3, 0.6, 1).setFill(); NSBezierPath(rect: NSRect(x: -r * 0.3, y: r * 0.8, width: r * 0.3, height: r * 0.3)).fill()
        rgb(1, 0.8, 0.2).setFill(); NSBezierPath(rect: NSRect(x: 0, y: r * 0.8, width: r * 0.28, height: r * 0.4)).fill()
        ctx.restoreGState()
    }

    // Kızak + ren geyiği + oturan Noel Baba. Yerel çizim sağa bakar; dir ile çevrilir.
    func drawSleigh(_ ctx: CGContext) {
        let s = santa
        ctx.saveGState()
        ctx.translateBy(x: s.x, y: ground + s.y)
        ctx.scaleBy(x: s.dir * SANTA_SCALE, y: SANTA_SCALE)
        let gal: CGFloat = s.running ? sin(t * 14) : 0
        let sh = max(0.4, 1 - s.y / 30)
        rgb(0.3, 0.4, 0.6, 0.25).setFill(); ellipse(-28 * sh, -s.y / SANTA_SCALE - 1, 86 * sh, 3.5).fill()

        drawReindeer(at: CGPoint(x: 40, y: abs(gal) * 2.5), gal: gal)
        // dizgin
        let rein = NSBezierPath(); rein.lineWidth = 0.9
        rein.move(to: CGPoint(x: 7, y: 19))
        rein.curve(to: CGPoint(x: 49, y: 20 + abs(gal) * 2.5), controlPoint1: CGPoint(x: 20, y: 12), controlPoint2: CGPoint(x: 36, y: 14))
        rgb(0.5, 0.28, 0.1).setStroke(); rein.stroke()

        if s.sack > 0 { drawSack(at: CGPoint(x: -15, y: 17), r: 8.5 * s.sack, rot: -0.2) }
        drawSantaUpper(at: CGPoint(x: -1, y: 9 + 4 * s.arm), arm: s.arm, bob: abs(gal))

        // kızak gövdesi
        let b = NSBezierPath()
        b.move(to: CGPoint(x: -25, y: 23))
        b.curve(to: CGPoint(x: -18, y: 5), controlPoint1: CGPoint(x: -27, y: 12), controlPoint2: CGPoint(x: -25, y: 5))
        b.line(to: CGPoint(x: 11, y: 5))
        b.curve(to: CGPoint(x: 21, y: 17), controlPoint1: CGPoint(x: 18, y: 5), controlPoint2: CGPoint(x: 23, y: 11))
        b.curve(to: CGPoint(x: 14, y: 15), controlPoint1: CGPoint(x: 19, y: 19), controlPoint2: CGPoint(x: 15, y: 18))
        b.line(to: CGPoint(x: -14, y: 15))
        b.curve(to: CGPoint(x: -25, y: 23), controlPoint1: CGPoint(x: -19, y: 15), controlPoint2: CGPoint(x: -21, y: 23))
        b.close()
        NSGradient(starting: rgb(0.9, 0.12, 0.16), ending: rgb(0.55, 0.04, 0.08))!.draw(in: b, angle: -90)
        let gold = rgb(1, 0.8, 0.28)
        let trim = NSBezierPath(); trim.lineWidth = 1.4
        trim.move(to: CGPoint(x: -24, y: 22)); trim.curve(to: CGPoint(x: -14, y: 15), controlPoint1: CGPoint(x: -21, y: 22), controlPoint2: CGPoint(x: -19, y: 15))
        trim.line(to: CGPoint(x: 14, y: 15)); gold.setStroke(); trim.stroke()
        gold.setFill(); starPath(center: CGPoint(x: -3, y: 10), r: 3, rot: 0).fill()
        // kızak ayakları
        let r = NSBezierPath(); r.lineWidth = 1.8; r.lineCapStyle = .round
        r.move(to: CGPoint(x: -25, y: 1.2)); r.line(to: CGPoint(x: 19, y: 1.2))
        r.curve(to: CGPoint(x: 23, y: 9), controlPoint1: CGPoint(x: 26, y: 1.2), controlPoint2: CGPoint(x: 27, y: 7))
        r.move(to: CGPoint(x: -14, y: 1.2)); r.line(to: CGPoint(x: -14, y: 5))
        r.move(to: CGPoint(x: 8, y: 1.2)); r.line(to: CGPoint(x: 8, y: 5))
        gold.setStroke(); r.stroke()
        // hareket halindeyken kızağın arkasından kar tozu
        if s.running {
            rgb(1, 1, 1, 0.7).setFill()
            for i in 0..<4 {
                let k = (t * 3 + CGFloat(i) * 0.25).truncatingRemainder(dividingBy: 1)
                ellipse(-26 - k * 14, 1 + k * 5, 2.4 * (1 - k), 2.4 * (1 - k)).fill()
            }
        }
        ctx.restoreGState()
    }

    func drawSantaUpper(at p: CGPoint, arm: CGFloat, bob: CGFloat) {
        let red = rgb(0.86, 0.1, 0.14), dark = rgb(0.6, 0.05, 0.08), white = rgb(0.98, 0.98, 1)
        let y = p.y + bob * 0.8
        NSGradient(starting: red, ending: dark)!.draw(in: ellipse(p.x - 7.5, y, 15, 16), angle: -90)
        white.setFill(); NSBezierPath(rect: NSRect(x: p.x + 1.5, y: y + 3, width: 2.4, height: 11)).fill()
        // kafa
        rgb(1, 0.82, 0.68).setFill(); ellipse(p.x - 4.5, y + 13, 10, 10).fill()
        rgb(1, 0.55, 0.5, 0.85).setFill(); ellipse(p.x + 3.5, y + 16.5, 3, 3).fill()
        rgb(0.1, 0.1, 0.1).setFill(); ellipse(p.x + 2, y + 19, 1.6, 1.8).fill()
        white.setFill()
        let beard = NSBezierPath()
        beard.move(to: CGPoint(x: p.x - 3.5, y: y + 17))
        beard.curve(to: CGPoint(x: p.x + 6.5, y: y + 16), controlPoint1: CGPoint(x: p.x - 3.5, y: y + 6), controlPoint2: CGPoint(x: p.x + 7.5, y: y + 7))
        beard.close(); beard.fill()
        ellipse(p.x + 0.5, y + 15, 5, 2.4).fill()
        let flop = sin(t * 8) * 1.2
        let hat = NSBezierPath()
        hat.move(to: CGPoint(x: p.x - 5.5, y: y + 21)); hat.line(to: CGPoint(x: p.x + 5.5, y: y + 21))
        hat.curve(to: CGPoint(x: p.x - 10.5, y: y + 25 + flop), controlPoint1: CGPoint(x: p.x + 2.5, y: y + 31), controlPoint2: CGPoint(x: p.x - 4.5, y: y + 30))
        hat.close(); red.setFill(); hat.fill()
        white.setFill()
        NSBezierPath(roundedRect: NSRect(x: p.x - 6, y: y + 19.5, width: 12.5, height: 3.4), xRadius: 1.7, yRadius: 1.7).fill()
        ellipse(p.x - 13, y + 23 + flop, 5, 5).fill()
        // kol: dizgini tutar ya da kutuyu fırlatır
        let a = NSBezierPath(); a.lineWidth = 3.5; a.lineCapStyle = .round
        a.move(to: CGPoint(x: p.x + 1, y: y + 10))
        let hand = arm > 0 ? CGPoint(x: p.x + 4 + 3 * arm, y: y + 10 + 13 * arm) : CGPoint(x: p.x + 8, y: y + 9)
        a.line(to: hand); red.setStroke(); a.stroke()
        rgb(0.1, 0.1, 0.1).setFill(); ellipse(hand.x - 2, hand.y - 2, 4, 4).fill()
    }

    func drawReindeer(at c: CGPoint, gal: CGFloat) {
        let brown = rgb(0.55, 0.33, 0.16), dark = rgb(0.38, 0.22, 0.1)
        // bacaklar
        let legs = NSBezierPath(); legs.lineWidth = 2; legs.lineCapStyle = .round
        for (x0, ph) in [(-6.0, 1.0), (-3.5, -1.0), (5.0, -1.0), (7.5, 1.0)] {
            let sw = gal * 4 * CGFloat(ph)
            legs.move(to: CGPoint(x: c.x + x0, y: c.y + 11)); legs.line(to: CGPoint(x: c.x + x0 + sw, y: c.y + 1))
        }
        dark.setStroke(); legs.stroke()
        // gövde, kuyruk, boyun, kafa
        brown.setFill(); ellipse(c.x - 10, c.y + 9, 21, 9).fill()
        rgb(1, 1, 1).setFill(); ellipse(c.x - 12, c.y + 14, 4, 3.5).fill()
        let neck = NSBezierPath(); neck.lineWidth = 4.5; neck.lineCapStyle = .round
        neck.move(to: CGPoint(x: c.x + 7, y: c.y + 15)); neck.line(to: CGPoint(x: c.x + 11, y: c.y + 21))
        brown.setStroke(); neck.stroke()
        brown.setFill(); ellipse(c.x + 8, c.y + 19, 10, 6.5).fill()
        // boynuzlar
        let ant = NSBezierPath(); ant.lineWidth = 1.2; ant.lineCapStyle = .round
        ant.move(to: CGPoint(x: c.x + 11, y: c.y + 25)); ant.line(to: CGPoint(x: c.x + 9, y: c.y + 31))
        ant.move(to: CGPoint(x: c.x + 10, y: c.y + 28)); ant.line(to: CGPoint(x: c.x + 6.5, y: c.y + 30))
        ant.move(to: CGPoint(x: c.x + 13, y: c.y + 25)); ant.line(to: CGPoint(x: c.x + 14, y: c.y + 31))
        ant.move(to: CGPoint(x: c.x + 13.6, y: c.y + 28.5)); ant.line(to: CGPoint(x: c.x + 17, y: c.y + 30))
        rgb(0.75, 0.6, 0.4).setStroke(); ant.stroke()
        rgb(0.1, 0.1, 0.1).setFill(); ellipse(c.x + 12.5, c.y + 22.5, 1.5, 1.5).fill()
        // kırmızı parlayan burun
        let nose = CGPoint(x: c.x + 18, y: c.y + 21.5)
        glow(nose, rgb(1, 0.2, 0.2), radius: 7 + 2 * sin(t * 6), alpha: 0.7)
        rgb(1, 0.15, 0.15).setFill(); ellipse(nose.x - 2, nose.y - 2, 4, 4).fill()
        // çan
        rgb(1, 0.8, 0.28).setFill(); ellipse(c.x + 7, c.y + 13, 3.2, 3.2).fill()
    }

    func countdown() -> String {
        let cal = Calendar.current, now = Date()
        if cal.component(.month, from: now) == 1 && cal.component(.day, from: now) == 1 { return "🎉 Mutlu Yıllar!" }
        let ny = cal.date(from: DateComponents(year: cal.component(.year, from: now) + 1, month: 1, day: 1))!
        let c = cal.dateComponents([.day, .hour], from: now, to: ny)
        return "🎄 Yılbaşına \(c.day ?? 0) gün \(c.hour ?? 0) saat"
    }

    // MARK: fare
    override func acceptsFirstMouse(for event: NSEvent?) -> Bool { true }
    override func mouseUp(with e: NSEvent) {
        let p = convert(e.locationInWindow, from: nil)
        let s = santa
        if wish != nil {   // açık dilek kartı: herhangi bir tıklama kapatır
            wish = nil
            return
        }
        if giftReady && hypot(p.x - giftIconPos.x, p.y - giftIconPos.y) < 18 {
            giftReady = false
            wish = (wishes.randomElement()!, 0)
            burst(at: giftIconPos, count: 90, speed: 4, colors: palette + [rgb(1, 0.85, 0.3), .white])
            houseBubble = nil
            play("Glass")
            return
        }
        if hypot(p.x - starWorld.x, p.y - starWorld.y) < 16 {
            starBoost = 1
            mode = (mode + 1) % modeNames.count
            burst(at: starWorld, count: 80, speed: 3.5)
            treeToast = ("⭐ Işıklar: \(modeNames[mode])", 1)
            play("Glass")
        } else if NSRect(x: s.x - 58, y: ground, width: 116, height: 42 + s.y).contains(p) {
            santaJump = 1
            santaBubble = (["Ho ho ho!", "Acelem var! 🏃", "Hediyeler geliyor! 🎁"].randomElement()!, 1)
            burst(at: CGPoint(x: s.x, y: ground + 30), count: 20, speed: 2, colors: [.white, rgb(1, 0.85, 0.3)])
            play("Pop")
        } else if houseRect.contains(p) {
            houseGlow = 1
            burst(at: chimneyTop, count: 30, speed: 2.5)
            houseBubble = ("Evde kimse yok mu? 🏠", 1)
            play("Tink")
        } else if treeRect.contains(p) {
            requestDelivery()
        }
    }
    override func rightMouseDown(with e: NSEvent) {
        NSMenu.popUpContextMenu(AppDelegate.shared.buildMenu(), with: e, for: self)
    }
}

final class SceneWindow: NSWindow { override var canBecomeKey: Bool { true } }

// Dock'un yatay sınırları: erişilebilirlik izni varsa tam ölçülür, yoksa ekran kenarlarından tahmin edilir.
func dockSpan(on screen: NSScreen) -> (CGFloat, CGFloat) {
    let fallback = (CGFloat(34.5), screen.frame.width - 34.5)   // ölçülen Dock kenarları
    guard AXIsProcessTrusted(),
          let dock = NSRunningApplication.runningApplications(withBundleIdentifier: "com.apple.dock").first else { return fallback }
    let app = AXUIElementCreateApplication(dock.processIdentifier)
    var children: CFTypeRef?
    guard AXUIElementCopyAttributeValue(app, kAXChildrenAttribute as CFString, &children) == .success,
          let list = (children as? [AXUIElement])?.first else { return fallback }
    var pv: CFTypeRef?, sv: CFTypeRef?
    guard AXUIElementCopyAttributeValue(list, kAXPositionAttribute as CFString, &pv) == .success,
          AXUIElementCopyAttributeValue(list, kAXSizeAttribute as CFString, &sv) == .success,
          let pv, let sv else { return fallback }
    var p = CGPoint.zero, s = CGSize.zero
    AXValueGetValue(pv as! AXValue, .cgPoint, &p); AXValueGetValue(sv as! AXValue, .cgSize, &s)
    guard s.width > 100 else { return fallback }
    return (p.x - screen.frame.minX + 4, p.x - screen.frame.minX + s.width - 4)
}

final class AppDelegate: NSObject, NSApplicationDelegate, NSMenuDelegate {
    static var shared: AppDelegate!
    var window: SceneWindow!
    var view: SceneView!
    var status: NSStatusItem!
    var onTop = true

    func applicationDidFinishLaunching(_ n: Notification) {
        AppDelegate.shared = self
        let screen = NSScreen.main!
        let vf = screen.visibleFrame, f = screen.frame
        // şerit, Dock'un tam üstünden başlar
        let frame = NSRect(x: f.minX, y: vf.minY - 22, width: f.width, height: SCENE_H + 20)
        window = SceneWindow(contentRect: frame, styleMask: .borderless, backing: .buffered, defer: false)
        window.isOpaque = false
        window.backgroundColor = .clear
        window.hasShadow = false
        window.level = aboveDock
        window.collectionBehavior = [.canJoinAllSpaces, .stationary, .ignoresCycle, .fullScreenAuxiliary]
        let (l, r) = dockSpan(on: screen)
        view = SceneView(frame: NSRect(origin: .zero, size: frame.size), dockL: l, dockR: r)
        window.contentView = view
        window.orderFrontRegardless()

        status = NSStatusBar.system.statusItem(withLength: NSStatusItem.variableLength)
        status.button?.title = "🎄"
        let m = NSMenu(); m.delegate = self
        status.menu = m
    }
    func menuNeedsUpdate(_ menu: NSMenu) {
        menu.removeAllItems()
        let fresh = buildMenu()
        for it in fresh.items { fresh.removeItem(it); menu.addItem(it) }
    }

    func buildMenu() -> NSMenu {
        let m = NSMenu()
        m.addItem(withTitle: view.countdown(), action: nil, keyEquivalent: "")
        m.addItem(.separator())
        for (i, name) in view.modeNames.enumerated() {
            let it = m.addItem(withTitle: "Işık: \(name)", action: #selector(setMode(_:)), keyEquivalent: "")
            it.tag = i; it.target = self; it.state = view.mode == i ? .on : .off
        }
        m.addItem(.separator())
        func toggle(_ title: String, _ sel: Selector, _ on: Bool, _ key: String) {
            let it = m.addItem(withTitle: title, action: sel, keyEquivalent: key); it.target = self; it.state = on ? .on : .off
        }
        toggle("Kar yağsın", #selector(toggleSnow), view.snowOn, "s")
        toggle("Sesler", #selector(toggleSound), view.soundOn, "")
        toggle("Pencerelerin üstünde kalsın", #selector(toggleTop), onTop, "t")
        let d = m.addItem(withTitle: "Noel Baba'yı şimdi yolla 🎅", action: #selector(sendNow), keyEquivalent: ""); d.target = self
        m.addItem(.separator())
        let q = m.addItem(withTitle: "Çıkış", action: #selector(quit), keyEquivalent: "q"); q.target = self
        return m
    }
    @objc func setMode(_ s: NSMenuItem) { view.mode = s.tag; view.shake = 1 }
    @objc func toggleSnow() { view.snowOn.toggle() }
    @objc func toggleSound() { view.soundOn.toggle() }
    @objc func sendNow() { view.requestDelivery() }
    @objc func toggleTop() {
        onTop.toggle()
        window.level = onTop ? aboveDock : NSWindow.Level(Int(CGWindowLevelForKey(.desktopIconWindow)) + 1)
    }
    @objc func quit() { NSApp.terminate(nil) }
}

let app = NSApplication.shared
let delegate = AppDelegate()
app.delegate = delegate
app.setActivationPolicy(.accessory)
app.run()
