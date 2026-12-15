import {
  cloneElement,
  isValidElement,
  type ButtonHTMLAttributes,
  type ChangeEventHandler,
  type CSSProperties,
  type InputHTMLAttributes,
  type ReactElement,
  type ReactNode,
  type TextareaHTMLAttributes,
} from 'react';
import MuiAccordion from '@mui/material/Accordion';
import MuiAccordionDetails from '@mui/material/AccordionDetails';
import MuiAccordionSummary from '@mui/material/AccordionSummary';
import MuiAlert from '@mui/material/Alert';
import MuiAlertTitle from '@mui/material/AlertTitle';
import MuiButton from '@mui/material/Button';
import MuiCard from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import CardHeader from '@mui/material/CardHeader';
import MuiChip from '@mui/material/Chip';
import MuiDivider from '@mui/material/Divider';
import FormControl from '@mui/material/FormControl';
import FormHelperText from '@mui/material/FormHelperText';
import FormLabel from '@mui/material/FormLabel';
import MuiIconButton from '@mui/material/IconButton';
import LinearProgress from '@mui/material/LinearProgress';
import Stack from '@mui/material/Stack';
import MuiTextField from '@mui/material/TextField';
import MuiToggleButton from '@mui/material/ToggleButton';
import MuiToggleButtonGroup from '@mui/material/ToggleButtonGroup';
import Tooltip from '@mui/material/Tooltip';
import Typography from '@mui/material/Typography';
import { ExpandMoreIcon } from '~/ui/icons';

type ButtonVariant =
  | 'primary'
  | 'buy'
  | 'secondary'
  | 'default'
  | 'ghost'
  | 'danger';
type ButtonSize = 'sm' | 'md';

const buttonVariants: Record<
  ButtonVariant,
  {
    variant: 'contained' | 'outlined';
    color: 'primary' | 'secondary' | 'inherit' | 'error';
    sx?: Record<string, unknown>;
  }
> = {
  primary: { variant: 'contained', color: 'primary' },
  buy: { variant: 'contained', color: 'secondary' },
  secondary: { variant: 'outlined', color: 'primary' },
  default: {
    variant: 'contained',
    color: 'inherit',
    sx: {
      backgroundColor: '#f5f5f7',
      color: '#0a1317',
      '&:hover': { backgroundColor: '#ececef' },
    },
  },
  ghost: {
    variant: 'outlined',
    color: 'inherit',
    sx: {
      border: '1px solid #e4e4e7',
      color: '#0a1317',
      '&:hover': {
        border: '1px solid #e4e4e7',
        backgroundColor: '#f5f5f7',
      },
    },
  },
  danger: { variant: 'outlined', color: 'error' },
};

export function Button({
  variant = 'default',
  size = 'md',
  className = '',
  type = 'button',
  startIcon,
  endIcon,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant;
  size?: ButtonSize;
  startIcon?: ReactNode;
  endIcon?: ReactNode;
}) {
  const settings = buttonVariants[variant];
  return (
    <MuiButton
      {...props}
      type={type}
      className={`btn btn-${variant} btn-${size} ${className}`.trim()}
      size={size === 'sm' ? 'small' : 'medium'}
      disableElevation
      variant={settings.variant}
      color={settings.color}
      startIcon={startIcon}
      endIcon={endIcon}
      sx={settings.sx}
    />
  );
}

export function IconButton({
  label,
  className = '',
  children,
  type = 'button',
  color: _color,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { label: string }) {
  return (
    <Tooltip title={label}>
      <MuiIconButton
        {...props}
        type={type}
        className={`icon-btn ${className}`.trim()}
        aria-label={label}
        color="default"
      >
        {children}
      </MuiIconButton>
    </Tooltip>
  );
}

export function FileButton({
  children,
  accept,
  onFile,
  variant = 'ghost',
  size = 'sm',
  startIcon,
  disabled = false,
}: {
  children: ReactNode;
  accept?: string;
  onFile: (file: File) => void;
  variant?: ButtonVariant;
  size?: ButtonSize;
  startIcon?: ReactNode;
  disabled?: boolean;
}) {
  const settings = buttonVariants[variant];
  return (
    <MuiButton
      component="label"
      className={`btn btn-${variant} btn-${size}`}
      size={size === 'sm' ? 'small' : 'medium'}
      disableElevation
      variant={settings.variant}
      color={settings.color}
      startIcon={startIcon}
      disabled={disabled}
      sx={settings.sx}
    >
      {children}
      <input
        type="file"
        accept={accept}
        hidden
        disabled={disabled}
        onChange={(event) => {
          const file = event.target.files?.[0];
          if (file) onFile(file);
          event.target.value = '';
        }}
      />
    </MuiButton>
  );
}

export function Card({
  title,
  subtitle,
  actions,
  children,
  className = '',
}: {
  title?: ReactNode;
  subtitle?: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <MuiCard variant="outlined" className={`card ${className}`.trim()}>
      {(title || actions) && (
        <CardHeader
          title={title}
          subheader={subtitle}
          action={
            actions ? (
              <Stack
                direction="row"
                spacing={1}
                useFlexGap
                sx={{ justifyContent: 'flex-end', flexWrap: 'wrap' }}
              >
                {actions}
              </Stack>
            ) : undefined
          }
          slotProps={{
            root: {
              sx: {
                px: { xs: 2.5, sm: 3.5 },
                pt: { xs: 2.5, sm: 3.5 },
                pb: 0,
                alignItems: 'flex-start',
              },
            },
            title: {
              variant: 'h2',
              component: 'h2',
              sx: {
                fontSize: { xs: 20, sm: 24 },
                fontWeight: 500,
                lineHeight: 1.3,
                letterSpacing: '-0.02em',
              },
            },
            subheader: {
              variant: 'body2',
              color: 'text.secondary',
              sx: { mt: 0.75, lineHeight: 1.55 },
            },
            action: { sx: { m: 0, alignSelf: 'flex-start', ml: 2 } },
          }}
        />
      )}
      <CardContent
        sx={{
          px: { xs: 2.5, sm: 3.5 },
          py: { xs: 2.5, sm: 3 },
          '&:last-child': { pb: { xs: 2.75, sm: 3.5 } },
        }}
      >
        {children}
      </CardContent>
    </MuiCard>
  );
}

export function Field({
  label,
  hint,
  children,
  className = '',
}: {
  label: ReactNode;
  hint?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  const isTextField =
    isValidElement(children) &&
    (children.type === Input ||
      children.type === Textarea ||
      children.type === Select);

  if (isTextField) {
    return cloneElement(children as ReactElement<Record<string, unknown>>, {
      label,
      helperText: hint,
      ...(className ? { className } : {}),
    });
  }

  return (
    <FormControl fullWidth className={className} sx={{ gap: 0.5 }}>
      <FormLabel
        sx={{
          fontSize: 12,
          fontWeight: 700,
          color: 'text.secondary',
          '&.Mui-focused': { color: 'text.secondary' },
        }}
      >
        {label}
      </FormLabel>
      {children}
      {hint && <FormHelperText sx={{ mx: 0 }}>{hint}</FormHelperText>}
    </FormControl>
  );
}

export function Input({
  className = '',
  style,
  value,
  onChange,
  type,
  placeholder,
  disabled,
  label,
  helperText,
  ...inputProps
}: InputHTMLAttributes<HTMLInputElement> & {
  label?: ReactNode;
  helperText?: ReactNode;
}) {
  return (
    <MuiTextField
      className={className}
      style={style}
      value={value}
      onChange={
        onChange as unknown as ChangeEventHandler<
          HTMLInputElement | HTMLTextAreaElement
        >
      }
      type={type}
      placeholder={placeholder}
      disabled={disabled}
      label={label}
      helperText={helperText}
      variant="outlined"
      size="small"
      fullWidth
      slotProps={{
        htmlInput: inputProps,
        inputLabel: label ? { shrink: true } : undefined,
        input: label ? { notched: true } : undefined,
      }}
    />
  );
}

export function Textarea({
  className = '',
  style,
  rows,
  value,
  onChange,
  placeholder,
  disabled,
  label,
  helperText,
  ...inputProps
}: TextareaHTMLAttributes<HTMLTextAreaElement> & {
  label?: ReactNode;
  helperText?: ReactNode;
}) {
  return (
    <MuiTextField
      className={className}
      style={style}
      value={value}
      onChange={
        onChange as unknown as ChangeEventHandler<
          HTMLInputElement | HTMLTextAreaElement
        >
      }
      placeholder={placeholder}
      disabled={disabled}
      label={label}
      helperText={helperText}
      variant="outlined"
      size="small"
      fullWidth
      multiline
      minRows={rows ?? 3}
      maxRows={16}
      slotProps={{
        htmlInput: inputProps,
        inputLabel: label ? { shrink: true } : undefined,
        input: label ? { notched: true } : undefined,
      }}
    />
  );
}

export function Select({
  className = '',
  style,
  children,
  value,
  onChange,
  disabled,
  label,
  helperText,
}: {
  className?: string;
  style?: CSSProperties;
  children: ReactNode;
  value?: string;
  onChange?: (event: { target: { value: string } }) => void;
  disabled?: boolean;
  label?: ReactNode;
  helperText?: ReactNode;
}) {
  return (
    <MuiTextField
      className={className}
      style={style}
      value={value}
      onChange={
        onChange as unknown as ChangeEventHandler<
          HTMLInputElement | HTMLTextAreaElement
        >
      }
      disabled={disabled}
      label={label}
      helperText={helperText}
      variant="outlined"
      size="small"
      fullWidth
      select
      slotProps={{
        inputLabel: label ? { shrink: true } : undefined,
        input: label ? { notched: true } : undefined,
      }}
    >
      {children}
    </MuiTextField>
  );
}

const badgeTones: Record<string, { bg: string; color: string }> = {
  neutral: { bg: '#f5f5f7', color: '#3f444d' },
  accent: { bg: 'rgba(10,77,255,0.08)', color: '#0143b5' },
  good: { bg: '#edf8f1', color: '#0f7a3d' },
  warn: { bg: '#fff8d6', color: '#6b4e00' },
  bad: { bg: '#fff3f2', color: '#b42318' },
};

export function Badge({
  children,
  tone = 'neutral',
}: {
  children: ReactNode;
  tone?: 'neutral' | 'accent' | 'good' | 'warn' | 'bad';
}) {
  const colors = badgeTones[tone] ?? { bg: '#f5f5f7', color: '#3f444d' };
  return (
    <MuiChip
      label={children}
      size="small"
      className={`badge badge-${tone}`}
      sx={{
        height: 22,
        fontSize: 11,
        fontWeight: 700,
        borderRadius: '100px',
        backgroundColor: colors.bg,
        color: colors.color,
        '& .MuiChip-label': { paddingLeft: '10px', paddingRight: '10px' },
      }}
    />
  );
}

const chipTones: Record<string, { bg: string; color: string }> = {
  neutral: { bg: '#f5f5f7', color: '#3f444d' },
  match: { bg: '#edf8f1', color: '#0f7a3d' },
  miss: { bg: '#fff8d6', color: '#6b4e00' },
};

export function Chip({
  children,
  tone = 'neutral',
}: {
  children: ReactNode;
  tone?: 'neutral' | 'match' | 'miss';
}) {
  const colors = chipTones[tone] ?? { bg: '#f5f5f7', color: '#3f444d' };
  return (
    <MuiChip
      label={children}
      size="small"
      className={`chip chip-${tone}`}
      sx={{
        height: 24,
        fontSize: 11,
        fontWeight: 600,
        borderRadius: '100px',
        backgroundColor: colors.bg,
        color: colors.color,
      }}
    />
  );
}

export function ScoreBar({ score }: { score: number }) {
  const value = Math.max(0, Math.min(100, score));
  const tone = value >= 75 ? 'good' : value >= 55 ? 'warn' : 'bad';
  const color =
    tone === 'good' ? '#0f7a3d' : tone === 'warn' ? '#c26a00' : '#d92d20';
  return (
    <div className={`score score-${tone}`}>
      <LinearProgress
        variant="determinate"
        value={value}
        aria-label={`Fit score ${value} out of 100`}
        sx={{
          flex: 1,
          height: 4,
          backgroundColor: '#f5f5f7',
          '& .MuiLinearProgress-bar': {
            backgroundColor: color,
          },
        }}
      />
      <Typography
        component="span"
        variant="caption"
        sx={{
          minWidth: 22,
          color: 'text.primary',
          fontWeight: 700,
          fontVariantNumeric: 'tabular-nums',
          textAlign: 'right',
        }}
      >
        {value}
      </Typography>
    </div>
  );
}

const alertIllustrations = {
  info: '/illustrations/info.svg',
  warn: '/illustrations/error.svg',
  error: '/illustrations/error.svg',
  success: '/illustrations/success.svg',
} as const;

export function Alert({
  tone = 'info',
  title,
  children,
  action,
}: {
  tone?: 'info' | 'warn' | 'error' | 'success';
  title?: ReactNode;
  children?: ReactNode;
  action?: ReactNode;
}) {
  const severity = tone === 'warn' ? 'warning' : tone;
  return (
    <MuiAlert
      severity={severity}
      icon={
        <img
          className="alert-art"
          src={alertIllustrations[tone]}
          alt=""
          aria-hidden="true"
        />
      }
      action={action}
      className={`alert alert-${tone}`}
    >
      {title && <MuiAlertTitle>{title}</MuiAlertTitle>}
      {children}
    </MuiAlert>
  );
}

export function EmptyState({
  title,
  body,
  action,
  illustrationSrc = '/illustrations/profile-setup.svg',
  illustrationAlt = 'Profile setup illustration',
  compact = false,
}: {
  title: ReactNode;
  body?: ReactNode;
  action?: ReactNode;
  illustrationSrc?: string;
  illustrationAlt?: string;
  compact?: boolean;
}) {
  return (
    <div className={`empty${compact ? ' empty-compact' : ''}`}>
      <img className="empty-art" src={illustrationSrc} alt={illustrationAlt} />
      <h3 className="empty-title">{title}</h3>
      {body && <p className="empty-body">{body}</p>}
      {action && <div className="empty-action">{action}</div>}
    </div>
  );
}

export function LoadingState({
  label,
  body,
  illustrationSrc = '/illustrations/ai-tailoring.svg',
  illustrationAlt = 'Robot preparing documents at a laptop',
  compact = false,
}: {
  label?: ReactNode;
  body?: ReactNode;
  illustrationSrc?: string;
  illustrationAlt?: string;
  compact?: boolean;
}) {
  return (
    <div
      className={`state-panel${compact ? ' state-panel-compact' : ''}`}
      role="status"
      aria-live="polite"
    >
      <img className="state-art" src={illustrationSrc} alt={illustrationAlt} />
      {label && <div className="state-title">{label}</div>}
      {body && <p className="state-body">{body}</p>}
    </div>
  );
}

export function SetupNotice({
  title,
  body,
  action,
  illustrationSrc = '/illustrations/profile-setup.svg',
  illustrationAlt = 'Profile setup illustration',
  compact = false,
}: {
  title: ReactNode;
  body?: ReactNode;
  action?: ReactNode;
  illustrationSrc?: string;
  illustrationAlt?: string;
  compact?: boolean;
}) {
  return (
    <div className={`setup-panel${compact ? ' setup-panel-compact' : ''}`}>
      <img className="setup-art" src={illustrationSrc} alt={illustrationAlt} />
      <div className="setup-copy">
        <h3 className="setup-title">{title}</h3>
        {body && <p className="setup-body">{body}</p>}
      </div>
      {action && <div className="setup-action">{action}</div>}
    </div>
  );
}

export function Spinner({
  label,
  illustrationSrc = '/illustrations/ai-tailoring.svg',
}: {
  label?: string;
  illustrationSrc?: string;
}) {
  return (
    <span className="spinner-wrap" role="status" aria-live="polite">
      <img className="spinner-art" src={illustrationSrc} alt="" />
      {label && <span>{label}</span>}
    </span>
  );
}

export function Tabs<T extends string>({
  tabs,
  value,
  onChange,
  className = '',
}: {
  tabs: { id: T; label: string; badge?: number }[];
  value: T;
  onChange: (id: T) => void;
  className?: string;
}) {
  return (
    <MuiToggleButtonGroup
      exclusive
      size="small"
      value={value}
      onChange={(_event, next: T | null) => {
        if (next) onChange(next);
      }}
      className={`tabbar ${className}`.trim()}
      aria-label="View"
    >
      {tabs.map((tab) => (
        <MuiToggleButton
          key={tab.id}
          value={tab.id}
          className="tab"
          aria-label={tab.label}
        >
          {tab.label}
          {typeof tab.badge === 'number' && tab.badge > 0 && (
            <MuiChip
              label={tab.badge}
              size="small"
              sx={{
                height: 18,
                ml: 0.75,
                fontSize: 10,
                fontWeight: 700,
                color: 'inherit',
                bgcolor: 'rgba(127, 127, 127, 0.18)',
                '& .MuiChip-label': { px: 0.75 },
              }}
            />
          )}
        </MuiToggleButton>
      ))}
    </MuiToggleButtonGroup>
  );
}

export function StatCard({
  label,
  value,
}: {
  label: ReactNode;
  value: ReactNode;
}) {
  return (
    <Card>
      <Typography variant="h1" sx={{ fontSize: 40, fontWeight: 500, lineHeight: 1.1 }}>
        {value}
      </Typography>
      <Typography variant="caption" sx={{ fontWeight: 700, color: 'text.secondary' }}>
        {label}
      </Typography>
    </Card>
  );
}

export function Divider() {
  return <MuiDivider className="divider" />;
}

export function Disclosure({
  title,
  children,
}: {
  title: ReactNode;
  children: ReactNode;
}) {
  return (
    <MuiAccordion
      disableGutters
      elevation={0}
      sx={{
        backgroundColor: 'transparent',
        '&:before': { display: 'none' },
      }}
    >
      <MuiAccordionSummary
        expandIcon={<ExpandMoreIcon fontSize="small" />}
        sx={{
          px: 0,
          minHeight: 32,
          '& .MuiAccordionSummary-content': { my: 0.5 },
        }}
      >
        <Typography
          variant="caption"
          sx={{ fontWeight: 700, color: 'text.secondary' }}
        >
          {title}
        </Typography>
      </MuiAccordionSummary>
      <MuiAccordionDetails sx={{ px: 0, pt: 0 }}>{children}</MuiAccordionDetails>
    </MuiAccordion>
  );
}
