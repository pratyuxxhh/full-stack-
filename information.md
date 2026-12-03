# My Diary — Product Requirements Document

**Status:** Draft — derived from the current application source  
**Product:** My Diary / DiaryEntry  
**Purpose:** Define the product behavior and migration scope for converting the existing application to the MERN stack (MongoDB, Express, React, and Node.js).  
**Source baseline:** All 21 files under `src/`, plus the repository README and Maven dependency manifest, were reviewed.

## 1. Product summary

My Diary is a private, account-based web application for writing and keeping personal diary entries. A visitor can create an account or log in; an authenticated user can write a dated entry, browse their saved entries, open an entry, delete an entry, and log out. The writing screen also offers browser speech recognition to dictate text into the entry.

The current interface has a distinctive, friendly visual style: a handwritten font, pastel pink background, animated decorative circles, pale journal panels, and teal/purple controls. The MERN conversion should retain this recognizable experience while making the application a dependable React client backed by a secure Express API.

## 2. Product goals

1. Let a user register and reliably reach their private writing space.
2. Let an authenticated user create, read, and delete their own dated diary entries.
3. Keep each user's entries private and prevent one account from accessing or changing another account's data.
4. Preserve the existing visual identity and the core writing and voice-dictation experience.
5. Replace the server-rendered Spring/Thymeleaf flow with a React interface and Node/Express service while continuing to use MongoDB.
6. Make failures, validation, and empty states clear to the user rather than relying on browser alerts or console output.

## 3. Users and primary needs

### Primary user: diary owner

A person who wants to record personal thoughts, return to them later, and keep them private. They need a simple account flow, an uncluttered writing surface, and a clear way to find, read, and remove entries.

### Visitor

A person who has not authenticated. They need to understand the product and choose registration or login. They must not be able to read or modify diary data.

## 4. Current product and UI baseline

| Screen / state | Current behavior and visual elements |
|---|---|
| Landing page (`/`) | “Welcome to My Diary,” short privacy-oriented tagline, animated pastel circles, and links labeled “Sign In” and “Log In.” “Sign In” currently opens the account-registration page. |
| Registration (`/signin`) | Username, email, and password inputs; checks username availability; posts a new user; uses the same pastel palette and handwritten font as the landing page. |
| Login (`/login`) | Username and password form, invalid-credentials and logout messages, and a link back home. Successful login is configured to open the writing screen. |
| Writing workspace (`/write-your-diary`) | Personalized greeting; slide-out “Your Diaries” menu; entry title, date, and body inputs; save action; voice-typing control; logout action. |
| Entry details (`/diary/view`) | Journal-like read-only page showing the selected entry's title, date, and body, with a back action. |
| Empty/error states | The diary menu has a “No diaries found” state. Several other failures are only logged to the browser console or shown through JavaScript alerts. |

### Visual direction to carry forward

- Keep the warm, personal journal aesthetic and pastel color palette (pink, cream, teal, and purple).
- Keep a readable handwritten display font where it supports the experience; maintain legible form and body text.
- Retain the animated decorative circles as nonessential background decoration, with motion-reduction support.
- Keep the writing area and entry content visually prominent and provide clear focus, hover, disabled, and loading states.
- Ensure layouts remain usable on narrow screens and at browser zoom; the current fixed-size forms and workspace need responsive behavior.

## 5. Existing end-to-end flows

### 5.1 Visitor registration

1. Visitor opens the landing page and chooses “Sign In” (the current UI label for creating an account).
2. Visitor enters username, email, and password.
3. The browser checks whether the username is already taken.
4. If available, the browser submits the account details.
5. The current implementation shows a success alert and navigates to `/dashboard`, for which no page or route is defined in `src`.

**Migration outcome:** Registration must give clear validation and server feedback, create the account once, establish an authenticated state or direct the user to login, and navigate to a real application screen. Use “Create account” / “Sign up” wording to remove ambiguity between registration and login.

### 5.2 Login and logout

1. Visitor opens login from the landing page.
2. Visitor submits username and password.
3. Invalid credentials produce a visible error; successful authentication opens the writing workspace.
4. The workspace's logout action ends the authenticated session and returns the user to login.

### 5.3 Create an entry

1. Authenticated user opens the writing workspace.
2. The screen retrieves and displays the current username.
3. User enters a diary name/title, date, and body.
4. The client requires all three values and checks whether the name already exists for that user.
5. If the name is available, the entry is saved and a success message is shown.

**Observed behavior:** The current model treats `diaryName` as the entry's identifying name and enforces a per-user uniqueness check. A successful save does not clear the form or refresh a visible entry list automatically.

### 5.4 Browse and read entries

1. User opens the slide-out “Your Diaries” menu.
2. The client requests the current user's entries and lists their names.
3. Selecting a name retrieves that entry, stores it temporarily in browser local storage, and opens the read-only detail page.
4. The detail page displays the title, date, and body; “Back” returns to the previous screen.

### 5.5 Delete an entry

1. User opens the diary menu and chooses Delete beside an entry.
2. The browser asks for confirmation.
3. Confirming deletes the entry and displays a success/failure alert.
4. The current implementation attempts to refresh the menu after deletion.

### 5.6 Voice dictation

1. User activates the microphone control in the writing workspace.
2. When supported by the browser, continuous English (US) speech recognition appends recognized speech to the body field.
3. Activating the control again stops recognition.
4. Unsupported browsers and recognition errors currently use alerts.

Voice dictation is an enhancement, not a prerequisite for creating or saving an entry. Typed entry must remain fully usable when speech recognition is unavailable or permission is denied.

## 6. Scope

### In scope for the MERN conversion

- Rebuild the landing, registration, login, writing workspace, entry-list/menu, and entry-detail experiences in React.
- Provide account registration, login, authenticated state, and logout through an Express API.
- Provide authenticated create, list, read, and delete operations for the current user's entries.
- Preserve entry title/name, date, body, and the familiar visual direction.
- Preserve browser speech-to-text as a progressive enhancement where supported.
- Add field validation, loading states, empty states, confirmation, and user-facing error handling.
- Enforce account ownership on every entry operation, including duplicate-name checks.
- Keep MongoDB as the persistence layer and define a safe approach to existing user and entry records before rollout.
- Add focused automated coverage for account flows, entry CRUD, ownership isolation, and principal UI journeys.

### Not included in this baseline

- Editing an existing entry (the README describes this as a future improvement; the current UI is read-only for saved entries).
- Search by date or keyword.
- User profile/account editing or account deletion.
- Themes or customization.
- Attachments, sharing, collaboration, or public diaries.
- Password reset, email verification, or social sign-in.

These features may be planned separately; do not imply they are present in the current product.

## 7. User stories and acceptance scenarios

### Story 1 — Create an account and enter the diary (Priority: P1)

As a new visitor, I want to register with a username, email, and password so that I can use a private diary.

**Independent test:** Register a new account, then verify the user reaches a usable authenticated writing screen or a clear login step.

**Acceptance scenarios**

1. **Given** a visitor is on the landing page, **when** they choose account creation, **then** they see a registration form with username, email, and password fields.
2. **Given** required fields are missing or invalid, **when** the visitor submits, **then** the form identifies the problem and does not create an account.
3. **Given** the username is already in use, **when** the visitor submits, **then** the visitor receives a clear message and can choose another username.
4. **Given** valid, unused account details, **when** registration succeeds, **then** the visitor receives a success state and is taken to a real next step rather than a nonexistent route.

### Story 2 — Log in and keep diary content private (Priority: P1)

As a returning user, I want to log in and log out so that only I can access my diary workspace.

**Independent test:** Verify correct credentials open the workspace, incorrect credentials are rejected, and logout removes access to protected screens and data.

**Acceptance scenarios**

1. **Given** a registered user is logged out, **when** they submit valid credentials, **then** they reach the writing workspace.
2. **Given** invalid credentials, **when** they attempt login, **then** access is denied and a useful, non-sensitive message is shown.
3. **Given** an unauthenticated visitor requests a protected screen or entry operation, **when** the request is handled, **then** no private diary data is returned and the visitor is directed to authenticate.
4. **Given** an authenticated user logs out, **when** they revisit a protected route or use a stale authenticated request, **then** access is denied.

### Story 3 — Write and save an entry (Priority: P1)

As an authenticated user, I want to save a titled, dated entry with its body so that I can preserve my thoughts.

**Independent test:** Create a valid entry and verify it is persisted and appears in the user's list after a reload.

**Acceptance scenarios**

1. **Given** a user is on the writing screen, **when** they submit a title, date, and body, **then** the entry is saved to their account and a success state is displayed.
2. **Given** one or more required fields are empty, **when** the user submits, **then** the missing fields are identified and no entry is created.
3. **Given** the user already has an entry with the same title/name, **when** they try to save another, **then** the duplicate is rejected with a clear explanation.
4. **Given** the save request fails, **when** the failure is returned, **then** the draft remains available in the form and the user is told that saving did not complete.

### Story 4 — Browse and read a saved entry (Priority: P1)

As an authenticated user, I want to see my saved entries and open one so that I can revisit what I wrote.

**Independent test:** Create an entry, reload the application, select it from the entry list, and verify its title, date, and full body are displayed.

**Acceptance scenarios**

1. **Given** the user has entries, **when** they open their entry list, **then** only their entries are shown.
2. **Given** the user has no entries, **when** they open the list, **then** a helpful empty state is shown.
3. **Given** the user selects one of their entries, **when** details load, **then** the title, date, and body are displayed without truncating line breaks.
4. **Given** an entry cannot be loaded, **when** the request fails or the entry no longer exists, **then** the user sees a recoverable error state.

### Story 5 — Delete an entry (Priority: P2)

As an authenticated user, I want to delete an entry I no longer want so that I can manage my diary.

**Independent test:** Delete one of the user's entries and verify it is removed from the list and cannot be reopened.

**Acceptance scenarios**

1. **Given** an entry in the user's list, **when** the user chooses Delete, **then** the user is asked to confirm before removal.
2. **Given** the user cancels the confirmation, **when** the dialog closes, **then** the entry remains unchanged.
3. **Given** the user confirms deletion, **when** deletion succeeds, **then** the entry is removed from the list and success is communicated.
4. **Given** an entry belongs to another account, **when** a user attempts to delete it, **then** it remains unchanged and is not disclosed.

### Story 6 — Dictate entry text (Priority: P3)

As an authenticated user, I want to dictate text into the entry body so that I can write hands-free when my browser supports it.

**Independent test:** In a supported browser with microphone permission, dictate text and verify it appears in the body field; verify typed writing still works when unsupported.

**Acceptance scenarios**

1. **Given** speech recognition is supported and permitted, **when** the user starts dictation, **then** recognized text is added to the body.
2. **Given** recognition is unsupported, denied, or errors, **when** the user tries dictation, **then** the user receives an understandable status and can continue typing and saving.
3. **Given** dictation is active, **when** the user stops it, **then** recognition stops and the accumulated text remains in the body.

## 8. Functional requirements

- **REQ-001**: The application MUST provide a public landing page with clear, distinct actions for creating an account and logging in.
- **REQ-002**: The application MUST allow a visitor to register using a unique username, an email address, and a password, and MUST report validation and duplicate-username errors clearly.
- **REQ-003**: The application MUST authenticate registered users and provide an explicit logout action.
- **REQ-004**: The application MUST restrict the writing workspace, entry list, entry detail, and all entry data operations to authenticated users.
- **REQ-005**: The application MUST allow an authenticated user to create an entry containing a title/name, date, and non-empty body.
- **REQ-006**: The application MUST enforce title/name uniqueness within the owning user's entries and MUST scope the check to that user.
- **REQ-007**: The application MUST list only the authenticated user's entries and MUST provide a useful empty state when that list is empty.
- **REQ-008**: The application MUST allow the owner to open an entry and view its title/name, date, and complete body with line breaks preserved.
- **REQ-009**: The application MUST allow the owner to delete an entry only after a confirmation step and MUST update the visible list after successful deletion.
- **REQ-010**: The application MUST preserve the user's in-progress entry text when a save request fails and MUST communicate whether the save succeeded.
- **REQ-011**: The application MUST provide browser speech-to-text for the entry body where supported, without making dictation necessary for any core workflow.
- **REQ-012**: The application MUST handle missing, malformed, unavailable, or unauthorized entry requests with clear user-facing states and without exposing another user's data.
- **REQ-013**: The application MUST retain the current product's friendly journal visual identity while making all main screens usable on mobile and desktop.
- **REQ-014**: The application MUST use accessible labels, keyboard-operable controls, visible focus indication, and reduced-motion behavior for animation.
- **REQ-015**: The migration MUST define and verify how existing user and entry records are retained or migrated before switching production traffic.
- **REQ-016**: The application MUST store passwords using an appropriate one-way password hash and MUST NOT return password material in client-facing responses.
- **REQ-017**: The application MUST keep database credentials and other secrets outside committed source files and MUST use environment/deployment secret configuration.
- **REQ-018**: The application MUST test ownership authorization for listing, reading, creating, duplicate checking, and deleting entries.

## 9. Data and domain concepts

### User account

Represents an individual diary owner. Current fields are username, email, password hash, and a reference/list of diary records. Usernames are checked for uniqueness. Passwords must never be readable by the client.

### Diary entry

Represents one saved journal item owned by a user. Current fields are an identifier, `diaryName` (used as the entry title/name), `datetime`, and `body`. The entry must have an unambiguous owner relationship so that every read and mutation can be authorized against the authenticated user.

### Relationship and constraints

- One user owns zero or more entries; an entry has exactly one owner.
- An entry title/name is unique per user, not necessarily globally.
- Date and body shown to the user must round-trip without silent loss or reformatting of the body.
- The current source uses MongoDB collections named `user_data` and `diary_data`; confirm existing deployed data and references before altering collection structure or migrating.

## 10. Non-functional and quality requirements

### Security and privacy

- All application traffic in production must use HTTPS.
- Use a secure authentication mechanism appropriate for the React/Express deployment; protect authentication state against theft and cross-site request risks.
- Enforce authorization on the server for every entry operation; never rely on client-side route hiding as the access control.
- Validate and normalize all client input on the server as well as in the UI.
- Avoid returning hashes, credentials, or internal exception details in responses or logs.
- Store secrets in deployment configuration or a secrets manager. The reviewed `src/main/resources/application.properties` contains a database URI with embedded credentials; treat that credential as exposed, rotate it, and do not copy it into the new application or this PRD.

### Usability and accessibility

- All key workflows must be operable by keyboard and screen reader.
- Controls must have accessible names and form fields must have associated labels.
- Layout must adapt to common mobile and desktop viewport sizes without clipped controls or horizontal page scrolling.
- Honor reduced-motion preferences and do not rely on color alone to convey state.
- User-facing errors should explain the next action and must not silently fail.

### Reliability and performance

- Entry create, list, read, and delete operations must provide visible loading, success, empty, and error states.
- A failed write must not erase the user's draft.
- For a typical user with up to 1,000 saved entries, the entry list should become usable within 2 seconds on a normal broadband connection.
- Core typed writing and entry management must remain available if speech recognition or a third-party font/image host is unavailable.

## 11. MERN migration constraints and assumptions

- **Target stack:** React for the user interface, Node.js and Express for the application/API layer, and MongoDB for persistence.
- **Behavior-first migration:** Preserve the existing account, writing, browse/read, delete, and dictation behavior unless this PRD explicitly corrects a broken or unsafe behavior.
- **Registration destination:** The existing `/dashboard` destination is not implemented. The new flow must route to an implemented authenticated destination; default assumption is the writing workspace.
- **Terminology:** Current code uses `diaryName` as a unique entry title/name. This PRD keeps that meaning rather than introducing separate diaries/notebooks and entries.
- **Authentication:** The current application uses Spring Security form login. For a browser-based React client, use a secure server-managed session or equivalent; the implementation plan must specify session/token, cookie, CSRF, and deployment-origin details before implementation.
- **Existing data:** Existing data is in MongoDB, but production data volume, backup/restore process, and deployed schema/reference state have not been verified. No destructive data migration is authorized by this PRD.
- **Language:** The existing dictation language is English (United States). Keep this as the initial default; additional languages are out of scope.
- **No unrequested feature expansion:** Editing, search, password recovery, account management, and theming remain separate future work.

## 12. Current-state issues to resolve during migration

These are observations from the existing code, not claims that the current product already satisfies the requirements:

1. Registration navigates to `/dashboard`, but no matching UI route is present in `src`.
2. “Sign In” labels the registration link, which is easy to confuse with logging in.
3. The current saved-entry experience does not implement editing; README lists it as future work.
4. Entry details are passed through browser local storage between screens instead of being loaded as durable, route-addressable state.
5. Entry list refresh and deletion are coupled to a menu-toggle action, and current UI feedback relies heavily on alerts.
6. Server-side entry ownership must be enforced consistently. Current service methods use a mixture of current-user filtering and global diary-name lookups; the MERN API must not inherit cross-account lookup or deletion behavior.
7. The existing test source contains only an application context-load test; it does not verify account workflows, entry behavior, authorization, or UI journeys.
8. A MongoDB URI with embedded credentials exists in application properties. Rotate the exposed credential and use secrets configuration for the replacement application.

## 13. Success criteria

- **SC-001**: A new user can complete registration and reach the writing workspace or a clearly explained login step without hitting an unavailable route.
- **SC-002**: A returning user with valid credentials reaches their workspace; an invalid login is rejected with an actionable message.
- **SC-003**: A user can create a valid entry and find it in their entry list after a page reload.
- **SC-004**: A user can open an entry and see its title, date, and complete body; line breaks remain readable.
- **SC-005**: A user can cancel a deletion without losing the entry, and can confirm deletion and see it removed from their list.
- **SC-006**: Automated authorization tests demonstrate that one user cannot list, read, create under, or delete another user's entries.
- **SC-007**: All core account and diary workflows are operable on supported mobile and desktop layouts and by keyboard.
- **SC-008**: In a supported browser with microphone access, dictation adds text to the entry body; lack of support does not block typed entry use.
- **SC-009**: In usability testing, at least 90% of first-time participants can register, save an entry, and reopen it without assistance.
- **SC-010**: With up to 1,000 entries for a user on a normal broadband connection, the entry list is usable within 2 seconds.
- **SC-011**: Production configuration contains no committed database credentials, and the old exposed database credential is rotated before cutover.
- **SC-012**: The migration preserves all verified in-scope existing user and entry records, or documents an explicit, approved exception before cutover.

## 14. Source files reviewed

All 21 files found recursively under `src/` were read:

- `src/main/java/com/example/DairyEntry/DairyEntryApplication.java` — application bootstrap.
- `src/main/java/com/example/DairyEntry/config/AppConfig.java` — password encoder configuration.
- `src/main/java/com/example/DairyEntry/config/SecurityConfigs.java` — route authorization, form login, and logout configuration.
- `src/main/java/com/example/DairyEntry/controllers/ContentController.java` — landing, login, registration, and writing page routes.
- `src/main/java/com/example/DairyEntry/controllers/DiaryController.java` — diary list, read, create, delete, and name-check endpoints.
- `src/main/java/com/example/DairyEntry/controllers/UserController.java` — registration, current-user, and username-check endpoints.
- `src/main/java/com/example/DairyEntry/controllers/ViewDiaryContent.java` — entry detail page route.
- `src/main/java/com/example/DairyEntry/pojos/DiaryPOJO.java` — persisted diary entry fields.
- `src/main/java/com/example/DairyEntry/pojos/UserDetails.java` — persisted user fields and diary references.
- `src/main/java/com/example/DairyEntry/repository/DiaryRepo.java` — MongoDB diary repository.
- `src/main/java/com/example/DairyEntry/repository/UserRepo.java` — MongoDB user repository.
- `src/main/java/com/example/DairyEntry/services/DiaryServices.java` — diary persistence and ownership-related operations.
- `src/main/java/com/example/DairyEntry/services/UserDetailServiceImpl.java` — Spring Security user lookup.
- `src/main/java/com/example/DairyEntry/services/UserServices.java` — user lookup, persistence, and current-user helpers.
- `src/main/resources/application.properties` — application and MongoDB configuration.
- `src/main/resources/templates/index.html` — public landing page.
- `src/main/resources/templates/login.html` — login form.
- `src/main/resources/templates/signin.html` — registration form and client-side submission flow.
- `src/main/resources/templates/viewDiary.html` — read-only entry detail view.
- `src/main/resources/templates/writing.html` — writing workspace, entry list actions, and speech recognition.
- `src/test/java/com/example/DairyEntry/DairyEntryApplicationTests.java` — Spring application context-load test.

Additional product context reviewed: `README.md`, `pom.xml`, and `.gitignore`.
