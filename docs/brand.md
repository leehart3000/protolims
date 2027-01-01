# Brand

## Mark

A 4 × 4 lab well plate. The filled wells spell a "P", the other wells are
faint, and the bottom-right well is gold.

| File | Use |
| --- | --- |
| `frontend/public/brand/protolims-mark.svg` | Light backgrounds |
| `frontend/public/brand/protolims-mark-dark.svg` | Dark backgrounds |
| `frontend/public/favicon.svg` | Browser tab; switches colours in dark mode |
| `frontend/public/brand/link-preview.png` | The picture shown with a shared link |

The link preview picture (1200 × 630) is about the software, not one site. It
has a Snow background with a 14 px Cobalt band along the bottom; the mark
(`protolims-mark.svg`) at 184 px, 96 px from the left, with the wordmark beside
it (capitals about 100 px high); and below, in IBM Plex Sans 400 at 40 px,
`#4A5468`, "A prototype open-source LIMS for multi-omics research". It was made
as a temporary web page using the fonts in `frontend/node_modules`, and saved as
a 1200 × 630 screenshot from Chromium once the fonts had loaded.

Below 32 px, use `favicon.svg`. Its wells are slightly larger, so they stay
separate at 16 px.

## Wordmark

The wordmark is live text, not an image: "Proto" in Manrope Regular (400),
then "LIMS" in Manrope Bold (700) in the primary colour.

```css
font-family: Manrope, system-ui, -apple-system, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;
```

Always write the name as **ProtoLIMS**.

## Colours

| Name | Hex | Use |
| --- | --- | --- |
| Ink | `#0E1B33` | Text, dark surfaces |
| Cobalt | `#1D5FD1` | Primary: buttons, links, the mark |
| Sky | `#9DBDF5` | Primary on dark backgrounds |
| Gold | `#F2B33D` | Accent well and highlights only; never text on light backgrounds |
| Haze | `#E1E3EE` | Borders, dividers |
| Snow | `#FAFAFC` | Page background |

### Role colours in the app

Pages use role-based colours, so the same page works in light and dark mode.
They are defined in `frontend/src/index.css`.

| Role | Light | Dark | Use |
| --- | --- | --- | --- |
| `page` | `#FAFAFC` | `#0E1B33` | Page background |
| `panel` | `#FFFFFF` | `#13233F` | Header, cards |
| `fg` | `#24304A` | `#D9E0EE` | Main text |
| `muted` | `#4A5468` | `#B4BFD6` | Secondary text |
| `line` | `#E1E3EE` | `#26375A` | Borders, dividers |
| `link` | `#1D5FD1` | `#9DBDF5` | Links (always underlined) |
| `primary` | `#1D5FD1` | `#9DBDF5` | Headings, "LIMS" in the wordmark, buttons |
| `primary-fg` | `#FFFFFF` | `#0E1B33` | Text on a `primary` background |
| `danger` | `#A4262C` | `#F5B5BA` | Error text and highlighted fields |
| `danger-bg` | `#FDEEEE` | `#3B1A24` | Error message background |
| `danger-line` | `#F1B5B8` | `#7D3340` | Error message border |

Shared class strings (buttons, links, error boxes) live in `frontend/src/styles.ts`.

Dark mode follows the visitor's system setting until they use the toggle in
the header; their choice is then remembered in the browser.

Empty wells in the mark use the primary colour at 30% opacity on light
backgrounds and 35% on dark backgrounds.

## Type

| Role | Font |
| --- | --- |
| Wordmark | Manrope |
| Headings and interface | IBM Plex Sans |
| Accessions and identifiers | Source Code Pro |

All three fonts are under the SIL Open Font License.

## Icons

Icons come from [Lucide](https://lucide.dev) (ISC licence), in its default line
style. Each one is chosen once, in `frontend/src/icons.ts`, and used everywhere,
so a kind of record or an action always looks the same. To change one, change it
there.

| Kind of record | Icon |
| --- | --- |
| Project | `FolderKanban` |
| Study | `ClipboardList` |
| Subject | `Dna` |
| Sample | `Boxes` |
| Assay | `Workflow` |
| Data file | `FileSpreadsheet` |
| Users and members | `UsersRound` |

A subject may be a person, an animal or a cell line, and a sample may be tissue,
RNA or a pool, so these icons suggest the kind of record rather than picture one.

| Action | Icon | Where |
| --- | --- | --- |
| Create | `CirclePlus` | New … buttons (`NewButton`), Create … buttons |
| Edit | `PencilLine` | Edit … buttons (`EditButton`) |
| Save | `Save` | Save changes |
| Delete | `Trash2` | Delete sections (`DeleteSection`) |
| Open | `SquareMenu` | The end of each clickable table row (`RowArrow`) |

Icons appear with words and are hidden from screen readers, because the words
already say what they mean. On phones, the main links and the table rows' Details
buttons show only the icon, to save space; the main links keep their names for
screen readers.
