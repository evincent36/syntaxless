# KIMP-013 Insert and manage images

**Module:** Document Editing · **Depends on:** KIMP-005, KIMP-025 · **Status:** Agreed

Repository docs reference images by relative path, such as `tree_view.png` next to the requirements. The browser can't load those paths directly, so KimeruMD reads the image from the workspace to display it.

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

- **DR-IM-02.1** The top bar's Image button and the slash menu's Image item open KimeruMD's image dialog, with a Path or URL field and an Alt text field (OQ-04). Insert > Image reuses the dialog with the menu, KIMP-006.
  - **FR-IM-004** The Path field suggests the workspace's image files (`.png`, `.jpg`, `.jpeg`, `.gif`, `.svg`, `.webp`) as you type, and a chosen file is inserted as a path relative to the current file.
  - **FR-IM-005** New images are written `![alt](path)`.
- **DR-IM-02.2** A selected image shows Edit and Remove buttons. Edit opens the image dialog with the image's path and alt text; Remove deletes the image.
- **DR-IM-02.3** Images use Crepe's ImageBlock feature (KIMP-005). Its resize handle is hidden, because resizing writes a ratio into the alt text (`![alt|0.50](src)`). Its caption button is kept: the caption is written as the image title (`![alt](src "caption")`), which is standard Markdown (OQ-03).

### HLR-IM-03: Save pasted and dropped images into the workspace

- **DR-IM-03.1** An image file pasted, dropped or uploaded into the document is saved in an `images/` folder next to the current file, created if needed, and inserted as a relative link (`images/name.png`) (OQ-01).
  - **FR-IM-006** The file keeps its name. Clipboard data with no file name is named `image-YYYYMMDD-HHMMSS.png` (with its type's extension). If the name is taken, `-1`, `-2` and so on are added before the extension; an existing file is never overwritten.
  - **FR-IM-007** Without an open folder (a single file opened in a browser without folder access), pasting an image shows a message and inserts nothing.

## Out of scope

- Resizing, cropping or editing images.
- Uploading images to a host.
- Displaying HTML `<img>` tags (OQ-02).

## Open questions

- **OQ-01 Decided (2026-12-11):** pasted, dropped and uploaded images are saved in an `images/` folder next to the document, keeping their name (or a timestamp name for clipboard data), with `-1`, `-2` added when the name is taken.
- **OQ-02 Decided (2026-12-11):** HTML `<img>` tags stay raw HTML.
- **OQ-03 Decided (2026-12-11):** hide Crepe's resize handle; keep its caption button, which writes the image title.
- **OQ-04 Decided (2026-12-11):** a KimeruMD image dialog (Path with workspace image suggestions, Alt text) is opened by the top bar, the slash menu and Edit on a selected image, instead of Crepe's empty image block.
