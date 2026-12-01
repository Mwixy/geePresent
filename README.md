# geePresent

A desktop presentation editor that opens, edits, presents and saves PowerPoint **.pptx** files. It runs on Debian/Ubuntu (and Windows).

## Install

```bash
sudo apt install ./dist/geepresent_1.0.0_amd64.deb     # Debian / Ubuntu
chmod +x dist/geePresent-1.0.0.AppImage && ./dist/geePresent-1.0.0.AppImage   # any Linux
```
On Windows, run `dist\geePresent 1.0.0.exe` (portable, no install).

## What it does

- **Opens .pptx** files with their themes, slide masters and layouts, backgrounds (solid, gradient, picture, duotone), about 150 preset shapes plus custom shapes, groups, pictures (crop, transparency), tables, charts (column/bar/line/pie/doughnut), SmartArt drawings, video and audio, hyperlinks, notes, sections, hidden slides, transitions and animations.
- **Saves .pptx** files that open in Microsoft PowerPoint, keeping layouts, placeholders, theme colors and fonts, transitions, animations and notes.
- **Ribbon tabs:** File, Home, Insert, Draw, Design, Transitions, Animations, Slide Show, Record, Review, View and Help, plus Shape Format, Picture Format and Table Design/Layout tabs that appear when you select an object.
- **Editing:** select, move, resize and rotate objects, with smart guides, rich text editing, bullets and numbering, the Format Painter, undo and redo, copy and paste (including images), and drag-and-drop.
- **Transitions:** all 49 of PowerPoint's transition types, including Morph.
- **Animations:** entrance, emphasis, exit and motion-path animations, with an Animation Pane for start, duration, delay and order.
- **Slide Show:** full screen with pen, laser pointer, slide overview, black or white screen, Rehearse Timings, looping and custom shows.
- **Other features:** Designer ideas, Format Shape/Background panes, Selection pane, comments, accessibility checker, find and replace, PDF and PNG export, and printing.

## Build from source

```bash
npm install
npm start                 # run
npm run selftest -- in.pptx out.pptx pngdir   # import → render → re-export check
npm run dist              # .deb + AppImage (run on Linux)
npm run dist:win          # portable Windows .exe
```

## Known limitations

Some features are approximated rather than reproduced exactly:
- **Charts** are saved as pictures.
- **SmartArt** is imported as editable shapes.
- **Rendering:** a few complex transitions and 3D effects look slightly different from PowerPoint.
- **Missing pictures:** EMF/WMF images display as placeholders.
- **Not available yet:** Slide Master editing, equations as math objects, and 3D models.

geePresent is an independent project and is not affiliated with Microsoft.
