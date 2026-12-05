import Foundation
import Intents

// SiriKit Lists: "Add buy milk to Wishcrumbs", "Mark buy milk as completed in Wishcrumbs".
// Unlike the App Intents (SiriIntents.swift), Siri handles these itself, so they work without the
// Shortcuts app. They're handled in the app's own process (AppDelegate.application(_:handlerFor:)),
// often with the app launched in the background, so they only queue commands on SiriInbox; the web
// app saves the plan or marks it done the next time it runs. siri.md explains the flow.
final class SiriListsHandler: NSObject, INAddTasksIntentHandling, INSetTaskAttributeIntentHandling {

    // Verb ids, as in DEFAULT_CATEGORIES (src/data/categories.ts), with the English names Localizable.xcstrings translates.
    // The last ones are retired verbs (MERGED_VERBS), so an old "Workout" list still lands on the verb it merged into
    private static let verbs: [(id: String, name: String)] = [
        ("go", "Go"), ("have", "Have"), ("read", "Read"), ("watch", "Watch"), ("listen", "Listen"),
        ("learn", "Learn"), ("search", "Search"), ("make", "Make"), ("cook", "Cook"), ("get", "Get"), ("call", "Call"),
        ("give", "Give"), ("buy", "Buy"), ("pay", "Pay"), ("do", "Do"), ("remember", "Remember"),
        ("have", "Try"), ("get", "Collect"), ("do", "Workout"),
    ]

    private static func normalized(_ text: String) -> String {
        text.trimmingCharacters(in: .whitespacesAndNewlines)
            .folding(options: [.caseInsensitive, .diacriticInsensitive], locale: .current)
    }

    // "my Buy list", "Buy" or "Kaufen" → buy; anything else is no verb (the app then uses Do)
    private static func verbId(forList name: String) -> String? {
        let spoken = normalized(name)
        for verb in verbs {
            let names = [verb.name, NSLocalizedString(verb.name, comment: "Category verb")].map(normalized)
            if names.contains(spoken) { return verb.id }
        }
        let words = Set(spoken.split(whereSeparator: { !$0.isLetter }).map(String.init))
        return verbs.first { verb in
            [verb.name, NSLocalizedString(verb.name, comment: "Category verb")].map(normalized).contains { words.contains($0) }
        }?.id
    }

    private static func task(_ title: String, id: String?, status: INTaskStatus) -> INTask {
        INTask(
            title: INSpeakableString(spokenPhrase: title),
            status: status,
            taskType: .completable,
            spatialEventTrigger: nil,
            temporalEventTrigger: nil,
            createdDateComponents: nil,
            modifiedDateComponents: nil,
            identifier: id
        )
    }

    // Active plans whose title matches what was said: exact matches first, else those containing it
    private static func matchingPlans(_ spoken: String) -> (plans: [StoredPlan], exact: Bool) {
        let needle = normalized(spoken)
        guard !needle.isEmpty else { return ([], false) }
        let active = PlanStore.load().filter(\.isActive)
        let exact = active.filter { normalized($0.title) == needle }
        if !exact.isEmpty { return (exact, true) }
        return (active.filter { normalized($0.title).contains(needle) }, false)
    }

    // MARK: Add

    func resolveTaskTitles(for intent: INAddTasksIntent, with completion: @escaping ([INSpeakableStringResolutionResult]) -> Void) {
        let titles = (intent.taskTitles ?? []).filter { !$0.spokenPhrase.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty }
        if titles.isEmpty {
            completion([INSpeakableStringResolutionResult.needsValue()])
        } else {
            completion(titles.map { INSpeakableStringResolutionResult.success(with: $0) })
        }
    }

    func resolveTargetTaskList(for intent: INAddTasksIntent, with completion: @escaping (INAddTasksTargetTaskListResolutionResult) -> Void) {
        guard let list = intent.targetTaskList else {
            completion(INAddTasksTargetTaskListResolutionResult.notRequired())
            return
        }
        completion(INAddTasksTargetTaskListResolutionResult.success(with: list))
    }

    func handle(intent: INAddTasksIntent, completion: @escaping (INAddTasksIntentResponse) -> Void) {
        let titles = (intent.taskTitles ?? [])
            .map { $0.spokenPhrase.trimmingCharacters(in: .whitespacesAndNewlines) }
            .filter { !$0.isEmpty }
        guard !titles.isEmpty else {
            completion(INAddTasksIntentResponse(code: .failure, userActivity: nil))
            return
        }
        let categoryId = intent.targetTaskList.flatMap { SiriListsHandler.verbId(forList: $0.title.spokenPhrase) }
        var added: [INTask] = []
        for title in titles {
            var command = ["action": "save", "title": title]
            if let categoryId { command["categoryId"] = categoryId }
            SiriInbox.push(command)
            added.append(SiriListsHandler.task(title, id: nil, status: .notCompleted))
        }
        let response = INAddTasksIntentResponse(code: .success, userActivity: nil)
        response.addedTasks = added
        if let list = intent.targetTaskList {
            response.modifiedTaskList = list
        }
        completion(response)
    }

    // MARK: Done

    private static func spokenTarget(_ intent: INSetTaskAttributeIntent) -> String? {
        if let title = intent.targetTask?.title.spokenPhrase, !title.isEmpty { return title }
        if let title = intent.taskTitle?.spokenPhrase, !title.isEmpty { return title }
        return nil
    }

    func resolveTargetTask(for intent: INSetTaskAttributeIntent, with completion: @escaping (INTaskResolutionResult) -> Void) {
        // A task Siri already picked from a disambiguation list carries the plan id
        if let id = intent.targetTask?.identifier, let plan = PlanStore.plan(id: id), plan.isActive {
            completion(INTaskResolutionResult.success(with: SiriListsHandler.task(plan.title, id: plan.id, status: .notCompleted)))
            return
        }
        guard let spoken = SiriListsHandler.spokenTarget(intent) else {
            completion(INTaskResolutionResult.needsValue())
            return
        }
        let (plans, exact) = SiriListsHandler.matchingPlans(spoken)
        switch plans.count {
        case 0:
            completion(INTaskResolutionResult.unsupported())
        case 1:
            // Done can't be undone, so a title that only partly matches is confirmed first
            let task = SiriListsHandler.task(plans[0].title, id: plans[0].id, status: .notCompleted)
            completion(exact ? INTaskResolutionResult.success(with: task) : INTaskResolutionResult.confirmationRequired(with: task))
        default:
            completion(INTaskResolutionResult.disambiguation(with: plans.prefix(8).map {
                SiriListsHandler.task($0.title, id: $0.id, status: .notCompleted)
            }))
        }
    }

    func resolveStatus(for intent: INSetTaskAttributeIntent, with completion: @escaping (INTaskStatusResolutionResult) -> Void) {
        if intent.status == .completed {
            completion(INTaskStatusResolutionResult.success(with: .completed))
        } else {
            completion(INTaskStatusResolutionResult.unsupported())
        }
    }

    func handle(intent: INSetTaskAttributeIntent, completion: @escaping (INSetTaskAttributeIntentResponse) -> Void) {
        guard intent.status == .completed,
              let id = intent.targetTask?.identifier,
              let plan = PlanStore.plan(id: id), plan.isActive
        else {
            completion(INSetTaskAttributeIntentResponse(code: .failure, userActivity: nil))
            return
        }
        SiriInbox.push(["action": "finish", "id": plan.id])
        let response = INSetTaskAttributeIntentResponse(code: .success, userActivity: nil)
        response.modifiedTask = SiriListsHandler.task(plan.title, id: plan.id, status: .completed)
        completion(response)
    }
}
