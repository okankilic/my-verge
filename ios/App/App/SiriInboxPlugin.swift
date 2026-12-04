import Foundation
import Capacitor

// Commands from the Siri intents (SiriIntents.swift), waiting for src/services/siri.ts to take them.
// The intents run in the app's own process, so an in-memory queue is enough: on a cold launch the
// command waits here until the web app drains it on mount.
enum SiriInbox {
    static let didQueue = Notification.Name("SiriInboxDidQueue")

    private static var pending: [[String: String]] = []
    private static let lock = NSLock()

    static func push(_ command: [String: String]) {
        lock.lock()
        pending.append(command)
        lock.unlock()
        DispatchQueue.main.async {
            NotificationCenter.default.post(name: didQueue, object: nil)
        }
    }

    static func drain() -> [[String: String]] {
        lock.lock()
        defer { lock.unlock() }
        let commands = pending
        pending.removeAll()
        return commands
    }
}

// Hands Siri commands to src/services/siri.ts. voiceCommand only says that one has arrived; getPending takes them.
@objc(SiriInboxPlugin)
public class SiriInboxPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "SiriInboxPlugin"
    public let jsName = "SiriInbox"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "getPending", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "plansChanged", returnType: CAPPluginReturnPromise)
    ]

    override public func load() {
        NotificationCenter.default.addObserver(
            self,
            selector: #selector(commandQueued),
            name: SiriInbox.didQueue,
            object: nil
        )
        refreshShortcutParameters()
    }

    deinit {
        NotificationCenter.default.removeObserver(self)
    }

    @objc private func commandQueued() {
        notifyListeners("voiceCommand", data: [:])
    }

    @objc func getPending(_ call: CAPPluginCall) {
        let items: [JSValue] = SiriInbox.drain().map { command in
            var item = JSObject()
            for (key, value) in command { item[key] = value }
            return item
        }
        call.resolve(["items": items])
    }

    // The web app saved its plans; phrases that name a plan ("Start <plan> in Wishcrumbs") pick up the new titles
    @objc func plansChanged(_ call: CAPPluginCall) {
        refreshShortcutParameters()
        call.resolve()
    }

    private func refreshShortcutParameters() {
        if #available(iOS 16.0, *) {
            WishcrumbsShortcuts.updateAppShortcutParameters()
            // Shows in Xcode / Console that the shortcuts are live (see siri.md, Troubleshooting)
            print("[Siri] App Shortcuts:", WishcrumbsShortcuts.appShortcuts.count)
        }
    }
}
