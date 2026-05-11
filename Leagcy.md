Family Tree — Cursor Master Build Sheet
Use this file as the single long-lived instruction document inside Cursor for the full project. The goal is to build a production-grade, mobile-first, collaborative family tree web app with excellent UX, clear hierarchy, low friction data entry, and static frontend deployment compatibility. GitHub Pages only supports static sites, so the frontend can live there, but dynamic data, auth, and file storage must come from a managed backend service or serverless layer rather than a traditional always-on server.
The family-tree model must follow a standard genealogy structure where the core of the system is made of persons connected by relationships, especially couple relationships and child-and-parents relationships. This mirrors the FamilySearch family tree model and gives the cleanest base for handling marriages, children, blended families, adoption, and lineage variants.
The entire app must be designed mobile-first. WCAG 2.2 Level AA sets 24x24 CSS pixels as the minimum target size, while 44x44 is a stronger ergonomic target and widely recommended for touch interfaces; this project should use 48x48 hit areas for primary actions to reduce mis-taps on iPhone and Android.
1. Mission
Build a modern family tree web app where invited family members can easily:
	•	View a hierarchical family tree.
	•	Add people quickly.
	•	Connect people through correct family relationships.
	•	Edit member details like name, phone number, date of birth, date of death, photos, notes, and events.
	•	Use the app comfortably on iPhone, Android, Chrome, Safari, Edge, and desktop browsers.
	•	Avoid UX confusion, validation frustration, accidental destructive edits, and mobile interaction failures.
2. Product Principles
The product must feel warm, human, trustworthy, and elegant. It must not look like a generic AI-generated SaaS template. The design should be clean, restrained, and highly usable, with strong visual hierarchy and predictable interactions.
Core principles:
	•	Mobile first, desktop second.
	•	One primary action per view.
	•	Progressive disclosure over long crowded forms.
	•	Fast add flows for family members who are not technical.
	•	All key tasks reachable in a few taps.
	•	Every important interaction has loading, empty, success, and error states.
	•	No hover-only functionality.
	•	All essential actions must work by touch.
	•	No silent destructive operations.
	•	All major tree edits must preserve data integrity.
3. Deployment Direction
v1 recommended deployment
	•	Frontend: React + TypeScript + Vite deployed to GitHub Pages.
	•	Backend/data/auth/storage: Supabase or Firebase, not a custom always-on server.
	•	Photos and files: managed object storage from the chosen backend platform.
	•	Future MongoDB migration: optional phase 2 if needed.
Important constraint
GitHub Pages is static hosting with limits including a recommended 1 GB source repo, 1 GB published site size, soft 100 GB monthly bandwidth, and soft 10 builds per hour. Do not architect the app as if GitHub Pages can run backend code or secure direct MongoDB access.
4. Standard Family Tree Logic
The source-of-truth model must be based on:
	1.	Person
	2.	Couple relationship
	3.	Child-and-parents relationship
This is the cleanest standard setup for a family tree and aligns with the FamilySearch model, where individual persons linked by relationships create the tree.
Primary stored relationships
	•	Married spouse
	•	Unmarried partner
	•	Engaged partner
	•	Former partner
	•	Divorced partner
	•	Separated partner
	•	Widowed partner
	•	Child with one or more known parents
	•	Parent-child lineage types: biological, adopted, step, guardianship, foster, donor, unknown lineage.
Derived relationships
These should usually be derived, not stored as separate source-of-truth links:
	•	Sibling
	•	Half sibling
	•	Step sibling
	•	Grandparent
	•	Grandchild
	•	Aunt
	•	Uncle
	•	Niece
	•	Nephew
	•	Cousin
	•	In-law
5. Supported Scenarios
The app must correctly support all of the following:
	•	Unknown mother or unknown father
	•	Single parent family
	•	Two-parent family
	•	Multiple marriages over time
	•	Divorce and separation
	•	Widowhood
	•	Adopted child
	•	Step parent
	•	Foster parent
	•	Guardian relationship
	•	Same-sex couples
	•	Half siblings
	•	Step siblings
	•	Multiple children per couple
	•	Re-marriage after divorce
	•	Duplicate people created by mistake
	•	Conflicting dates or names with revision history
	•	Living and deceased members
	•	Blended families
6. Core Data Entities
Person
Fields:
	•	id
	•	family_id
	•	first_name
	•	middle_name
	•	last_name
	•	preferred_name
	•	full_name_display
	•	maiden_name
	•	nickname
	•	gender
	•	pronouns
	•	living_status
	•	birth_date
	•	birth_date_precision
	•	death_date
	•	death_date_precision
	•	birth_place
	•	death_place
	•	phone_number
	•	email
	•	address
	•	short_bio
	•	long_bio
	•	profile_photo_url
	•	gallery_media_ids
	•	notes_count
	•	source_count
	•	visibility_level
	•	duplicate_candidate_ids
	•	created_by
	•	updated_by
	•	created_at
	•	updated_at
CoupleRelationship
Fields:
	•	id
	•	family_id
	•	person1_id
	•	person2_id
	•	relationship_type
	•	start_date
	•	end_date
	•	place
	•	status
	•	notes
	•	source_ids
	•	created_at
	•	updated_at
ChildParentRelationship
Fields:
	•	id
	•	family_id
	•	child_id
	•	parent1_id
	•	parent2_id
	•	parent1_lineage_type
	•	parent2_lineage_type
	•	household_type
	•	notes
	•	source_ids
	•	created_at
	•	updated_at
Event
Fields:
	•	id
	•	entity_type
	•	entity_id
	•	event_type
	•	date
	•	date_precision
	•	place
	•	description
	•	media_ids
	•	source_ids
Media
Fields:
	•	id
	•	family_id
	•	owner_type
	•	owner_id
	•	file_url
	•	thumbnail_url
	•	media_type
	•	caption
	•	alt_text
	•	taken_at
	•	uploaded_by
	•	created_at
Note
Fields:
	•	id
	•	family_id
	•	entity_type
	•	entity_id
	•	content
	•	visibility_level
	•	created_by
	•	created_at
	•	updated_at
Source
Fields:
	•	id
	•	family_id
	•	entity_type
	•	entity_id
	•	title
	•	source_type
	•	url
	•	citation_text
	•	reliability_score
	•	attachment_media_id
	•	created_by
	•	created_at
AuditLog
Fields:
	•	id
	•	family_id
	•	actor_id
	•	action_type
	•	target_type
	•	target_id
	•	before_json
	•	after_json
	•	created_at
Invitation
Fields:
	•	id
	•	family_id
	•	email_or_phone
	•	role
	•	status
	•	invite_token
	•	created_by
	•	expires_at
	•	accepted_at
7. Relationship Rules
Hard rules:
	•	A person cannot be their own parent.
	•	A person cannot be their own spouse.
	•	Duplicate identical relationships should be blocked or confirmed.
	•	Deleting a person must always show impact preview first.
	•	Relationship edits must preserve downstream tree integrity.
	•	Derived relations must update correctly after source relation changes.
	•	Destructive actions require confirmation and, where feasible, undo.
Relation derivation logic
	•	Sibling = shares at least one parent relationship
	•	Full sibling = shares both same parents
	•	Half sibling = shares exactly one parent
	•	Step sibling = connected through step-parent relationship, not shared lineage
	•	Grandparent = parent of parent
	•	Cousin = child of aunt or uncle
	•	In-law = spouse of direct relative or direct relative of spouse
8. UX Strategy
The UX must be optimized for non-technical family members. The interface should reduce hesitation and make the next step obvious.
UX rules
	•	The default screen must immediately show useful family context.
	•	Add person must be possible in under 30 seconds.
	•	Advanced details must be hidden until needed.
	•	Every screen must explain what to do next.
	•	Validation must be inline and specific.
	•	Never wipe user input because of a validation error.
	•	Save must feel immediate and safe.
	•	After save, users should see the updated tree in context.
Main user actions from a person profile
	•	Add parent
	•	Add sibling
	•	Add spouse or partner
	•	Add child
	•	Edit details
	•	Add photo
	•	Add note
	•	Add event
These actions must be obvious and easily tappable on mobile.
9. Mobile-First UX Requirements
Device priorities
	•	320px minimum support
	•	375px main design baseline
	•	390px iPhone check
	•	768px tablet layout
	•	1024px+ desktop enhancement
Mobile interaction rules
	•	Primary buttons minimum 48px height.
	•	Primary touch targets minimum 48x48 hit area.
	•	Inputs minimum 16px font size to prevent unwanted iOS zoom.
	•	Use bottom sheets for quick-add and edit flows.
	•	Use sticky save or primary actions where useful.
	•	Respect safe-area insets on iPhone.
	•	Avoid dense node rendering at low zoom levels.
	•	Provide focus mode for the selected person and immediate family.
	•	No essential gesture should rely only on drag; provide tap alternatives.
10. Tree Visualization Requirements
Visual requirements
	•	Show generational hierarchy clearly.
	•	Parents above, selected person centered, children below.
	•	Couple relationships shown as linked pair cluster.
	•	Children visually connected to single parent or parent pair.
	•	Use subtle visual differences for adopted, step, or guardian links.
	•	Avoid excessive line crossings and visual clutter.
Interaction requirements
	•	Tap person node opens person drawer or sheet.
	•	Tap add action opens contextual add flow.
	•	Pinch to zoom on touch devices.
	•	Pan tree on drag.
	•	Recenter on selected person.
	•	Expand and collapse branches.
	•	Jump to root person or home person.
Performance requirements
	•	Virtualize or limit rendering for large trees.
	•	Lazy-load branches where possible.
	•	Memoize layout calculations.
	•	Fall back to focus mode if the tree becomes too dense on phone.
11. Form Logic
Quick-add person form
Show only essential fields first:
	•	First name
	•	Last name
	•	Gender optional
	•	Date of birth optional
	•	Relation to selected person
	•	Photo optional
Advanced details behind “More details”
	•	Preferred name
	•	Maiden name
	•	Nickname
	•	Phone number
	•	Email
	•	Address
	•	Bio
	•	Notes
	•	Birth/death place
	•	Gallery media
	•	Sources
Form behavior rules
	•	Inline validation only
	•	Never erase typed data on failure
	•	Keep submit action visible on mobile
	•	Return user to updated tree context after save
	•	Draft state may be kept in memory during flow
12. Collaboration and Roles
Roles:
	•	Owner
	•	Family admin
	•	Editor
	•	Contributor
	•	Viewer
Permissions:
	•	Viewer: read only
	•	Contributor: add and suggest limited records
	•	Editor: edit most records
	•	Family admin: manage members, approvals, moderation
	•	Owner: full control
Optional moderation mode
	•	New records require approval
	•	Sensitive relationship edits require approval
	•	Media uploads may require review
13. Privacy Model
Privacy requirements:
	•	Living people may have restricted details.
	•	Phone and email visibility must be configurable.
	•	Notes may be private, admin-only, or shared.
	•	Child records may have additional restrictions.
	•	Export must be able to omit private fields.
Visibility levels:
	•	Visible to family
	•	Admin only
	•	Private to creator
	•	Hidden for living members
14. Media and Files
Upload requirements:
	•	Profile photo upload
	•	Multi-image gallery upload
	•	Compression before upload
	•	Thumbnail generation
	•	Alt text support
	•	Caption support
	•	Safe delete with confirmation
Accepted v1 file types:
	•	JPG
	•	PNG
	•	WebP
	•	PDF
15. Search Requirements
Search must support:
	•	Full name
	•	Maiden name
	•	Nickname
	•	Phone number
	•	Event name or type
	•	Notes title or text
	•	Source title
	•	Relationship proximity where feasible
Search UX:
	•	Debounced live search
	•	Highlighted matches
	•	Jump to node in tree
	•	Empty-result suggestions
16. Duplicate Detection
Trigger duplicate suggestions using combinations of:
	•	Similar name
	•	Similar birth date
	•	Same or similar parents
	•	Same or similar spouse
	•	Same place
Merge UX requirements:
	•	Side-by-side compare
	•	Choose winning field values one by one
	•	Preserve audit log
	•	Avoid irreversible silent merge behavior
17. Design System Direction
This is a product web app, not a landing page, so typography must stay restrained and readable. The interface should be elegant but functional, with careful spacing, calm surfaces, and one accent color.
Design direction
	•	Warm, trustworthy, modern, human
	•	Neutral layered surfaces
	•	One accent color
	•	Dark mode mandatory
	•	Left-aligned content by default
	•	Minimal, polished motion
	•	No generic AI-SaaS look
	•	No purple gradient hero style
	•	No icon-in-colored-circle feature-grid cliché
Typography guidance
	•	Body font: Satoshi, General Sans, or Inter
	•	Display usage minimal; body font can carry most headings
	•	Inputs and body copy must remain highly readable on mobile
Required components
	•	Primary button
	•	Secondary button
	•	Ghost button
	•	Destructive button
	•	Input
	•	Select
	•	Date picker
	•	Phone input
	•	Bottom sheet
	•	Modal
	•	Person node card
	•	Person profile panel
	•	Event timeline row
	•	Relationship chip
	•	Empty state
	•	Skeleton state
	•	Inline validation message
18. Accessibility Requirements
	•	Semantic HTML structure
	•	Proper heading order
	•	Keyboard support on desktop
	•	Focus-visible states
	•	Labels for every input
	•	Alt text for images
	•	Reduced motion support
	•	Clear error messaging
	•	No essential hover-only interaction
	•	Minimum AA target size compliance, with larger internal target goals for touch interfaces.
19. Browser Support
Must work in:
	•	iOS Safari
	•	Android Chrome
	•	Chrome desktop
	•	Safari desktop
	•	Edge desktop
Must be tested for:
	•	Safe-area handling
	•	Camera/photo upload behavior
	•	Date input differences
	•	Soft keyboard overlap
	•	Touch scrolling and sheet behavior
20. Recommended Tech Stack
v1 stack
	•	React
	•	TypeScript
	•	Vite
	•	Zustand or React Context
	•	React Hook Form + Zod
	•	TanStack Query
	•	Supabase or Firebase
	•	React Flow or custom SVG tree rendering after evaluation
	•	Modern CSS with variables, optionally disciplined Tailwind
Suggested project structure
family-tree/
  README.md
  docs/
    cursor-master-build-sheet.md
  public/
  src/
    app/
    components/
    features/
      auth/
      tree/
      person/
      relationship/
      media/
      search/
      settings/
      activity/
    hooks/
    lib/
    styles/
    types/
    utils/
  tests/


21. Build Phases
Phase 1 — foundation
	•	Scaffold app
	•	Set up routing
	•	Set up auth
	•	Set up design system
	•	Set up dark mode
	•	Set up accessibility baseline
	•	Set up mobile shell layout
Phase 2 — data model
	•	Implement person schema
	•	Implement couple relationship schema
	•	Implement child-parent relationship schema
	•	Implement events, media, notes, and sources
	•	Implement permissions and visibility rules
Phase 3 — core product
	•	Build tree view
	•	Build person panel
	•	Build quick-add person flow
	•	Build relationship creation flow
	•	Build edit flow
	•	Build search
	•	Build media upload
Phase 4 — collaboration
	•	Invites
	•	Roles
	•	Activity history
	•	Moderation mode
	•	Duplicate detection and merge review
Phase 5 — quality
	•	iPhone Safari QA
	•	Android Chrome QA
	•	Accessibility QA
	•	Performance QA
	•	Error-state QA
	•	Large-tree stress QA
Phase 6 — polish
	•	Empty states
	•	Motion refinement
	•	Onboarding
	•	Export preparation
	•	Launch checklist
22. Definition of Done
A feature is done only if:
	•	It works on iPhone and Android browsers.
	•	It works reliably with touch.
	•	It has loading, empty, success, and error states.
	•	It preserves relationship integrity.
	•	It is accessible.
	•	It looks polished in light and dark mode.
	•	It does not create UX confusion.
	•	It avoids unsafe destructive behavior.
23. Cursor Rules
Use the following as persistent implementation rules inside Cursor:
	1.	Do not start feature coding before finalizing schema and UX flow.
	2.	Build mobile-first at 375px before desktop.
	3.	Use person, couple relationship, and child-parent relationship as the source-of-truth model.
	4.	Derive sibling, cousin, aunt, uncle, and in-law relations when possible.
	5.	Keep primary hit areas at 48x48 or equivalent padding.
	6.	Avoid long forms; use progressive disclosure.
	7.	Add loading, empty, success, and error states for every significant screen.
	8.	Make destructive actions confirmable and recoverable.
	9.	Optimize for iOS Safari and Android Chrome first.
	10.	Do not build any essential hover-only interaction.
	11.	Keep visual design warm, elegant, restrained, and human.
	12.	Keep the frontend deployable to GitHub Pages and do not assume backend execution on Pages.
24. MVP Scope
Included in MVP
	•	Authentication
	•	One family workspace
	•	Add and edit person
	•	Add spouse/partner
	•	Add parent and child
	•	Upload profile photo
	•	Tree visualization
	•	Search
	•	Invite family members
	•	Activity log
	•	Basic privacy controls
Excluded from MVP
	•	GEDCOM import/export
	•	DNA integrations
	•	OCR document extraction
	•	AI-generated family inference
	•	Public profile pages
	•	Multi-family federation
25. Final Instruction to Cursor
Treat this file as the master build brief for the Family Tree project. First generate the internal project documentation from this file, then finalize the schema, then create the design system, then scaffold the app, then build the MVP in phases. At each phase, test on mobile first, especially iPhone Safari and Android Chrome, and do not proceed if UX quality, touch usability, accessibility, or data-integrity rules are not satisfied