<!-- Project direction and decisions are recorded in .21st/design.json. -->
# Project Design Context

Updated 2026-12-26 for the SARTÉ visual and interaction pass.

## Project

- Name: outfits-by-sarte
- Product type: Luxury fashion boutique editorial and enquiry site
- Stack: nextjs, react
- Color mode: light
- Density: spacious

## Sources

- Tokens: src/app/globals.css
- Components: None detected
- Assets: public/images
- Instructions: None detected

## Visual direction

- Warm ivory and paper surfaces, deep wine, muted champagne, espresso and taupe
- Cormorant Garamond display type with DM Sans for navigation and body copy
- Spacious editorial layouts, supplied boutique photography and restrained transitions
- Full-bleed desktop hero film with the supplied still image as fallback; mobile and reduced-motion use the still

## Components and motion

- Reusable rectangular, sculpted and underlined link actions
- GSAP/ScrollTrigger image reveals and restrained desktop parallax
- Hover image swaps only for clearly paired views of the same look
- Keep the existing photo-story and direct-enquiry information architecture

## Constraints

### Must

- Keep the SARTÉ identity and use only supplied photos and films
- Preserve keyboard focus, touch targets, central mobile home navigation and reduced motion
- Do not invent products, prices, sizes or availability
- Avoid unrelated footage, hover-only interactions, excessive glass effects and scroll hijacking

### Avoid

- None recorded

## Decisions

- Keep the existing ivory and wine brand direction; the generic dark glass result did not fit SARTÉ
- Use the supplied teal boutique film as the desktop hero and the supplied teal portrait for mobile, reduced-motion and playback fallback
- Adapt the 21st Directional Text Button with a restrained two-state arrow slide and short underline, using SARTÉ tokens
- Use only verified matching photo pairs for secondary image reveals

