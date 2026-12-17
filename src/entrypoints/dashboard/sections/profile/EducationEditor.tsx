import { useEffect, useState } from 'react';
import Alert from '@mui/material/Alert';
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
import type { EducationItem } from '~/lib/types';
import { uid } from '~/lib/util';
import { validateEducationItems } from '~/lib/validation';
import { useFormValidation } from '~/ui/useFormValidation';
import { MonthYearPicker } from '~/ui/DatePickerFields';
import { AddIcon, SchoolIcon } from '~/ui/icons';
import { ItemCard } from '~/entrypoints/dashboard/sections/profile/ItemCard';
import {
  firstError,
  formatDateRange,
  patchById,
  removeById,
} from '~/entrypoints/dashboard/sections/profile/profile-helpers';

type EditingEducation = { item: EducationItem; isNew: boolean };

function validateEducationItem(item: EducationItem) {
  return validateEducationItems([item]);
}

function newEducation(): EducationItem {
  return {
    id: uid('edu'),
    school: '',
    degree: '',
    field: '',
    start: '',
    end: '',
    notes: '',
  };
}

function educationTitle(education: EducationItem): string {
  return education.degree.trim() || education.school.trim() || 'Untitled education';
}

function educationSubtitle(education: EducationItem): string {
  const parts = [
    education.school.trim(),
    education.field?.trim() ?? '',
    formatDateRange(education.start, education.end),
  ].filter(Boolean);
  return parts.join(' · ') || 'Add school and degree';
}

function EducationDialog({
  open,
  item,
  isNew,
  onCancel,
  onSave,
}: {
  open: boolean;
  item: EducationItem;
  isNew: boolean;
  onCancel: () => void;
  onSave: (item: EducationItem) => void;
}) {
  const [draft, setDraft] = useState(item);
  const { visibleErrors, touch, validateAll, reset } = useFormValidation({
    values: draft,
    validate: validateEducationItem,
  });
  useEffect(() => {
    reset();
    if (open) setDraft(item);
  }, [open, item, reset]);
  const error = (field: string) => visibleErrors[`${draft.id}.${field}`];
  const patch = (values: Partial<EducationItem>) =>
    setDraft((current) => ({ ...current, ...values }));

  const submit = () => {
    if (!validateAll()) return;
    onSave({
      ...draft,
      school: draft.school.trim(),
      degree: draft.degree.trim(),
      field: draft.field?.trim() ?? '',
      start: draft.start?.trim() ?? '',
      end: draft.end?.trim() ?? '',
      notes: draft.notes?.trim() ?? '',
    });
  };

  return (
    <Dialog
      open={open}
      onClose={onCancel}
      maxWidth="sm"
      fullWidth
      aria-labelledby="education-dialog-title"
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
        <DialogTitle id="education-dialog-title">
          {isNew ? 'Add education' : 'Edit education'}
        </DialogTitle>
        <DialogContent>
          <Box
            sx={{
              display: 'grid',
              gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' },
              gap: 2.5,
              columnGap: 2,
              pt: 0.5,
            }}
          >
            <TextField
              label="School"
              required
              error={Boolean(error('school'))}
              helperText={error('school')}
              value={draft.school}
              onChange={(event) => patch({ school: event.target.value })}
              onBlur={() => touch(`${draft.id}.school`)}
              placeholder="Universitas Indonesia"
            />
            <TextField
              label="Degree"
              required
              error={Boolean(error('degree'))}
              helperText={error('degree')}
              value={draft.degree}
              onChange={(event) => patch({ degree: event.target.value })}
              onBlur={() => touch(`${draft.id}.degree`)}
              placeholder="Bachelor of Computer Science"
            />
            <TextField
              label="Field"
              value={draft.field ?? ''}
              onChange={(event) => patch({ field: event.target.value })}
              placeholder="Computer Science"
            />
            <TextField
              label="Notes"
              value={draft.notes ?? ''}
              onChange={(event) => patch({ notes: event.target.value })}
              placeholder="GPA 3.6/4.0"
            />
            <MonthYearPicker
              label="Start date"
              allowYearOnly
              value={draft.start ?? ''}
              onChange={(value) => patch({ start: value })}
              onBlur={() => touch(`${draft.id}.start`)}
              error={Boolean(error('start'))}
              helperText={error('start')}
            />
            <MonthYearPicker
              label="End date"
              allowYearOnly
              value={draft.end ?? ''}
              onChange={(value) => patch({ end: value })}
              onBlur={() => touch(`${draft.id}.end`)}
              error={Boolean(error('end'))}
              helperText={error('end')}
            />
          </Box>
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
            {isNew ? 'Add education' : 'Save education'}
          </Button>
        </DialogActions>
      </Box>
    </Dialog>
  );
}

export function EducationEditor({
  items,
  onChange,
}: {
  items: EducationItem[];
  onChange: (items: EducationItem[]) => void;
}) {
  const [editing, setEditing] = useState<EditingEducation | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const { errors } = useFormValidation({
    values: items,
    validate: validateEducationItems,
  });

  const openDialog = (next: EditingEducation) => {
    setEditing(next);
    setDialogOpen(true);
  };

  const saveItem = (next: EducationItem) => {
    if (!editing) return;
    const wasNew = editing.isNew;
    onChange(
      wasNew ? [...items, next] : patchById(items, next.id, next),
    );
    setDialogOpen(false);
    setFeedback(wasNew ? 'Education added.' : 'Education updated.');
  };

  return (
    <>
      <Card>
        <CardHeader
          title="Education"
          action={
            <Button
              size="small"
              variant="contained"
              color="inherit"
              startIcon={<AddIcon />}
              onClick={() => openDialog({ item: newEducation(), isNew: true })}
            >
              Add education
            </Button>
          }
        />
        <CardContent>
          <Stack spacing={2}>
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
                src="/illustrations/education.svg"
                alt="Graduate with cap and diploma illustration"
                sx={{
                  display: 'block',
                  width: 120,
                  height: 96,
                  maxWidth: '100%',
                  objectFit: 'contain',
                }}
              />
              <Typography component="h3" variant="h3" sx={{ fontSize: 18 }}>
                No education entries yet
              </Typography>
              <Typography
                variant="body2"
                color="text.secondary"
                sx={{ maxWidth: 400, fontSize: 13, lineHeight: 1.6 }}
              >
                Add your highest degree or most recent education so tailored
                documents stay complete.
              </Typography>
            </Paper>
          ) : (
            <Stack spacing={1.25}>
              {items.map((education) => {
                const title = educationTitle(education);
                return (
                  <ItemCard
                    key={education.id}
                    icon={<SchoolIcon fontSize="small" />}
                    title={title}
                    subtitle={educationSubtitle(education)}
                    error={firstError(errors, `${education.id}.`)}
                    editLabel="Edit education"
                    removeLabel="Remove education"
                    removeTitle="Delete education?"
                    removeBody={`Remove ${title} from your profile? This cannot be undone.`}
                    onEdit={() =>
                      openDialog({ item: { ...education }, isNew: false })
                    }
                    onRemove={() => {
                      onChange(removeById(items, education.id));
                      setFeedback('Education deleted.');
                    }}
                  />
                );
              })}
            </Stack>
          )}
          </Stack>
        </CardContent>
      </Card>

      {editing && (
        <EducationDialog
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
