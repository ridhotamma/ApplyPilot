import { useEffect, useState } from 'react';
import Alert from '@mui/material/Alert';
import Autocomplete from '@mui/material/Autocomplete';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import CardHeader from '@mui/material/CardHeader';
import Chip from '@mui/material/Chip';
import CircularProgress from '@mui/material/CircularProgress';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import Paper from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import type { Profile } from '~/lib/types';
import { validateProfileDetails } from '~/lib/validation';
import { useFormValidation } from '~/ui/useFormValidation';
import { EditIcon } from '~/ui/icons';
import { normalizeTags } from '~/entrypoints/dashboard/sections/profile/profile-helpers';

type LinkKey = keyof Profile['links'];

const TAG_OPTIONS: string[] = [];

function ProfileDetailsDialog({
  open,
  profile,
  onCancel,
  onApply,
}: {
  open: boolean;
  profile: Profile;
  onCancel: () => void;
  onApply: (next: Profile) => void;
}) {
  const [draft, setDraft] = useState<Profile>(() => ({
    ...profile,
    links: { ...profile.links },
    skills: [...profile.skills],
  }));
  const { visibleErrors, touch, validateAll, reset } = useFormValidation({
    values: draft,
    validate: validateProfileDetails,
  });
  useEffect(() => {
    reset();
    if (open) {
      setDraft({
        ...profile,
        links: { ...profile.links },
        skills: [...profile.skills],
      });
    }
  }, [open, profile, reset]);
  const patch = (values: Partial<Profile>) =>
    setDraft((current) => ({ ...current, ...values }));
  const patchLink = (key: LinkKey, value: string) =>
    patch({ links: { ...draft.links, [key]: value } });

  const submit = () => {
    if (!validateAll()) return;
    onApply({
      ...draft,
      fullName: draft.fullName.trim(),
      headline: draft.headline.trim(),
      email: draft.email.trim(),
      phone: draft.phone.trim(),
      location: draft.location.trim(),
      links: {
        linkedin: draft.links.linkedin?.trim() ?? '',
        github: draft.links.github?.trim() ?? '',
        portfolio: draft.links.portfolio?.trim() ?? '',
      },
      summary: draft.summary.trim(),
      skills: normalizeTags(draft.skills),
    });
  };

  return (
    <Dialog
      open={open}
      onClose={onCancel}
      maxWidth="sm"
      fullWidth
      aria-labelledby="profile-details-dialog-title"
    >
      <Box
        component="form"
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          submit();
        }}
        sx={{ display: 'flex', flexDirection: 'column', minHeight: 0 }}
      >
        <DialogTitle id="profile-details-dialog-title">
          Edit profile details
        </DialogTitle>
        <DialogContent>
          <Stack spacing={2.5} sx={{ pt: 0.5 }}>
            <Box
              sx={{
                display: 'grid',
                gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' },
                gap: 2.5,
                columnGap: 2,
              }}
            >
              <TextField
                label="Full name"
                required
                error={Boolean(visibleErrors.fullName)}
                helperText={visibleErrors.fullName}
                value={draft.fullName}
                onChange={(event) => patch({ fullName: event.target.value })}
                onBlur={() => touch('fullName')}
                placeholder="Ridho Pratama"
              />
              <TextField
                label="Headline"
                value={draft.headline}
                onChange={(event) => patch({ headline: event.target.value })}
                placeholder="Senior Backend Engineer"
              />
              <TextField
                label="Email"
                type="email"
                required
                error={Boolean(visibleErrors.email)}
                helperText={visibleErrors.email}
                value={draft.email}
                onChange={(event) => patch({ email: event.target.value })}
                onBlur={() => touch('email')}
                placeholder="you@example.com"
              />
              <TextField
                label="Phone"
                type="tel"
                error={Boolean(visibleErrors.phone)}
                helperText={visibleErrors.phone}
                value={draft.phone}
                onChange={(event) => patch({ phone: event.target.value })}
                onBlur={() => touch('phone')}
                placeholder="+62 812 …"
              />
              <TextField
                label="Location"
                value={draft.location}
                onChange={(event) => patch({ location: event.target.value })}
                placeholder="Jakarta, Indonesia"
              />
              <TextField
                label="LinkedIn"
                error={Boolean(visibleErrors.linkedin)}
                helperText={visibleErrors.linkedin}
                value={draft.links.linkedin ?? ''}
                onChange={(event) => patchLink('linkedin', event.target.value)}
                onBlur={() => touch('linkedin')}
                placeholder="https://linkedin.com/in/…"
              />
              <TextField
                label="GitHub"
                error={Boolean(visibleErrors.github)}
                helperText={visibleErrors.github}
                value={draft.links.github ?? ''}
                onChange={(event) => patchLink('github', event.target.value)}
                onBlur={() => touch('github')}
                placeholder="https://github.com/…"
              />
              <TextField
                label="Portfolio"
                error={Boolean(visibleErrors.portfolio)}
                helperText={visibleErrors.portfolio}
                value={draft.links.portfolio ?? ''}
                onChange={(event) =>
                  patchLink('portfolio', event.target.value)
                }
                onBlur={() => touch('portfolio')}
                placeholder="https://…"
              />
            </Box>

            <TextField
              label="Professional summary"
              helperText="3–5 sentences. Rephrased per job, never invented."
              multiline
              minRows={5}
              value={draft.summary}
              onChange={(event) => patch({ summary: event.target.value })}
              placeholder="What you build, the scale you work at, and what you are looking for."
            />

            <Autocomplete
              multiple
              freeSolo
              autoSelect
              filterSelectedOptions
              options={TAG_OPTIONS}
              value={draft.skills}
              onChange={(_event, value) =>
                patch({ skills: normalizeTags(value) })
              }
              renderInput={(params) => (
                <TextField
                  {...params}
                  label="Skills"
                  helperText="Type a skill and press Enter."
                />
              )}
            />
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: { xs: 2.5, sm: 3 }, pb: 2.5, pt: 1 }}>
          <Button
            size="small"
            variant="outlined"
            color="inherit"
            onClick={onCancel}
          >
            Cancel
          </Button>
          <Button
            size="small"
            type="submit"
            variant="contained"
            color="primary"
          >
            Save details
          </Button>
        </DialogActions>
      </Box>
    </Dialog>
  );
}

export function ProfileDetailsCard({
  draft,
  completeness,
  onChange,
}: {
  draft: Profile;
  completeness: { pct: number; missing: string[] };
  onChange: (next: Profile) => void;
}) {
  const [dialogOpen, setDialogOpen] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  const detailItems = [
    { label: 'Full name', value: draft.fullName.trim() },
    { label: 'Headline', value: draft.headline.trim() },
    { label: 'Email', value: draft.email.trim() },
    { label: 'Phone', value: draft.phone.trim() },
    { label: 'Location', value: draft.location.trim() },
    { label: 'LinkedIn', value: draft.links.linkedin?.trim() ?? '' },
    { label: 'GitHub', value: draft.links.github?.trim() ?? '' },
    { label: 'Portfolio', value: draft.links.portfolio?.trim() ?? '' },
  ].filter((item) => item.value.length > 0);

  const hasProfileContent =
    detailItems.length > 0 ||
    draft.skills.length > 0 ||
    draft.summary.trim().length > 0;

  return (
    <>
      <Card id="profile-details" sx={{ scrollMarginTop: 80 }}>
        <CardHeader
          title="Profile details"
          subheader="Contact details, summary, and skills. Changes save automatically."
          action={
            <Button
              size="small"
              variant="contained"
              color="inherit"
              startIcon={<EditIcon />}
              onClick={() => setDialogOpen(true)}
            >
              Edit details
            </Button>
          }
        />
        <CardContent>
          <Stack spacing={2.5}>
            {feedback && (
              <Alert
                severity="success"
                action={
                  <Button
                    size="small"
                    variant="outlined"
                    color="inherit"
                    onClick={() => setFeedback(null)}
                  >
                    Dismiss
                  </Button>
                }
              >
                {feedback}
              </Alert>
            )}
            <Stack
              direction={{ xs: 'column', sm: 'row' }}
              spacing={2.5}
              sx={{ alignItems: { xs: 'center', sm: 'flex-start' } }}
            >
              <Box
                sx={{
                  position: 'relative',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  width: 88,
                  height: 88,
                  flexShrink: 0,
                }}
              >
                <CircularProgress
                  variant="determinate"
                  value={100}
                  size={88}
                  thickness={4.5}
                  sx={{ color: 'divider' }}
                />
                <CircularProgress
                  variant="determinate"
                  value={completeness.pct}
                  size={88}
                  thickness={4.5}
                  aria-label="Profile completeness"
                  sx={{
                    position: 'absolute',
                    color: 'primary.main',
                    '& .MuiCircularProgress-circle': {
                      strokeLinecap: 'round',
                    },
                  }}
                />
                <Typography
                  variant="h3"
                  component="span"
                  sx={{
                    position: 'absolute',
                    fontSize: 18,
                    fontWeight: 700,
                  }}
                >
                  {completeness.pct}%
                </Typography>
              </Box>
              <Box
                sx={{
                  flex: 1,
                  minWidth: 0,
                  textAlign: { xs: 'center', sm: 'left' },
                }}
              >
                <Typography
                  variant="caption"
                  sx={{
                    display: 'block',
                    fontWeight: 700,
                    color: 'text.secondary',
                  }}
                >
                  Profile completeness
                </Typography>
                {completeness.missing.length > 0 ? (
                  <Typography
                    variant="caption"
                    color="text.secondary"
                    sx={{
                      display: 'block',
                      mt: 0.75,
                      maxWidth: 480,
                      mx: { xs: 'auto', sm: 0 },
                      lineHeight: 1.8,
                      whiteSpace: 'normal',
                    }}
                  >
                    Missing: {completeness.missing.join(' · ')}
                  </Typography>
                ) : (
                  <Typography
                    variant="caption"
                    color="text.secondary"
                    sx={{ display: 'block', mt: 0.75 }}
                  >
                    All key profile details are complete.
                  </Typography>
                )}
              </Box>
            </Stack>

            {!hasProfileContent ? (
              <Paper
                variant="outlined"
                sx={{
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  gap: 1.5,
                  p: 4,
                  borderRadius: 2.5,
                  borderColor: 'divider',
                  bgcolor: '#fafafa',
                  textAlign: 'center',
                }}
              >
                <Box
                  component="img"
                  src="/illustrations/profile-setup.svg"
                  alt="Profile setup illustration"
                  sx={{
                    display: 'block',
                    width: 120,
                    height: 96,
                    maxWidth: '100%',
                    objectFit: 'contain',
                  }}
                />
                <Typography component="h3" variant="h3" sx={{ fontSize: 18 }}>
                  No profile details yet
                </Typography>
                <Typography
                  variant="body2"
                  color="text.secondary"
                  sx={{ maxWidth: 400, fontSize: 13, lineHeight: 1.6 }}
                >
                  Add your contact details, links, summary, and skills so
                  tailored documents stay accurate.
                </Typography>
              </Paper>
            ) : (
              <>
                {detailItems.length > 0 && (
                  <Box
                    sx={{
                      display: 'grid',
                      gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' },
                      gap: 1.75,
                      columnGap: 3,
                    }}
                  >
                    {detailItems.map((item) => (
                      <Box key={item.label} sx={{ minWidth: 0 }}>
                        <Typography
                          variant="caption"
                          sx={{
                            display: 'block',
                            fontWeight: 700,
                            color: 'text.secondary',
                          }}
                        >
                          {item.label}
                        </Typography>
                        <Typography
                          variant="body2"
                          sx={{
                            mt: 0.25,
                            lineHeight: 1.5,
                            overflowWrap: 'anywhere',
                          }}
                        >
                          {item.value}
                        </Typography>
                      </Box>
                    ))}
                  </Box>
                )}

                {draft.skills.length > 0 && (
                  <Box>
                    <Typography
                      variant="caption"
                      sx={{
                        display: 'block',
                        mb: 1,
                        fontWeight: 700,
                        color: 'text.secondary',
                      }}
                    >
                      Skills
                    </Typography>
                    <Stack
                      direction="row"
                      spacing={1}
                      useFlexGap
                      sx={{ flexWrap: 'wrap' }}
                    >
                      {draft.skills.slice(0, 12).map((skill) => (
                        <Chip key={skill} label={skill} size="small" />
                      ))}
                      {draft.skills.length > 12 && (
                        <Chip
                          label={`+${draft.skills.length - 12} more`}
                          size="small"
                        />
                      )}
                    </Stack>
                  </Box>
                )}

                {draft.summary.trim() && (
                  <Box>
                    <Typography
                      variant="caption"
                      sx={{
                        display: 'block',
                        fontWeight: 700,
                        color: 'text.secondary',
                      }}
                    >
                      Summary
                    </Typography>
                    <Typography
                      variant="body2"
                      color="text.secondary"
                      sx={{ mt: 0.5, lineHeight: 1.6, whiteSpace: 'pre-wrap' }}
                    >
                      {draft.summary}
                    </Typography>
                  </Box>
                )}
              </>
            )}
          </Stack>
        </CardContent>
      </Card>

      <ProfileDetailsDialog
        open={dialogOpen}
        profile={draft}
        onCancel={() => setDialogOpen(false)}
        onApply={(next) => {
          onChange(next);
          setDialogOpen(false);
          setFeedback('Profile details updated.');
        }}
      />
    </>
  );
}
