# Asset credits

## Brand mark

The ApplyPilot mark is an original squircle + apply-arrow shape, maintained as SVG in `assets/brand/`. It is regenerated into PNGs, favicon.ico, SVG favicon, and an Apple touch icon by `bun run icons`. No text or letterforms are used in the mark.

- `assets/brand/icon.svg` — squircle mark
- `assets/brand/icon-small.svg` — small-size mark
- `assets/brand/icon-square.svg` — full-bleed Apple touch variant

## Illustrations

All illustrations are original ApplyPilot vector assets in `public/illustrations/`, sharing one light flat outline style, a 5:4 aspect ratio, and a two-color palette: light blue `#9CDCF7` fill and black `#000000` outlines/details on transparent backgrounds. They use thin rounded strokes and are rendered at a consistent `120 × 96` size across setup, empty, and loading states.

The certification badge shape is based on the earlier Pixabay reference by Mohamed_hassan (`honor-proud-certification-2273362`) and was redrawn as SVG to match the unified style and palette.

| File | Used for |
| --- | --- |
| `profile-setup.svg` | Finish setup / missing profile |
| `import-cv.svg` | Import CV empty state |
| `experience.svg` | Experience empty state |
| `education.svg` | Education empty state |
| `projects.svg` | Projects empty state |
| `certifications.svg` | Certifications and languages empty state |
| `checklist.svg` | Setup checklist / missing model key |
| `ai-tailoring.svg` | Loading and generation states |
| `info.svg` | Info alerts |
| `error.svg` | Error, warning, and page-wait states |
| `success.svg` | Success alerts |
| `job-search.svg` | No active job page |
| `job-search-alt.svg` | Unsupported page / capture manually |

## Fonts and icons

- **Montserrat Variable** via `@fontsource-variable/montserrat` (SIL Open Font License).
- **Material UI icons** via `@mui/icons-material` (MIT).
- **Montserrat** is used as the locally bundled fallback for Meta's proprietary Optimistic VF.
