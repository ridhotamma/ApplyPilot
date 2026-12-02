import {
  cloneElement,
  isValidElement,
  useId,
  type ButtonHTMLAttributes,
  type ChangeEventHandler,
  type InputHTMLAttributes,
  type ReactElement,
  type ReactNode,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from 'react';
import MuiAlert from '@mui/material/Alert';
import MuiAlertTitle from '@mui/material/AlertTitle';
import MuiButton from '@mui/material/Button';
import MuiCard from '@mui/material/Card';
import MuiChip from '@mui/material/Chip';
import CircularProgress from '@mui/material/CircularProgress';
import MuiDivider from '@mui/material/Divider';
import MuiIconButton from '@mui/material/IconButton';
import LinearProgress from '@mui/material/LinearProgress';
import MuiTextField from '@mui/material/TextField';
import MuiToggleButton from '@mui/material/ToggleButton';
import MuiToggleButtonGroup from '@mui/material/ToggleButtonGroup';
import Tooltip from '@mui/material/Tooltip';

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
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant;
  size?: ButtonSize;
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
}: {
  children: ReactNode;
  accept?: string;
  onFile: (file: File) => void;
  variant?: ButtonVariant;
  size?: ButtonSize;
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
      sx={settings.sx}
    >
      {children}
      <input
        type="file"
        accept={accept}
        hidden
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
        <header className="card-head">
          <div>
            {title && <h2 className="card-title">{title}</h2>}
            {subtitle && <p className="card-sub">{subtitle}</p>}
          </div>
          {actions && <div className="card-actions">{actions}</div>}
        </header>
      )}
      <div className="card-body">{children}</div>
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
  const generatedId = useId();
  const childProps = isValidElement(children)
    ? (children.props as Record<string, unknown>)
    : {};
  const targetId =
    typeof childProps.id === 'string' && childProps.id
      ? childProps.id
      : generatedId;
  const isLabelElement = isValidElement(children) && children.type === 'label';
  const labelText = typeof label === 'string' ? label : undefined;

  const content =
    isValidElement(children) && !isLabelElement
      ? cloneElement(children as ReactElement<Record<string, unknown>>, {
          id: targetId,
          'aria-label': childProps['aria-label'] ?? labelText,
        })
      : children;

  return (
    <div className={`field ${className}`.trim()}>
      <label className="field-label" htmlFor={targetId}>
        {label}
      </label>
      {content}
      {hint && <span className="field-hint">{hint}</span>}
    </div>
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
  ...inputProps
}: InputHTMLAttributes<HTMLInputElement>) {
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
      variant="outlined"
      size="small"
      fullWidth
      slotProps={{ htmlInput: inputProps }}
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
  ...inputProps
}: TextareaHTMLAttributes<HTMLTextAreaElement>) {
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
      variant="outlined"
      size="small"
      fullWidth
      multiline
      minRows={rows ?? 3}
      maxRows={16}
      slotProps={{ htmlInput: inputProps }}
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
  size: _size,
  ...selectProps
}: SelectHTMLAttributes<HTMLSelectElement>) {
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
      variant="outlined"
      size="small"
      fullWidth
      select
      slotProps={{
        select: {
          native: true,
          ...(selectProps as Record<string, unknown>),
        } as never,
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
      <span className="score-value">{value}</span>
    </div>
  );
}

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
}: {
  title: ReactNode;
  body?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="empty">
      <div className="empty-mark">◎</div>
      <h3>{title}</h3>
      {body && <p>{body}</p>}
      {action && <div className="empty-action">{action}</div>}
    </div>
  );
}

export function Spinner({ label }: { label?: string }) {
  return (
    <span className="spinner-wrap" role="status">
      <CircularProgress
        size={14}
        thickness={5}
        sx={{ color: 'var(--ink-deep)' }}
      />
      {label && <span className="spinner-label">{label}</span>}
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
            <span className="tab-badge">{tab.badge}</span>
          )}
        </MuiToggleButton>
      ))}
    </MuiToggleButtonGroup>
  );
}

export function Divider() {
  return <MuiDivider className="divider" />;
}
