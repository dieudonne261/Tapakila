import { createDarkTheme, createLightTheme, type BrandVariants, type Theme } from '@fluentui/react-components'

export const FONT = '"Segoe UI Variable Text", "Segoe UI Variable", "Segoe UI", sans-serif'

// Marque Dede Services : noir et blanc. Le dégradé reste en gris ; l'accent est forcé ci-dessous.
const grey: BrandVariants = {
  10: '#020202',
  20: '#111111',
  30: '#1c1c1c',
  40: '#262626',
  50: '#303030',
  60: '#3b3b3b',
  70: '#464646',
  80: '#515151',
  90: '#5d5d5d',
  100: '#696969',
  110: '#767676',
  120: '#838383',
  130: '#909090',
  140: '#9e9e9e',
  150: '#acacac',
  160: '#bababa'
}

function accent(main: string, hover: string, pressed: string, selected: string, onBrand: string): Partial<Theme> {
  return {
    colorBrandBackground: main,
    colorBrandBackgroundHover: hover,
    colorBrandBackgroundPressed: pressed,
    colorBrandBackgroundSelected: selected,
    colorNeutralForegroundOnBrand: onBrand,
    colorBrandForeground1: main,
    colorBrandForeground2: selected,
    colorBrandForegroundLink: main,
    colorCompoundBrandBackground: main,
    colorCompoundBrandStroke: main,
    colorBrandStroke1: main
  }
}

// Coins arrondis : boutons et champs à 8 px, menus à 10 px, dialogues à 16 px (voir win11.ts).
const RADII: Partial<Theme> = {
  borderRadiusSmall: '4px',
  borderRadiusMedium: '8px',
  borderRadiusLarge: '10px',
  borderRadiusXLarge: '16px'
}

export const lightTheme: Theme = {
  ...createLightTheme(grey),
  ...RADII,
  fontFamilyBase: FONT,
  ...accent('#000000', '#2b2b2b', '#3d3d3d', '#1f1f1f', '#ffffff')
}

export const darkTheme: Theme = {
  ...createDarkTheme(grey),
  ...RADII,
  fontFamilyBase: FONT,
  ...accent('#ffffff', '#e6e6e6', '#cccccc', '#f0f0f0', '#000000')
}
