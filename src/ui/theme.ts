import { createTheme } from '@mui/material/styles';
import type {} from '@mui/x-date-pickers/themeAugmentation';

export const brand = {
  canvas: '#ffffff',
  surfaceSoft: '#f5f5f7',
  hairline: '#e4e4e7',
  hairlineSoft: '#efeff1',
  inkDeep: '#0a1317',
  ink: '#1d2025',
  charcoal: '#3f444d',
  slate: '#5f6368',
  steel: '#7d838c',
  stone: '#a6abb3',
  primary: '#0a4dff',
  primaryDeep: '#0143b5',
  success: '#0f7a3d',
  warning: '#ffd60a',
  critical: '#d92d20',
  criticalStrong: '#b42318',
};

const fontFamily =
  '"Montserrat Variable", "Optimistic VF", Montserrat, Helvetica, Arial, "Noto Sans", sans-serif';

export const theme = createTheme({
  palette: {
    mode: 'light',
    primary: {
      main: brand.inkDeep,
      dark: '#2a2f36',
      contrastText: '#ffffff',
    },
    secondary: {
      main: brand.primary,
      dark: brand.primaryDeep,
      contrastText: '#ffffff',
    },
    error: {
      main: brand.critical,
      dark: brand.criticalStrong,
      contrastText: '#ffffff',
    },
    warning: {
      main: brand.warning,
      contrastText: brand.inkDeep,
    },
    success: {
      main: brand.success,
      contrastText: '#ffffff',
    },
    info: {
      main: brand.primary,
      contrastText: '#ffffff',
    },
    background: {
      default: brand.canvas,
      paper: brand.canvas,
    },
    text: {
      primary: brand.inkDeep,
      secondary: brand.slate,
      disabled: brand.stone,
    },
    divider: brand.hairlineSoft,
  },
  typography: {
    fontFamily,
    h1: {
      fontSize: 36,
      fontWeight: 500,
      lineHeight: 1.28,
      letterSpacing: '-0.02em',
      fontFeatureSettings: '"ss01", "ss02"',
    },
    h2: {
      fontSize: 24,
      fontWeight: 500,
      lineHeight: 1.25,
      letterSpacing: '-0.02em',
      fontFeatureSettings: '"ss01", "ss02"',
    },
    h3: {
      fontSize: 20,
      fontWeight: 500,
      lineHeight: 1.3,
      letterSpacing: '-0.01em',
      fontFeatureSettings: '"ss01", "ss02"',
    },
    body1: {
      fontSize: 16,
      lineHeight: 1.5,
      letterSpacing: '-0.16px',
    },
    body2: {
      fontSize: 14,
      lineHeight: 1.43,
      letterSpacing: '-0.14px',
    },
    caption: {
      fontSize: 12,
      lineHeight: 1.33,
      letterSpacing: 0,
    },
    button: {
      textTransform: 'none',
      fontWeight: 700,
      fontSize: 14,
      lineHeight: 1.43,
      letterSpacing: '-0.14px',
    },
  },
  shape: {
    borderRadius: 8,
  },
  components: {
    MuiCssBaseline: {
      styleOverrides: {
        body: {
          backgroundColor: brand.canvas,
          color: brand.inkDeep,
        },
      },
    },
    MuiButton: {
      defaultProps: {
        disableElevation: true,
      },
      styleOverrides: {
        root: {
          minHeight: 44,
          padding: '0 24px',
          borderRadius: 100,
          textTransform: 'none',
          fontWeight: 700,
          fontSize: 14,
          letterSpacing: '-0.14px',
          boxShadow: 'none',
        },
        sizeSmall: {
          minHeight: 36,
          padding: '0 16px',
          fontSize: 12,
        },
        contained: {
          '&.MuiButton-containedPrimary': {
            backgroundColor: brand.inkDeep,
            color: '#ffffff',
            '&:hover': { backgroundColor: '#2a2f36' },
            '&:active': { backgroundColor: '#2a2f36' },
          },
          '&.MuiButton-containedSecondary': {
            backgroundColor: brand.primary,
            color: '#ffffff',
            '&:hover': { backgroundColor: brand.primaryDeep },
            '&:active': { backgroundColor: brand.primaryDeep },
          },
          '&.MuiButton-containedInherit': {
            backgroundColor: brand.surfaceSoft,
            color: brand.inkDeep,
            '&:hover': { backgroundColor: '#ececef' },
            '&:active': { backgroundColor: '#ececef' },
          },
        },
        outlined: {
          '&.MuiButton-outlinedPrimary': {
            borderWidth: 2,
            borderColor: brand.inkDeep,
            color: brand.inkDeep,
            '&:hover': {
              borderWidth: 2,
              borderColor: brand.inkDeep,
              backgroundColor: 'rgba(10, 19, 23, 0.04)',
            },
          },
          '&.MuiButton-outlinedError': {
            borderWidth: 1,
            borderColor: '#f2cfcb',
            backgroundColor: '#fff3f2',
            color: brand.criticalStrong,
            '&:hover': {
              borderWidth: 1,
              borderColor: '#e9b8b3',
              backgroundColor: '#ffe7e4',
            },
          },
          '&.MuiButton-outlinedInherit': {
            borderWidth: 1,
            borderColor: brand.hairline,
            color: brand.inkDeep,
            '&:hover': {
              borderWidth: 1,
              borderColor: brand.hairline,
              backgroundColor: brand.surfaceSoft,
            },
          },
        },
        text: {
          padding: '0 10px',
        },
      },
    },
    MuiCard: {
      defaultProps: {
        variant: 'outlined',
      },
      styleOverrides: {
        root: {
          borderRadius: 20,
          border: `1px solid ${brand.hairlineSoft}`,
          boxShadow: 'none',
          backgroundImage: 'none',
          backgroundColor: brand.canvas,
        },
      },
    },
    MuiCardHeader: {
      styleOverrides: {
        root: {
          padding: '24px 28px 0',
          alignItems: 'flex-start',
          flexWrap: 'wrap',
          columnGap: 16,
          rowGap: 12,
          '& .MuiCardHeader-content': {
            flex: '1 1 160px',
            minWidth: 0,
          },
          '& .MuiCardHeader-action': {
            margin: 0,
            alignSelf: 'flex-start',
            marginLeft: 'auto',
            maxWidth: '100%',
            minWidth: 0,
            display: 'flex',
            justifyContent: 'flex-end',
            flexWrap: 'wrap',
            gap: 8,
          },
          '@media (max-width:600px)': {
            padding: '18px 16px 0',
            '& .MuiCardHeader-title': {
              fontSize: 20,
            },
            '& .MuiCardHeader-subheader': {
              fontSize: 13,
            },
          },
        },
        title: {
          fontSize: 24,
          fontWeight: 500,
          lineHeight: 1.25,
          letterSpacing: '-0.02em',
        },
        subheader: {
          marginTop: 6,
          fontSize: 14,
          lineHeight: 1.55,
        },
      },
    },
    MuiCardContent: {
      styleOverrides: {
        root: {
          padding: '24px 28px 28px',
          '&:last-child': {
            paddingBottom: 28,
          },
          '@media (max-width:600px)': {
            padding: '18px 16px 20px',
            '&:last-child': {
              paddingBottom: 20,
            },
          },
        },
      },
    },
    MuiTextField: {
      defaultProps: {
        size: 'small',
        fullWidth: true,
      },
    },
    MuiOutlinedInput: {
      styleOverrides: {
        root: {
          minHeight: 40,
          borderRadius: 8,
          backgroundColor: brand.canvas,
          letterSpacing: '-0.14px',
          '& .MuiInputBase-input': {
            fontSize: 14,
          },
          '& .MuiOutlinedInput-notchedOutline': {
            borderColor: brand.hairline,
          },
          '&:hover .MuiOutlinedInput-notchedOutline': {
            borderColor: '#c7cbd1',
          },
          '&.Mui-focused .MuiOutlinedInput-notchedOutline': {
            borderWidth: 2,
            borderColor: brand.primaryDeep,
          },
          '&.Mui-error .MuiOutlinedInput-notchedOutline': {
            borderColor: brand.critical,
          },
          '&.Mui-error:hover .MuiOutlinedInput-notchedOutline': {
            borderColor: brand.criticalStrong,
          },
          '&.Mui-error.Mui-focused .MuiOutlinedInput-notchedOutline': {
            borderWidth: 2,
            borderColor: brand.critical,
          },
          '& textarea': {
            lineHeight: 1.5,
          },
        },
      },
    },
    MuiInputBase: {
      styleOverrides: {
        input: {
          '&::placeholder': {
            color: brand.stone,
            opacity: 1,
          },
        },
      },
    },
    MuiFormHelperText: {
      styleOverrides: {
        root: {
          marginLeft: 0,
          marginRight: 0,
          marginTop: 4,
          fontSize: 12,
          lineHeight: 1.5,
          color: brand.slate,
          display: '-webkit-box',
          WebkitLineClamp: 2,
          WebkitBoxOrient: 'vertical',
          overflow: 'hidden',
          '&.Mui-error': {
            color: brand.criticalStrong,
            fontWeight: 500,
          },
        },
      },
    },
    MuiPickersTextField: {
      defaultProps: {
        size: 'small',
        fullWidth: true,
      },
    },
    MuiPickersOutlinedInput: {
      styleOverrides: {
        root: {
          minHeight: 40,
          borderRadius: 8,
          backgroundColor: brand.canvas,
          fontFamily,
          fontSize: 14,
          lineHeight: 1.5,
          letterSpacing: '-0.14px',
          '& .MuiPickersOutlinedInput-notchedOutline': {
            borderColor: brand.hairline,
          },
          '&:hover .MuiPickersOutlinedInput-notchedOutline': {
            borderColor: '#c7cbd1',
          },
          '&.Mui-focused:not(.Mui-error) .MuiPickersOutlinedInput-notchedOutline': {
            borderWidth: 2,
            borderColor: brand.primaryDeep,
          },
          '&.Mui-error .MuiPickersOutlinedInput-notchedOutline': {
            borderColor: brand.critical,
          },
          '&.Mui-error:hover .MuiPickersOutlinedInput-notchedOutline': {
            borderColor: brand.criticalStrong,
          },
          '&.Mui-error.Mui-focused .MuiPickersOutlinedInput-notchedOutline': {
            borderWidth: 2,
            borderColor: brand.critical,
          },
          '&.Mui-disabled': {
            color: brand.stone,
            cursor: 'default',
          },
          '&.Mui-disabled .MuiPickersOutlinedInput-notchedOutline': {
            borderColor: brand.hairline,
          },
          '& .MuiPickersInputBase-sectionsContainer': {
            padding: '9px 0',
          },
          '& .MuiInputAdornment-root': {
            marginLeft: 4,
          },
          '& .MuiIconButton-root': {
            border: 0,
            backgroundColor: 'transparent',
            color: brand.steel,
            padding: 4,
            marginRight: -6,
            '&:hover': {
              backgroundColor: 'transparent',
              color: brand.inkDeep,
            },
          },
          '& .MuiIconButton-root .MuiSvgIcon-root': {
            fontSize: 20,
          },
        },
      },
    },
    MuiAlert: {
      styleOverrides: {
        root: {
          display: 'flex',
          width: '100%',
          boxSizing: 'border-box',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: 12,
          borderRadius: 16,
          border: '1px solid',
          fontSize: 13.5,
          padding: '12px 14px',
          '& .MuiAlert-icon': {
            fontSize: 20,
            marginTop: 0,
            marginRight: 0,
            alignSelf: 'center',
            display: 'flex',
            flexShrink: 0,
            padding: 0,
          },
          '& .MuiAlert-message': {
            flex: 1,
            minWidth: 0,
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'center',
            gap: '2px',
            padding: '1px 0',
            alignSelf: 'center',
            lineHeight: 1.5,
          },
          '& .MuiAlert-action': {
            alignItems: 'center',
            alignSelf: 'center',
            paddingTop: 0,
            paddingLeft: 0,
            marginLeft: 0,
            marginRight: 0,
            flexShrink: 0,
          },
        },
        standard: {
          '&.MuiAlert-standardInfo': {
            backgroundColor: '#f6f9ff',
            borderColor: '#e4ebfb',
            color: brand.inkDeep,
            '& .MuiAlert-icon': { color: brand.primaryDeep },
          },
          '&.MuiAlert-standardWarning': {
            backgroundColor: '#fffbeb',
            borderColor: '#f4e7b0',
            color: brand.inkDeep,
            '& .MuiAlert-icon': { color: '#b77900' },
          },
          '&.MuiAlert-standardError': {
            backgroundColor: '#fff5f4',
            borderColor: '#f3d3cf',
            color: brand.inkDeep,
            '& .MuiAlert-icon': { color: brand.critical },
          },
          '&.MuiAlert-standardSuccess': {
            backgroundColor: '#f2f9f4',
            borderColor: '#d3e8da',
            color: brand.inkDeep,
            '& .MuiAlert-icon': { color: brand.success },
          },
        },
      },
    },
    MuiAlertTitle: {
      styleOverrides: {
        root: {
          marginTop: 0,
          marginBottom: 0,
          fontSize: 14,
          fontWeight: 600,
          lineHeight: 1.35,
          letterSpacing: '-0.01em',
        },
      },
    },
    MuiChip: {
      styleOverrides: {
        root: {
          height: 24,
          borderRadius: 100,
          fontSize: 11,
          fontWeight: 600,
          backgroundColor: brand.surfaceSoft,
          color: brand.ink,
        },
        label: {
          paddingLeft: 10,
          paddingRight: 10,
        },
        sizeSmall: {
          height: 24,
          fontSize: 11,
        },
      },
    },
    MuiToggleButtonGroup: {
      styleOverrides: {
        root: {
          gap: 6,
          '& .MuiToggleButtonGroup-grouped': {
            margin: 0,
            border: `1px solid ${brand.hairline}`,
            borderRadius: 100,
            '&:not(:first-of-type)': {
              borderLeft: `1px solid ${brand.hairline}`,
              marginLeft: 0,
            },
          },
        },
      },
    },
    MuiToggleButton: {
      styleOverrides: {
        root: {
          minHeight: 34,
          padding: '0 14px',
          borderRadius: 100,
          backgroundColor: brand.canvas,
          color: brand.ink,
          border: `1px solid ${brand.hairline}`,
          textTransform: 'none',
          fontSize: 12,
          fontWeight: 700,
          letterSpacing: '-0.14px',
          '&:hover': {
            backgroundColor: brand.surfaceSoft,
          },
          '&.Mui-selected': {
            backgroundColor: brand.inkDeep,
            borderColor: brand.inkDeep,
            color: brand.canvas,
            '&:hover': {
              backgroundColor: '#2a2f36',
            },
          },
        },
      },
    },
    MuiLinearProgress: {
      styleOverrides: {
        root: {
          height: 4,
          borderRadius: 100,
          backgroundColor: brand.surfaceSoft,
        },
        bar: {
          borderRadius: 100,
        },
      },
    },
    MuiTableCell: {
      styleOverrides: {
        root: {
          borderBottom: `1px solid ${brand.hairlineSoft}`,
          padding: '16px 10px',
          fontSize: 13,
          letterSpacing: '-0.14px',
        },
        head: {
          backgroundColor: brand.canvas,
          color: brand.steel,
          fontSize: 12,
          fontWeight: 700,
          letterSpacing: 0,
        },
      },
    },
    MuiIconButton: {
      defaultProps: {
        color: 'default',
      },
      styleOverrides: {
        root: {
          border: `1px solid ${brand.hairline}`,
          backgroundColor: brand.canvas,
          color: brand.ink,
          '&:hover': {
            backgroundColor: brand.surfaceSoft,
          },
        },
      },
    },
    MuiTooltip: {
      styleOverrides: {
        tooltip: {
          backgroundColor: brand.inkDeep,
          borderRadius: 6,
          fontSize: 11,
          fontWeight: 500,
        },
      },
    },
    MuiDialog: {
      styleOverrides: {
        paper: {
          borderRadius: 24,
          boxShadow: 'rgba(20, 22, 26, 0.18) 0 8px 32px 0',
          '@media (max-width:600px)': {
            margin: 12,
            borderRadius: 20,
          },
        },
      },
    },
    MuiDialogTitle: {
      styleOverrides: {
        root: {
          padding: '20px 24px 16px',
          fontSize: 20,
          fontWeight: 700,
          letterSpacing: '-0.02em',
          '@media (max-width:600px)': {
            padding: '20px 16px 14px',
          },
        },
      },
    },
    MuiDialogContent: {
      styleOverrides: {
        root: {
          padding: '16px 24px 20px',
          '&.MuiDialogContent-root': {
            paddingTop: 20,
          },
          '.MuiDialogTitle-root + &': {
            paddingTop: 20,
          },
          '@media (max-width:600px)': {
            padding: '16px 16px 20px',
            '&.MuiDialogContent-root': {
              paddingTop: 20,
            },
            '.MuiDialogTitle-root + &': {
              paddingTop: 20,
            },
          },
        },
      },
    },
    MuiDialogActions: {
      styleOverrides: {
        root: {
          padding: '8px 24px 24px',
          gap: 8,
          flexWrap: 'wrap',
          '@media (max-width:600px)': {
            padding: '8px 16px 18px',
          },
        },
      },
    },
    MuiDivider: {
      styleOverrides: {
        root: {
          borderColor: brand.hairlineSoft,
        },
      },
    },
  },
});
