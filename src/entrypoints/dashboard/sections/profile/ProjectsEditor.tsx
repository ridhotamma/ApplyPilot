import { useEffect, useState } from 'react';
import Alert from '@mui/material/Alert';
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
import type { ProjectItem } from '~/lib/types';
import { uid } from '~/lib/util';
import { validateProjectItems } from '~/lib/validation';
import { useFormValidation } from '~/ui/useFormValidation';
import { AddIcon, FolderIcon } from '~/ui/icons';
import { ItemCard } from '~/entrypoints/dashboard/sections/profile/ItemCard';
import {
  excerpt,
  firstError,
  linesToList,
  listToLines,
  normalizeTags,
  patchById,
  removeById,
} from '~/entrypoints/dashboard/sections/profile/profile-helpers';

type EditingProject = { item: ProjectItem; isNew: boolean };

const TAG_OPTIONS: string[] = [];

function validateProjectItem(item: ProjectItem) {
  return validateProjectItems([item]);
}

function newProject(): ProjectItem {
  return {
    id: uid('proj'),
    name: '',
    description: '',
    bullets: [],
    link: '',
    tech: [],
  };
}

function projectTitle(project: ProjectItem): string {
  return project.name.trim() || 'Untitled project';
}

function projectSubtitle(project: ProjectItem): string {
  const description = excerpt(project.description);
  if (description) return description;
  const tech = project.tech.map((item) => item.trim()).filter(Boolean).join(', ');
  const link = project.link?.trim() ?? '';
  return [tech, link].filter(Boolean).join(' · ') || 'Add project details';
}

function ProjectDialog({
  open,
  item,
  isNew,
  onCancel,
  onSave,
}: {
  open: boolean;
  item: ProjectItem;
  isNew: boolean;
  onCancel: () => void;
  onSave: (item: ProjectItem) => void;
}) {
  const [draft, setDraft] = useState(item);
  const { visibleErrors, touch, validateAll, reset } = useFormValidation({
    values: draft,
    validate: validateProjectItem,
  });
  useEffect(() => {
    reset();
    if (open) setDraft(item);
  }, [open, item, reset]);
  const error = (field: string) => visibleErrors[`${draft.id}.${field}`];
  const patch = (values: Partial<ProjectItem>) =>
    setDraft((current) => ({ ...current, ...values }));

  const submit = () => {
    if (!validateAll()) return;
    onSave({
      ...draft,
      name: draft.name.trim(),
      description: draft.description.trim(),
      bullets: draft.bullets.map((bullet) => bullet.trim()).filter(Boolean),
      link: draft.link?.trim() ?? '',
      tech: draft.tech.map((tech) => tech.trim()).filter(Boolean),
    });
  };

  return (
    <Dialog
      open={open}
      onClose={onCancel}
      maxWidth="sm"
      fullWidth
      aria-labelledby="project-dialog-title"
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
        <DialogTitle id="project-dialog-title">
          {isNew ? 'Add project' : 'Edit project'}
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
                label="Name"
                required
                error={Boolean(error('name'))}
                helperText={error('name')}
                value={draft.name}
                onChange={(event) => patch({ name: event.target.value })}
                onBlur={() => touch(`${draft.id}.name`)}
                placeholder="ledger-reconcile"
              />
              <TextField
                label="Link"
                error={Boolean(error('link'))}
                helperText={error('link')}
                value={draft.link ?? ''}
                onChange={(event) => patch({ link: event.target.value })}
                onBlur={() => touch(`${draft.id}.link`)}
                placeholder="https://github.com/…"
              />
            </Box>
            <TextField
              label="Description"
              multiline
              minRows={2}
              value={draft.description}
              onChange={(event) => patch({ description: event.target.value })}
            />
            <TextField
              label="Bullets (one per line)"
              multiline
              minRows={3}
              value={listToLines(draft.bullets)}
              onChange={(event) =>
                patch({ bullets: linesToList(event.target.value) })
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
            {isNew ? 'Add project' : 'Save project'}
          </Button>
        </DialogActions>
      </Box>
    </Dialog>
  );
}

export function ProjectsEditor({
  items,
  onChange,
}: {
  items: ProjectItem[];
  onChange: (items: ProjectItem[]) => void;
}) {
  const [editing, setEditing] = useState<EditingProject | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const { errors } = useFormValidation({
    values: items,
    validate: validateProjectItems,
  });

  const openDialog = (next: EditingProject) => {
    setEditing(next);
    setDialogOpen(true);
  };

  const saveItem = (next: ProjectItem) => {
    if (!editing) return;
    const wasNew = editing.isNew;
    onChange(
      wasNew ? [...items, next] : patchById(items, next.id, next),
    );
    setDialogOpen(false);
    setFeedback(wasNew ? 'Project added.' : 'Project updated.');
  };

  return (
    <>
      <Card>
        <CardHeader
          title="Projects"
          action={
            <Button
              size="small"
              variant="contained"
              color="inherit"
              startIcon={<AddIcon />}
              onClick={() => openDialog({ item: newProject(), isNew: true })}
            >
              Add project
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
                src="/illustrations/projects.svg"
                alt="Folder illustration"
                sx={{
                  display: 'block',
                  width: 120,
                  height: 96,
                  maxWidth: '100%',
                  objectFit: 'contain',
                }}
              />
              <Typography component="h3" variant="h3" sx={{ fontSize: 18 }}>
                No projects yet
              </Typography>
              <Typography
                variant="body2"
                color="text.secondary"
                sx={{ maxWidth: 400, fontSize: 13, lineHeight: 1.6 }}
              >
                Optional but useful: add side projects, open-source work, or
                portfolio pieces.
              </Typography>
            </Paper>
          ) : (
            <Stack spacing={1.25}>
              {items.map((project) => {
                const title = projectTitle(project);
                return (
                  <ItemCard
                    key={project.id}
                    icon={<FolderIcon fontSize="small" />}
                    title={title}
                    subtitle={projectSubtitle(project)}
                    error={firstError(errors, `${project.id}.`)}
                    editLabel="Edit project"
                    removeLabel="Remove project"
                    removeTitle="Delete project?"
                    removeBody={`Remove ${title} from your profile? This cannot be undone.`}
                    onEdit={() =>
                      openDialog({ item: { ...project }, isNew: false })
                    }
                    onRemove={() => {
                      onChange(removeById(items, project.id));
                      setFeedback('Project deleted.');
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
        <ProjectDialog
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
