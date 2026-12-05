import Foundation
import AppIntents

// Siri voice control: add, start and finish plans by voice. siri.md lists the phrases and explains the flow.
// Every intent opens the app and hands a command to SiriInbox, so the web app (src/App.tsx) does the work
// exactly as a tap would. Strings live in Localizable.xcstrings, phrases in <lang>.lproj/AppShortcuts.strings.

// MARK: - Reading plans

// The few fields Siri needs from a stored plan
struct StoredPlan {
    let id: String
    let title: String
    let status: String
    let startedAt: String?
    let categoryId: String
    let type: String

    var isActive: Bool { status == "active" }
    var isStarted: Bool { !(startedAt ?? "").isEmpty }
}

// Reads the plans the web app saves through @capacitor/filesystem: Directory.Data is the app's Documents folder
enum PlanStore {
    private static var fileURL: URL {
        FileManager.default.urls(for: .documentDirectory, in: .userDomainMask)[0]
            .appendingPathComponent("wishcrumbs_bucket_items_v1.json")
    }

    // In journal order; entries that can't be read are skipped
    static func load() -> [StoredPlan] {
        guard let data = try? Data(contentsOf: fileURL),
              let list = try? JSONSerialization.jsonObject(with: data) as? [Any]
        else { return [] }
        return list.compactMap { entry in
            guard let fields = entry as? [String: Any],
                  let id = fields["id"] as? String,
                  let title = (fields["title"] as? String)?.trimmingCharacters(in: .whitespacesAndNewlines),
                  !title.isEmpty
            else { return nil }
            return StoredPlan(
                id: id,
                title: title,
                status: fields["status"] as? String ?? "active",
                startedAt: fields["startedAt"] as? String,
                categoryId: fields["categoryId"] as? String ?? "",
                type: fields["type"] as? String ?? "plan"
            )
        }
    }

    static func plan(id: String) -> StoredPlan? {
        load().first { $0.id == id }
    }
}

// MARK: - Categories and kinds

// The built-in verbs; ids match DEFAULT_CATEGORIES in src/data/categories.ts
@available(iOS 16.0, *)
enum PlanVerb: String, AppEnum {
    case go, have, read, watch, listen, learn, search, make, cook, get, call, give, buy, pay, doIt = "do", remember

    static let typeDisplayRepresentation = TypeDisplayRepresentation(name: "Category")
    static let caseDisplayRepresentations: [PlanVerb: DisplayRepresentation] = [
        .go: "Go", .have: "Have", .read: "Read", .watch: "Watch", .listen: "Listen",
        .learn: "Learn", .search: "Search", .make: "Make", .cook: "Cook", .get: "Get", .call: "Call",
        .give: "Give", .buy: "Buy", .pay: "Pay", .doIt: "Do", .remember: "Remember",
    ]
}

// A plan's type; matches PLAN_TYPES in src/types/index.ts
@available(iOS 16.0, *)
enum PlanKind: String, AppEnum {
    case plan, task, routine

    static let typeDisplayRepresentation = TypeDisplayRepresentation(name: "Kind")
    static let caseDisplayRepresentations: [PlanKind: DisplayRepresentation] = [
        .plan: "Plan", .task: "Task", .routine: "Routine",
    ]
}

// MARK: - Plans as Siri entities

@available(iOS 16.0, *)
struct PlanEntity: AppEntity {
    static let typeDisplayRepresentation = TypeDisplayRepresentation(name: "Plan")
    static let defaultQuery = PlanQuery()

    let id: String
    let title: String
    let subtitle: String

    var displayRepresentation: DisplayRepresentation {
        DisplayRepresentation(title: "\(title)", subtitle: "\(subtitle)")
    }

    // The verb, plus Task or Routine (never Plan, like TypeBadge)
    init(_ plan: StoredPlan) {
        id = plan.id
        title = plan.title
        var parts: [String] = []
        if let verb = PlanVerb(rawValue: plan.categoryId),
           let label = PlanVerb.caseDisplayRepresentations[verb]?.title {
            parts.append(String(localized: label))
        }
        if plan.type != "plan", let kind = PlanKind(rawValue: plan.type),
           let label = PlanKind.caseDisplayRepresentations[kind]?.title {
            parts.append(String(localized: label))
        }
        subtitle = parts.joined(separator: " · ")
    }
}

@available(iOS 16.0, *)
struct PlanQuery: EntityStringQuery {
    func entities(for identifiers: [String]) async throws -> [PlanEntity] {
        let wanted = Set(identifiers)
        return PlanStore.load().filter { wanted.contains($0.id) }.map(PlanEntity.init)
    }

    func entities(matching string: String) async throws -> [PlanEntity] {
        let needle = string.trimmingCharacters(in: .whitespacesAndNewlines)
        return PlanStore.load()
            .filter { $0.isActive && $0.title.range(of: needle, options: [.caseInsensitive, .diacriticInsensitive]) != nil }
            .map(PlanEntity.init)
    }

    // Every unfinished plan, in journal order; Start narrows this through StartablePlans
    func suggestedEntities() async throws -> [PlanEntity] {
        PlanStore.load().filter(\.isActive).map(PlanEntity.init)
    }
}

// Plans that can still be started: active and not on Now yet
@available(iOS 16.0, *)
struct StartablePlans: DynamicOptionsProvider {
    func results() async throws -> [PlanEntity] {
        PlanStore.load().filter { $0.isActive && !$0.isStarted }.map(PlanEntity.init)
    }
}

// MARK: - Intents

@available(iOS 16.0, *)
struct AddPlanIntent: AppIntent {
    static let title: LocalizedStringResource = "Add a plan"
    static let description: IntentDescription? = IntentDescription("Opens a new plan in Wishcrumbs, ready for you to check and save.")
    static let openAppWhenRun = true
    // Plan titles stay private: Siri asks for Face ID / passcode first on a locked phone
    static let authenticationPolicy: IntentAuthenticationPolicy = .requiresAuthentication

    @Parameter(title: "Plan", requestValueDialog: IntentDialog("What's the plan?"))
    var planTitle: String

    @Parameter(title: "Category")
    var category: PlanVerb?

    // Left out unless spoken, so the app starts the form on the verb's default kind (kindFor in src/data/categories.ts)
    @Parameter(title: "Kind")
    var kind: PlanKind?

    @MainActor
    func perform() async throws -> some IntentResult {
        var command = ["action": "add", "title": planTitle]
        if let kind { command["type"] = kind.rawValue }
        if let category { command["categoryId"] = category.rawValue }
        SiriInbox.push(command)
        return .result()
    }
}

@available(iOS 16.0, *)
struct StartPlanIntent: AppIntent {
    static let title: LocalizedStringResource = "Start a plan"
    static let description: IntentDescription? = IntentDescription("Moves a plan to Now.")
    static let openAppWhenRun = true
    // Plan titles stay private: Siri asks for Face ID / passcode first on a locked phone
    static let authenticationPolicy: IntentAuthenticationPolicy = .requiresAuthentication

    @Parameter(
        title: "Plan",
        requestValueDialog: IntentDialog("Which plan do you want to start?"),
        optionsProvider: StartablePlans()
    )
    var plan: PlanEntity

    @MainActor
    func perform() async throws -> some IntentResult & ProvidesDialog {
        guard let current = PlanStore.plan(id: plan.id), current.isActive else {
            return .result(dialog: "That plan isn't here anymore. Pick another?")
        }
        if current.isStarted {
            return .result(dialog: "It's already on Now.")
        }
        // Mirrors the app's inline Start confirm
        try await requestConfirmation(result: .result(dialog: "Start \"\(current.title)\"?"))
        SiriInbox.push(["action": "start", "id": current.id])
        return .result(dialog: "It's on Now. Enjoy!")
    }
}

@available(iOS 16.0, *)
struct FinishPlanIntent: AppIntent {
    static let title: LocalizedStringResource = "Mark a plan as done"
    static let description: IntentDescription? = IntentDescription("Marks a plan as done and opens its reflection.")
    static let openAppWhenRun = true
    // Plan titles stay private: Siri asks for Face ID / passcode first on a locked phone
    static let authenticationPolicy: IntentAuthenticationPolicy = .requiresAuthentication

    @Parameter(title: "Plan", requestValueDialog: IntentDialog("Which plan is done?"))
    var plan: PlanEntity

    @MainActor
    func perform() async throws -> some IntentResult & ProvidesDialog {
        guard let current = PlanStore.plan(id: plan.id), current.status != "archived" else {
            return .result(dialog: "That plan isn't here anymore. Pick another?")
        }
        if current.status == "completed" {
            return .result(dialog: "It's already done.")
        }
        // Mirrors the app's inline ✓ confirm
        try await requestConfirmation(result: .result(dialog: "Mark \"\(current.title)\" as done?"))
        SiriInbox.push(["action": "finish", "id": current.id])
        return .result(dialog: "You did it!")
    }
}

// MARK: - Phrases

// Every phrase must name the app; the translations are in <lang>.lproj/AppShortcuts.strings
@available(iOS 16.0, *)
struct WishcrumbsShortcuts: AppShortcutsProvider {
    static var appShortcuts: [AppShortcut] {
        AppShortcut(
            intent: AddPlanIntent(),
            phrases: [
                "Add a plan to \(.applicationName)",
                "Add a plan in \(.applicationName)",
                "Add to \(.applicationName)",
                "Add something to \(.applicationName)",
                "New plan in \(.applicationName)",
                "New \(.applicationName) plan",
                "Create a plan in \(.applicationName)",
                "\(.applicationName) add a plan",
                "Add a \(\.$kind) to \(.applicationName)",
                "Add a \(\.$kind) in \(.applicationName)",
                "Add a plan to \(\.$category) in \(.applicationName)",
                "Add a \(\.$category) plan in \(.applicationName)",
            ]
        )
        AppShortcut(
            intent: StartPlanIntent(),
            phrases: [
                "Start a plan in \(.applicationName)",
                "Start a plan with \(.applicationName)",
                "\(.applicationName) start a plan",
                "Start \(\.$plan) in \(.applicationName)",
                "Start \(\.$plan) with \(.applicationName)",
                "Start \(\.$plan) on \(.applicationName)",
            ]
        )
        AppShortcut(
            intent: FinishPlanIntent(),
            phrases: [
                "Mark a plan as done in \(.applicationName)",
                "\(.applicationName) mark a plan as done",
                "Finish a plan in \(.applicationName)",
                "Mark \(\.$plan) as done in \(.applicationName)",
                "\(\.$plan) is done in \(.applicationName)",
                "I finished \(\.$plan) in \(.applicationName)",
                "Finish \(\.$plan) in \(.applicationName)",
            ]
        )
    }
}
