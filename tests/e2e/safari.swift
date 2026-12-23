// Spustí scenár v jadre Safari (WebKit). Použitie: safari <adresa> <scenar.js> <snimka.png> <limit s>
import Cocoa
import WebKit
let a = CommandLine.arguments
class D: NSObject, NSApplicationDelegate {
  var w: NSWindow!, v: WKWebView!
  func applicationDidFinishLaunching(_ n: Notification) {
    let c = WKWebViewConfiguration(); c.websiteDataStore = .nonPersistent()
    c.userContentController.addUserScript(WKUserScript(source: "window.__chyby=[];addEventListener('error',e=>__chyby.push(e.message));addEventListener('unhandledrejection',e=>__chyby.push(String(e.reason)));const ce=console.error;console.error=(...x)=>{__chyby.push(x.join(' '));ce(...x)};", injectionTime: .atDocumentStart, forMainFrameOnly: true))
    v = WKWebView(frame: NSRect(x: 0, y: 0, width: 1280, height: 760), configuration: c)
    v.customUserAgent = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Safari/605.1.15"
    // okno na myš nereaguje a neprekáža
    w = NSWindow(contentRect: v.frame, styleMask: [.titled], backing: .buffered, defer: false); w.contentView = v; w.ignoresMouseEvents = true; w.alphaValue = 0.02; w.level = .floating; w.collectionBehavior = [.canJoinAllSpaces, .fullScreenAuxiliary, .stationary]; w.orderFrontRegardless()
    v.load(URLRequest(url: URL(string: a[1])!, cachePolicy: .reloadIgnoringLocalCacheData))
    let js = try! String(contentsOfFile: a[2], encoding: .utf8)
    DispatchQueue.main.asyncAfter(deadline: .now() + 1.5) {
      self.v.evaluateJavaScript("(async()=>{\(js)\n})().catch(e=>{__chyby.push(String(e));__vysledky.push({nazov:'scenár dobehol',ok:false,info:String(e)});window.__hotovo=true});0") { _, e in if let e { print("CHYBA \(e)") } }
      self.cakaj(0)
    }
  }
  /// výsledky po skončení, najneskôr po limite (s) aj čiastočné
  func cakaj(_ t: Int) {
    v.evaluateJavaScript("JSON.stringify([!!window.__hotovo, window.__vysledky||[]])") { r, _ in
      let x = r as? String ?? ""
      if !x.hasPrefix("[true") && t < Int(a[4])! { DispatchQueue.main.asyncAfter(deadline: .now() + 1) { self.cakaj(t + 1) }; return }
      print(x); fflush(stdout)
      self.v.takeSnapshot(with: nil) { im, _ in
        if let t = im?.tiffRepresentation, let b = NSBitmapImageRep(data: t) { try? b.representation(using: .png, properties: [:])!.write(to: URL(fileURLWithPath: a[3])) }
        exit(0)
      }
    }
  }
}
let app = NSApplication.shared; app.setActivationPolicy(.accessory); let d = D(); app.delegate = d; app.run()
