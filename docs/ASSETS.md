# Asset credits

## Brand mark

The ApplyPilot mark is an original squircle + apply-arrow shape, maintained as SVG in `assets/brand/`. It is regenerated into PNGs, favicon.ico, SVG favicon, and an Apple touch icon by `npm run icons`. No text or letterforms are used in the mark.

- `assets/brand/icon.svg` — squircle mark
- `assets/brand/icon-small.svg` — small-size mark
- `assets/brand/icon-square.svg` — full-bleed Apple touch variant

## Illustrations

Downloaded through the Pixabay API using a key read from the local `pesanle` environment at build time. The key is not stored in this repository. The downloaded images are copied into `public/illustrations/`, cropped to their content, have their flat background removed locally with a color-distance alpha mask, and are saved as transparent WebP; they are not hotlinked.

| File | Pixabay ID | Author | Source |
| --- | --- | --- | --- |
| `job-search.webp` | 9476728 | Mohamed_hassan | https://pixabay.com/vectors/job-search-employment-career-online-9476728/ |
| `job-search-alt.webp` | 10563135 | Mohamed_hassan | https://pixabay.com/vectors/job-search-job-seeker-hiring-10563135/ |
| `interview.webp` | 10582491 | Mohamed_hassan | https://pixabay.com/vectors/job-interview-interview-recruitment-10582491/ |

License: [Pixabay Content License](https://pixabay.com/service/license-summary/). No attribution is required, but the authors are credited here and in the in-app About card.

## Fonts and icons

- **Montserrat Variable** via `@fontsource-variable/montserrat` (SIL Open Font License).
- **Material UI icons** via `@mui/icons-material` (MIT).
- **Montserrat** is used as the locally bundled fallback for Meta's proprietary Optimistic VF.
