# KIMP-013 Insert and manage images

**Module:** Document Editing · **Depends on:** KIMP-005, KIMP-025 · **Status:** Agreed

Repository docs reference images by relative path, such as `tree_view.png` next to the requirements. The browser can't load those paths directly, so Kimeru-MarkDown reads the image from the workspace to display it.

## High-level requirements

| HLR | Capability |
|---|---|
| HLR-IM-01 | Display images referenced by the document |
| HLR-IM-02 | Insert and edit images |
| HLR-IM-03 | Save pasted and dropped images into the workspace |

## Detailed and functional requirements

### HLR-IM-01: Display images referenced by the document

- **DR-IM-01.1** Images with a relative path are read from the workspace and shown inline.
  - **FR-IM-001** Paths are resolved relative to the current file's folder. Paths starting with `/` are resolved from the workspace root. URL-encoded characters (such as `%20`) are decoded.
  - **FR-IM-002** Images with an `http(s)` URL are loaded from the web.
  - **FR-IM-003** A missing or unreadable image shows a placeholder with its path and alt text, and the Markdown is unchanged.
- **DR-IM-01.2** Image syntax is kept on save, including the alt text, title and reference-style images (KIMP-028). In an edited block a reference-style image becomes inline, as reference links do (ADR-0002).
- **DR-IM-01.3** HTML `<img>` tags stay raw HTML and are saved byte for byte (KIMP-023, OQ-02).

### HLR-IM-02: Insert and edit images

- **DR-IM-02.1** The toolbar's Image button (KIMP-007) and the slash menu's Image item open Kimeru-MarkDown's image dialog, with a Path or URL field and an Alt text field (OQ-04). Insert > Image reuses the dialog with the menu, KIMP-006.
  - **FR-IM-004** The Path field suggests the workspace's image files (`.png`, `.jpg`, `.jpeg`, `.gif`, `.svg`, `.webp`) as you type, and a chosen file is inserted as a path relative to the current file.
  - **FR-IM-005** New images are written `![alt](path)`.
- **DR-IM-02.2** A selected image shows Edit and Remove buttons. Edit opens the image dialog with the image's path and alt text; Remove deletes the image; Edit > Delete block and its shortcut do the same (KIMP-041). The image file stays in the workspace.
- **DR-IM-02.3** Images use Crepe's ImageBlock feature (KIMP-005). Its resize handle is hidden, because resizing writes a ratio into the alt text (`![alt|0.50](src)`). Its caption button is kept: the caption is written as the image title (`![alt](src "caption")`), which is standard Markdown (OQ-03).

### HLR-IM-03: Save pasted and dropped images into the workspace

- **DR-IM-03.1** An image file pasted, dropped or uploaded into the document is saved in an `images/` folder next to the current file, created if needed, and inserted as a relative link (`images/name.png`) (OQ-01).
  - **FR-IM-006** The file keeps its name. Clipboard data with no file name is named `image-YYYYMMDD-HHMMSS.png` (with its type's extension). If the name is taken, `-1`, `-2` and so on are added before the extension; an existing file is never overwritten.
  - **FR-IM-007** Without an open folder (a single file opened in a browser without folder access), pasting an image shows a message and inserts nothing.

## Out of scope

- Resizing, cropping or editing images.
- Uploading images to a host.
- Displaying HTML `<img>` tags (OQ-02).

## Verification

Crepe's ImageBlock draws an image that is alone in its paragraph, with its caption button, and loads every image's `src` through its `proxyDomURL` option. Crepe's upload plugin catches pasted and dropped image files. Kimeru-MarkDown adds the following:

- **`document-management/workspace-images.ts`:** resolving an image path from the current file, listing the workspace's image files, reading an image (with its MIME type set from the extension, which SVGs need), and saving a pasted or dropped image into `images/` under a free name. The workspace provider offers these to the editor as an `images` service (`EditorImages`), so the editor never touches files itself.
- **`document-editing/image-commands.ts`:** `insertImageCommand`, `updateImageCommand` and `removeImageCommand` (the menu, KIMP-006, reuses them); Edit and Remove buttons added to the image toolbar's DOM, as the table buttons are; Crepe's uploader replaced, so a file that can't be saved inserts nothing and a paste is told from a drop; and the missing-image placeholder.
- **`document-editing/image-dialog.tsx`:** the image dialog, opened by the toolbar's Image button, the slash menu's Image item (its `onRun` is replaced through Crepe's `buildMenu`) and by Edit.
- **`index.css`:** hides the resize handle, keeps the toolbar visible on a selected image, and draws the placeholder.

How it behaves:

- A pasted or dropped image goes after the block it was pasted or dropped in. With several files, each is inserted in turn.
- An image inside text (an inline image, such as a badge in a README) is shown from the workspace too, but has no Edit and Remove buttons or missing-image placeholder: Crepe draws it with its inline image view. It's edited as part of its paragraph.
- Clipboard images from a browser that come with HTML (an image copied from a web page) are pasted as the HTML's image URL, not saved (Crepe's upload plugin leaves HTML pastes to the clipboard plugin).

Tests are in `KimeruMD-WebApp/`: `src/modules/document-management/workspace-images.test.ts` and `workspace-images-service.test.tsx` (in-memory file system; the second through the workspace provider), `src/modules/markdown-processing/images.test.ts` (jsdom, commands and the uploader called as Crepe calls them, saved text compared in full) and `tests/e2e/images.spec.ts` (real Chromium, real PNG and SVG files in the private file system, toolbar, slash menu, dialog, image buttons, paste and drop events, saved file compared in full).

| Requirement | How |
|---|---|
| DR-IM-01.1, FR-IM-001 | `workspace-images.test.ts` "resolving an image path from the current file"; `images.spec.ts` "relative and root paths are read from the workspace" |
| FR-IM-002 | `workspace-images.test.ts` (URLs aren't workspace paths); `images.spec.ts` "a URL is given to the browser as it is" |
| FR-IM-003 | `images.spec.ts` "a missing image shows its path and alt text, and the file is unchanged"; the placeholder's look checked by eye in a Chromium screenshot (dashed box with the path and alt text, the toolbar's Edit and Remove beside it) |
| DR-IM-01.2, DR-IM-01.3 | `images.test.ts` "image syntax on save" (every form untouched, paragraphs edited around images, an image edited keeps its title, a reference image becomes inline); `<img>` and a linked badge are in the same document |
| DR-IM-02.1, FR-IM-004, FR-IM-005 | `images.spec.ts` "the toolbar opens the image dialog…", "suggestions include images above the file…", "the slash menu Image item opens the dialog"; `images.test.ts` "inserting an image"; `workspace-images.test.ts` "the path from the current file…", "listing image files". Insert > Image by KIMP-006 |
| DR-IM-02.2 | `images.spec.ts` "Edit on an image…", "Remove on an image…"; `images.test.ts` "editing and removing an image" |
| DR-IM-02.3 | `images.spec.ts` "the resize handle is hidden; the caption button stays" |
| DR-IM-03.1, FR-IM-006 | `workspace-images.test.ts` "saving a pasted or dropped image"; `images.test.ts` "pasting and dropping image files"; `images.spec.ts` "a pasted image is saved into images/ and linked", "a dropped image keeps its name, and a taken name gets -1" |
| FR-IM-007 | `workspace-images-service.test.tsx` "a single file opened without a folder: saving shows a message and gives nothing"; `images.test.ts` "an image that could not be saved… insert nothing" |

## Open questions

- **OQ-01 Decided (2026-12-11):** pasted, dropped and uploaded images are saved in an `images/` folder next to the document, keeping their name (or a timestamp name for clipboard data), with `-1`, `-2` added when the name is taken.
- **OQ-02 Decided (2026-12-11):** HTML `<img>` tags stay raw HTML.
- **OQ-03 Decided (2026-12-11):** hide Crepe's resize handle; keep its caption button, which writes the image title.
- **OQ-04 Decided (2026-12-11):** a Kimeru-MarkDown image dialog (Path with workspace image suggestions, Alt text) is opened by the toolbar, the slash menu and Edit on a selected image, instead of Crepe's empty image block.
