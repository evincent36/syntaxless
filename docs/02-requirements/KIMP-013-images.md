# KIMP-013 Insert and manage images

**Module:** Document Editing · **Depends on:** KIMP-005, KIMP-025 · **Status:** Draft. Resolve the open questions with the user before implementing.

Repository docs reference images by relative path, such as `tree_view.png` next to the requirements. The browser can't load those paths directly, so KimeruMD reads the image from the workspace to display it.

## High-level requirements

| HLR | Capability |
|---|---|
| HLR-IM-01 | Display images referenced by the document |
| HLR-IM-02 | Insert and edit images |

## Detailed and functional requirements

### HLR-IM-01: Display images referenced by the document

- **DR-IM-01.1** Images with a relative path are read from the workspace and shown inline.
  - **FR-IM-001** Paths are resolved relative to the current file's folder. Paths starting with `/` are resolved from the workspace root.
  - **FR-IM-002** Images with an `http(s)` URL are loaded from the web.
  - **FR-IM-003** A missing or unreadable image shows a placeholder with its path and alt text, and the Markdown is unchanged.
- **DR-IM-01.2** Image syntax is kept on save, including the alt text, title and reference-style images (KIMP-028).

### HLR-IM-02: Insert and edit images

- **DR-IM-02.1** Insert > Image opens a dialog with a path or URL field and an alt text field.
  - **FR-IM-004** The path field can browse the workspace's image files (`.png`, `.jpg`, `.jpeg`, `.gif`, `.svg`, `.webp`) and inserts a path relative to the current file.
- **DR-IM-02.2** Selecting an image shows actions to edit its path and alt text, and to remove it.
- **DR-IM-02.3** Images use Crepe's ImageBlock feature (KIMP-005). Its resizing and caption options are turned off if they write anything other than standard Markdown image syntax. Checked in KIMP-005 (Crepe 7.25): resizing writes the ratio into the alt text (`![alt|0.50](src)`, or `![0.50](src)` with no alt), the caption is written as the image title (`![alt](src "caption")`), and the default upload writes a `blob:` URL that only lives in the current tab. So resizing and the default upload need turning off or replacing here.

## Out of scope

- Resizing, cropping or editing images.
- Uploading images to a host.

## Open questions

- **OQ-01** Pasting or dropping an image from the clipboard: should KimeruMD save it as a file in the workspace (for example in an `images/` folder next to the document) and insert a relative link? If so, where and with what name? Crepe's ImageBlock has an upload callback that can do this.
- **OQ-02** Should HTML `<img>` tags (used for sizing) display as images or stay raw (KIMP-023)?
