import { useEffect, useState } from 'react';
import Autocomplete from '@mui/material/Autocomplete';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import CardHeader from '@mui/material/CardHeader';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import Paper from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import type { ExperienceItem } from '~/lib/types';
import { uid } from '~/lib/util';
import {
  validateExperienceItem,
  validateExperienceItems,
} from '~/lib/validation';
import { useFormValidation } from '~/ui/useFormValidation';
import { AddIcon } from '~/ui/icons';
import { ItemCard } from '~/entrypoints/dashboard/sections/profile/ItemCard';
import {
  excerpt,
  firstError,
  formatDateRange,
  linesToList,
  listToLines,
  normalizeTags,
  patchById,
  removeById,
} from '~/entrypoints/dashboard/sections/profile/profile-helpers';

type EditingExperience = { item: ExperienceItem; isNew: boolean };

const TAG_OPTIONS: string[] = [];

function newExperience(): ExperienceItem {
  return {
    id: uid('exp'),
    company: '',
    title: '',
    start: '',
    end: 'present',
    location: '',
    bullets: [],
    tech: [],
  };
}

function experienceTitle(experience: ExperienceItem): string {
  return experience.title.trim() || 'Untitled role';
}

function experienceSubtitle(experience: ExperienceItem): string {
  const company = experience.company.trim();
  const dates = formatDateRange(experience.start, experience.end);
  const location = experience.location?.trim() ?? '';
  const meta = [company, dates, location].filter(Boolean).join(' · ');
  if (meta) return meta;
  const summary = excerpt(experience.bullets.filter(Boolean).join(' '));
  return summary || 'Add company and dates';
}

function ExperienceDialog({
  open,
  item,
  isNew,
  onCancel,
  onSave,
}: {
  open: boolean;
  item: ExperienceItem;
  isNew: boolean;
  onCancel: () => void;
  onSave: (item: ExperienceItem) => void;
}) {
  const [draft, setDraft] = useState(item);
  useEffect(() => {
    if (open) setDraft(item);
  }, [open, item]);

  const { visibleErrors, touch, validateAll } = useFormValidation({
    values: draft,
    validate: validateExperienceItem,
  });
  const error = (field: string) => visibleErrors[`${draft.id}.${field}`];
  const patch = (values: Partial<ExperienceItem>) =>
    setDraft((current) => ({ ...current, ...values }));

  const submit = () => {
    if (!validateAll()) return;
    onSave({
      ...draft,
      company: draft.company.trim(),
      title: draft.title.trim(),
      start: draft.start.trim(),
      end: draft.end.trim() || 'present',
      location: draft.location?.trim() ?? '',
      bullets: draft.bullets.map((bullet) => bullet.trim()).filter(Boolean),
      tech: draft.tech.map((tech) => tech.trim()).filter(Boolean),
    });
  };

  return (
    <Dialog
      open={open}
      onClose={onCancel}
      maxWidth="sm"
      fullWidth
      aria-labelledby="experience-dialog-title"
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
        <DialogTitle id="experience-dialog-title" sx={{ pb: 1 }}>
          {isNew ? 'Add role' : 'Edit role'}
        </DialogTitle>
        <DialogContent sx={{ pt: 1 }}>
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
                label="Company"
                required
                error={Boolean(error('company'))}
                helperText={error('company')}
                value={draft.company}
                onChange={(event) => patch({ company: event.target.value })}
                onBlur={() => touch(`${draft.id}.company`)}
                placeholder="Tokopedia"
              />
              <TextField
                label="Job title"
                required
                error={Boolean(error('title'))}
                helperText={error('title')}
                value={draft.title}
                onChange={(event) => patch({ title: event.target.value })}
                onBlur={() => touch(`${draft.id}.title`)}
                placeholder="Senior Software Engineer"
              />
              <TextField
                label="Start (YYYY-MM)"
                required
                error={Boolean(error('start'))}
                helperText={error('start')}
                value={draft.start}
                onChange={(event) => patch({ start: event.target.value })}
                onBlur={() => touch(`${draft.id}.start`)}
                placeholder="2022-03"
              />
              <TextField
                label="End (YYYY-MM or present)"
                error={Boolean(error('end'))}
                helperText={error('end')}
                value={draft.end}
                onChange={(event) => patch({ end: event.target.value })}
                onBlur={() => touch(`${draft.id}.end`)}
                placeholder="present"
              />
            </Box>
            <TextField
              label="Location"
              value={draft.location ?? ''}
              onChange={(event) => patch({ location: event.target.value })}
              placeholder="Jakarta, Indonesia"
            />
            <TextField
              label="Bullets (one per line)"
              multiline
              minRows={5}
              value={listToLines(draft.bullets)}
              onChange={(event) =>
                patch({ bullets: linesToList(event.target.value) })
              }
              placeholder={
                'Led the redesign of checkout, reducing p95 latency by 38%.\nDesigned an idempotency layer that eliminated duplicate captures.'
              }
            />
            <Autocomplete
              multiple
              freeSolo
              autoSelect
              filterSelectedOptions
              options={TAG_OPTIONS}
              value={draft.tech}
              onChange={(_event, value) =>
                patch({ tech: normalizeTags(value) })
              }
              renderInput={(params) => (
                <TextField
                  {...params}
                  label="Tech"
                  helperText="Type a technology and press Enter."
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
            {isNew ? 'Add role' : 'Save role'}
          </Button>
        </DialogActions>
      </Box>
    </Dialog>
  );
}

export function ExperienceEditor({
  items,
  onChange,
}: {
  items: ExperienceItem[];
  onChange: (items: ExperienceItem[]) => void;
}) {
  const [editing, setEditing] = useState<EditingExperience | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const { errors } = useFormValidation({
    values: items,
    validate: validateExperienceItems,
  });

  const openDialog = (next: EditingExperience) => {
    setEditing(next);
    setDialogOpen(true);
  };

  const saveItem = (next: ExperienceItem) => {
    if (!editing) return;
    onChange(
      editing.isNew ? [...items, next] : patchById(items, next.id, next),
    );
    setDialogOpen(false);
  };

  return (
    <>
      <Card>
        <CardHeader
          title="Experience"
          subheader="The raw material. Tailoring may rephrase, never invent."
          action={
            <Button
              size="small"
              variant="contained"
              color="inherit"
              startIcon={<AddIcon />}
              onClick={() =>
                openDialog({ item: newExperience(), isNew: true })
              }
            >
              Add role
            </Button>
          }
        />
        <CardContent>
          {items.length === 0 ? (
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
                src="/illustrations/experience.svg"
                alt="Person working at a desk illustration"
                sx={{
                  display: 'block',
                  width: 120,
                  height: 96,
                  maxWidth: '100%',
                  objectFit: 'contain',
                }}
              />
              <Typography component="h3" variant="h3" sx={{ fontSize: 18 }}>
                No experience yet
              </Typography>
              <Typography
                variant="body2"
                color="text.secondary"
                sx={{ maxWidth: 400, fontSize: 13, lineHeight: 1.6 }}
              >
                Add your most recent role first. You can paste bullets straight
                from your current CV.
              </Typography>
            </Paper>
          ) : (
            <Stack spacing={1.25}>
              {items.map((experience) => {
                const title = experienceTitle(experience);
                return (
                  <ItemCard
                    key={experience.id}
                    title={title}
                    subtitle={experienceSubtitle(experience)}
                    error={firstError(errors, `${experience.id}.`)}
                    editLabel="Edit role"
                    removeLabel="Remove role"
                    removeTitle="Delete role?"
                    removeBody={`Remove ${title} from your profile? This cannot be undone.`}
                    onEdit={() =>
                      openDialog({
                        item: { ...experience },
                        isNew: false,
                      })
                    }
                    onRemove={() => onChange(removeById(items, experience.id))}
                  />
                );
              })}
            </Stack>
          )}
        </CardContent>
      </Card>

      {editing && (
        <ExperienceDialog
          open={dialogOpen}
          item={editing.item}
          isNew={editing.isNew}
          onCancel={() => setDialogOpen(false)}
          onSave={saveItem}
        />
      )}
    </>
  );
}
