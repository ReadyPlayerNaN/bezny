# @bezny/base component reference

Import these names from `@bezny/base` and load `@bezny/base/style.css` once. See [composed component recipes](COMPONENTS.md) for complete compositions.

## Accordion

- **Brief summary:** Expandable sections.
- **Intentions and usage:** Choose single or multiple mode; supply items. [Usage example](https://github.com/ReadyPlayerNaN/bezny/blob/f11fa760c6a78405ac9b2bcd6d938b05da2a51ab/packages/base/test/accordion-browser.tsx#L29).
- **Interaction:** Enter or Space toggles a section; arrow keys move between triggers.
- **Use something else when:** Use [`Tabs`](#tabs) for alternate views of one area.

## AccordionContent

- **Brief summary:** Disclosure body.
- **Intentions and usage:** Put expandable material inside AccordionItem. [Usage example](https://github.com/ReadyPlayerNaN/bezny/blob/f11fa760c6a78405ac9b2bcd6d938b05da2a51ab/packages/base/test/accordion-browser.tsx#L40).
- **Interaction:** Closed content normally unmounts.
- **Use something else when:** Use [`CardBody`](#cardbody) for always-visible content.

## AccordionHeader

- **Brief summary:** Heading for a disclosure.
- **Intentions and usage:** Wrap AccordionTrigger inside AccordionItem. [Usage example](https://github.com/ReadyPlayerNaN/bezny/blob/f11fa760c6a78405ac9b2bcd6d938b05da2a51ab/packages/base/test/accordion-browser.tsx#L37).
- **Interaction:** Heading itself is not the control.
- **Use something else when:** Use [`Heading`](#heading) for an ordinary document heading.

## AccordionItem

- **Brief summary:** One disclosure section.
- **Intentions and usage:** Give it a value under Accordion and pair header and content. [Usage example](https://github.com/ReadyPlayerNaN/bezny/blob/f11fa760c6a78405ac9b2bcd6d938b05da2a51ab/packages/base/test/accordion-browser.tsx#L36).
- **Interaction:** Tracks open state; the trigger changes it.
- **Use something else when:** Use [`AccordionContent`](#accordioncontent) for the body alone.

## AccordionTrigger

- **Brief summary:** Disclosure button.
- **Intentions and usage:** Place inside AccordionHeader. [Usage example](https://github.com/ReadyPlayerNaN/bezny/blob/f11fa760c6a78405ac9b2bcd6d938b05da2a51ab/packages/base/test/accordion-browser.tsx#L38).
- **Interaction:** Enter or Space toggles its panel.
- **Use something else when:** Use [`TabsTrigger`](#tabstrigger) for switching views.

## AlertDialog

- **Brief summary:** Confirmation requiring a decision.
- **Intentions and usage:** Include a title, description, cancel control and affirmative action. [Usage example](https://github.com/ReadyPlayerNaN/bezny/blob/f11fa760c6a78405ac9b2bcd6d938b05da2a51ab/packages/base/test/scroll-lock-browser.tsx#L163).
- **Interaction:** Focus starts on cancel by default; clicking outside does not confirm.
- **Use something else when:** Use [`Dialog`](#dialog) for editing or browsing rather than confirming.

## AlertDialogAction

- **Brief summary:** Affirmative decision.
- **Intentions and usage:** Inside `AlertDialog`, attach the confirmed operation here. [Usage example](https://github.com/ReadyPlayerNaN/bezny/blob/f11fa760c6a78405ac9b2bcd6d938b05da2a51ab/packages/base/test/alert-dialog.test.tsx#L36).
- **Interaction:** Activation selects the affirmative path and closes the prompt.
- **Use something else when:** Use [`Dialog`](#dialog) for editing or browsing rather than confirming.

## AlertDialogCancel

- **Brief summary:** Safe exit.
- **Intentions and usage:** Inside `AlertDialog`, label the non-destructive choice. [Usage example](https://github.com/ReadyPlayerNaN/bezny/blob/f11fa760c6a78405ac9b2bcd6d938b05da2a51ab/packages/base/test/scroll-lock-browser.tsx#L168).
- **Interaction:** Activation closes without running the affirmative action.
- **Use something else when:** Use [`Dialog`](#dialog) for editing or browsing rather than confirming.

## AlertDialogContent

- **Brief summary:** Surface containing the AlertDialog body.
- **Intentions and usage:** Inside `AlertDialog`, place the message or task here. [Usage example](https://github.com/ReadyPlayerNaN/bezny/blob/f11fa760c6a78405ac9b2bcd6d938b05da2a51ab/packages/base/test/scroll-lock-browser.tsx#L165).
- **Interaction:** Focus starts on cancel by default; clicking outside does not confirm.
- **Use something else when:** Use [`Dialog`](#dialog) for editing or browsing rather than confirming.

## AlertDialogDescription

- **Brief summary:** Accessible description of the AlertDialog.
- **Intentions and usage:** Inside `AlertDialog`, explain the task inside the content. [Usage example](https://github.com/ReadyPlayerNaN/bezny/blob/f11fa760c6a78405ac9b2bcd6d938b05da2a51ab/packages/base/test/scroll-lock-browser.tsx#L167).
- **Interaction:** Non-interactive; does not add a focus stop.
- **Use something else when:** Use [`Dialog`](#dialog) for editing or browsing rather than confirming.

## AlertDialogTitle

- **Brief summary:** Accessible name of the AlertDialog.
- **Intentions and usage:** Inside `AlertDialog`, put a concise heading inside the content. [Usage example](https://github.com/ReadyPlayerNaN/bezny/blob/f11fa760c6a78405ac9b2bcd6d938b05da2a51ab/packages/base/test/scroll-lock-browser.tsx#L166).
- **Interaction:** Non-interactive; does not add a focus stop.
- **Use something else when:** Use [`Dialog`](#dialog) for editing or browsing rather than confirming.

## AlertDialogTrigger

- **Brief summary:** Control that reveals the AlertDialog content.
- **Intentions and usage:** Inside `AlertDialog`, wrap the opener, not the panel. [Usage example](https://github.com/ReadyPlayerNaN/bezny/blob/f11fa760c6a78405ac9b2bcd6d938b05da2a51ab/packages/base/test/scroll-lock-browser.tsx#L164).
- **Interaction:** Focus starts on cancel by default; clicking outside does not confirm.
- **Use something else when:** Use [`Dialog`](#dialog) for editing or browsing rather than confirming.

## AutocompleteInput

- **Brief summary:** Searchable single suggestion picker.
- **Intentions and usage:** Control the query, options and selected value separately. [Usage example](https://github.com/ReadyPlayerNaN/bezny/blob/f11fa760c6a78405ac9b2bcd6d938b05da2a51ab/packages/base/test/autocomplete-browser.tsx#L60).
- **Interaction:** Type to search; navigate suggestions by keyboard or pointer.
- **Use something else when:** Use [`MultiItemPicker`](#multiitempicker) to retain several selections.

## Avatar

- **Brief summary:** Identity image container.
- **Intentions and usage:** Pair AvatarImage with AvatarFallback. [Usage example](https://github.com/ReadyPlayerNaN/bezny/blob/f11fa760c6a78405ac9b2bcd6d938b05da2a51ab/packages/base/test/avatar.test.tsx#L59).
- **Interaction:** Shows the fallback until an image is available.
- **Use something else when:** Use [`Icon`](#icon) for a symbolic action.

## AvatarFallback

- **Brief summary:** Identity placeholder.
- **Intentions and usage:** Place initials or a replacement image inside Avatar. [Usage example](https://github.com/ReadyPlayerNaN/bezny/blob/f11fa760c6a78405ac9b2bcd6d938b05da2a51ab/packages/base/test/avatar.test.tsx#L67).
- **Interaction:** Appears during loading or on failure.
- **Use something else when:** Use [`AvatarImage`](#avatarimage) for the actual photo.

## AvatarImage

- **Brief summary:** Identity photograph.
- **Intentions and usage:** Provide src and appropriate alt under Avatar. [Usage example](https://github.com/ReadyPlayerNaN/bezny/blob/f11fa760c6a78405ac9b2bcd6d938b05da2a51ab/packages/base/test/avatar.test.tsx#L65).
- **Interaction:** Loads without user interaction.
- **Use something else when:** Use [`AvatarFallback`](#avatarfallback) for initials.

## BackgroundActivityIndicator

- **Brief summary:** Small background refresh status.
- **Intentions and usage:** Set state to checking, reloading or null. [Usage example](https://github.com/ReadyPlayerNaN/bezny/blob/f11fa760c6a78405ac9b2bcd6d938b05da2a51ab/packages/base/test/loading-indicators.test.tsx#L11).
- **Interaction:** Reflects session activity; cannot initiate refresh.
- **Use something else when:** Use [`ExplicitLoadIndicator`](#explicitloadindicator) for a user-requested load.

## Badge

- **Brief summary:** Short inline status label.
- **Intentions and usage:** Render a status as children with a semantic type. [Usage example](https://github.com/ReadyPlayerNaN/bezny/blob/f11fa760c6a78405ac9b2bcd6d938b05da2a51ab/packages/base/test/badge.test.tsx#L16).
- **Interaction:** Non-interactive.
- **Use something else when:** Use [`FilterBadge`](#filterbadge) for an actionable filter chip.

## BreadcrumbItem

- **Brief summary:** One step in a breadcrumb trail.
- **Intentions and usage:** Place a link or current-location text inside Breadcrumbs. [Usage example](https://github.com/ReadyPlayerNaN/bezny/blob/f11fa760c6a78405ac9b2bcd6d938b05da2a51ab/packages/base/test/breadcrumbs.test.tsx#L15).
- **Interaction:** Only linked steps navigate.
- **Use something else when:** Use [`Breadcrumbs`](#breadcrumbs) for the whole landmark.

## Breadcrumbs

- **Brief summary:** Ancestry navigation landmark.
- **Intentions and usage:** Supply BreadcrumbItem children in route order. [Usage example](https://github.com/ReadyPlayerNaN/bezny/blob/f11fa760c6a78405ac9b2bcd6d938b05da2a51ab/packages/base/test/breadcrumbs.test.tsx#L14).
- **Interaction:** Nested links navigate; the trail itself is not a menu.
- **Use something else when:** Use [`Tabs`](#tabs) for peer panels rather than page ancestry.

## Button

- **Brief summary:** General purpose action button.
- **Intentions and usage:** Attach the action to onClick. [Usage example](https://github.com/ReadyPlayerNaN/bezny/blob/f11fa760c6a78405ac9b2bcd6d938b05da2a51ab/packages/admin/test/action-read-recovery-browser.tsx#L82).
- **Interaction:** Native button responds to Enter, Space and click.
- **Use something else when:** Use [`Submit`](#submit) to submit a form.

## CalendarView

- **Brief summary:** An event calendar with day, week and month views. Days stack on narrow screens.
- **Intentions and usage:** Render `<CalendarView date={date} period={period} events={events} onNavigate={navigate} />`. Pass ordered events with unique `id`, `content`, civil `date` and optional inclusive `through` (both `YYYY-MM-DD`). Choose the display timezone in your app. `calendarPeriod(date, period, weekStartsOn)` returns the inclusive dates to load. Override `--bezny-control-calendar-view-gap` or `--bezny-control-calendar-view-accent-tint` on the list for spacing and event backgrounds.
- **Interaction:** Use arrows and Space in the view selector. Previous, Today and Next request a new date. Supply links or buttons in event content for application actions. To distinguish a multi-day event, use `content: ({ date, label }) => <a href={url} aria-label={title + ' · ' + label}>{title}</a>` with the cell’s ISO `date` and localized full date `label`. A direct link fills the event tile. Override `--bezny-control-calendar-view-touch-height` or `--bezny-control-calendar-view-target-minimum` on the list for coarse or fine pointers.
- **Use something else when:** Use `DateRangeInput` to pick dates without events.

## Card

- **Brief summary:** Semantic panel enclosing related content.
- **Intentions and usage:** Compose CardTitle and CardBody. [Usage example](https://github.com/ReadyPlayerNaN/bezny/blob/f11fa760c6a78405ac9b2bcd6d938b05da2a51ab/packages/base/test/card.test.tsx#L20).
- **Interaction:** Static container; child actions remain interactive.
- **Use something else when:** Use [`MultiBlockCard`](#multiblockcard) for divided padded sections.

## CardBody

- **Brief summary:** Padded card content.
- **Intentions and usage:** Wrap the main material within Card. [Usage example](https://github.com/ReadyPlayerNaN/bezny/blob/f11fa760c6a78405ac9b2bcd6d938b05da2a51ab/packages/base/test/card.test.tsx#L24).
- **Interaction:** Adds no controls.
- **Use something else when:** Use [`CardTitle`](#cardtitle) for the heading row.

## CardProperties

- **Brief summary:** Property list in a card.
- **Intentions and usage:** Place descriptive term/value content in CardBody. [Usage example](https://github.com/ReadyPlayerNaN/bezny/blob/f11fa760c6a78405ac9b2bcd6d938b05da2a51ab/packages/base/test/card.test.tsx#L25).
- **Interaction:** Read-only structure.
- **Use something else when:** Use [`Table`](#table) when comparing aligned values across records.

## CardTitle

- **Brief summary:** Heading of a card.
- **Intentions and usage:** Place in Card and optionally supply actions. [Usage example](https://github.com/ReadyPlayerNaN/bezny/blob/f11fa760c6a78405ac9b2bcd6d938b05da2a51ab/packages/base/test/card.test.tsx#L21).
- **Interaction:** Heading is static; provided actions retain interaction.
- **Use something else when:** Use [`Heading`](#heading) outside a card.

## CheckboxField

- **Brief summary:** React Hook Form checkbox field.
- **Intentions and usage:** Provide name and label inside FormProvider, or pass control explicitly. [Usage example](https://github.com/ReadyPlayerNaN/bezny/blob/f11fa760c6a78405ac9b2bcd6d938b05da2a51ab/packages/base/test/fields.test.tsx#L69).
- **Interaction:** Click or Space toggles its checked state. Edits feed form state and validation feedback.
- **Use something else when:** Use [`CheckboxInput`](#checkboxinput) outside RHF; use entity field metadata on a generated admin form.

## CheckboxInput

- **Brief summary:** Unbound checkbox control.
- **Intentions and usage:** Provide an accessible name and bind the value without a form provider. [Usage example](https://github.com/ReadyPlayerNaN/bezny/blob/f11fa760c6a78405ac9b2bcd6d938b05da2a51ab/packages/base/test/scroll-lock-browser.tsx#L382).
- **Interaction:** Click or Space toggles its checked state.
- **Use something else when:** Use [`CheckboxField`](#checkboxfield) for RHF binding, label and feedback.

## ChoiceFilter

- **Brief summary:** Choice-oriented option filter.
- **Intentions and usage:** Supply the permitted options and current value. [Usage example](https://github.com/ReadyPlayerNaN/bezny/blob/f11fa760c6a78405ac9b2bcd6d938b05da2a51ab/packages/base/test/scroll-lock-browser.tsx#L146).
- **Interaction:** Select from the offered choices instead of typing arbitrary data.
- **Use something else when:** Use [`TagFilter`](#tagfilter) for a tag set.

## ContextMenu

- **Brief summary:** Menu of actions on a target.
- **Intentions and usage:** Open the contextual menu on its target (for example by right-click). [Usage example](https://github.com/ReadyPlayerNaN/bezny/blob/f11fa760c6a78405ac9b2bcd6d938b05da2a51ab/packages/base/test/scroll-lock-browser.tsx#L71).
- **Interaction:** Open the contextual menu on its target (for example by right-click). Arrow keys navigate enabled items.
- **Use something else when:** Use [`DropdownMenu`](#dropdownmenu) for an always-discoverable menu button.

## ContextMenuCheckboxItem

- **Brief summary:** Independent on/off option.
- **Intentions and usage:** Inside `ContextMenu`, bind checked state rather than a command result. [Usage example](https://github.com/ReadyPlayerNaN/bezny/blob/f11fa760c6a78405ac9b2bcd6d938b05da2a51ab/packages/base/test/context-menu.test.tsx#L76).
- **Interaction:** Selecting toggles its checked state.
- **Use something else when:** Use [`DropdownMenu`](#dropdownmenu) for an always-discoverable menu button.

## ContextMenuContent

- **Brief summary:** Main action list.
- **Intentions and usage:** Inside `ContextMenu`, place items here, not in the trigger. [Usage example](https://github.com/ReadyPlayerNaN/bezny/blob/f11fa760c6a78405ac9b2bcd6d938b05da2a51ab/packages/base/test/scroll-lock-browser.tsx#L75).
- **Interaction:** Arrow keys navigate; Escape dismisses.
- **Use something else when:** Use [`DropdownMenu`](#dropdownmenu) for an always-discoverable menu button.

## ContextMenuGroup

- **Brief summary:** Logical cluster of actions.
- **Intentions and usage:** Inside `ContextMenu`, group related items inside content. Example: `<ContextMenuGroup><ContextMenuItem>Open</ContextMenuItem></ContextMenuGroup>`.
- **Interaction:** Non-interactive; does not add a focus stop.
- **Use something else when:** Use [`DropdownMenu`](#dropdownmenu) for an always-discoverable menu button.

## ContextMenuItem

- **Brief summary:** One command.
- **Intentions and usage:** Inside `ContextMenu`, supply the action via onSelect. [Usage example](https://github.com/ReadyPlayerNaN/bezny/blob/f11fa760c6a78405ac9b2bcd6d938b05da2a51ab/packages/base/test/scroll-lock-browser.tsx#L76).
- **Interaction:** Pointer or keyboard selection invokes the command.
- **Use something else when:** Use [`DropdownMenu`](#dropdownmenu) for an always-discoverable menu button.

## ContextMenuLabel

- **Brief summary:** Non-selectable caption.
- **Intentions and usage:** Inside `ContextMenu`, name a section of items. [Usage example](https://github.com/ReadyPlayerNaN/bezny/blob/f11fa760c6a78405ac9b2bcd6d938b05da2a51ab/packages/base/src/content/selectable-row.tsx#L235).
- **Interaction:** Non-interactive; does not add a focus stop.
- **Use something else when:** Use [`DropdownMenu`](#dropdownmenu) for an always-discoverable menu button.

## ContextMenuRadioGroup

- **Brief summary:** Exclusive choice set.
- **Intentions and usage:** Inside `ContextMenu`, group RadioItem children and bind the selected value. Example: `<ContextMenuRadioGroup value={order} onValueChange={setOrder}><ContextMenuRadioItem value="date">Date</ContextMenuRadioItem></ContextMenuRadioGroup>`.
- **Interaction:** Selecting one item changes the group value.
- **Use something else when:** Use [`DropdownMenu`](#dropdownmenu) for an always-discoverable menu button.

## ContextMenuRadioItem

- **Brief summary:** One exclusive option.
- **Intentions and usage:** Inside `ContextMenu`, give each item a value inside the radio group. Example: `<ContextMenuRadioItem value="date">Date</ContextMenuRadioItem>`.
- **Interaction:** Selection replaces the previous choice.
- **Use something else when:** Use [`DropdownMenu`](#dropdownmenu) for an always-discoverable menu button.

## ContextMenuSeparator

- **Brief summary:** Divider between action sets.
- **Intentions and usage:** Inside `ContextMenu`, place between distinct groups. [Usage example](https://github.com/ReadyPlayerNaN/bezny/blob/f11fa760c6a78405ac9b2bcd6d938b05da2a51ab/packages/base/test/scroll-lock-browser.tsx#L333).
- **Interaction:** Non-interactive; does not add a focus stop.
- **Use something else when:** Use [`DropdownMenu`](#dropdownmenu) for an always-discoverable menu button.

## ContextMenuSub

- **Brief summary:** Nested menu state.
- **Intentions and usage:** Inside `ContextMenu`, pair a submenu trigger with submenu content. [Usage example](https://github.com/ReadyPlayerNaN/bezny/blob/f11fa760c6a78405ac9b2bcd6d938b05da2a51ab/packages/base/test/scroll-lock-browser.tsx#L108).
- **Interaction:** Opening the child keeps the parent menu active.
- **Use something else when:** Use [`DropdownMenu`](#dropdownmenu) for an always-discoverable menu button.

## ContextMenuSubContent

- **Brief summary:** Nested action list.
- **Intentions and usage:** Inside `ContextMenu`, place the child items beside SubTrigger inside Sub. [Usage example](https://github.com/ReadyPlayerNaN/bezny/blob/f11fa760c6a78405ac9b2bcd6d938b05da2a51ab/packages/base/test/scroll-lock-browser.tsx#L110).
- **Interaction:** Arrow keys navigate the nested items.
- **Use something else when:** Use [`DropdownMenu`](#dropdownmenu) for an always-discoverable menu button.

## ContextMenuSubTrigger

- **Brief summary:** Entry leading to another menu.
- **Intentions and usage:** Inside `ContextMenu`, place inside Sub instead of wiring a command. [Usage example](https://github.com/ReadyPlayerNaN/bezny/blob/f11fa760c6a78405ac9b2bcd6d938b05da2a51ab/packages/base/test/scroll-lock-browser.tsx#L109).
- **Interaction:** Opens the child menu by pointer or directional key.
- **Use something else when:** Use [`DropdownMenu`](#dropdownmenu) for an always-discoverable menu button.

## ContextMenuTrigger

- **Brief summary:** Menu opener or target.
- **Intentions and usage:** Inside `ContextMenu`, attach to the element that owns the actions. [Usage example](https://github.com/ReadyPlayerNaN/bezny/blob/f11fa760c6a78405ac9b2bcd6d938b05da2a51ab/packages/base/test/scroll-lock-browser.tsx#L72).
- **Interaction:** Open the contextual menu on its target (for example by right-click).
- **Use something else when:** Use [`DropdownMenu`](#dropdownmenu) for an always-discoverable menu button.

## CopyButton

- **Brief summary:** Copies plain text and announces success or failure beside the button.
- **Intentions and usage:** Place `<CopyButton text={url}>Copy link</CopyButton>` next to selectable text. Clipboard access requires a secure context. Localize `copiedLabel` and `failedLabel`.
- **Interaction:** Click, Enter or Space requests a write. Empty values disable copying. Changing the text clears feedback. Override `--bezny-control-action-group-gap` and `--bezny-control-action-group-touch-height` on the action group to adjust spacing and coarse-pointer target height.
- **Use something else when:** Use `Button` for actions other than copying text.

## CronField

- **Brief summary:** React Hook Form cron schedule field.
- **Intentions and usage:** Provide name and label inside FormProvider, or pass control explicitly. [Usage example](https://github.com/ReadyPlayerNaN/bezny/blob/f11fa760c6a78405ac9b2bcd6d938b05da2a51ab/packages/base/test/cron-browser.tsx#L21).
- **Interaction:** Change the schedule in the builder or edit the expression. Edits feed form state and validation feedback.
- **Use something else when:** Use [`CronInput`](#croninput) outside RHF; use entity field metadata on a generated admin form.

## CronInput

- **Brief summary:** Unbound cron schedule control.
- **Intentions and usage:** Provide an accessible name and bind the value without a form provider. [Usage example](https://github.com/ReadyPlayerNaN/bezny/blob/f11fa760c6a78405ac9b2bcd6d938b05da2a51ab/packages/base/test/cron-input.test.tsx#L17).
- **Interaction:** Change the schedule in the builder or edit the expression.
- **Use something else when:** Use [`CronField`](#cronfield) for RHF binding, label and feedback.

## DateField

- **Brief summary:** React Hook Form calendar date field.
- **Intentions and usage:** Provide name and label inside FormProvider, or pass control explicitly. [Usage example](https://github.com/ReadyPlayerNaN/bezny/blob/f11fa760c6a78405ac9b2bcd6d938b05da2a51ab/packages/base/test/calendar-browser.tsx#L29).
- **Interaction:** Type or pick a day; the committed value is canonical. Edits feed form state and validation feedback.
- **Use something else when:** Use [`DateInput`](#dateinput) outside RHF; use entity field metadata on a generated admin form.

## DateRangeField

- **Brief summary:** React Hook Form field for an inclusive date range.
- **Intentions and usage:** Render `<DateRangeField name="window" label="Publication dates" control={control} />` or omit `control` under `FormProvider`. Initialize `window` to `{ from: "", through: "" }`. Each end accepts a `YYYY-MM-DD` date or an empty string. Set `rules.required` to require both ends.
- **Interaction:** Type dates, use the pickers or choose a preset. The field validates drafts, bounds and order before custom rules. On failed submission it associates feedback with both inputs and focuses the first invalid end.
- **Use something else when:** Use `DateRangeInput` for a controlled range without form registration.

## DateRangeInput

- **Brief summary:** Controlled pair of inclusive calendar dates with localized pickers and one-click presets.
- **Intentions and usage:** Render `<DateRangeInput value={range} onValueChange={setRange} today="2026-03-01" />` without a provider. Supply `from` and `through` as `YYYY-MM-DD` strings or empty strings for open ends. `today` defaults to the local date. Use `rangeLabels` for presets and `labels` for picker text.
- **Interaction:** Type or pick either endpoint. Crossing the other end clears it. Today, this week (Monday by default), next month and clear replace both endpoints together. Presets outside `min` or `max` are unavailable.
- **Use something else when:** Use `DateRangeField` for React Hook Form validation and `DateInput` for a single day.

## DateInput

- **Brief summary:** Unbound calendar date control.
- **Intentions and usage:** Provide an accessible name and bind the value without a form provider. [Usage example](https://github.com/ReadyPlayerNaN/bezny/blob/f11fa760c6a78405ac9b2bcd6d938b05da2a51ab/packages/base/test/calendar-input.test.tsx#L98).
- **Interaction:** Type or pick a day; the committed value is canonical.
- **Use something else when:** Use [`DateField`](#datefield) for RHF binding, label and feedback.

## Dialog

- **Brief summary:** Modal task.
- **Intentions and usage:** Compose a trigger, labelled content and close control. [Usage example](https://github.com/ReadyPlayerNaN/bezny/blob/f11fa760c6a78405ac9b2bcd6d938b05da2a51ab/packages/base/test/autocomplete-browser.tsx#L161).
- **Interaction:** Opening moves focus inside; Tab stays inside and Escape dismisses.
- **Use something else when:** Use [`AlertDialog`](#alertdialog) for a decision that must be explicitly confirmed.

## DialogClose

- **Brief summary:** Dismiss control.
- **Intentions and usage:** Inside `Dialog`, place a labelled close action in the content. [Usage example](https://github.com/ReadyPlayerNaN/bezny/blob/f11fa760c6a78405ac9b2bcd6d938b05da2a51ab/packages/base/test/scroll-lock-browser.tsx#L162).
- **Interaction:** Click, Enter or Space dismisses without being a submit handler.
- **Use something else when:** Use [`AlertDialog`](#alertdialog) for a decision that must be explicitly confirmed.

## DialogContent

- **Brief summary:** Surface containing the Dialog body.
- **Intentions and usage:** Inside `Dialog`, place the message or task here. [Usage example](https://github.com/ReadyPlayerNaN/bezny/blob/f11fa760c6a78405ac9b2bcd6d938b05da2a51ab/packages/base/test/autocomplete-browser.tsx#L165).
- **Interaction:** Opening moves focus inside; Tab stays inside and Escape dismisses.
- **Use something else when:** Use [`AlertDialog`](#alertdialog) for a decision that must be explicitly confirmed.

## DialogDescription

- **Brief summary:** Accessible description of the Dialog.
- **Intentions and usage:** Inside `Dialog`, explain the task inside the content. [Usage example](https://github.com/ReadyPlayerNaN/bezny/blob/f11fa760c6a78405ac9b2bcd6d938b05da2a51ab/packages/base/test/autocomplete-browser.tsx#L167).
- **Interaction:** Non-interactive; does not add a focus stop.
- **Use something else when:** Use [`AlertDialog`](#alertdialog) for a decision that must be explicitly confirmed.

## DialogTitle

- **Brief summary:** Accessible name of the Dialog.
- **Intentions and usage:** Inside `Dialog`, put a concise heading inside the content. [Usage example](https://github.com/ReadyPlayerNaN/bezny/blob/f11fa760c6a78405ac9b2bcd6d938b05da2a51ab/packages/base/test/autocomplete-browser.tsx#L166).
- **Interaction:** Non-interactive; does not add a focus stop.
- **Use something else when:** Use [`AlertDialog`](#alertdialog) for a decision that must be explicitly confirmed.

## DialogTrigger

- **Brief summary:** Control that reveals the Dialog content.
- **Intentions and usage:** Inside `Dialog`, wrap the opener, not the panel. [Usage example](https://github.com/ReadyPlayerNaN/bezny/blob/f11fa760c6a78405ac9b2bcd6d938b05da2a51ab/packages/base/test/autocomplete-browser.tsx#L162).
- **Interaction:** Opening moves focus inside; Tab stays inside and Escape dismisses.
- **Use something else when:** Use [`AlertDialog`](#alertdialog) for a decision that must be explicitly confirmed.

## DiffViewer

- **Brief summary:** Read-only comparison of labeled text fields. Highlights the changed span between a common prefix and suffix.
- **Intentions and usage:** Pass `<DiffViewer fields={[{id: 'title', label: 'Title', before: 'Draft', after: 'Final'}]} />`. Format domain values first. Use `null` for missing values and `''` for empty text. Override `--bezny-control-diff-viewer-highlight`, `-text` and `-gap` on the list for contrast and spacing.
- **Interaction:** No editing or merge actions. Equal fields are omitted. Before and after labels distinguish the versions without color.
- **Use something else when:** Use `JsonViewer` to explore a single structured value.

## Drawer

- **Brief summary:** Edge-mounted dialog.
- **Intentions and usage:** Put the task in labelled drawer content. [Usage example](https://github.com/ReadyPlayerNaN/bezny/blob/f11fa760c6a78405ac9b2bcd6d938b05da2a51ab/packages/base/test/drawer.test.tsx#L21).
- **Interaction:** Modal focus stays inside while open; dismiss to return to the opener.
- **Use something else when:** Use [`Dialog`](#dialog) for a centered task rather than an edge panel.

## DrawerClose

- **Brief summary:** Dismiss control.
- **Intentions and usage:** Inside `Drawer`, place a labelled close action in the content. [Usage example](https://github.com/ReadyPlayerNaN/bezny/blob/f11fa760c6a78405ac9b2bcd6d938b05da2a51ab/packages/base/test/drawer.test.tsx#L27).
- **Interaction:** Click, Enter or Space dismisses without being a submit handler.
- **Use something else when:** Use [`Dialog`](#dialog) for a centered task rather than an edge panel.

## DrawerContent

- **Brief summary:** Surface containing the Drawer body.
- **Intentions and usage:** Inside `Drawer`, place the message or task here. [Usage example](https://github.com/ReadyPlayerNaN/bezny/blob/f11fa760c6a78405ac9b2bcd6d938b05da2a51ab/packages/base/test/drawer.test.tsx#L23).
- **Interaction:** Modal focus stays inside while open; dismiss to return to the opener.
- **Use something else when:** Use [`Dialog`](#dialog) for a centered task rather than an edge panel.

## DrawerDescription

- **Brief summary:** Accessible description of the Drawer.
- **Intentions and usage:** Inside `Drawer`, explain the task inside the content. [Usage example](https://github.com/ReadyPlayerNaN/bezny/blob/f11fa760c6a78405ac9b2bcd6d938b05da2a51ab/packages/base/test/drawer.test.tsx#L25).
- **Interaction:** Non-interactive; does not add a focus stop.
- **Use something else when:** Use [`Dialog`](#dialog) for a centered task rather than an edge panel.

## DrawerTitle

- **Brief summary:** Accessible name of the Drawer.
- **Intentions and usage:** Inside `Drawer`, put a concise heading inside the content. [Usage example](https://github.com/ReadyPlayerNaN/bezny/blob/f11fa760c6a78405ac9b2bcd6d938b05da2a51ab/packages/base/test/drawer.test.tsx#L24).
- **Interaction:** Non-interactive; does not add a focus stop.
- **Use something else when:** Use [`Dialog`](#dialog) for a centered task rather than an edge panel.

## DrawerTrigger

- **Brief summary:** Control that reveals the Drawer content.
- **Intentions and usage:** Inside `Drawer`, wrap the opener, not the panel. [Usage example](https://github.com/ReadyPlayerNaN/bezny/blob/f11fa760c6a78405ac9b2bcd6d938b05da2a51ab/packages/base/test/drawer.test.tsx#L22).
- **Interaction:** Modal focus stays inside while open; dismiss to return to the opener.
- **Use something else when:** Use [`Dialog`](#dialog) for a centered task rather than an edge panel.

## DropdownMenu

- **Brief summary:** Menu of actions on a target.
- **Intentions and usage:** Click or keyboard-activate the menu button. [Usage example](https://github.com/ReadyPlayerNaN/bezny/blob/f11fa760c6a78405ac9b2bcd6d938b05da2a51ab/packages/admin/test/explicit-action-targets-browser.tsx#L96).
- **Interaction:** Click or keyboard-activate the menu button. Arrow keys navigate enabled items.
- **Use something else when:** Use [`ContextMenu`](#contextmenu) for actions on a targeted surface.

## DropdownMenuCheckboxItem

- **Brief summary:** Independent on/off option.
- **Intentions and usage:** Inside `DropdownMenu`, bind checked state rather than a command result. [Usage example](https://github.com/ReadyPlayerNaN/bezny/blob/f11fa760c6a78405ac9b2bcd6d938b05da2a51ab/packages/base/test/dropdown-menu.test.tsx#L34).
- **Interaction:** Selecting toggles its checked state.
- **Use something else when:** Use [`ContextMenu`](#contextmenu) for actions on a targeted surface.

## DropdownMenuContent

- **Brief summary:** Main action list.
- **Intentions and usage:** Inside `DropdownMenu`, place items here, not in the trigger. [Usage example](https://github.com/ReadyPlayerNaN/bezny/blob/f11fa760c6a78405ac9b2bcd6d938b05da2a51ab/packages/admin/test/explicit-action-targets-browser.tsx#L100).
- **Interaction:** Arrow keys navigate; Escape dismisses.
- **Use something else when:** Use [`ContextMenu`](#contextmenu) for actions on a targeted surface.

## DropdownMenuGroup

- **Brief summary:** Logical cluster of actions.
- **Intentions and usage:** Inside `DropdownMenu`, group related items inside content. [Usage example](https://github.com/ReadyPlayerNaN/bezny/blob/f11fa760c6a78405ac9b2bcd6d938b05da2a51ab/packages/base/test/dropdown-menu.test.tsx#L73).
- **Interaction:** Non-interactive; does not add a focus stop.
- **Use something else when:** Use [`ContextMenu`](#contextmenu) for actions on a targeted surface.

## DropdownMenuItem

- **Brief summary:** One command.
- **Intentions and usage:** Inside `DropdownMenu`, supply the action via onSelect. [Usage example](https://github.com/ReadyPlayerNaN/bezny/blob/f11fa760c6a78405ac9b2bcd6d938b05da2a51ab/packages/admin/test/explicit-action-targets-browser.tsx#L101).
- **Interaction:** Pointer or keyboard selection invokes the command.
- **Use something else when:** Use [`ContextMenu`](#contextmenu) for actions on a targeted surface.

## DropdownMenuItemIndicator

- **Brief summary:** Checked-state marker.
- **Intentions and usage:** `DropdownMenuCheckboxItem` and `DropdownMenuRadioItem` render their own marker by default. When using `asChild` to supply custom item markup, place the indicator inside that child instead. [Usage example](https://github.com/ReadyPlayerNaN/bezny/blob/f11fa760c6a78405ac9b2bcd6d938b05da2a51ab/packages/base/test/dropdown-menu.test.tsx#L199).
- **Interaction:** Reflects selection; it is not a separate control.
- **Use something else when:** Use [`ContextMenu`](#contextmenu) for actions on a targeted surface.

## DropdownMenuLabel

- **Brief summary:** Non-selectable caption.
- **Intentions and usage:** Inside `DropdownMenu`, name a section of items. [Usage example](https://github.com/ReadyPlayerNaN/bezny/blob/f11fa760c6a78405ac9b2bcd6d938b05da2a51ab/packages/base/test/dropdown-menu.test.tsx#L72).
- **Interaction:** Non-interactive; does not add a focus stop.
- **Use something else when:** Use [`ContextMenu`](#contextmenu) for actions on a targeted surface.

## DropdownMenuRadioGroup

- **Brief summary:** Exclusive choice set.
- **Intentions and usage:** Inside `DropdownMenu`, group RadioItem children and bind the selected value. [Usage example](https://github.com/ReadyPlayerNaN/bezny/blob/f11fa760c6a78405ac9b2bcd6d938b05da2a51ab/packages/base/test/dropdown-menu.test.tsx#L41).
- **Interaction:** Selecting one item changes the group value.
- **Use something else when:** Use [`ContextMenu`](#contextmenu) for actions on a targeted surface.

## DropdownMenuRadioItem

- **Brief summary:** One exclusive option.
- **Intentions and usage:** Inside `DropdownMenu`, give each item a value inside the radio group. [Usage example](https://github.com/ReadyPlayerNaN/bezny/blob/f11fa760c6a78405ac9b2bcd6d938b05da2a51ab/packages/base/test/dropdown-menu.test.tsx#L42).
- **Interaction:** Selection replaces the previous choice.
- **Use something else when:** Use [`ContextMenu`](#contextmenu) for actions on a targeted surface.

## DropdownMenuSeparator

- **Brief summary:** Divider between action sets.
- **Intentions and usage:** Inside `DropdownMenu`, place between distinct groups. [Usage example](https://github.com/ReadyPlayerNaN/bezny/blob/f11fa760c6a78405ac9b2bcd6d938b05da2a51ab/packages/base/test/scroll-lock-browser.tsx#L254).
- **Interaction:** Non-interactive; does not add a focus stop.
- **Use something else when:** Use [`ContextMenu`](#contextmenu) for actions on a targeted surface.

## DropdownMenuSub

- **Brief summary:** Nested menu state.
- **Intentions and usage:** Inside `DropdownMenu`, pair a submenu trigger with submenu content. [Usage example](https://github.com/ReadyPlayerNaN/bezny/blob/f11fa760c6a78405ac9b2bcd6d938b05da2a51ab/packages/base/test/scroll-lock-browser.tsx#L263).
- **Interaction:** Opening the child keeps the parent menu active.
- **Use something else when:** Use [`ContextMenu`](#contextmenu) for actions on a targeted surface.

## DropdownMenuSubContent

- **Brief summary:** Nested action list.
- **Intentions and usage:** Inside `DropdownMenu`, place the child items beside SubTrigger inside Sub. [Usage example](https://github.com/ReadyPlayerNaN/bezny/blob/f11fa760c6a78405ac9b2bcd6d938b05da2a51ab/packages/base/test/scroll-lock-browser.tsx#L265).
- **Interaction:** Arrow keys navigate the nested items.
- **Use something else when:** Use [`ContextMenu`](#contextmenu) for actions on a targeted surface.

## DropdownMenuSubTrigger

- **Brief summary:** Entry leading to another menu.
- **Intentions and usage:** Inside `DropdownMenu`, place inside Sub instead of wiring a command. [Usage example](https://github.com/ReadyPlayerNaN/bezny/blob/f11fa760c6a78405ac9b2bcd6d938b05da2a51ab/packages/base/test/scroll-lock-browser.tsx#L264).
- **Interaction:** Opens the child menu by pointer or directional key.
- **Use something else when:** Use [`ContextMenu`](#contextmenu) for actions on a targeted surface.

## DropdownMenuTrigger

- **Brief summary:** Menu opener or target.
- **Intentions and usage:** Inside `DropdownMenu`, attach to the element that owns the actions. [Usage example](https://github.com/ReadyPlayerNaN/bezny/blob/f11fa760c6a78405ac9b2bcd6d938b05da2a51ab/packages/admin/test/explicit-action-targets-browser.tsx#L97).
- **Interaction:** Click or keyboard-activate the menu button.
- **Use something else when:** Use [`ContextMenu`](#contextmenu) for actions on a targeted surface.

## EmailField

- **Brief summary:** React Hook Form email address field.
- **Intentions and usage:** Provide name and label inside FormProvider, or pass control explicitly. [Usage example](https://github.com/ReadyPlayerNaN/bezny/blob/f11fa760c6a78405ac9b2bcd6d938b05da2a51ab/packages/base/test/fields.test.tsx#L60).
- **Interaction:** Typing edits the address; native email semantics apply. Edits feed form state and validation feedback.
- **Use something else when:** Use [`TextInput`](#textinput) outside RHF; use entity field metadata on a generated admin form.

## EmptyState

- **Brief summary:** Named panel for a successfully loaded but empty collection.
- **Intentions and usage:** Render `<EmptyState title="No drafts" actions={createButton}>Start a story.</EmptyState>` in place of the collection. No data provider is needed.
- **Interaction:** Static by default. Supplied actions stay keyboard accessible after the explanation.
- **Use something else when:** Use `LoadingSkeleton` while the first result is still pending.

## EntityCard

- **Brief summary:** Card presentation of a linked record.
- **Intentions and usage:** Supply title and titleHref. [Usage example](https://github.com/ReadyPlayerNaN/bezny/blob/f11fa760c6a78405ac9b2bcd6d938b05da2a51ab/packages/base/test/entity-row.test.tsx#L285).
- **Interaction:** The title navigates to the record.
- **Use something else when:** Use [`EntityRowList`](#entityrowlist) for selectable collections.

## EntityRow

- **Brief summary:** Standalone record with row affordances.
- **Intentions and usage:** Pass id, title and optional links/actions. [Usage example](https://github.com/ReadyPlayerNaN/bezny/blob/f11fa760c6a78405ac9b2bcd6d938b05da2a51ab/packages/base/test/entity-row.test.tsx#L34).
- **Interaction:** Supports selection and context actions when configured.
- **Use something else when:** Use [`EntityRowList`](#entityrowlist) for shared selection across records.

## EntityRowList

- **Brief summary:** Record browser with shared selection.
- **Intentions and usage:** Pass rows with unique ids and action keys. [Usage example](https://github.com/ReadyPlayerNaN/bezny/blob/f11fa760c6a78405ac9b2bcd6d938b05da2a51ab/packages/base/test/entity-row.test.tsx#L87).
- **Interaction:** Select rows and invoke applicable actions; title links navigate. A successful built-in action deselects only its target rows. With controlled selection, it requests removal from the host’s latest selection, not the selection from when it started. Rows selected separately while the action is pending stay selected; a rejected action does not change selection.
- **Use something else when:** Use [`Table`](#table) to compare aligned metrics.

## EntityRowListSkeleton

- **Brief summary:** Placeholder for a loading collection.
- **Intentions and usage:** Use in place of the unavailable record list. [Usage example](https://github.com/ReadyPlayerNaN/bezny/blob/f11fa760c6a78405ac9b2bcd6d938b05da2a51ab/packages/base/test/skeleton.test.tsx#L59).
- **Interaction:** Non-interactive loading presentation.
- **Use something else when:** Use [`EntityRowList`](#entityrowlist) for loaded records.

## EntityRowSkeleton

- **Brief summary:** Placeholder for one record row.
- **Intentions and usage:** Render while row data is unavailable. [Usage example](https://github.com/ReadyPlayerNaN/bezny/blob/f11fa760c6a78405ac9b2bcd6d938b05da2a51ab/packages/base/test/skeleton.test.tsx#L96).
- **Interaction:** No selection or actions.
- **Use something else when:** Use [`EntityRow`](#entityrow) once data exists.

## EntityRowTitle

- **Brief summary:** Record title, optionally linked.
- **Intentions and usage:** Supply href for a navigable title. [Usage example](https://github.com/ReadyPlayerNaN/bezny/blob/f11fa760c6a78405ac9b2bcd6d938b05da2a51ab/packages/base/src/content/entity-card.tsx#L20).
- **Interaction:** Without href the title does not navigate.
- **Use something else when:** Use [`CardTitle`](#cardtitle) for a general card heading.

## ExplicitLoadIndicator

- **Brief summary:** Visible status for an explicit load.
- **Intentions and usage:** Supply a label while the request runs. [Usage example](https://github.com/ReadyPlayerNaN/bezny/blob/f11fa760c6a78405ac9b2bcd6d938b05da2a51ab/packages/admin/src/admin-default-pages.tsx#L337).
- **Interaction:** Announces activity; not a cancel button.
- **Use something else when:** Use [`BackgroundActivityIndicator`](#backgroundactivityindicator) for passive checks.

## FieldFeedback

- **Brief summary:** Field help or validation message.
- **Intentions and usage:** Associate the message with the input using its description id. [Usage example](https://github.com/ReadyPlayerNaN/bezny/blob/f11fa760c6a78405ac9b2bcd6d938b05da2a51ab/packages/base/test/file-dropzone.test.tsx#L52).
- **Interaction:** Read alongside the field; not an editable control.
- **Use something else when:** Use [`FieldLabel`](#fieldlabel) for the field name.

## FieldLabel

- **Brief summary:** Visible field label.
- **Intentions and usage:** Associate with the control's id. [Usage example](https://github.com/ReadyPlayerNaN/bezny/blob/f11fa760c6a78405ac9b2bcd6d938b05da2a51ab/packages/base/test/inputs.test.tsx#L63).
- **Interaction:** Native label activation targets its labelled control.
- **Use something else when:** Use [`FieldFeedback`](#fieldfeedback) for error or help text.

## FileDropzone

- **Brief summary:** Single file chooser.
- **Intentions and usage:** Control the selected File or null. [Usage example](https://github.com/ReadyPlayerNaN/bezny/blob/f11fa760c6a78405ac9b2bcd6d938b05da2a51ab/packages/base/test/file-dropzone-browser.tsx#L14).
- **Interaction:** Choose via the native picker, drop a file, or clear the selection.
- **Use something else when:** Use [`TextInput`](#textinput) for a URL instead of a local file.

## FilterBadge

- **Brief summary:** Filter trigger chip.
- **Intentions and usage:** Use as the visible control for a filter. [Usage example](https://github.com/ReadyPlayerNaN/bezny/blob/f11fa760c6a78405ac9b2bcd6d938b05da2a51ab/packages/base/test/filters.test.tsx#L66).
- **Interaction:** Button activation invokes its handler.
- **Use something else when:** Use [`Badge`](#badge) for read-only status.

## Filters

- **Brief summary:** Container for available and active filters.
- **Intentions and usage:** Supply filter descriptors with render callbacks. [Usage example](https://github.com/ReadyPlayerNaN/bezny/blob/f11fa760c6a78405ac9b2bcd6d938b05da2a51ab/packages/base/test/filters-browser.tsx#L15).
- **Interaction:** Opening an available filter exposes its editor.
- **Use something else when:** Use [`TagFilter`](#tagfilter) for one multi-tag predicate.

## Heading

- **Brief summary:** Context-aware document heading.
- **Intentions and usage:** Use within Section for nested levels. [Usage example](https://github.com/ReadyPlayerNaN/bezny/blob/f11fa760c6a78405ac9b2bcd6d938b05da2a51ab/packages/admin/test/building-blocks.test.tsx#L40).
- **Interaction:** Non-interactive heading.
- **Use something else when:** Use [`CardTitle`](#cardtitle) inside a card for card typography.

## HeadingLevelProvider

- **Brief summary:** Explicit heading-level context.
- **Intentions and usage:** Wrap a subtree needing a level override. [Usage example](https://github.com/ReadyPlayerNaN/bezny/blob/f11fa760c6a78405ac9b2bcd6d938b05da2a51ab/packages/base/test/heading.test.tsx#L41).
- **Interaction:** Changes descendant heading semantics; no UI control.
- **Use something else when:** Use [`Section`](#section) when also creating a semantic section.

## Icon

- **Brief summary:** Lucide glyph wrapper.
- **Intentions and usage:** Pass the icon and name it when it conveys meaning. [Usage example](https://github.com/ReadyPlayerNaN/bezny/blob/f11fa760c6a78405ac9b2bcd6d938b05da2a51ab/packages/base/test/tooltip-browser.tsx#L31).
- **Interaction:** Not a button.
- **Use something else when:** Use [`IconButton`](#iconbutton) for a clickable glyph.

## IconButton

- **Brief summary:** Button represented by an icon.
- **Intentions and usage:** Give the action an accessible name. [Usage example](https://github.com/ReadyPlayerNaN/bezny/blob/f11fa760c6a78405ac9b2bcd6d938b05da2a51ab/packages/base/test/scroll-lock-browser.tsx#L358).
- **Interaction:** Native button activation by keyboard or pointer.
- **Use something else when:** Use [`Button`](#button) when a visible text label fits.

## InlineAlert

- **Brief summary:** Persistent, labeled feedback with optional actions outside the live region.
- **Intentions and usage:** Render `<InlineAlert tone="critical" label="Error" actions={retryButton}>Save failed.</InlineAlert>` beside the affected content. No provider is needed.
- **Interaction:** Critical errors use an alert; informational, warning and success updates use a polite status. Only supplied actions take focus.
- **Use something else when:** Use `Toast` for transient app-wide notifications.

## JsonViewer

- **Brief summary:** Inspector for structured values.
- **Intentions and usage:** Supply value rather than preformatted markup. [Usage example](https://github.com/ReadyPlayerNaN/bezny/blob/f11fa760c6a78405ac9b2bcd6d938b05da2a51ab/packages/base/test/json-viewer-browser.tsx#L33).
- **Interaction:** Expand nested nodes or switch to raw representation.
- **Use something else when:** Use [`Markdown`](#markdown) for authored narrative content.

## LoadingSkeleton

- **Brief summary:** Loading placeholder group.
- **Intentions and usage:** Compose skeleton shapes under one loading label. [Usage example](https://github.com/ReadyPlayerNaN/bezny/blob/f11fa760c6a78405ac9b2bcd6d938b05da2a51ab/packages/base/test/skeleton.test.tsx#L36).
- **Interaction:** Signals pending content without accepting input.
- **Use something else when:** Use [`BackgroundActivityIndicator`](#backgroundactivityindicator) if existing content remains visible.

## LoginScreen

- **Brief summary:** Credential form with optional social sign-in.
- **Intentions and usage:** Supply onLogin and let the host handle authentication. [Usage example](https://github.com/ReadyPlayerNaN/bezny/blob/f11fa760c6a78405ac9b2bcd6d938b05da2a51ab/packages/base/test/login-screen.test.tsx#L23).
- **Interaction:** Submission waits for the callback; rejection shows an error and allows retry.
- **Use something else when:** Use [`TextField`](#textfield) and [`Submit`](#submit) for a non-authentication form.

## Main

- **Brief summary:** Main landmark.
- **Intentions and usage:** Wrap the page's primary content once. [Usage example](https://github.com/ReadyPlayerNaN/bezny/blob/f11fa760c6a78405ac9b2bcd6d938b05da2a51ab/packages/base/test/heading.test.tsx#L59).
- **Interaction:** Non-interactive; does not increment heading depth.
- **Use something else when:** Use [`Section`](#section) for nested content groups.

## MarkdownField

- **Brief summary:** React Hook Form field for writing Markdown with a label, help and validation feedback.
- **Intentions and usage:** Render `<MarkdownField name="body" label="Notes" rules={{ required: "Enter notes" }} />` under `FormProvider`, or pass `control` from `useForm`.
- **Interaction:** Typing and formatting update the form’s source string. Preview leaves the value intact. Validation errors describe the textarea, which receives focus on failed submission.
- **Use something else when:** Use `MarkdownEditor` for editing outside React Hook Form.

## MarkdownEditor

- **Brief summary:** Plain Markdown source with selection formatting and an optional rendered preview.
- **Intentions and usage:** Render `<MarkdownEditor aria-label="Body" name="body" value={body} onValueChange={setBody} />` or provide `defaultValue`. No form provider is required. Translate the controls with `labels`.
- **Interaction:** Select text and activate Bold, Italic or Code to add or remove delimiters and restore focus. Preview leaves the source editable and available for submission.
- **Use something else when:** Use `MarkdownField` for React Hook Form or `Markdown` for read-only rendering.

## Markdown

- **Brief summary:** Renderer for markdown text.
- **Intentions and usage:** Pass the source as content. [Usage example](https://github.com/ReadyPlayerNaN/bezny/blob/f11fa760c6a78405ac9b2bcd6d938b05da2a51ab/packages/base/test/markdown.test.tsx#L12).
- **Interaction:** Read-only rendering, not a markdown editor.
- **Use something else when:** Use [`Prose`](#prose) for existing React nodes.

## ModeFilter

- **Brief summary:** Option-based filter with configurable selection mode.
- **Intentions and usage:** Supply options and bind selection. [Usage example](https://github.com/ReadyPlayerNaN/bezny/blob/f11fa760c6a78405ac9b2bcd6d938b05da2a51ab/packages/base/test/filters-browser.tsx#L42).
- **Interaction:** Selecting options updates the predicate.
- **Use something else when:** Use [`ValueFilter`](#valuefilter) for free-form values.

## MonthField

- **Brief summary:** React Hook Form calendar month field.
- **Intentions and usage:** Provide name and label inside FormProvider, or pass control explicitly. [Usage example](https://github.com/ReadyPlayerNaN/bezny/blob/f11fa760c6a78405ac9b2bcd6d938b05da2a51ab/packages/base/test/calendar-browser.tsx#L43).
- **Interaction:** Type or choose a month; the committed value is canonical. Edits feed form state and validation feedback.
- **Use something else when:** Use [`MonthInput`](#monthinput) outside RHF; use entity field metadata on a generated admin form.

## MonthInput

- **Brief summary:** Unbound calendar month control.
- **Intentions and usage:** Provide an accessible name and bind the value without a form provider. [Usage example](https://github.com/ReadyPlayerNaN/bezny/blob/f11fa760c6a78405ac9b2bcd6d938b05da2a51ab/packages/base/test/calendar-input.test.tsx#L336).
- **Interaction:** Type or choose a month; the committed value is canonical.
- **Use something else when:** Use [`MonthField`](#monthfield) for RHF binding, label and feedback.

## MultiBlockCard

- **Brief summary:** Card with divided content blocks.
- **Intentions and usage:** Pass each block as a direct child. [Usage example](https://github.com/ReadyPlayerNaN/bezny/blob/f11fa760c6a78405ac9b2bcd6d938b05da2a51ab/packages/base/test/card.test.tsx#L42).
- **Interaction:** Layout only; each child receives its own padded body.
- **Use something else when:** Use [`Card`](#card) for a single body.

## MultiItemPicker

- **Brief summary:** Searchable multiple-value picker.
- **Intentions and usage:** Provide selected items and host-supplied query results. [Usage example](https://github.com/ReadyPlayerNaN/bezny/blob/f11fa760c6a78405ac9b2bcd6d938b05da2a51ab/packages/base/test/autocomplete-browser.tsx#L133).
- **Interaction:** Add suggestions and remove selected items independently.
- **Use something else when:** Use [`AutocompleteInput`](#autocompleteinput) for one selection.

## PasswordInput

- **Brief summary:** Masked text input with a separate visibility switch.
- **Intentions and usage:** Use `<PasswordInput aria-label="Access key" visibilityLabel="Show key" autoComplete="new-password" />` without a form provider. Use an external label, not a wrapping label.
- **Interaction:** Type or paste, then use Space on the switch to reveal or mask the same input without changing its value.
- **Use something else when:** Use `TextInput` with `type="password"` when revealing is not appropriate.

## PasswordField

- **Brief summary:** Password input with React Hook Form binding and field feedback.
- **Intentions and usage:** Inside `FormProvider`, use `<PasswordField name="secret" label="Token" visibilityLabel="Show token" />` or pass `control` explicitly.
- **Interaction:** The visibility switch does not submit the form. Validation focuses the text input.
- **Use something else when:** Use `PasswordInput` outside React Hook Form.

## Popover

- **Brief summary:** Panel anchored to a control.
- **Intentions and usage:** Compose a trigger and content at the point of use. [Usage example](https://github.com/ReadyPlayerNaN/bezny/blob/f11fa760c6a78405ac9b2bcd6d938b05da2a51ab/packages/base/test/scroll-lock-browser.tsx#L277).
- **Interaction:** Click or keyboard activation opens it; Escape dismisses.
- **Use something else when:** Use [`Tooltip`](#tooltip) for a passive hint; [`Dialog`](#dialog) for a modal task.

## PopoverAnchor

- **Brief summary:** Positioning reference.
- **Intentions and usage:** Inside `Popover`, anchor content to an element other than the opener. [Usage example](https://github.com/ReadyPlayerNaN/bezny/blob/f11fa760c6a78405ac9b2bcd6d938b05da2a51ab/packages/base/test/popover.test.tsx#L103).
- **Interaction:** Non-interactive; does not add a focus stop.
- **Use something else when:** Use [`Tooltip`](#tooltip) for a passive hint; [`Dialog`](#dialog) for a modal task.

## PopoverArrow

- **Brief summary:** Visual pointer.
- **Intentions and usage:** Inside `Popover`, place inside PopoverContent to indicate its anchor. [Usage example](https://github.com/ReadyPlayerNaN/bezny/blob/f11fa760c6a78405ac9b2bcd6d938b05da2a51ab/packages/base/test/scroll-lock-browser.tsx#L289).
- **Interaction:** Non-interactive; does not add a focus stop.
- **Use something else when:** Use [`Tooltip`](#tooltip) for a passive hint; [`Dialog`](#dialog) for a modal task.

## PopoverClose

- **Brief summary:** Dismiss control.
- **Intentions and usage:** Inside `Popover`, place a labelled close action in the content. [Usage example](https://github.com/ReadyPlayerNaN/bezny/blob/f11fa760c6a78405ac9b2bcd6d938b05da2a51ab/packages/base/test/popover.test.tsx#L32).
- **Interaction:** Click, Enter or Space dismisses without being a submit handler.
- **Use something else when:** Use [`Tooltip`](#tooltip) for a passive hint; [`Dialog`](#dialog) for a modal task.

## PopoverContent

- **Brief summary:** Surface containing the Popover body.
- **Intentions and usage:** Inside `Popover`, place the message or task here. [Usage example](https://github.com/ReadyPlayerNaN/bezny/blob/f11fa760c6a78405ac9b2bcd6d938b05da2a51ab/packages/base/test/scroll-lock-browser.tsx#L279).
- **Interaction:** Click or keyboard activation opens it; Escape dismisses.
- **Use something else when:** Use [`Tooltip`](#tooltip) for a passive hint; [`Dialog`](#dialog) for a modal task.

## PopoverTrigger

- **Brief summary:** Control that reveals the Popover content.
- **Intentions and usage:** Inside `Popover`, wrap the opener, not the panel. [Usage example](https://github.com/ReadyPlayerNaN/bezny/blob/f11fa760c6a78405ac9b2bcd6d938b05da2a51ab/packages/base/test/scroll-lock-browser.tsx#L278).
- **Interaction:** Click or keyboard activation opens it; Escape dismisses.
- **Use something else when:** Use [`Tooltip`](#tooltip) for a passive hint; [`Dialog`](#dialog) for a modal task.

## Prose

- **Brief summary:** Typography for authored content.
- **Intentions and usage:** Wrap trusted React content or plain text. [Usage example](https://github.com/ReadyPlayerNaN/bezny/blob/f11fa760c6a78405ac9b2bcd6d938b05da2a51ab/packages/base/test/prose.test.tsx#L13).
- **Interaction:** Adds no editing; embedded links remain interactive.
- **Use something else when:** Use [`Markdown`](#markdown) for markdown source text.

## RadioField

- **Brief summary:** React Hook Form exclusive option set field.
- **Intentions and usage:** Provide name and label inside FormProvider, or pass control explicitly. [Usage example](https://github.com/ReadyPlayerNaN/bezny/blob/f11fa760c6a78405ac9b2bcd6d938b05da2a51ab/packages/base/test/fields.test.tsx#L70).
- **Interaction:** Arrow keys move between radio options. Edits feed form state and validation feedback.
- **Use something else when:** Use [`RadioGroupInput`](#radiogroupinput) outside RHF; use entity field metadata on a generated admin form.

## RadioGroupInput

- **Brief summary:** Unbound exclusive option set control.
- **Intentions and usage:** Group RadioInput children with distinct values and name the group. [Usage example](https://github.com/ReadyPlayerNaN/bezny/blob/f11fa760c6a78405ac9b2bcd6d938b05da2a51ab/packages/base/test/scroll-lock-browser.tsx#L129).
- **Interaction:** Arrow keys move between radio options.
- **Use something else when:** Use [`RadioField`](#radiofield) for RHF binding, label and feedback.

## RadioInput

- **Brief summary:** One radio option.
- **Intentions and usage:** Give it a value inside RadioGroupInput. [Usage example](https://github.com/ReadyPlayerNaN/bezny/blob/f11fa760c6a78405ac9b2bcd6d938b05da2a51ab/packages/base/test/scroll-lock-browser.tsx#L134).
- **Interaction:** Arrow keys move among exclusive choices.
- **Use something else when:** Use [`CheckboxInput`](#checkboxinput) for independent choices.

## Section

- **Brief summary:** Document section and heading boundary.
- **Intentions and usage:** Nest under Main around related content. [Usage example](https://github.com/ReadyPlayerNaN/bezny/blob/f11fa760c6a78405ac9b2bcd6d938b05da2a51ab/packages/base/test/heading.test.tsx#L61).
- **Interaction:** Raises the inherited Heading level; not focusable by default.
- **Use something else when:** Use [`HeadingLevelProvider`](#headinglevelprovider) to change depth without a section.

## Select

- **Brief summary:** Single-choice picker.
- **Intentions and usage:** Compose a trigger/value and content/items. [Usage example](https://github.com/ReadyPlayerNaN/bezny/blob/f11fa760c6a78405ac9b2bcd6d938b05da2a51ab/packages/base/test/scroll-lock-browser.tsx#L294).
- **Interaction:** Search the desktop list; coarse non-hover pointers get a native picker by default.
- **Use something else when:** Use [`AutocompleteInput`](#autocompleteinput) for host-controlled remote suggestions.

## SelectContent

- **Brief summary:** Picker option surface.
- **Intentions and usage:** Put SelectItem or SelectGroup children here. [Usage example](https://github.com/ReadyPlayerNaN/bezny/blob/f11fa760c6a78405ac9b2bcd6d938b05da2a51ab/packages/base/test/scroll-lock-browser.tsx#L302).
- **Interaction:** Presents options for keyboard or pointer selection.
- **Use something else when:** Use [`PopoverContent`](#popovercontent) for arbitrary interactive content.

## SelectGroup

- **Brief summary:** Related select options.
- **Intentions and usage:** Nest a SelectLabel and options inside SelectContent. [Usage example](https://github.com/ReadyPlayerNaN/bezny/blob/f11fa760c6a78405ac9b2bcd6d938b05da2a51ab/packages/base/test/scroll-lock-browser.tsx#L342).
- **Interaction:** Grouping adds no focus stop.
- **Use something else when:** Use [`ToggleGroup`](#togglegroup) for visible pressable choices.

## SelectItem

- **Brief summary:** One selectable value.
- **Intentions and usage:** Give each option a unique value inside SelectContent. [Usage example](https://github.com/ReadyPlayerNaN/bezny/blob/f11fa760c6a78405ac9b2bcd6d938b05da2a51ab/packages/base/test/scroll-lock-browser.tsx#L305).
- **Interaction:** Choosing it commits the value.
- **Use something else when:** Use [`DropdownMenuItem`](#dropdownmenuitem) to execute a command instead.

## SelectLabel

- **Brief summary:** Caption for a group of options.
- **Intentions and usage:** Name a SelectGroup, not the form control. [Usage example](https://github.com/ReadyPlayerNaN/bezny/blob/f11fa760c6a78405ac9b2bcd6d938b05da2a51ab/packages/base/test/scroll-lock-browser.tsx#L343).
- **Interaction:** Not selectable.
- **Use something else when:** Use [`FieldLabel`](#fieldlabel) to name the control.

## SelectSeparator

- **Brief summary:** Divider between options.
- **Intentions and usage:** Place between sets in SelectContent. [Usage example](https://github.com/ReadyPlayerNaN/bezny/blob/f11fa760c6a78405ac9b2bcd6d938b05da2a51ab/packages/base/test/scroll-lock-browser.tsx#L346).
- **Interaction:** Cannot be selected.
- **Use something else when:** Use [`SelectLabel`](#selectlabel) when the distinction needs a name.

## SelectTrigger

- **Brief summary:** Opener for the select list.
- **Intentions and usage:** Put SelectValue inside the trigger under Select. [Usage example](https://github.com/ReadyPlayerNaN/bezny/blob/f11fa760c6a78405ac9b2bcd6d938b05da2a51ab/packages/base/test/scroll-lock-browser.tsx#L299).
- **Interaction:** Activation opens the picker.
- **Use something else when:** Use [`SelectItem`](#selectitem) for the selectable option itself.

## SelectValue

- **Brief summary:** Current selection or placeholder.
- **Intentions and usage:** Place inside SelectTrigger. [Usage example](https://github.com/ReadyPlayerNaN/bezny/blob/f11fa760c6a78405ac9b2bcd6d938b05da2a51ab/packages/base/test/scroll-lock-browser.tsx#L300).
- **Interaction:** Updates with selection; no separate focus stop.
- **Use something else when:** Use [`SelectLabel`](#selectlabel) for an option-group caption.

## SelectableRow

- **Brief summary:** Selection and menu behavior for custom row contents.
- **Intentions and usage:** Supply selected state, selection callback, accessible label and menu items. [Usage example](https://github.com/ReadyPlayerNaN/bezny/blob/f11fa760c6a78405ac9b2bcd6d938b05da2a51ab/packages/base/test/scroll-lock-browser.tsx#L195).
- **Interaction:** Checkbox activation changes selection; context menu exposes row actions.
- **Use something else when:** Use [`EntityRow`](#entityrow) for standard record content.

## Shell

- **Brief summary:** Responsive application frame.
- **Intentions and usage:** Supply header, navigation and route children. [Usage example](https://github.com/ReadyPlayerNaN/bezny/blob/f11fa760c6a78405ac9b2bcd6d938b05da2a51ab/packages/admin/test/entity-navigation-browser.tsx#L26).
- **Interaction:** Persistent wide sidebar becomes toggleable on smaller viewports.
- **Use something else when:** Use [`AdminApplicationShell`](https://github.com/ReadyPlayerNaN/bezny/blob/master/packages/admin/COMPONENT-REFERENCE.md#adminapplicationshell) for registered admin routes.

## Skeleton

- **Brief summary:** Decorative placeholder shape.
- **Intentions and usage:** Use as one piece of a loading layout. [Usage example](https://github.com/ReadyPlayerNaN/bezny/blob/f11fa760c6a78405ac9b2bcd6d938b05da2a51ab/packages/base/test/skeleton.test.tsx#L19).
- **Interaction:** Non-interactive; not a progress control.
- **Use something else when:** Use [`LoadingSkeleton`](#loadingskeleton) to label a whole loading region.

## Submit

- **Brief summary:** Form submit button.
- **Intentions and usage:** Place inside the form to submit. [Usage example](https://github.com/ReadyPlayerNaN/bezny/blob/f11fa760c6a78405ac9b2bcd6d938b05da2a51ab/packages/base/test/button.test.tsx#L101).
- **Interaction:** Activation requests native form submission.
- **Use something else when:** Use [`Button`](#button) for a non-submit action.

## Table

- **Brief summary:** Semantic comparison table.
- **Intentions and usage:** Compose rows and cells; supply your own data operations. [Usage example](https://github.com/ReadyPlayerNaN/bezny/blob/f11fa760c6a78405ac9b2bcd6d938b05da2a51ab/packages/base/test/table.test.tsx#L23).
- **Interaction:** Non-interactive table structure; sorting and selection are not built in.
- **Use something else when:** Use [`EntityRowList`](#entityrowlist) for record browsing and selection rather than comparison.

## TableBody

- **Brief summary:** Data row group.
- **Intentions and usage:** Place record rows after TableHead. [Usage example](https://github.com/ReadyPlayerNaN/bezny/blob/f11fa760c6a78405ac9b2bcd6d938b05da2a51ab/packages/base/test/table.test.tsx#L37).
- **Interaction:** Non-interactive table structure; sorting and selection are not built in.
- **Use something else when:** Use [`EntityRowList`](#entityrowlist) for record browsing and selection rather than comparison.

## TableCaption

- **Brief summary:** Accessible table caption.
- **Intentions and usage:** Place directly inside Table to explain the comparison. [Usage example](https://github.com/ReadyPlayerNaN/bezny/blob/f11fa760c6a78405ac9b2bcd6d938b05da2a51ab/packages/base/test/table.test.tsx#L24).
- **Interaction:** Non-interactive table structure; sorting and selection are not built in.
- **Use something else when:** Use [`EntityRowList`](#entityrowlist) for record browsing and selection rather than comparison.

## TableCell

- **Brief summary:** One data value.
- **Intentions and usage:** Place inside TableRow under its associated header. [Usage example](https://github.com/ReadyPlayerNaN/bezny/blob/f11fa760c6a78405ac9b2bcd6d938b05da2a51ab/packages/base/test/table.test.tsx#L39).
- **Interaction:** Non-interactive table structure; sorting and selection are not built in.
- **Use something else when:** Use [`TableHeaderCell`](#tableheadercell) when the value labels other cells.

## TableFoot

- **Brief summary:** Footer row group.
- **Intentions and usage:** Place summary rows after TableBody. [Usage example](https://github.com/ReadyPlayerNaN/bezny/blob/f11fa760c6a78405ac9b2bcd6d938b05da2a51ab/packages/base/test/table.test.tsx#L66).
- **Interaction:** Non-interactive table structure; sorting and selection are not built in.
- **Use something else when:** Use [`EntityRowList`](#entityrowlist) for record browsing and selection rather than comparison.

## TableHead

- **Brief summary:** Header row group.
- **Intentions and usage:** Place heading rows before TableBody. [Usage example](https://github.com/ReadyPlayerNaN/bezny/blob/f11fa760c6a78405ac9b2bcd6d938b05da2a51ab/packages/base/test/table.test.tsx#L25).
- **Interaction:** Non-interactive table structure; sorting and selection are not built in.
- **Use something else when:** Use [`EntityRowList`](#entityrowlist) for record browsing and selection rather than comparison.

## TableHeaderCell

- **Brief summary:** Row or column heading.
- **Intentions and usage:** Place inside TableRow and set the appropriate scope. [Usage example](https://github.com/ReadyPlayerNaN/bezny/blob/f11fa760c6a78405ac9b2bcd6d938b05da2a51ab/packages/base/test/table.test.tsx#L27).
- **Interaction:** Non-interactive table structure; sorting and selection are not built in.
- **Use something else when:** Use [`TableCell`](#tablecell) for ordinary values.

## TableRow

- **Brief summary:** One tabular row.
- **Intentions and usage:** Group cells inside TableHead, TableBody or TableFoot. [Usage example](https://github.com/ReadyPlayerNaN/bezny/blob/f11fa760c6a78405ac9b2bcd6d938b05da2a51ab/packages/base/test/table.test.tsx#L26).
- **Interaction:** Non-interactive table structure; sorting and selection are not built in.
- **Use something else when:** Use [`EntityRowList`](#entityrowlist) for record browsing and selection rather than comparison.

## TableScrollArea

- **Brief summary:** Labelled table viewport.
- **Intentions and usage:** Wrap a wide Table and provide a label. [Usage example](https://github.com/ReadyPlayerNaN/bezny/blob/f11fa760c6a78405ac9b2bcd6d938b05da2a51ab/packages/base/test/table.test.tsx#L143).
- **Interaction:** Allows local scrolling for overflowing columns.
- **Use something else when:** Use [`EntityRowList`](#entityrowlist) for record browsing and selection rather than comparison.

## TableSkeletonRow

- **Brief summary:** Placeholder tabular row.
- **Intentions and usage:** Place inside TableBody and supply the column count. [Usage example](https://github.com/ReadyPlayerNaN/bezny/blob/f11fa760c6a78405ac9b2bcd6d938b05da2a51ab/packages/base/test/table.test.tsx#L164).
- **Interaction:** Non-interactive table structure; sorting and selection are not built in.
- **Use something else when:** Use [`EntityRowSkeleton`](#entityrowskeleton) outside tabular markup.

## Tabs

- **Brief summary:** Switchable panels.
- **Intentions and usage:** Match each trigger value to a content value. [Usage example](https://github.com/ReadyPlayerNaN/bezny/blob/f11fa760c6a78405ac9b2bcd6d938b05da2a51ab/packages/base/test/tabs-browser.tsx#L18).
- **Interaction:** Selection shows one panel; inactive panels unmount by default.
- **Use something else when:** Use [`Accordion`](#accordion) when sections may be independently expanded.

## TabsContent

- **Brief summary:** Body of a tab.
- **Intentions and usage:** Match its value to a TabsTrigger under Tabs. [Usage example](https://github.com/ReadyPlayerNaN/bezny/blob/f11fa760c6a78405ac9b2bcd6d938b05da2a51ab/packages/base/test/tabs-browser.tsx#L36).
- **Interaction:** Appears when selected; forceMount preserves mounted state.
- **Use something else when:** Use [`AccordionContent`](#accordioncontent) for a disclosure.

## TabsList

- **Brief summary:** Tab strip.
- **Intentions and usage:** Group TabsTrigger children inside Tabs. [Usage example](https://github.com/ReadyPlayerNaN/bezny/blob/f11fa760c6a78405ac9b2bcd6d938b05da2a51ab/packages/base/test/tabs-browser.tsx#L24).
- **Interaction:** Arrow keys move among triggers.
- **Use something else when:** Use [`Breadcrumbs`](#breadcrumbs) for page ancestry.

## TabsTrigger

- **Brief summary:** Selector for one panel.
- **Intentions and usage:** Give it the matching panel value inside TabsList. [Usage example](https://github.com/ReadyPlayerNaN/bezny/blob/f11fa760c6a78405ac9b2bcd6d938b05da2a51ab/packages/base/test/tabs-browser.tsx#L25).
- **Interaction:** Pointer or keyboard selects the associated view.
- **Use something else when:** Use [`ToggleGroupItem`](#togglegroupitem) for an option without a panel.

## TagFilter

- **Brief summary:** Multi-tag predicate.
- **Intentions and usage:** Provide available tags and bind selected values. [Usage example](https://github.com/ReadyPlayerNaN/bezny/blob/f11fa760c6a78405ac9b2bcd6d938b05da2a51ab/packages/base/test/filters-browser.tsx#L23).
- **Interaction:** Choose or remove tags to update the filter.
- **Use something else when:** Use [`MultiItemPicker`](#multiitempicker) for editing record values rather than filtering a list.

## TextField

- **Brief summary:** React Hook Form single-line text field.
- **Intentions and usage:** Provide name and label inside FormProvider, or pass control explicitly. [Usage example](https://github.com/ReadyPlayerNaN/bezny/blob/f11fa760c6a78405ac9b2bcd6d938b05da2a51ab/packages/base/test/accordion-browser.tsx#L41).
- **Interaction:** Typing changes the text. Edits feed form state and validation feedback.
- **Use something else when:** Use [`TextInput`](#textinput) outside RHF; use entity field metadata on a generated admin form.

### Native value input appearance

For the eight inputs below, override `--bezny-structural-input-touch-height` at the theme boundary for coarse pointers. `--bezny-structural-input-range-accent` sets the Radix slider fill and thumb border and `--bezny-structural-input-swatch-border` sets the color swatch outline. For individual controls use the corresponding `--bezny-control-input-*` aliases on the input. The browser owns native picker dialogs and number steppers. Set `aria-invalid` and associate an error message with `aria-describedby` to communicate validation errors.

## WeekInput

Choose an ISO week: `<WeekInput aria-label="Reporting week" defaultValue="2026-W34" />`. The browser provides a week picker where supported and a text input otherwise. No provider is required. Use `DateInput` when a specific day matters.

## NumberInput

Enter a numeric quantity: `<NumberInput aria-label="Copies" min={1} step={1} />`. Type or step through values; read `event.currentTarget.valueAsNumber` for a number (`NaN` when empty). No provider is required. Use `TextInput` for numeric identifiers with significant leading zeros.

## RangeInput

Adjust a bounded value: `<RangeInput aria-label="Volume" min={0} max={10} step={1} />`. Drag the thumb or use arrow keys, Home and End. Pass numeric `value` and `onValueChange` for controlled use; `onValueCommit` reports completed edits. The ref focuses the thumb. Use `aria-label` or `aria-labelledby`, not a native label. No provider is required. Use `NumberInput` for precise typed values or when an empty value is meaningful.

## ColorInput

Choose a color: `<ColorInput aria-label="Accent color" defaultValue="#336699" />`. Activate the control to open the platform color picker. No provider is required. Use `TextInput` when users need to enter arbitrary CSS color expressions.

## TimeInput

Choose a wall-clock time with the platform picker: `<TimeInput aria-label="Opening time" defaultValue="09:30" />`. Read the native string from `event.currentTarget.value`; no provider is required. Use `DateTimeInput` when the date matters too.

## DateTimeInput

Enter a local date and time: `<DateTimeInput aria-label="Starts at" defaultValue="2026-08-15T09:30" />`. The native picker edits a local string without an offset or UTC conversion. No provider is required. Use `DateInput` for a date without a time.

## DurationInput

Enter a duration in one field: `<DurationInput aria-label="Running time" name="duration" clockFormat="m:ss" maxUnit="minute" minUnit="second" />`. Type `1:23` or `1m 23s` for `PT1M23S`. With `clockFormat="h:mm"`, `1:23` means `PT1H23M`. The default is `h:mm` unless `maxUnit` is `minute`. Three parts always mean hours, minutes and seconds. Use English unit names or `y`, `mo`, `w`, `d`, `h`, `m`, `s`. You can also type or paste ISO 8601 durations such as `PT1M23S` or `P2DT4H` within the configured unit limits. On blur the input displays full English unit names.

`maxUnit` and `minUnit` bound the accepted units inclusively, from `year` through `month`, `week`, `day`, `hour`, `minute`, `second` by default. Weeks stand alone; only seconds allow fractions. Out-of-range units and malformed drafts block submission. `value`, `defaultValue`, `onValueChange` and form submission use ISO 8601 strings or an empty string when cleared. No provider is required. Use `TimeInput` for a clock time rather than an interval.

## TimezoneInput

Select an IANA zone with Bezny’s searchable desktop Select or the native touch picker. Use `onValueChange` for the zone string; the ref targets a desktop button or touch select. Example: `<TimezoneInput aria-label="Venue timezone" defaultValue="Europe/Prague" />`. No provider is required. Options default to UTC and the runtime’s supported zones; pass `timezones` to restrict the list. Use `TextInput` for a free-form timezone description.

## TextInput

- **Brief summary:** Unbound single-line text control.
- **Intentions and usage:** Provide an accessible name and bind the value without a form provider. [Usage example](https://github.com/ReadyPlayerNaN/bezny/blob/f11fa760c6a78405ac9b2bcd6d938b05da2a51ab/packages/base/test/tabs-browser.tsx#L37).
- **Interaction:** Typing changes the text.
- **Use something else when:** Use [`TextField`](#textfield) for RHF binding, label and feedback.

## TextareaField

- **Brief summary:** React Hook Form multi-line text field.
- **Intentions and usage:** Provide name and label inside FormProvider, or pass control explicitly. [Usage example](https://github.com/ReadyPlayerNaN/bezny/blob/f11fa760c6a78405ac9b2bcd6d938b05da2a51ab/packages/base/test/fields.test.tsx#L75).
- **Interaction:** Enter inserts a newline. Edits feed form state and validation feedback.
- **Use something else when:** Use [`TextareaInput`](#textareainput) outside RHF; use entity field metadata on a generated admin form.

## TextareaInput

- **Brief summary:** Unbound multi-line text control.
- **Intentions and usage:** Provide an accessible name and bind the value without a form provider. [Usage example](https://github.com/ReadyPlayerNaN/bezny/blob/f11fa760c6a78405ac9b2bcd6d938b05da2a51ab/packages/base/test/inputs.test.tsx#L54).
- **Interaction:** Enter inserts a newline.
- **Use something else when:** Use [`TextareaField`](#textareafield) for RHF binding, label and feedback.

## Toast

- **Brief summary:** Transient notification.
- **Intentions and usage:** Render under ToastProvider with a ToastViewport. [Usage example](https://github.com/ReadyPlayerNaN/bezny/blob/f11fa760c6a78405ac9b2bcd6d938b05da2a51ab/packages/base/test/toast.test.tsx#L33).
- **Interaction:** May time out or be dismissed.
- **Use something else when:** Use [`AlertDialog`](#alertdialog) when a decision cannot time out.

## ToastAction

- **Brief summary:** Optional notification action.
- **Intentions and usage:** Place in Toast with accessible alternative text. [Usage example](https://github.com/ReadyPlayerNaN/bezny/blob/f11fa760c6a78405ac9b2bcd6d938b05da2a51ab/packages/base/test/toast.test.tsx#L76).
- **Interaction:** Activate before dismissal to run the optional action.
- **Use something else when:** Use [`AlertDialog`](#alertdialog) for mandatory decisions.

## ToastClose

- **Brief summary:** Notification dismiss button.
- **Intentions and usage:** Place inside the Toast to dismiss. [Usage example](https://github.com/ReadyPlayerNaN/bezny/blob/f11fa760c6a78405ac9b2bcd6d938b05da2a51ab/packages/base/test/toast.test.tsx#L36).
- **Interaction:** Activation closes the message.
- **Use something else when:** Use [`ToastAction`](#toastaction) to perform a domain operation.

## ToastDescription

- **Brief summary:** Notification detail.
- **Intentions and usage:** Explain the event inside Toast. [Usage example](https://github.com/ReadyPlayerNaN/bezny/blob/f11fa760c6a78405ac9b2bcd6d938b05da2a51ab/packages/base/test/toast.test.tsx#L35).
- **Interaction:** Text only.
- **Use something else when:** Use [`ToastAction`](#toastaction) for a response.

## ToastProvider

- **Brief summary:** Notification context.
- **Intentions and usage:** Wrap toasts and their viewport. [Usage example](https://github.com/ReadyPlayerNaN/bezny/blob/f11fa760c6a78405ac9b2bcd6d938b05da2a51ab/packages/base/test/toast.test.tsx#L32).
- **Interaction:** Coordinates notifications; not itself focusable.
- **Use something else when:** For a status that must remain visible beside a record, use an inline [`Badge`](#badge) instead of a transient notification.

## ToastTitle

- **Brief summary:** Notification heading.
- **Intentions and usage:** Place inside Toast. [Usage example](https://github.com/ReadyPlayerNaN/bezny/blob/f11fa760c6a78405ac9b2bcd6d938b05da2a51ab/packages/base/test/toast.test.tsx#L34).
- **Interaction:** Text only.
- **Use something else when:** Use [`ToastDescription`](#toastdescription) for supporting detail.

## ToastViewport

- **Brief summary:** Destination for visible notifications.
- **Intentions and usage:** Mount within ToastProvider. [Usage example](https://github.com/ReadyPlayerNaN/bezny/blob/f11fa760c6a78405ac9b2bcd6d938b05da2a51ab/packages/base/test/toast.test.tsx#L38).
- **Interaction:** Provides keyboard access to the notification area.
- **Use something else when:** Use [`Toast`](#toast) for message content.

## ToggleField

- **Brief summary:** React Hook Form pressed-state toggle field.
- **Intentions and usage:** Provide name and label inside FormProvider, or pass control explicitly. [Usage example](https://github.com/ReadyPlayerNaN/bezny/blob/f11fa760c6a78405ac9b2bcd6d938b05da2a51ab/packages/base/test/toggle.test.tsx#L33).
- **Interaction:** Activation changes its pressed state. Edits feed form state and validation feedback.
- **Use something else when:** Use [`ToggleInput`](#toggleinput) outside RHF; use entity field metadata on a generated admin form.

## ToggleGroup

- **Brief summary:** Set of pressable options.
- **Intentions and usage:** Set single or multiple selection and supply ToggleGroupItem children. [Usage example](https://github.com/ReadyPlayerNaN/bezny/blob/f11fa760c6a78405ac9b2bcd6d938b05da2a51ab/packages/base/test/toggle-group.test.tsx#L15).
- **Interaction:** Activate an item to change its pressed state; arrow keys move among items.
- **Use something else when:** Use [`Tabs`](#tabs) to switch content panels.

## ToggleGroupItem

- **Brief summary:** One pressable option.
- **Intentions and usage:** Give it a value inside ToggleGroup. [Usage example](https://github.com/ReadyPlayerNaN/bezny/blob/f11fa760c6a78405ac9b2bcd6d938b05da2a51ab/packages/base/test/toggle-group.test.tsx#L20).
- **Interaction:** Click or keyboard activation changes group selection.
- **Use something else when:** Use [`Button`](#button) for a one-shot action.

## ToggleInput

- **Brief summary:** Unbound pressed-state toggle control.
- **Intentions and usage:** Provide an accessible name and bind the value without a form provider. [Usage example](https://github.com/ReadyPlayerNaN/bezny/blob/f11fa760c6a78405ac9b2bcd6d938b05da2a51ab/packages/base/test/toggle.test.tsx#L72).
- **Interaction:** Activation changes its pressed state.
- **Use something else when:** Use [`ToggleField`](#togglefield) for RHF binding, label and feedback.

## Tooltip

- **Brief summary:** Short contextual hint.
- **Intentions and usage:** Wrap the trigger and content in Tooltip under TooltipProvider. [Usage example](https://github.com/ReadyPlayerNaN/bezny/blob/f11fa760c6a78405ac9b2bcd6d938b05da2a51ab/packages/base/test/tooltip-browser.tsx#L25).
- **Interaction:** Hover or focus reveals the hint; Escape hides it.
- **Use something else when:** Use [`Popover`](#popover) when the content needs clickable controls.

## TooltipContent

- **Brief summary:** Surface containing the Tooltip body.
- **Intentions and usage:** Inside `Tooltip`, place the message or task here. [Usage example](https://github.com/ReadyPlayerNaN/bezny/blob/f11fa760c6a78405ac9b2bcd6d938b05da2a51ab/packages/base/test/tooltip-browser.tsx#L27).
- **Interaction:** Hover or focus reveals the hint; Escape hides it.
- **Use something else when:** Use [`Popover`](#popover) when the content needs clickable controls.

## TooltipProvider

- **Brief summary:** Shared timing for hints.
- **Intentions and usage:** Wrap the region containing Tooltip instances. [Usage example](https://github.com/ReadyPlayerNaN/bezny/blob/f11fa760c6a78405ac9b2bcd6d938b05da2a51ab/packages/base/test/tooltip-browser.tsx#L24).
- **Interaction:** Controls timing across hints; no visible trigger.
- **Use something else when:** For instructions needed to complete a field, use visible [`FieldFeedback`](#fieldfeedback) help text instead of making users hover or focus to discover it.

## TooltipTrigger

- **Brief summary:** Control that reveals the Tooltip content.
- **Intentions and usage:** Inside `Tooltip`, wrap the opener, not the panel. [Usage example](https://github.com/ReadyPlayerNaN/bezny/blob/f11fa760c6a78405ac9b2bcd6d938b05da2a51ab/packages/base/test/tooltip-browser.tsx#L26).
- **Interaction:** Hover or focus reveals the hint; Escape hides it.
- **Use something else when:** Use [`Popover`](#popover) when the content needs clickable controls.

## ValueFilter

- **Brief summary:** Scalar text or datetime filter.
- **Intentions and usage:** Bind value and onChange; give the filter a label. [Usage example](https://github.com/ReadyPlayerNaN/bezny/blob/f11fa760c6a78405ac9b2bcd6d938b05da2a51ab/packages/base/test/filters.test.tsx#L47).
- **Interaction:** Edit the draft, apply it or clear the predicate.
- **Use something else when:** Use [`ChoiceFilter`](#choicefilter) for predefined values.
