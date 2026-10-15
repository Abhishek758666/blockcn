# Screen reader script

Manual pass for the editor demo. The automated tests cover live-region text, menu names, the toggle's expanded state, to-do checkbox names, and upload progress. This script is what a person checks with a real screen reader. It has not been run on a device in this repo.

Run the demo from `editor/` with `pnpm dev`, then open it in the browser named for each reader.

| Reader | Browser |
| --- | --- |
| NVDA | Firefox |
| VoiceOver | Safari |
| TalkBack | Chrome |

For each reader, start from an empty document and speak the focused control after every step. Stop if the reader is silent, reads the wrong control, or loses the caret.

## Typing

1. Move focus into the editor. It should be named Editor.
2. Type a short sentence. Each character, or the word, should be heard. The caret stays in the sentence.
3. Press Backspace. The deleted character should be heard.

## Slash menu

1. On an empty line, type `/`.
2. The menu should be named Blocks, and the highlighted option (Paragraph, or the first match) should be spoken.
3. Press Down Arrow. The next option should be spoken.
4. Press Escape. Focus returns to the editor and the menu is gone.

## Formatting toolbar

1. Type `Hello`, then Shift+Home to select it.
2. Press Alt+F10. Focus moves to the toolbar named Formatting. The first control (Ask AI) is spoken.
3. Press Right Arrow. The next control (Bold) is spoken.
4. Press Enter on Italic. The selection is spoken as italic, or the toolbar state changes, and the word Hello is italic.
5. Press Escape. Focus returns to the editor with Hello still selected.

## Side menu

1. Put the caret in a paragraph.
2. Move to the control named Open block menu / drag to reorder and press Enter.
3. The menu should be named Block menu. Move up, Move down, and Delete are spoken as you arrow through them.
4. Press Escape. The menu closes and focus returns to the editor.

## Block move

1. Type two paragraphs, Alpha and Beta. Leave the caret in Alpha.
2. Open the block menu and choose Move down.
3. The reader should say Block moved up or Block moved down, matching the direction. Alpha is now below Beta.
4. Press the move shortcut (Mod+Shift+Arrow) the other way. The opposite announcement is spoken.

## Columns

1. Type `/columns` and press Enter so the caret is in a column.
2. The column layout should be described as a group, not as an empty page.
3. Type in the first column, then move to the second and type there. Each column's text is reachable.
4. Focus the control named Resize column. Left and Right Arrow change the width, and the reader is not stuck on the handle.

## Tables

1. Insert a table from the slash menu.
2. Arrow between cells. The reader should say the cell's text and that it is inside a table.
3. Press Alt+F10 or otherwise reach the toolbar named Table. Add row and Delete column are spoken as buttons.
4. Add a row. Focus stays in the table and the new row is reachable.

## Also spot-check

- A toggle's chevron is Expand toggle or Collapse toggle, and the expanded state changes when you activate it.
- A to-do checkbox is named with Done or Not done and the item's text.
- Starting an upload says Uploading, the file name, and a percent. A failure says the upload could not finish.
