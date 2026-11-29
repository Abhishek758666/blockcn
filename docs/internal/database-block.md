# Database block

Design for D4. This is a proposal for review. Nothing in this file is implemented.

A database is one block: a list of rows that share a property schema, shown through a view. The first cut is a table of text, number, select, and checkbox cells, with one sort, one filter, collaborative editing, and HTML, CSV, and Markdown export. Board, calendar, and the other property types are specified so the node shape does not have to change later.

## Recommendation

Store rows as ProseMirror nodes inside the database block, in the same Yjs XML fragment as the rest of the document.

A side `Y.Map`, the way comments store threads, keeps rows out of `getJSON()`, autosave, local version snapshots, and ProseMirror undo. Comments can live there because they are annotations and export may drop them. Database rows are the document. Every save path would have to learn a second store, and a local editor (no collaboration extension, ProseMirror history) would not undo a cell edit unless a second history were built.

Cell-level merging still works with rows in the fragment. Yjs already merges different child nodes, and it merges concurrent typing in one `Y.XmlText`. A whole-row JSON attribute would not: two people editing two cells of the same row would overwrite each other. So text is child content, and a number, select, or checkbox is an attribute on its cell, where last-write-wins is the right result for one value.

Gallery already stores a list in one node attribute. That is a bad fit here. The attribute is one string in the XML element, so any cell edit replaces the whole database.

## Node shape

```text
database          group block, isolating, content databaseRow*
  databaseRow     attrs.rowId
    databaseCell  attrs.propertyId, content inline*   (text)
    databaseCell  attrs.propertyId, value             (number)
    databaseCell  attrs.propertyId, optionId          (select)
    databaseCell  attrs.propertyId, checked           (checkbox)
```

`databaseRow*` allows an empty database. Inserting one creates a single empty row so there is a cell to type in. Deleting the last row leaves the database in place.

The database node holds the schema and the view, not the cell values:

```ts
interface PropertyDef {
  id: string;
  name: string;
  type: "text" | "number" | "select" | "checkbox" | "multiSelect" | "date" | "person" | "url";
  /** select and multiSelect. Absent for the other types. */
  options?: { id: string; label: string }[];
}

interface DatabaseAttrs {
  properties: PropertyDef[];
  /** First cut renders "table" only. The other two are stored and ignored. */
  view: "table" | "board" | "calendar";
  sort: { propertyId: string; direction: "asc" | "desc" } | null;
  filter: { propertyId: string; op: FilterOp; value: string } | null;
}
```

`rowId` and property `id` are uuid strings. They are not `editor.blocks` ids. The database is one top-level block in that API. Rows stay children of it and are not addressed by `editor.blocks`.

A cell's `propertyId` points at `properties`. The cell node for a text property has `content: "inline*"`. A number, select, or checkbox cell is an atom with one attribute (`value: number | null`, `optionId: string | null`, `checked: boolean`). Marks, including a comment, are allowed in a text cell because it is normal inline content. Bold in a cell is the text, not a database feature.

Property order is the order of `properties`. The first cut does not reorder columns.

## Property types

| Type | Stored on the cell | First cut | Display |
| --- | --- | --- | --- |
| text | inline content | yes | the text |
| number | `value` | yes | the number, or empty |
| select | `optionId` | yes | the option label |
| checkbox | `checked` | yes | a checkbox |
| multiSelect | `optionIds: string[]` | no | labels, comma-separated |
| date | `iso` as `YYYY-MM-DD` | no | that date, no time and no timezone |
| person | `userId`, plus the last `label` | no | the label |
| url | `href` | no | the link, if `safeUrl` accepts it |

Select options live on the property, not copied onto the cell. Deleting an option leaves the cell's `optionId` in place and the cell shows the missing-option string, the same idea as a page link whose page is gone.

Person uses the mentions add-on's `fetchMentions`. There is no second people directory. The last label is stored on the cell so a render still shows a name when the search returns nothing.

URL uses the existing `safeUrl` check. A rejected value is kept and shown as invalid. It is not turned into a link.

Multi-select is one attribute, so two people adding different options to the same cell is last-write-wins on the whole list. That is accepted for the later cut. It is not a reason to move the database into a `Y.Array`.

Changing a property's type clears the cells of that property in the same transaction. Text becomes the plain string of the old value where that is meaningful (number, select label, `true`/`false`, the date, the url, the person label) and the new cell is then a text cell. The other direction parses what it can and otherwise leaves the new cell empty. This conversion is specified now so the attribute names stay stable. It is not in the first cut. The first cut can add, rename, and delete a property. It does not change a property's type.

## Views

`view` picks the node view. All three read the same rows.

**Table** (first cut). One column per property, one row per `databaseRow`, in `properties` order. The header is the property name and a control to rename or delete it. A button adds a property, and a button adds a row. The row is inserted after the row that contains the selection, or at the end when the selection is the database itself.

**Board** (later). Groups rows by one select property, named on the view config (`groupBy: propertyId`). A row with a missing or empty option sits in an empty group. Moving a card writes that cell's `optionId`. It does not reorder the document except to append the row at the end of the group in stored order when the option changes.

**Calendar** (later). Places a row on `iso` of one date property (`datePropertyId`). A row with no date is listed beside the month, not on a day. Dragging a card writes that `iso`.

View config that is not in the first cut can be added beside `sort` and `filter` without a new node. `view: "board"` and `view: "calendar"` stored by a future version still open as a table in the first cut, with the rows intact.

## Sort and filter

Sort and filter are view config on the database node. They do not move `databaseRow` nodes. Export, undo of a cell, and collaboration all see the stored order. Two people changing the sort is last-write-wins on that attribute, which is one value. The shared view is what the next person should open.

First cut, one sort and one filter:

| Property | Filter ops | Sort |
| --- | --- | --- |
| text | contains (case-insensitive) | `localeCompare` |
| number | eq, gt, lt | numeric, empty last |
| select | is | option label, empty last |
| checkbox | is (`"true"` or `"false"` in `value`) | checked first when ascending |

A filter that names a deleted property is dropped. A sort that names one is cleared. Both happen in the repair pass below.

An unsorted table may reorder a row with Move up and Move down. That is a document move and one undo step. Those buttons are hidden while a sort is set, so a manual order and a sort are not both applied.

Adding a second sort or a second filter is a later change to the same attrs (`sorts[]`, `filters[]`). The first cut keeps a single object so the UI stays one control each.

## Collaboration

The block syncs because it is in the collaboration fragment. There is no database entry on the `Y.Doc` beyond that.

- Two cells: different nodes, both edits remain.
- One text cell, two people typing: `Y.XmlText` merges.
- One checkbox, select, or number, two people: last write on that attribute wins.
- Delete row while someone edits a cell in it: the row node is gone, and the cell edit goes with it.
- Two people add a property at once: both property ids remain. Each client's transaction adds a cell only for the property it added, so a row can lack the other cell until repair.

Repair follows the column-layout rule. The leader is the lowest Yjs `clientID` among awareness states that are editable and not locked (`isLayoutRepairLeader`). A client with no collaboration extension repairs locally. Repair does three things and nothing else:

- Insert an empty cell for any property a row does not have.
- Delete a cell whose `propertyId` is no longer on the database.
- Clear a sort or filter that points at a missing property.

Repair is one transaction. It does not reorder rows or rewrite cell values.

A read-only or locked editor does not edit cells, add rows, or change the view. The same `isEditorLocked` check as the rest of the editor.

Suggestion mode: typing in a text cell is ordinary text, so an insert or delete mark applies when suggesting mode is on. Adding or deleting a row, and changing a number, select, or checkbox, applies immediately. That matches table structure, which is also not turned into a suggestion. Confirm this before implementation. The alternative is to refuse structural edits while suggesting, which is safer and smaller.

## Undo

Each of these is one transaction, and one undo restores it:

- Commit a number, select, or checkbox.
- Add a row, delete a row, move a row.
- Add a property, rename it, delete it (deleting it removes its cells in that same step).
- Change the sort or the filter.

Typing in a text cell uses the normal input history, including the 500ms group delay. A checkbox toggle is its own step even when it follows typing in the same moment (`closeHistory` before the attribute change).

Sort and filter undo restores the previous view config and does not move rows.

## Export

Export writes the stored rows, in stored order, including rows the filter hides. The view is how you look at the database. The file is the data. Confirm this. The other choice is to export the visible rows in the sorted order.

| Format | Shape |
| --- | --- |
| HTML | `<table>` with a header row of property names. Text is escaped. A checkbox is `true` or `false`. A select is its label, or empty when the option is missing. |
| CSV | The same columns and rows, quotes per RFC 4180. |
| Markdown | A GFM table. A pipe or a newline in a cell is escaped. |
| Word | A `docx` table from the serializer's `docx` function, which imports `docx` inside the function so it stays off the first load. |

The first cut implements HTML, CSV, and Markdown. The `docx` function is part of the same serializer so the Word menu picks it up, and it is in the first cut as well: the export-menu path already calls `docx` when present. It is one function, not a new pipeline.

Import of CSV or HTML tables back into a database is out of scope. Pasting a database's own HTML can parse back through `parseHTML` on the nodes, which the schema needs so copy and paste inside the editor round-trips. Paste from an external table stays a normal table, not a database.

## First cut

In:

- A `database` registry item, depending on editor-shell, not part of the default preset and not in the starter document.
- Slash item Database, in the advanced category.
- Table view. Text, number, select, and checkbox.
- Add, rename, and delete a property. Add and delete a row. Move a row when no sort is set.
- One sort and one filter, as above.
- Repair of missing and extra cells.
- Undo, as above.
- HTML, CSV, Markdown, and Word export of every row in stored order.
- Read-only and locked respected.
- Strings in `editor/src/editor-core/i18n/messages.ts`, read with `useMessages()`.
- Logical CSS. The first property sits at the inline start.
- Header controls in one toolbar: roving tabindex, focus-visible rings, and an axe check.
- Keyboard: arrows move between cells, Tab and Shift-Tab move and do not insert a row, Escape selects the database block. A text cell is one line. Enter does not split it and does not add a row.

Out, and not started until this doc is accepted:

- Board and calendar.
- Multi-select, date, person, url, and changing a property's type.
- More than one sort or filter. Column reorder. Hiding a column.
- Relations, rollups, formulas, and opening a row as its own page.
- A `Y.Map` body, virtualization, and more than 200 rows. The first cut refuses the 201st row with a message. The cap is there so a database cannot land in the keystroke document by accident and so the node view stays a plain list of inputs.
- Turning structural edits into suggestions.
- CSV import.

Files, when implementation starts, under `editor/src/components/editor/database/`: the schema, the React node view, sort and filter, repair, and the serializer. Each stays under 500 lines. The node view is React, so the item depends on editor-shell. The schema module does not import React.

Tests to write with the implementation: a text cell and a checkbox survive `getJSON()`; sort and filter change which rows are visible and do not change `getJSON()` order; one undo restores a checkbox and a deleted row; two `Y.Doc`s typing in different cells converge, and two edits to the same checkbox leave one value; repair inserts a cell for a property the other client added; HTML and CSV contain every row, including one the filter hides; a locked editor does not toggle the checkbox. One Playwright test inserts a database from the slash menu, types in the text cell, and toggles the checkbox. The database stays out of the starter document so the visual baselines do not move.

## Review

Implementation waits on a yes to these choices:

1. Rows are nodes in the document fragment, not a `Y.Map`.
2. Text is inline content. Number, select, and checkbox are cell attributes.
3. Sort and filter do not reorder stored rows. Export includes hidden rows, in stored order.
4. The first cut is the table and the four types above, capped at 200 rows.
5. Structural edits apply immediately while suggesting. Text inside a cell follows suggestion mode.
