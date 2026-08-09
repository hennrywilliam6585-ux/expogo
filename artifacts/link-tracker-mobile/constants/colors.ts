/**
 * Semantic design tokens for the mobile app.
 *
 * These tokens mirror the naming conventions used in web artifacts (index.css)
 * so that multi-artifact projects share a cohesive visual identity.
 *
 * Replace the placeholder values below with values that match the project's
 * brand. If a sibling web artifact exists, read its index.css and convert the
 * HSL values to hex so both artifacts use the same palette.
 *
 * To add dark mode, add a `dark` key with the same token names.
 * The useColors() hook will automatically pick it up.
 */

const colors = {
  light: {
    // Legacy aliases (kept for backward compatibility)
    text: '#c9f5fb',
    tint: '#00e5ff',

    // Core surfaces
    background: '#060c18',
    foreground: '#c9f5fb',

    // Cards / elevated surfaces
    card: '#0c1628',
    cardForeground: '#c9f5fb',

    // Primary action color (buttons, links, active states)
    primary: '#00e5ff',
    primaryForeground: '#060c18',

    // Secondary / less-emphasis interactive surfaces
    secondary: '#14233b',
    secondaryForeground: '#c9f5fb',

    // Muted / subdued elements (dividers, timestamps, placeholders)
    muted: '#10203a',
    mutedForeground: '#8ca4bb',

    // Accent highlights (badges, selected items, focus rings)
    accent: '#14233b',
    accentForeground: '#c9f5fb',

    // Destructive actions (delete, error states)
    destructive: '#ff416c',
    destructiveForeground: '#060c18',

    // Borders and input outlines
    border: '#1b3556',
    input: '#1b3556',
  },

  // Border radius (in px). Sync from the sibling web artifact's --radius
  // CSS variable. This value applies to cards, buttons, inputs, and modals.
  radius: 8,
};

export default colors;
