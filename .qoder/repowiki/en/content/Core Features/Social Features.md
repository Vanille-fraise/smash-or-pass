# Social Features

<cite>
**Referenced Files in This Document**
- [CopyLinkButton.tsx](file://src/components/CopyLinkButton.tsx)
- [PlayListLink.tsx](file://src/components/PlayListLink.tsx)
- [ReportBugModal.tsx](file://src/components/ReportBugModal.tsx)
- [contact.ts](file://src/lib/contact.ts)
- [route.ts](file://src/app/api/contact-report/route.ts)
- [ModerationStatus.tsx](file://src/components/ModerationStatus.tsx)
- [check-card/route.ts](file://src/app/api/moderation/check-card/route.ts)
- [check-list/route.ts](file://src/app/api/moderation/check-list/route.ts)
- [useNotification.ts](file://src/hooks/useNotification.ts)
- [NotificationContext.tsx](file://src/context/NotificationContext.tsx)
- [auth.ts](file://src/lib/auth.ts)
- [firebaseAdmin.ts](file://src/lib/firebaseAdmin.ts)
- [smashLists.ts](file://src/lib/smashLists.ts)
- [listUtils.ts](file://src/utils/listUtils.ts)
</cite>

## Table of Contents
1. Introduction
2. Project Structure
3. Core Components
4. Architecture Overview
5. Detailed Component Analysis
6. Dependency Analysis
7. Performance Considerations
8. Troubleshooting Guide
9. Conclusion

## Introduction
This document explains the social features implemented in the project, focusing on sharing mechanisms, contact forms, bug reporting, and community interaction tools. It covers link generation and copying, playlist embedding capabilities, user feedback collection, email notification workflows for contact reports and bug submissions, and moderation flows for user-generated content. Privacy considerations, spam prevention, and moderation practices are also addressed to ensure a safe and reliable user experience.

## Project Structure
Social features span UI components, hooks, server routes, and libraries:
- UI components provide sharing buttons, embed code generation, and modal dialogs for bug reporting and moderation status.
- Server routes handle contact report submission and moderation checks.
- Libraries implement email notifications, authentication helpers, and list utilities used by both frontend and backend.

```mermaid
graph TB
subgraph "Frontend"
CLB["CopyLinkButton.tsx"]
PLL["PlayListLink.tsx"]
RBM["ReportBugModal.tsx"]
MS["ModerationStatus.tsx"]
NC["NotificationContext.tsx"]
UN["useNotification.ts"]
end
subgraph "Backend"
CR["api/contact-report/route.ts"]
MCC["api/moderation/check-card/route.ts"]
MCL["api/moderation/check-list/route.ts"]
end
subgraph "Libraries"
CT["lib/contact.ts"]
AU["lib/auth.ts"]
FA["lib/firebaseAdmin.ts"]
SL["lib/smashLists.ts"]
LU["utils/listUtils.ts"]
end
CLB --> SL
CLB --> LU
PLL --> SL
RBM --> CT
RBM --> CR
MS --> MCC
MS --> MCL
CR --> FA
MCC --> AU
MCL --> AU
NC --> UN
```

**Diagram sources**
- [CopyLinkButton.tsx](file://src/components/CopyLinkButton.tsx)
- [PlayListLink.tsx](file://src/components/PlayListLink.tsx)
- [ReportBugModal.tsx](file://src/components/ReportBugModal.tsx)
- [ModerationStatus.tsx](file://src/components/ModerationStatus.tsx)
- [contact.ts](file://src/lib/contact.ts)
- [route.ts](file://src/app/api/contact-report/route.ts)
- [check-card/route.ts](file://src/app/api/moderation/check-card/route.ts)
- [check-list/route.ts](file://src/app/api/moderation/check-list/route.ts)
- [useNotification.ts](file://src/hooks/useNotification.ts)
- [NotificationContext.tsx](file://src/context/NotificationContext.tsx)
- [auth.ts](file://src/lib/auth.ts)
- [firebaseAdmin.ts](file://src/lib/firebaseAdmin.ts)
- [smashLists.ts](file://src/lib/smashLists.ts)
- [listUtils.ts](file://src/utils/listUtils.ts)

**Section sources**
- [CopyLinkButton.tsx](file://src/components/CopyLinkButton.tsx)
- [PlayListLink.tsx](file://src/components/PlayListLink.tsx)
- [ReportBugModal.tsx](file://src/components/ReportBugModal.tsx)
- [ModerationStatus.tsx](file://src/components/ModerationStatus.tsx)
- [contact.ts](file://src/lib/contact.ts)
- [route.ts](file://src/app/api/contact-report/route.ts)
- [check-card/route.ts](file://src/app/api/moderation/check-card/route.ts)
- [check-list/route.ts](file://src/app/api/moderation/check-list/route.ts)
- [useNotification.ts](file://src/hooks/useNotification.ts)
- [NotificationContext.tsx](file://src/context/NotificationContext.tsx)
- [auth.ts](file://src/lib/auth.ts)
- [firebaseAdmin.ts](file://src/lib/firebaseAdmin.ts)
- [smashLists.ts](file://src/lib/smashLists.ts)
- [listUtils.ts](file://src/utils/listUtils.ts)

## Core Components
- Copy Link Button: Generates shareable links for lists or items and copies them to the clipboard with user feedback via notifications.
- Playlist Embed: Produces embeddable HTML snippets for playlists and supports platform-specific parameters.
- Report Bug Modal: Captures user-reported issues, validates input, and submits them through the contact/report endpoint.
- Moderation Status: Displays moderation outcomes and triggers moderation checks for cards and lists.

Key responsibilities:
- Shareability: URL construction, parameterization, and clipboard operations.
- Feedback: Toasts and contextual messages for success/failure states.
- Submission: Secure API calls with validation and error handling.
- Moderation: Triggering checks and reflecting results in the UI.

**Section sources**
- [CopyLinkButton.tsx](file://src/components/CopyLinkButton.tsx)
- [PlayListLink.tsx](file://src/components/PlayListLink.tsx)
- [ReportBugModal.tsx](file://src/components/ReportBugModal.tsx)
- [ModerationStatus.tsx](file://src/components/ModerationStatus.tsx)

## Architecture Overview
The social features follow a clear separation between UI and server logic:
- Frontend components build URLs and payloads, then call server routes.
- Server routes validate inputs, enforce auth where needed, and perform actions such as sending emails or running moderation checks.
- Notifications are surfaced to users via context and hooks.

```mermaid
sequenceDiagram
participant U as "User"
participant UI as "UI Components"
participant API as "Server Routes"
participant AUTH as "Auth Library"
participant EMAIL as "Email Service"
participant MOD as "Moderation Checks"
U->>UI : "Share / Embed / Report Bug"
UI->>API : "POST request with payload"
API->>AUTH : "Validate session/token (if required)"
alt Contact/Bug Report
API->>EMAIL : "Send notification email"
EMAIL-->>API : "Delivery status"
else Moderation Check
API->>MOD : "Run moderation rules"
MOD-->>API : "Result"
end
API-->>UI : "Response (success/error)"
UI-->>U : "Toast/notification feedback"
```

**Diagram sources**
- [CopyLinkButton.tsx](file://src/components/CopyLinkButton.tsx)
- [PlayListLink.tsx](file://src/components/PlayListLink.tsx)
- [ReportBugModal.tsx](file://src/components/ReportBugModal.tsx)
- [ModerationStatus.tsx](file://src/components/ModerationStatus.tsx)
- [route.ts](file://src/app/api/contact-report/route.ts)
- [check-card/route.ts](file://src/app/api/moderation/check-card/route.ts)
- [check-list/route.ts](file://src/app/api/moderation/check-list/route.ts)
- [auth.ts](file://src/lib/auth.ts)
- [firebaseAdmin.ts](file://src/lib/firebaseAdmin.ts)

## Detailed Component Analysis

### Sharing Mechanisms and Link Generation
- Link generation constructs canonical URLs for lists and items using shared utilities. Parameters may include language, visibility flags, and tracking tokens when applicable.
- Clipboard integration uses browser APIs to copy generated links and provides immediate feedback via notifications.
- Error handling covers unsupported browsers and permission denials, falling back to inline prompts if necessary.

```mermaid
flowchart TD
Start(["User clicks Share"]) --> BuildURL["Build shareable URL<br/>using list utilities"]
BuildURL --> Validate{"URL valid?"}
Validate --> |No| ShowError["Show error toast"]
Validate --> |Yes| Copy["Copy to clipboard"]
Copy --> Success{"Copy succeeded?"}
Success --> |No| Fallback["Fallback prompt"]
Success --> |Yes| Notify["Notify success"]
Notify --> End(["Done"])
Fallback --> End
ShowError --> End
```

**Diagram sources**
- [CopyLinkButton.tsx](file://src/components/CopyLinkButton.tsx)
- [smashLists.ts](file://src/lib/smashLists.ts)
- [listUtils.ts](file://src/utils/listUtils.ts)
- [useNotification.ts](file://src/hooks/useNotification.ts)
- [NotificationContext.tsx](file://src/context/NotificationContext.tsx)

**Section sources**
- [CopyLinkButton.tsx](file://src/components/CopyLinkButton.tsx)
- [smashLists.ts](file://src/lib/smashLists.ts)
- [listUtils.ts](file://src/utils/listUtils.ts)
- [useNotification.ts](file://src/hooks/useNotification.ts)
- [NotificationContext.tsx](file://src/context/NotificationContext.tsx)

### Playlist Embedding Capabilities
- Embed code generation produces an HTML snippet that can be embedded in external sites. The snippet includes the target playlist URL and optional parameters like theme or autoplay.
- Validation ensures only allowed parameters are included to prevent misuse.
- Users receive confirmation when embed code is copied, with guidance on how to paste it into their site.

```mermaid
sequenceDiagram
participant U as "User"
participant P as "PlayListLink.tsx"
participant L as "smashLists.ts"
participant N as "Notifications"
U->>P : "Open embed dialog"
P->>L : "Generate embed snippet"
L-->>P : "HTML snippet"
P->>N : "Copy to clipboard"
N-->>P : "Success/Failure"
P-->>U : "Show result and instructions"
```

**Diagram sources**
- [PlayListLink.tsx](file://src/components/PlayListLink.tsx)
- [smashLists.ts](file://src/lib/smashLists.ts)
- [useNotification.ts](file://src/hooks/useNotification.ts)
- [NotificationContext.tsx](file://src/context/NotificationContext.tsx)

**Section sources**
- [PlayListLink.tsx](file://src/components/PlayListLink.tsx)
- [smashLists.ts](file://src/lib/smashLists.ts)
- [useNotification.ts](file://src/hooks/useNotification.ts)
- [NotificationContext.tsx](file://src/context/NotificationContext.tsx)

### Contact Form Implementation and Email Notification Workflow
- The contact form collects user details, subject, and message. Input validation occurs on the client before submission.
- The server route receives the payload, validates again, and sends an email notification using the admin library.
- Responses indicate success or failure; errors are surfaced to the user via notifications.

```mermaid
sequenceDiagram
participant U as "User"
participant C as "Contact Form (UI)"
participant A as "api/contact-report/route.ts"
participant E as "Email Service"
U->>C : "Submit contact form"
C->>A : "POST {subject, message, ...}"
A->>A : "Validate payload"
A->>E : "Send email notification"
E-->>A : "Delivery status"
A-->>C : "Response {ok, message}"
C-->>U : "Show success or error"
```

**Diagram sources**
- [ReportBugModal.tsx](file://src/components/ReportBugModal.tsx)
- [contact.ts](file://src/lib/contact.ts)
- [route.ts](file://src/app/api/contact-report/route.ts)
- [firebaseAdmin.ts](file://src/lib/firebaseAdmin.ts)

**Section sources**
- [ReportBugModal.tsx](file://src/components/ReportBugModal.tsx)
- [contact.ts](file://src/lib/contact.ts)
- [route.ts](file://src/app/api/contact-report/route.ts)
- [firebaseAdmin.ts](file://src/lib/firebaseAdmin.ts)

### Bug Reporting and Processing
- The bug report modal captures issue details, environment info, and optional attachments.
- Submission goes through the same contact/report endpoint, tagged appropriately for triage.
- On success, users receive confirmation; on failure, they can retry or contact support directly.

```mermaid
flowchart TD
Open(["Open Bug Report Modal"]) --> Fill["Fill fields:<br/>title, description, steps, env"]
Fill --> Validate{"Client validation passes?"}
Validate --> |No| Fix["Highlight invalid fields"]
Validate --> |Yes| Submit["POST to contact-report"]
Submit --> ServerOK{"Server OK?"}
ServerOK --> |No| Retry["Show error and allow retry"]
ServerOK --> |Yes| Confirm["Show success confirmation"]
Confirm --> Close(["Close modal"])
Retry --> Submit
Fix --> Fill
```

**Diagram sources**
- [ReportBugModal.tsx](file://src/components/ReportBugModal.tsx)
- [contact.ts](file://src/lib/contact.ts)
- [route.ts](file://src/app/api/contact-report/route.ts)

**Section sources**
- [ReportBugModal.tsx](file://src/components/ReportBugModal.tsx)
- [contact.ts](file://src/lib/contact.ts)
- [route.ts](file://src/app/api/contact-report/route.ts)

### Community Interaction Tools and Moderation
- Moderation status displays outcomes for user-generated content such as cards and lists.
- Moderation endpoints run checks based on configured rules and return results to update UI state.
- Auth checks ensure only authorized users can trigger moderation actions.

```mermaid
classDiagram
class ModerationStatus {
+displayStatus()
+triggerCheck(type, id)
}
class CheckCardRoute {
+handleRequest(req, res)
}
class CheckListRoute {
+handleRequest(req, res)
}
class AuthLibrary {
+verifyToken(token)
}
ModerationStatus --> CheckCardRoute : "calls"
ModerationStatus --> CheckListRoute : "calls"
CheckCardRoute --> AuthLibrary : "uses"
CheckListRoute --> AuthLibrary : "uses"
```

**Diagram sources**
- [ModerationStatus.tsx](file://src/components/ModerationStatus.tsx)
- [check-card/route.ts](file://src/app/api/moderation/check-card/route.ts)
- [check-list/route.ts](file://src/app/api/moderation/check-list/route.ts)
- [auth.ts](file://src/lib/auth.ts)

**Section sources**
- [ModerationStatus.tsx](file://src/components/ModerationStatus.tsx)
- [check-card/route.ts](file://src/app/api/moderation/check-card/route.ts)
- [check-list/route.ts](file://src/app/api/moderation/check-list/route.ts)
- [auth.ts](file://src/lib/auth.ts)

### User Feedback Collection Systems
- Notifications are provided via a context and hook to surface transient messages for user actions.
- Feedback is shown for successful operations (e.g., link copied, embed generated) and failures (e.g., network errors).
- Consistent UX patterns ensure users understand the outcome of their interactions.

**Section sources**
- [useNotification.ts](file://src/hooks/useNotification.ts)
- [NotificationContext.tsx](file://src/context/NotificationContext.tsx)

## Dependency Analysis
Social features rely on shared libraries for list manipulation, authentication, and email services. The following diagram shows key dependencies:

```mermaid
graph LR
CLB["CopyLinkButton.tsx"] --> SL["smashLists.ts"]
CLB --> LU["listUtils.ts"]
PLL["PlayListLink.tsx"] --> SL
RBM["ReportBugModal.tsx"] --> CT["contact.ts"]
RBM --> CR["api/contact-report/route.ts"]
CR --> FA["firebaseAdmin.ts"]
MS["ModerationStatus.tsx"] --> MCC["api/moderation/check-card/route.ts"]
MS --> MCL["api/moderation/check-list/route.ts"]
MCC --> AU["auth.ts"]
MCL --> AU
```

**Diagram sources**
- [CopyLinkButton.tsx](file://src/components/CopyLinkButton.tsx)
- [PlayListLink.tsx](file://src/components/PlayListLink.tsx)
- [ReportBugModal.tsx](file://src/components/ReportBugModal.tsx)
- [ModerationStatus.tsx](file://src/components/ModerationStatus.tsx)
- [contact.ts](file://src/lib/contact.ts)
- [route.ts](file://src/app/api/contact-report/route.ts)
- [check-card/route.ts](file://src/app/api/moderation/check-card/route.ts)
- [check-list/route.ts](file://src/app/api/moderation/check-list/route.ts)
- [auth.ts](file://src/lib/auth.ts)
- [firebaseAdmin.ts](file://src/lib/firebaseAdmin.ts)
- [smashLists.ts](file://src/lib/smashLists.ts)
- [listUtils.ts](file://src/utils/listUtils.ts)

**Section sources**
- [CopyLinkButton.tsx](file://src/components/CopyLinkButton.tsx)
- [PlayListLink.tsx](file://src/components/PlayListLink.tsx)
- [ReportBugModal.tsx](file://src/components/ReportBugModal.tsx)
- [ModerationStatus.tsx](file://src/components/ModerationStatus.tsx)
- [contact.ts](file://src/lib/contact.ts)
- [route.ts](file://src/app/api/contact-report/route.ts)
- [check-card/route.ts](file://src/app/api/moderation/check-card/route.ts)
- [check-list/route.ts](file://src/app/api/moderation/check-list/route.ts)
- [auth.ts](file://src/lib/auth.ts)
- [firebaseAdmin.ts](file://src/lib/firebaseAdmin.ts)
- [smashLists.ts](file://src/lib/smashLists.ts)
- [listUtils.ts](file://src/utils/listUtils.ts)

## Performance Considerations
- Debounce rapid share actions to avoid excessive clipboard operations and redundant API calls.
- Cache generated embed snippets locally to reduce recomputation during repeated use.
- Batch moderate checks when possible to minimize server load.
- Use lightweight notifications to avoid blocking UI threads.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common issues and resolutions:
- Clipboard copy fails: Ensure the action is triggered by a user gesture; check browser permissions and fallback prompts.
- Contact/bug report submission errors: Verify payload structure, network connectivity, and server availability; retry with retries and exponential backoff.
- Moderation checks not updating: Confirm authentication token validity and correct resource identifiers; inspect server responses.
- Embed not rendering externally: Validate snippet parameters and ensure the target domain allows embedding.

**Section sources**
- [CopyLinkButton.tsx](file://src/components/CopyLinkButton.tsx)
- [ReportBugModal.tsx](file://src/components/ReportBugModal.tsx)
- [ModerationStatus.tsx](file://src/components/ModerationStatus.tsx)
- [route.ts](file://src/app/api/contact-report/route.ts)
- [check-card/route.ts](file://src/app/api/moderation/check-card/route.ts)
- [check-list/route.ts](file://src/app/api/moderation/check-list/route.ts)

## Conclusion
The social features provide robust sharing, embedding, feedback, and moderation capabilities. By separating concerns across UI, server routes, and libraries, the system maintains clarity and scalability. Proper validation, secure authentication, and thoughtful UX ensure a positive user experience while addressing privacy, spam prevention, and moderation needs.

[No sources needed since this section summarizes without analyzing specific files]