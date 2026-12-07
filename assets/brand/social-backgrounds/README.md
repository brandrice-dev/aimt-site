# AIMT social background package

**36 clean JPG backgrounds: 3 visual families × 12 formats.** Use these as reusable backdrops for posts, carousels, thumbnails and channel headers. No headline or caption is burned into the backgrounds; add your message and any logo lockup in your design editor.

[View the three-style overview](previews/aimt-three-styles-overview.jpg) · [View all 36 backgrounds](previews/aimt-all-36-backgrounds-contact-sheet.jpg)

## Choose a style

| Folder | Character | Suggested use |
| --- | --- | --- |
| `01-oxblood-matte/` | Quiet oxblood with fine surface texture | Everyday educational posts, announcements and text-heavy slides |
| `02-oxblood-orbital/` | Oxblood with AIMT's existing orbital graphic | Course launches, institute updates and channel branding |
| `03-graphite-oxblood/` | Dark graphite with an oxblood accent | Research, longer-form education and video covers |

The palette follows the institute identity: **seal oxblood `#38141C`**, **graphite `#1A1814`**, and **taupe `#A3968D`**. The texture introduces tonal variation; individual pixels are not intended to equal the anchor swatch. The orbital family uses the canonical AIMT graphic, with its geometry preserved and placement adapted to each aspect ratio. It is not a new badge or a replacement logo.

For added text, use **Montserrat for headings**, **Outfit for body copy**, and **Playfair Display sparingly for editorial emphasis**, following the current native design system. Keep copy short and use sufficient contrast against the selected background.

## Choose a size

Size guidance reviewed **December 7, 2026**. These are production canvases; recommendations and minimum upload requirements are different. The notes below identify which sizes come directly from platform guidance.

| Filename format | Pixels | Use and sizing basis |
| --- | --- | --- |
| `youtube-banner` | **2560 × 1440** | YouTube channel art; official recommended canvas. Keep essential content in the centered guide below. [1] |
| `youtube-thumbnail` | **3840 × 2160** | YouTube video thumbnail; current official recommended canvas. This export is resampled; see source-resolution note. [2] |
| `youtube-thumbnail-small` | **1280 × 720** | Lightweight 16:9 alternative; a production choice, not the current recommended YouTube master. |
| `square-post-youtube-community` | **1080 × 1080** | YouTube community image posts and general square social posts. YouTube recommends 1:1; 1080 px is this pack's export choice. [3] |
| `feed-portrait` | **1080 × 1350** | Default 4:5 feed post or carousel canvas. Meta recommends 4:5 for feed image ads, currently at 1440 × 1800; this pack uses a practical 1080 px organic export. [4] |
| `instagram-tall-post` | **1080 × 1440** | Optional 3:4 organic post canvas. Check the publishing tool's crop support; use the 4:5 version for the default feed workflow. |
| `stories-reels-shorts` | **1080 × 1920** | 9:16 full-screen vertical background; Meta's organic Stories recommendation. Also useful for Reels and Shorts artwork. [5] |
| `landscape-post` | **1200 × 628** | Landscape feed graphic; LinkedIn's recommended horizontal single-image ad canvas. URL-card guidance uses 1200 × 627. [6][7] |
| `facebook-cover` | **1702 × 630** | A 2× export of Meta's recommended 851 × 315 Page cover; the larger size is this pack's production choice. [8] |
| `linkedin-company-cover` | **1512 × 256** | Company Page cover; current official minimum and recommended size. [7] |
| `x-header` | **1500 × 500** | X profile header; official recommended size. [9] |
| `pinterest-pin` | **1000 × 1500** | Standard 2:3 Pin; official recommended size. [10] |

Each filename follows `aimt-{style}-{format}-{width}x{height}.jpg`. The platform name, purpose and dimensions stay visible when a file is downloaded or moved.

**Quick choices:** use square for YouTube community posts, 4:5 for regular feed posts, 9:16 for vertical video and Stories, and the dedicated banner/header files for channel branding. Keep carousel slides at the same dimensions throughout a post.

## Keep text visible

### YouTube channel banner

On the **2560 × 1440** canvas, place text and logos inside a centered **1540 × 420** rectangle, starting at **x = 510, y = 510** and ending at **x = 2050, y = 930**.

This is a conservative production guide derived from YouTube's published **1235 × 338 safe area at its minimum 2048 × 1152 canvas**. It is not a separate quoted platform specification. Background texture can fill the entire image. Check YouTube's device previews after adding your text. The finished banner must remain at or below **6 MB**. [1]

### Stories, Reels and Shorts

Keep headlines and other essential elements away from interface controls. The separate vertical guide reserves **269 px at the top, 672 px at the bottom, and 65 px on each side** of a 1080 × 1920 canvas.

Those conservative margins are rounded from Meta's current **ad-placement** advice: 14% top, 35% bottom and 6% sides. They are **not a universal organic safe zone**, and other platforms or placements may show different controls. Preview the finished creative in its intended placement. [11]

### Other covers

Keep essential copy near the center of Facebook and LinkedIn covers; device cropping varies. LinkedIn specifically advises keeping key details away from the edges, especially the lower-right corner. Its company cover must remain at or below **3 MB**. [7]

For X, allow for approximately **60 px of potential cropping at the top and bottom** and leave room for the profile-photo overlap. [12]

**Guide files are separate from clean exports. Remove any guide layer before publishing.**

## Package contents

- **Three numbered style folders:** the 36 ready-to-use JPG exports.
- **`masters/`:** original generated texture sources and `generation-prompts.json`.
- **`source/`:** the preserved orbital SVG, format definitions and reproducible export helper (`export-backgrounds.mjs`).
- **`manifest.json`:** generated inventory of dimensions, file sizes, SHA-256 checksums and source provenance.
- **`previews/`:** the three-style overview and complete 36-image contact sheet.
- **`guides/`:** transparent PNG and SVG placement overlays, not finished post images.

### Source resolution and provenance

The native generated texture masters are **1672 × 941 px**, produced with the built-in image-generation tool. The exact prompts are retained in `masters/generation-prompts.json`. The orbital graphic comes from AIMT's existing repository artwork and is composed separately from the textures.

The export helper adapts the texture and graphic layout to each canvas. Larger files, including **3840 × 2160 thumbnails**, are resampled exports and **do not contain native 4K texture detail**. The fine texture is intended as a subdued background beneath your content, rather than a detailed photographic subject.

Changing the finished image by adding a headline, photo or logo can increase its file size. Recheck the relevant upload limit after saving the final creative.

### Reproduce the exports

The standalone helper requires Node.js, ImageMagick 7 (`magick`), and an existing Sharp installation. It adds no site dependencies. From the repository root, run `node assets/brand/social-backgrounds/source/export-backgrounds.mjs`. The helper also works from another working directory. Original prompts and generated textures are retained; no new image-generation call is needed to rebuild the package.

Brand sources: [`aimt-orbital-mark.svg`](../aimt-orbital-mark.svg), [`aimt-design-system.css`](../../css/aimt-design-system.css), and [`AIMT-AUDIT-RULES.md`](../../../docs/AIMT-AUDIT-RULES.md), read at repository commit `7a7faf747a0ad752b3e6add8acb1199b57ff5ae4`. Oxblood is used for this social package at the owner's explicit request; existing website color rules are unchanged.

## Sources

These primary platform pages support the recommendations identified above. Production choices are labeled in the size table. Specifications can change; use the platform's current upload preview for the final composition.

1. [YouTube channel branding and banner guidelines](https://support.google.com/youtube/answer/10456525?hl=en)
2. [YouTube custom thumbnail guidelines](https://support.google.com/youtube/answer/72431?hl=en)
3. [YouTube community image post guidelines](https://support.google.com/youtube/answer/7124474)
4. [Meta Instagram feed image ad specifications](https://business-auth.facebook.com/business/ads-guide/update/image/instagram-feed/outcome-engagement)
5. [Meta organic Instagram Stories guidance](https://business-auth.facebook.com/business/learn/lessons/instagram-stories)
6. [LinkedIn single-image ad specifications](https://www.linkedin.com/help/linkedin/answer/a426534)
7. [LinkedIn Page image specifications and cropping guidance](https://www.linkedin.com/help/linkedin/answer/a569383)
8. [Meta Facebook Page cover guidance](https://en-gb.facebook.com/business/learn/lessons/facebook-creator-page)
9. [X profile header dimensions](https://help.x.com/en/managing-your-account/how-to-customize-your-profile)
10. [Pinterest image specifications](https://help.pinterest.com/en/business/article/pinterest-product-specs)
11. [Meta Stories image ad specifications and safe-zone advice](https://business-auth.facebook.com/business/ads-guide/update/image/instagram-story)
12. [X header cropping guidance](https://help.x.com/en/managing-your-account/common-issues-when-uploading-profile-photo)
